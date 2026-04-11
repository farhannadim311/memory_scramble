# Memory Scramble

A multiplayer memory card-matching game built with **TypeScript**, **Express**, and a browser-based frontend. Players flip cards on a shared board to find matching pairs, with full concurrency support for simultaneous players.

## How It Works

The game presents a grid of face-down cards. Players take turns flipping two cards at a time:

- If the two cards **match**, they are removed from the board.
- If they **don't match**, they flip back face-down after the player's next move.
- Multiple players can play on the same board concurrently — card ownership and turn state are tracked per player.

The board is loaded from a text file that defines the grid dimensions and card contents.

## Project Structure

```
ps4-starter/
├── src/
│   ├── board.ts          # Core game logic — Board, Cell, and PlayerState classes
│   ├── commands.ts       # Command wrappers (look, flip, map, watch)
│   ├── server.ts         # Express HTTP server with REST endpoints
│   └── simulation.ts     # Automated simulation runner for testing
├── public/
│   └── index.html        # Browser client with interactive card grid
├── boards/               # Board definition files
│   ├── ab.txt
│   ├── abc.txt
│   ├── perfect.txt
│   └── invalid.txt
├── test/
│   └── board.test.ts     # Mocha test suite for the Board class
├── package.json
└── tsconfig.json
```

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- npm

### Install Dependencies

```bash
npm install
```

### Start the Server

```bash
npm start <PORT> <BOARD_FILE>
```

For example:

```bash
npm start 8080 boards/perfect.txt
```

Then open [http://localhost:8080](http://localhost:8080) in your browser to play.

### Run the Simulation

Runs an automated game with random moves — useful for testing concurrency:

```bash
npm run simulation
```

### Run Tests

```bash
npm test
```

### Build

Compile TypeScript to JavaScript:

```bash
npm run build
```

## API Endpoints

All responses are `text/plain`.

| Method | Endpoint                        | Description                                                   |
| ------ | ------------------------------- | ------------------------------------------------------------- |
| GET    | `/look/:playerId`              | View the current board state from a player's perspective       |
| GET    | `/flip/:playerId/:row/:column` | Flip a card at the given position                              |
| GET    | `/map/:playerId?f=<JSON>`      | Replace card contents using a JSON mapping function            |
| GET    | `/watch/:playerId`             | Long-poll — resolves when the board changes                    |

### Board State Format

The response from `look`, `flip`, `map`, and `watch` follows this format:

```
<rows>x<cols>
<cell_1_state>
<cell_2_state>
...
```

Each cell state is one of:

- `down` — card is face-down
- `none` — card has been removed (matched)
- `up <card>` — card is face-up, controlled by another player
- `my <card>` — card is face-up, controlled by you

## Board File Format

```
<rows>x<cols>
<card_1>
<card_2>
...
```

Cards are listed row by row, left to right, top to bottom. The total number of card entries must equal `rows × cols`. Example (`boards/ab.txt`):

```
1x2
A
A
```

## Tech Stack

- **Language:** TypeScript 5.3
- **Runtime:** Node.js
- **Server:** Express 4
- **Testing:** Mocha
- **Frontend:** Vanilla HTML/CSS/JS
