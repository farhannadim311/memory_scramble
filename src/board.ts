import { getMaxListeners } from 'events';
import * as fs from 'fs';
import assert from 'assert';
import { unescape } from 'querystring';

/**
 * TODO specification
 * Mutable and concurrency safe.
 */

type Resolver<T> = (value: T | PromiseLike<T>) => void;
type Rejector = (reason: Error) => void;

/** Deferred represents a promise plus operations to resolve or reject it. */
export class Deferred<T> {

  /** The promise. */
  public readonly promise: Promise<T>;

  /** Mutator: fulfill the promise with a value of type T. */
  public readonly resolve: Resolver<T>;

  /** Mutator: reject the promise with an Error value. */
  public readonly reject: Rejector;
  
  /** Make a new Deferred. */
  public constructor() {
    const { promise, resolve, reject } = Promise.withResolvers<T>();
    this.promise = promise;
    this.resolve = resolve;
    this.reject = reject;
  }

}

function copyGame(game: Array<Array<Cell>>) {
    return game.map(row => row.map(cell => new Cell(cell.getCardContent(), cell.getCardState(), cell.getOwner())));
}

export type cardState = "none" | "down" | "up";

export class Cell {
    private cardContent: string;
    private cardstate: cardState;
    private owner: string | undefined;

    public constructor(cardContent: string, cardState: cardState, owner: string | undefined) {
        this.cardContent = cardContent;
        this.cardstate = cardState;
        this.owner = owner;
    }
    public getCardContent() {
        return this.cardContent;
    }
    public setCardContent(cardContent: string) {
        this.cardContent = cardContent;
    }
    public getCardState() {
        return this.cardstate;
    }
    public setCardState(cardState: cardState) {
        this.cardstate = cardState;
    }
    public getOwner() {
        return this.owner;
    }
    public setOwner(owner: string | undefined) {
        this.owner = owner;
    }
}

export class PlayerState {
    private cardControl: Array<Array<number>> // Each entry is a coordinate of [row, col];
    private turn: number; // only numbers acceptable 0,1
    private prevTurn: Array<Array<number>>;

    public constructor(cardControl: Array<Array<number>>, turn: number, prevTurn: Array<Array<number>>) {
        this.cardControl = structuredClone(cardControl);
        this.prevTurn = structuredClone(prevTurn);
        this.turn = turn;
    }

    public getCardControl(): Array<Array<number>> {
        return structuredClone(this.cardControl);
    }

    public getPrevTurn(): Array<Array<number>> {
        return structuredClone(this.prevTurn);
    }

    public getTurn(): number {
        return this.turn;
    }
    public setCardControl(cardControl: Array<Array<number>>) {
        this.cardControl = structuredClone(cardControl);
    }
    public setTurn(turn: number) {
        this.turn = turn;
    }
    public setPrevTurn(prevTurn: Array<Array<number>>) {
        this.prevTurn = structuredClone(prevTurn);
    }
    public removeCard(row: number, col: number) {
        this.cardControl[row].splice(col, 1);
    }
}

export class Board {
    private readonly game: Array<Array<Cell>>;
    private readonly height: number;
    private readonly width: number;
    private playerMap: Map<string, PlayerState> = new Map();
    private queueMap: Map<string, Array<{playerID: string, deferred: Deferred<string>}>> = new Map();
    private watcharr: Array<{playerId: string, deferred: Deferred<string>}> = [];
    
    // AF(game, height, width, playerMap, queueMap, watch) - creates a full board of specified height and width and board[i][j] represents 3 info 
    //          board[i][j].cardContent represents the content of the card
    //          board[i][j].cardState represents whether the card is up, down or if there is no card there
    //          board[i][j].owner represents the owner if present else undefined
    // RI - height and width must be greater than 0 and game must be of the same size as height and width
    // Safety from RE- All variables are private readonly and playerMap, queueMap, watchArr will not be leaked anywhere as we are only using it as an internal variable to keep track of states and promises, and any method that will return any info about game , will make sure it doesn't alias the game array either through a copy or by returning a completely different part of the memory

