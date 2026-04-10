import express, { Request, Response } from 'express';
import { Board } from './board';
import { look, flip, map, watch } from './commands';
import * as path from 'path';
import HttpStatus from 'http-status-codes';

/**
 * HTTP web game server for Memory Scramble.
 */

/**
 * Start a game server using the given arguments.
 * 
 * Command-line usage:
 *   npm start PORT BOARD_FILE
 * 
 * where PORT is an integer that is a legal TCP port number
 * and BOARD_FILE is a path to a valid board file.
 * 
 * For example:
 *   npm start 8080 boards/perfect.txt
 */
async function main(): Promise<void> {
    const args = process.argv.slice(2);
    if (args.length !== 2) {
        console.error('Usage: npm start PORT BOARD_FILE');
        process.exit(1);
    }

    const [portStr, boardFile] = args;
    const port = parseInt(portStr ?? '');
    if (isNaN(port) || port < 0 || port > 65535) {
        console.error(`Invalid port: ${portStr}`);
        process.exit(1);
    }

    const board = await Board.parseFromFile(boardFile ?? '');
    const app = createServer(board);
    app.listen(port, () => {
        console.log(`Memory Scramble server running at http://localhost:${port}/`);
    });
}

/**
 * Creates an Express server for the Memory Scramble game.
 * 
 * @param board the game board
 * @returns an Express application
 */
function createServer(board: Board): express.Application {
    const app = express();

    // Serve static files (the web client)
    app.use(express.static(path.join(__dirname, '..', 'public')));

    // GET /look/:playerId
    app.get('/look/:playerId', async (req: Request, res: Response) => {
        const playerId = req.params['playerId'] ?? '';
        if (!isValidPlayerId(playerId)) {
            res.status(HttpStatus.BAD_REQUEST).send('invalid player ID');
            return;
        }
        try {
            const result = await look(board, playerId);
            res.type('text/plain').send(result);
        } catch (e) {
            res.status(HttpStatus.INTERNAL_SERVER_ERROR).send(String(e));
        }
    });

    // GET /flip/:playerId/:row/:column
    app.get('/flip/:playerId/:row/:column', async (req: Request, res: Response) => {
        const playerId = req.params['playerId'] ?? '';
        const row = parseInt(req.params['row'] ?? '');
        const column = parseInt(req.params['column'] ?? '');

        if (!isValidPlayerId(playerId)) {
            res.status(HttpStatus.BAD_REQUEST).send('invalid player ID');
            return;
        }
        if (isNaN(row) || isNaN(column)) {
            res.status(HttpStatus.BAD_REQUEST).send('invalid row or column');
            return;
        }

        try {
            const result = await flip(board, playerId, row, column);
            res.type('text/plain').send(result);
        } catch (e) {
            res.status(HttpStatus.NOT_FOUND).send(String(e));
        }
    });

    // GET /map/:playerId with query parameter `f`
    // The f parameter is a JSON mapping from card to card
    app.get('/map/:playerId', async (req: Request, res: Response) => {
        const playerId = req.params['playerId'] ?? '';
        if (!isValidPlayerId(playerId)) {
            res.status(HttpStatus.BAD_REQUEST).send('invalid player ID');
            return;
        }

        const fParam = req.query['f'];
        if (typeof fParam !== 'string') {
            res.status(HttpStatus.BAD_REQUEST).send('missing f parameter');
            return;
        }

        let mapping: Record<string, string>;
        try {
            mapping = JSON.parse(fParam) as Record<string, string>;
        } catch {
            res.status(HttpStatus.BAD_REQUEST).send('invalid f parameter (not JSON)');
            return;
        }

        const f = async (card: string): Promise<string> => {
            const replacement = mapping[card];
            if (replacement === undefined) {
                return card; // identity for unmapped cards
            }
            return replacement;
        };

        try {
            const result = await map(board, playerId, f);
            res.type('text/plain').send(result);
        } catch (e) {
            res.status(HttpStatus.INTERNAL_SERVER_ERROR).send(String(e));
        }
    });

    // GET /watch/:playerId
    app.get('/watch/:playerId', async (req: Request, res: Response) => {
        const playerId = req.params['playerId'] ?? '';
        if (!isValidPlayerId(playerId)) {
            res.status(HttpStatus.BAD_REQUEST).send('invalid player ID');
            return;
        }
        try {
            const result = await watch(board, playerId);
            res.type('text/plain').send(result);
        } catch (e) {
            res.status(HttpStatus.INTERNAL_SERVER_ERROR).send(String(e));
        }
    });

    return app;
}

/**
 * Check whether a player ID is valid.
 * A valid player ID is a nonempty string of alphanumeric or underscore characters.
 */
function isValidPlayerId(playerId: string): boolean {
    return /^[a-zA-Z0-9_]+$/.test(playerId);
}

main();
