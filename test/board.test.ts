import assert from 'assert';
import { Board, Cell, cardState } from '../src/board';

/**
 * Tests for the Board ADT.
 * 
 * Testing strategy for Board:
 * 
 * TODO: describe your testing strategy here.
 * 
 * Partition on:
 *   parseFromFile:
 *     - valid file with various board sizes
 *     - invalid file (wrong format, wrong number of cards, etc.)
 *     - file that doesn't exist
 * 
 *   TODO: add partitions for your Board operations
 */



describe('Board', function () {

    // Increase timeout for async operations
    this.timeout(10000);

    describe('parseFromFile', function () {

        it('should parse a valid board file', async function () {
            const board = await Board.parseFromFile('boards/ab.txt');
            assert.deepStrictEqual(board.dimension(), [2,2]);
            assert.deepStrictEqual(board.revealContents(),['A', 'B', 'A', 'B']);
        });

        it('should throw on a nonexistent file', async function () {
            await assert.rejects(
                () => Board.parseFromFile('boards/nonexistent.txt'),
                'expected parseFromFile to reject for nonexistent file'
            );
        });

        it('should throw an error on invalid board type', async function() {
            await assert.rejects(() => Board.parseFromFile('boards/invalid.txt'), "Expected invalid board");
        })

    });

    describe('look', function(){
        it('represents a board representation where the player does not own any of the cards', async function(){
            const board = await Board.parseFromFile('boards/ab.txt');
            const str = board.look('1');
            assert.strictEqual(str, "2x2\ndown\ndown\ndown\ndown\n");
        });

        it('represents a board representation where the player does own some card', async function(){
            const playerID1 = "1";
            const playerID2 = "2";
            const cell1 = new Cell("A", "up", playerID1);
            const cell2 = new Cell("B", "up", playerID2);
            const board = new Board(1, 2, [[cell1, cell2]]);
            const rep = board.look(playerID1);
            assert.strictEqual(rep, "1x2\nmy A\nup B\n")
        });
    });

    describe('flip' , function(){
        it('tries to flip first card but fails', async function(){
            const cell1 = new Cell("A", "none", undefined);
            const board = new Board(1, 1, [[cell1]]);
            await assert.rejects(async() => {await board.flip("1", 0, 0)});
        })
        it('flips first card sucessfully from face down',async function(){
            const board = await Board.parseFromFile("boards/ab.txt");
            const str = await board.flip("1", 0, 0);
            assert.strictEqual(str, "2x2\nmy A\ndown\ndown\ndown\n");
        });
        it('flips first card that is already face up',  async function(){
            const cell1 = new Cell("A", "up", undefined);
            const board = new Board(1, 1, [[cell1]]);
            const str =  await board.flip("1", 0, 0);
            assert.strictEqual(str, "1x1\nmy A\n");
        });
        it('fails second flip', async function(){
            const cell1 = new Cell("A", "down", undefined);
            const cell2 = new Cell("B", "none", undefined);
            const board = new Board(1, 2,[[cell1, cell2]])
            board.flip("1", 0, 0);
            await assert.rejects(async() => {await board.flip("1", 0 , 1)});
            assert.strictEqual(board.look("1"), "1x2\nup A\nnone\n")

        })
        it('flips a card that is already up and controlled by the player for second flip', async function(){
            const cell1 = new Cell("A", "down", undefined);
            const cell2 = new Cell("B", "up", "2");
            const board = new Board(1, 2, [[cell1, cell2]]);
            board.flip("1", 0, 0);
            await assert.rejects(async() => {await board.flip("1", 0, 1)});
            assert.strictEqual(board.look("1"), "1x2\nup A\nup B\n");
        });
        it('tests the cases where two cards match', async function(){
            const cell1 = new Cell("A", "down" , undefined);
            const cell2 = new Cell("A" , "down", undefined);
            const board = new Board(1, 2, [[cell1, cell2]]);
            board.flip("1", 0, 0);
            const str =  await board.flip("1", 0 , 1)
            assert.strictEqual(str, "1x2\nmy A\nmy A\n");
        });
        it('tests the cases where two cards do not match', async function(){
            const cell1 = new Cell("A", "down" , undefined);
            const cell2 = new Cell("B" , "down", undefined);
            const board = new Board(1, 2, [[cell1 , cell2]]);
            board.flip("1", 0 ,0);
            const str = await board.flip("1", 0 , 1)
            assert.strictEqual(str, "1x2\nup A\nup B\n");
        });

        it('tests first flip but the previous pairs matched', async function(){
            const cell1 = new Cell("A", "down", undefined);
            const cell2 = new Cell("A", "down", undefined);
            const cell3 = new Cell("B", "down", undefined);
            const board = new Board(1, 3, [[cell1, cell2, cell3]]);
            board.flip("1", 0, 0);
            board.flip("1", 0 , 1);
            const str = await board.flip("1", 0, 2);
            assert.strictEqual(str, "1x3\nnone\nnone\nmy B\n");
        });

        it('tests first flip but the previous pairs did not match', async function(){
            const cell1 = new Cell("B", "down", undefined);
            const cell2 = new Cell("A", "down", undefined);
            const cell3 = new Cell("C", "down", undefined);
            const board = new Board(1, 3, [[cell1, cell2, cell3]]);
            board.flip("1", 0, 0);
            board.flip("1", 0 , 1);
            const str = await board.flip("1", 0, 2);
            assert.strictEqual(str, "1x3\ndown\ndown\nmy C\n");
        });

        it('tests first flip but the previous card was controlled by another player and they leave it', async function(){
            const cell1 = new Cell("A", "down", undefined);
            const cell2 = new Cell("B", "down", undefined);
            const cell3 = new Cell("C", "down", undefined);
            const cell4 = new Cell("D", "down", undefined);
            const board = new Board(1, 4, [[cell1, cell2, cell3, cell4]]);
            await board.flip("1", 0, 0);
            let pr = board.flip("2", 0 , 0);
            await board.flip("1", 0, 1);
            const result = await(pr); 
            assert.strictEqual(result, "1x4\nmy A\nup B\ndown\ndown\n")
        });

        it('tests first flip but the previous card was controlled by another player and they match it', async function () {
            const cell1 = new Cell("A", "down", undefined);
            const cell2 = new Cell("B", "down", undefined);
            const cell3 = new Cell("C", "down", undefined);
            const cell4 = new Cell("A", "down", undefined);
            const board = new Board(1, 4, [[cell1, cell2, cell3, cell4]]);
            await board.flip("1", 0, 0);
            const pr = board.flip("2", 0, 0);
            await board.flip("1",0 , 3);
            await board.flip("1", 0 , 2);
            await assert.rejects(async() => {
                await(pr);
            })
        });

        it('tests three players waiting for one card', async function(){
            const cell1 = new Cell("A", "down", undefined);
            const cell2 = new Cell("B", "down", undefined);
            const cell3 = new Cell("C", "down", undefined);
            const cell4 = new Cell("D", "down", undefined);
            const board = new Board(1, 4, [[cell1, cell2, cell3, cell4]]);
            await board.flip("1", 0, 0);
            const pr = board.flip("2", 0, 0);
            const pr2 = board.flip("3", 0, 0);
            await board.flip("1", 0, 1);
            await pr;
            await board.flip("2", 0, 3);
            const result = await pr2;
            assert.strictEqual(result, "1x4\nmy A\nup B\ndown\nup D\n");
        });

    })

    describe('toString for board' , function(){
        it('should show a string representation for the board adt', async function(){
            const board = await Board.parseFromFile('boards/ab.txt');
            const str = board.toString();
            assert.strictEqual(str, "2x2\n(A down undefined) (B down undefined)\n(A down undefined) (B down undefined)");
        })
    });

    describe('map for board', function(){
        it('applies a basic function of moving one character to the right', async function(){
            const cell1 = new Cell("A", "up", "1");
            const cell2 = new Cell("B", "down", undefined);
            const cell3 = new Cell("C", "down", undefined);
            const cell4 = new Cell("A", "up", "1");
            const board = new Board(1, 4, [[cell1, cell2, cell3, cell4]]);
            const f = async (content: string): Promise<string> => {
                return String.fromCharCode(content.charCodeAt(0) + 1);
            }
            const state = await board.map("1", f);
            assert.strictEqual(state , "1x4\nmy B\ndown\ndown\nmy B\n");
        })
    })
    describe('watch for board', function(){
        it('should resolve when a card is flipped', async function() {
    const board = await Board.parseFromFile('boards/ab.txt');
    const w = board.watch("2");
    board.flip("1", 0, 0);  // player 1 flips a card — board changes
    const res = await w;
    assert.strictEqual(res, "2x2\nup A\ndown\ndown\ndown\n");
        });
    });

});