    /**
     * Make a new board by parsing a file.
     * * **PS4 instructions:** the specification of this method may not be changed.
     * * @param filename path to game board file
     * @returns a new board with the size and cards from the file
     * @throws Error if the file cannot be read or is not a valid game board
     */
    public static async parseFromFile(filename: string): Promise<Board> {
        let height = 0;
        let width = 0;
        let boardContent: Array<Array<Cell>> = [];
        let contents: Buffer;
        try {
            contents = await fs.promises.readFile(filename);
        }
        catch (err) {
            throw new Error("Failed to read board");
        }
        const data = contents.toString("utf-8");
        const temp = data.split("\n");
        if (temp[0].match(/[0-9]+x[0-9]+/)) {
            const dimension = temp[0].split('x');
            height = parseInt(dimension[0]);
            width = parseInt(dimension[1]);
        }
        else {
            throw new Error("Invalid board");
        }
        const rest = temp.slice(1, temp.length - 1);
        if (rest.length === height * width) {
            let idx = 0;
            boardContent = Array.from({ length: height }, () =>
                Array.from({ length: width }, () => new Cell("", "down", undefined)));
            for (let i = 0; i < height; i++) {
                for (let j = 0; j < width; j++) {
                    boardContent[i][j].setCardContent(rest[idx]);
                    idx += 1;
                }
            }
        }
        else {
            throw new Error("Invalid board");
        }
        return new Board(height, width, boardContent);
    }

    public constructor(height: number, width: number, game: Array<Array<Cell>>) {
        this.height = height;
        this.width = width;
        this.game = copyGame(game);
        this.checkRep();
    }

    private checkRep(): void {
        assert(this.height > 0);
        assert(this.width > 0);
        assert(this.game.length === this.height);
        assert(this.game[0].length === this.width);
    }

    /**
     * @returns the [height*width] of the board
     */
    public dimension(): Array<number> {
        return [this.height, this.width];
    }

    /**
     *@returns the contents of the board 
     */
    public revealContents(): Array<string> {
        const content: Array<string> = [];
        for (let i = 0; i < this.game.length; i++) {
            for (let j = 0; j < this.game[0].length; j++) {
                content.push(this.game[i][j].getCardContent());
            }
        }
        return content;
    }

    /**
     * Looks at the current state of the board.
     * @param playerId ID of player looking at the board;
     * must be a nonempty string of alphanumeric or underscore characters
     * @returns the state of the board from the perspective of `playerId`,
     * in the format described in the ps4 handout
     */
    public look(playerId: string): string {
        let playerPerspective: string = this.height + "x" + this.width + "\n";
        for (let i = 0; i < this.game.length; i++) {
            for (let j = 0; j < this.game[0].length; j++) {
                if (this.game[i][j].getCardState() === 'down' || this.game[i][j].getCardState() === 'none') {
                    playerPerspective += this.game[i][j].getCardState();
                    playerPerspective += "\n";
                }
                else if (this.game[i][j].getOwner() === playerId) {
                    playerPerspective += "my " + this.game[i][j].getCardContent();
                    playerPerspective += "\n";
                }
                else {
                    playerPerspective += this.game[i][j].getCardState() + " " + this.game[i][j].getCardContent();
                    playerPerspective += "\n";
                }
            }
        }
        return playerPerspective;
    }

