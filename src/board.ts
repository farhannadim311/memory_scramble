import { getMaxListeners } from 'events';
import * as fs from 'fs';
import assert from 'assert';

/**
 * TODO specification
 * Mutable and concurrency safe.
 */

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
    
    // AF(game, height, width, playerMap) - creates a full board of specified height and width and board[i][j] represents 3 info 
    //          board[i][j].cardContent represents the content of the card
    //          board[i][j].cardState represents whether the card is up, down or if there is no card there
    //          board[i][j].owner represents the owner if present else undefined
    // RI - height and width must be greater than 0 and game must be of the same size as height and width
    // Safety from RE- All variables are private readonly and playerMap will not be leaked anywhere as we are only using it as an internal variable to keep track of states, and any method that will return any info about game , will make sure it doesn't alias the game array either through a copy or by returning a completely different part of the memory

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
    public flip(playerId: string, row: number, column: number): string {

        if(!this.playerMap.has(playerId)){
            this.playerMap.set(playerId, new PlayerState([], 0, []));
        }
        const playstate = this.playerMap.get(playerId);
            
        if (playstate!.getTurn() === 0) {
            const prevturn = playstate!.getPrevTurn();
            playstate!.setPrevTurn([[]]);
                //3A check if match
            if (prevturn.length === 2) {
                const firstTurn = this.game[prevturn[0][0]][prevturn[0][1]];
                const secondTurn = this.game[prevturn[1][0]][prevturn[1][1]];
                if (firstTurn.getCardContent() === secondTurn.getCardContent()) {
                    firstTurn.setCardState("none");
                    firstTurn.setOwner(undefined);
                    playstate!.removeCard(prevturn[0][0], prevturn[0][1]);
                    secondTurn.setCardState("none");
                    secondTurn.setOwner(undefined);
                    playstate!.removeCard(prevturn[1][0], prevturn[1][1]);
                    this.game[prevturn[0][0]][prevturn[0][1]] = firstTurn;
                    this.game[prevturn[1][0]][prevturn[1][1]] = secondTurn;
                }
                //Don't match
                else {
                    if ((firstTurn.getCardState() !== "none" && firstTurn.getOwner() === playerId) && (secondTurn.getCardState() !== 'none' && secondTurn.getOwner() === playerId)) {
                        firstTurn.setCardState("down");
                        firstTurn.setOwner(undefined);
                        playstate!.removeCard(prevturn[0][0], prevturn[0][1]);
                        secondTurn.setCardState("down");
                        secondTurn.setOwner(undefined);
                        playstate!.removeCard(prevturn[1][0], prevturn[1][1]);
                        this.game[prevturn[0][0]][prevturn[0][1]] = firstTurn;
                        this.game[prevturn[1][0]][prevturn[1][1]] = secondTurn;
                    }
                }
            }
            else {
                const playerState = new PlayerState([], 0, []);
                this.playerMap.set(playerId, playerState);
                const playstate = this.playerMap.get(playerId);
                const state = this.game[row][column];
                if (state.getCardState() === "none") {
                    throw new Error("Failed to flip because no card was there");
                }
                else if (state.getCardState() === "down") {
                    state.setCardState("up");
                    state.setOwner(playerId);
                    playstate!.setCardControl([...playstate!.getCardControl(), [row, column]]);
                }
                else if (state.getCardState() === 'up') {
                    state.setOwner(playerId);
                    playstate!.setCardControl([...playstate!.getCardControl(), [row, column]]);
                }
                this.game[row][column] = state;
                playstate!.setTurn(1);
                playstate!.setPrevTurn([...playstate!.getPrevTurn(), [row, column]]);
                this.playerMap.set(playerId, playstate!);
                return this.look(playerId);
            }
        }
        //Second turn
        else if (playstate!.getTurn() === 1) {
            if (this.game[row][column].getCardState() === "none") {
                const first = playstate!.getPrevTurn();
                this.game[first[0][0]][first[0][1]].setOwner(undefined);
                playstate!.removeCard(first[0][0], first[0][1]);
                playstate!.setPrevTurn([[]]);
                playstate!.setTurn(0);
                this.playerMap.set(playerId, playstate!);
                throw new Error("Failed to flip card, no card was there");
            }
            else if (this.game[row][column].getCardState() === 'up' && this.game[row][column].getOwner() !== undefined) {
                const first = playstate!.getPrevTurn();
                this.game[first[0][0]][first[0][1]].setOwner(undefined);
                playstate!.removeCard(first[0][0], first[0][1]);
                playstate!.setPrevTurn([[]]);
                playstate!.setTurn(0);
                this.playerMap.set(playerId, playstate!);
                throw new Error("Failed to flip card, no card was there");
            }
            else if (this.game[row][column].getCardState() === 'down') {
                this.game[row][column].setCardState('up');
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
                    playstate!.removeCard(first[0][0], first[0][1]);
                    playstate!.removeCard(row, column);
                    playstate!.setPrevTurn([[first[0][0], first[0][1]], [row, column]]);
                    playstate!.setTurn(0);
                    this.playerMap.set(playerId, playstate!);
                }
                return this.look(playerId);
            }
        }
        return this.look(playerId);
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
}