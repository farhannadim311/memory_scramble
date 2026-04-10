import { Board } from './board';

/**
 * Returns a promise that fulfills after the given number of milliseconds.
 * 
 * @param milliseconds duration to wait
 * @returns a promise that fulfills after `milliseconds` ms
 */
async function timeout(milliseconds: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

/**
 * Simulate a Memory Scramble game with random moves.
 */
async function simulationMain(): Promise<void> {
    // Change these constants as needed
    const filename = 'boards/perfect.txt';
    const players = 1; // increase for Problem 3
    const movesPerPlayer = 5;

    const board = await Board.parseFromFile(filename);
    console.log(`Board loaded from ${filename}`);
    console.log(board.toString());

    const playerPromises: Array<Promise<void>> = [];
    for (let i = 0; i < players; i++) {
        const playerId = `player${i}`;
        playerPromises.push(simulatePlayer(board, playerId, movesPerPlayer));
    }

    await Promise.all(playerPromises);
    console.log('\nSimulation complete!');
    console.log(board.toString());
}

/**
 * Simulate one player making random moves on the board.
 * 
 * @param board the game board
 * @param playerId the player's ID
 * @param moves number of flip attempts to make
 */
async function simulatePlayer(
    board: Board,
    playerId: string,
    moves: number,
): Promise<void> {
    // TODO: Get the board dimensions from your Board type
    const rows = 0;    // TODO: replace with board.rows or similar
    const columns = 0; // TODO: replace with board.columns or similar

    for (let i = 0; i < moves; i++) {
        const row = Math.floor(Math.random() * rows);
        const column = Math.floor(Math.random() * columns);
        console.log(`${playerId}: trying to flip (${row}, ${column})`);

        try {
            // TODO: Call your board's flip operation
            // await board.flip(playerId, row, column);
            console.log(`${playerId}: flipped (${row}, ${column})`);
        } catch (e) {
            console.log(`${playerId}: flip (${row}, ${column}) failed: ${e}`);
        }

        // Small delay to allow interleaving
        await timeout(1);
    }
}

simulationMain();