    /**
     * Tries to flip over a card on the board, following the rules in the ps4 handout.
     * If another player controls the card, then this operation waits until the flip
     * either becomes possible or fails.
     * * @param board a Memory Scramble board
     * @param playerId ID of player making the flip;
     * must be a nonempty string of alphanumeric or underscore characters
     * @param row row number of card to flip;
     * must be an integer in [0, height of board), indexed from the top of the board
     * @param column column number of card to flip;
     * must be an integer in [0, width of board), indexed from the left of the board
     * @returns the state of the board after the flip from the perspective of `playerId`,
     * in the format described in the ps4 handout
     * @throws an error (in a rejected promise) if the flip operation fails as described
     * in the ps4 handout.
     */
    public async flip(playerId: string, row: number, column: number): Promise<string> {

        if(!this.playerMap.has(playerId)){
            this.playerMap.set(playerId, new PlayerState([], 0, []));
        }
        const playstate = this.playerMap.get(playerId);
            
        if (playstate!.getTurn() === 0) {
            const prevturn = playstate!.getPrevTurn();
            playstate!.setPrevTurn([]);
                //3A check if match
            if (prevturn.length > 0) {
                if(prevturn.length === 2){
                    const firstTurn = this.game[prevturn[0][0]][prevturn[0][1]];
                    const secondTurn = this.game[prevturn[1][0]][prevturn[1][1]];
                    if (firstTurn.getCardContent() === secondTurn.getCardContent()) {
                        firstTurn.setCardState("none");
                        firstTurn.setOwner(undefined);
                        playstate!.setCardControl([]);
                        secondTurn.setCardState("none");
                        secondTurn.setOwner(undefined);
                        playstate!.setCardControl([]);
                        this.game[prevturn[0][0]][prevturn[0][1]] = firstTurn;
                        this.notifyWatchers();
                        this.game[prevturn[1][0]][prevturn[1][1]] = secondTurn;
                        this.notifyWatchers();
                        this.removeCardAndReject(prevturn[0][0], prevturn[0][1]);
                        this.removeCardAndReject(prevturn[1][0], prevturn[1][1]);
                    }
                 else {
                    if ((firstTurn.getCardState() === "up" && firstTurn.getOwner() === undefined)) {
                        firstTurn.setCardState("down");
                        this.game[prevturn[0][0]][prevturn[0][1]] = firstTurn;
                        this.notifyWatchers();
                    }
                    if((secondTurn.getCardState() === 'up' && secondTurn.getOwner() === undefined)){
                        secondTurn.setCardState("down");
                        this.game[prevturn[1][0]][prevturn[1][1]] = secondTurn;
                        this.notifyWatchers();
                    }
                }
                }
                else{
                    const firstTurn = this.game[prevturn[0][0]][prevturn[0][1]];
                     if ((firstTurn.getCardState() === "up" && firstTurn.getOwner() === undefined)) {
                        firstTurn.setCardState("down");
                        this.game[prevturn[0][0]][prevturn[0][1]] = firstTurn;
                        this.notifyWatchers();
                    }
                }
               
            }
            const state = this.game[row][column];
            if (state.getCardState() === "none") {
                throw new Error("Failed to flip because no card was there");
            }
            else if (state.getCardState() === "down") {
                state.setCardState("up");
                this.notifyWatchers();
                state.setOwner(playerId);
                playstate!.setCardControl([...playstate!.getCardControl(), [row, column]]);
            }
            else if (state.getCardState() === 'up' && state.getOwner() === undefined) {
                state.setOwner(playerId);
                playstate!.setCardControl([...playstate!.getCardControl(), [row, column]]);
            }
            else if(state.getCardState() === 'up' && state.getOwner() !== undefined && state.getOwner() !== playerId){
                const hold = new Deferred<string>();
                const id = `${row},${column}`
                if(this.queueMap.has(id)){
                    const queue = this.queueMap.get(id);
                    queue!.push({playerID: playerId, deferred: hold});
                }
                else{
                    this.queueMap.set(id, [{playerID: playerId, deferred: hold}]);
                }
                return hold.promise;
            }
            this.game[row][column] = state;
            playstate!.setTurn(1);
            playstate!.setPrevTurn([...playstate!.getPrevTurn(), [row, column]]);
            this.playerMap.set(playerId, playstate!);
            return this.look(playerId);
            
        }
        //Second turn
        else if (playstate!.getTurn() === 1) {
            if (this.game[row][column].getCardState() === "none") {
                const first = playstate!.getPrevTurn();
                this.game[first[0][0]][first[0][1]].setOwner(undefined);
                playstate!.setCardControl([]);
                playstate!.setTurn(0);
                this.playerMap.set(playerId, playstate!);
                if(this.queueMap.has(`${first[0][0]},${first[0][1]}`)){
                    this.releaseCard(first[0][0], first[0][1]);
                }
                throw new Error("Failed to flip card, no card was there");
            }
            else if (this.game[row][column].getCardState() === 'up' && this.game[row][column].getOwner() !== undefined) {
                const first = playstate!.getPrevTurn();
                this.game[first[0][0]][first[0][1]].setOwner(undefined);
                playstate!.setCardControl([]);
                playstate!.setTurn(0);
                this.playerMap.set(playerId, playstate!);
                if(this.queueMap.has(`${first[0][0]},${first[0][1]}`)){
                    this.releaseCard(first[0][0], first[0][1]);
                }
                throw new Error("Failed to flip card, no card was there");
            }
            else if (this.game[row][column].getCardState() === 'down' || (this.game[row][column].getCardState() === 'up' && this.game[row][column].getOwner() === undefined)) {
                if(this.game[row][column].getCardState() === 'down'){
                    this.game[row][column].setCardState('up');
                    this.notifyWatchers();
                }
                const first = playstate!.getPrevTurn();
                this.game[row][column].setOwner(playerId);
                playstate!.setCardControl([[first[0][0], first[0][1]], [row, column]]);
                if (this.game[row][column].getCardContent() === this.game[first[0][0]][first[0][1]].getCardContent()) {
                    this.game[first[0][0]][first[0][1]].setOwner(playerId);
                    playstate!.setPrevTurn([[first[0][0], first[0][1]], [row, column]]);
                    playstate!.setTurn(0);
                    this.playerMap.set(playerId, playstate!);
                }
                else if (this.game[row][column].getCardContent() !== this.game[first[0][0]][first[0][1]].getCardContent()) {
                    this.game[first[0][0]][first[0][1]].setOwner(undefined);
                    this.game[row][column].setOwner(undefined);
                    playstate!.setCardControl([]);
                    playstate!.setCardControl([]);
                    playstate!.setPrevTurn([[first[0][0], first[0][1]], [row, column]]);
                    playstate!.setTurn(0);
                    this.playerMap.set(playerId, playstate!);
                    if(this.queueMap.has(`${row},${column}`)){
                        this.releaseCard(row, column);
                    }
                    if(this.queueMap.has(`${first[0][0]},${first[0][1]}`)){
                        this.releaseCard(first[0][0], first[0][1]);
                    }
                }
                return this.look(playerId);
            }
        }
        return this.look(playerId);
    }

    private releaseCard(row: number, column: number): void {
    const id = `${row},${column}`;
    const arr = this.queueMap.get(id);
    if (arr && arr.length > 0) {
        const first = arr.shift()!;
        const s = this.playerMap.get(first.playerID)!;
        s.setCardControl([[row, column]]);
        s.setTurn(1);
        s.setPrevTurn([[row, column]]);
        this.game[row][column].setOwner(first.playerID);
        this.playerMap.set(first.playerID, s);
        first.deferred.resolve(this.look(first.playerID));
    }
}
private removeCardAndReject(row: number, column: number): void {
    const id = `${row},${column}`;
    const arr = this.queueMap.get(id);
    if (arr) {
        for (const waiter of arr) {
            waiter.deferred.reject(new Error("Card was removed"));
        }
        this.queueMap.delete(id);
    }
}
    /**
     * * @returns a string representation of the board
     */
    public toString(): string {
        let str = this.height + "x" + this.width + "\n";
        for (let i = 0; i < this.game.length; i++) {
            for (let j = 0; j < this.game[0].length; j++) {
                str += "(" + this.game[i][j].getCardContent() + " ";
                str += this.game[i][j].getCardState() + " ";
                str += this.game[i][j].getOwner();
                str += ")";
                if (j !== this.game[0].length - 1) {
                    str += " ";
                }
            }
            if (i !== this.height - 1) {
                str += "\n";
            }
        }
        return str;
    }
/**
 * Modifies board by replacing every card with `f(card)`, without affecting
 * other state of the game.
 * 
 * This operation must be able to interleave with other operations, so while a
 * `map()` is in progress, other operations like `look()` and `flip()` should not
 * throw an unexpected error or wait for the `map()` to finish. But the board must
 * remain observably pairwise consistent for players: if two cards on the board
 * match each other at the start of a call to `map()`, then while that `map()` is
 * in progress, it must not cause any player to observe a board state in which that
 * pair of cards do not match.
 * 
 * Two interleaving `map()` operations should not throw an unexpected error, or
 * force each other to wait, or violate pairwise consistency, but the exact way
 * they must interleave is not specified.
 * 
 * `f` must be a mathematical function from cards to cards: given some legal card
 * `c`, `f(c)` should be a legal replacement card which is consistently the same
 * every time `f(c)` is called for that same `c`.
 * 
 * @param playerId ID of player applying the map;
 *                 must be a nonempty string of alphanumeric or underscore characters
 * @param f mathematical function from cards to cards
 * @returns the state of the board after the replacement from the perspective of `playerId`,
 *          in the format described in the ps4 handout
 */
public async map(
    playerId: string,
    f: (card: string) => Promise<string>,
): Promise<string> {
        const newBoardstr: Map<string, string> = new Map();
        for(let i = 0; i < this.game.length; i++){
            for(let j = 0; j < this.game[0].length; j++){
                if(!(newBoardstr.has(this.game[i][j].getCardContent()))){
                    newBoardstr.set(this.game[i][j].getCardContent(), await f(this.game[i][j].getCardContent()));
                }
            }
        }
         for(let i = 0; i < this.game.length; i++){
            for(let j = 0; j < this.game[0].length; j++){
                this.game[i][j].setCardContent(newBoardstr.get(this.game[i][j].getCardContent()) as string);
            }
        }
        this.notifyWatchers();
        return this.look(playerId);

    }

/**
 * Watches the board for a change, waiting until any cards turn face up or face down,
 * are removed from the board, or change from one string to a different string.
 * 
 * @param board a Memory Scramble board
 * @param playerId ID of player watching the board;
 *                 must be a nonempty string of alphanumeric or underscore characters
 * @returns the updated state of the board from the perspective of `playerId`,
 *          in the format described in the ps4 handout
 */
 async watch(playerId: string): Promise<string> {
    const hold = new Deferred<string>();
    this.watcharr.push({playerId: playerId, deferred: hold});
    return hold.promise;
}
private notifyWatchers(){
    for(let i = 0; i < this.watcharr.length; i++){
        this.watcharr[i].deferred.resolve(this.look(this.watcharr[i].playerId));
    }
    this.watcharr = [];
}
}