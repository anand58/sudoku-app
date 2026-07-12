const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json());

// Difficulty settings: number of cells to remove
const DIFFICULTY = {
    easy: { remove: 30, label: 'Easy' },
    medium: { remove: 40, label: 'Medium' },
    hard: { remove: 50, label: 'Hard' },
    expert: { remove: 56, label: 'Expert' }
};

// Game session class
class SudokuSession {
    constructor(difficulty = 'medium') {
        this.board = Array(9).fill().map(() => Array(9).fill(0));
        this.solution = Array(9).fill().map(() => Array(9).fill(0));
        this.originalBoard = Array(9).fill().map(() => Array(9).fill(0));
        this.mistakes = 0;
        this.maxMistakes = 3;
        this.startTime = Date.now();
        this.elapsedTime = 0;
        this.difficulty = difficulty;
        this.gameOver = false;
        this.won = false;
        this.notes = Array(9).fill().map(() => Array(9).fill().map(() => new Set()));
        this.noteMode = false;
        this.generateNewGame();
    }

    // Generate a solved board
    generateSolvedBoard() {
        for (let i = 0; i < 9; i++) {
            for (let j = 0; j < 9; j++) {
                this.solution[i][j] = 0;
            }
        }
        this.fillBoard(0, 0);
    }

    // Fill the board using backtracking
    fillBoard(row, col) {
        if (row === 9) return true;
        
        let nextRow = row;
        let nextCol = col + 1;
        if (nextCol === 9) {
            nextRow++;
            nextCol = 0;
        }

        if (this.solution[row][col] !== 0) {
            return this.fillBoard(nextRow, nextCol);
        }

        const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9];
        this.shuffleArray(numbers);

        for (let num of numbers) {
            if (this.isValidPlacement(row, col, num)) {
                this.solution[row][col] = num;
                if (this.fillBoard(nextRow, nextCol)) {
                    return true;
                }
                this.solution[row][col] = 0;
            }
        }
        
        return false;
    }

    shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
    }

    isValidPlacement(row, col, num, board = this.solution) {
        for (let i = 0; i < 9; i++) {
            if (board[row][i] === num) return false;
        }
        for (let i = 0; i < 9; i++) {
            if (board[i][col] === num) return false;
        }
        const boxRow = Math.floor(row / 3) * 3;
        const boxCol = Math.floor(col / 3) * 3;
        for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) {
                if (board[boxRow + i][boxCol + j] === num) return false;
            }
        }
        return true;
    }

    generateNewGame() {
        this.generateSolvedBoard();
        this.removeNumbers();
        for (let i = 0; i < 9; i++) {
            for (let j = 0; j < 9; j++) {
                this.originalBoard[i][j] = this.board[i][j];
            }
        }
        // Reset notes
        this.notes = Array(9).fill().map(() => Array(9).fill().map(() => new Set()));
    }

    removeNumbers() {
        for (let i = 0; i < 9; i++) {
            for (let j = 0; j < 9; j++) {
                this.board[i][j] = this.solution[i][j];
            }
        }
        const cellsToRemove = DIFFICULTY[this.difficulty]?.remove || 40;
        let removed = 0;
        while (removed < cellsToRemove) {
            const row = Math.floor(Math.random() * 9);
            const col = Math.floor(Math.random() * 9);
            if (this.board[row][col] !== 0) {
                this.board[row][col] = 0;
                removed++;
            }
        }
    }

    isValidBoard() {
        for (let i = 0; i < 9; i++) {
            for (let j = 0; j < 9; j++) {
                if (this.board[i][j] !== 0) {
                    const num = this.board[i][j];
                    this.board[i][j] = 0;
                    if (!this.isValidPlacement(i, j, num)) {
                        this.board[i][j] = num;
                        return false;
                    }
                    this.board[i][j] = num;
                }
            }
        }
        return true;
    }

    isSolved() {
        for (let i = 0; i < 9; i++) {
            for (let j = 0; j < 9; j++) {
                if (this.board[i][j] === 0 || this.board[i][j] !== this.solution[i][j]) return false;
            }
        }
        return true;
    }

    setValues(newBoard) {
        this.board = newBoard;
    }

    setValue(row, col, value) {
        if (row >= 0 && row < 9 && col >= 0 && col < 9 && value >= 0 && value <= 9) {
            if (this.originalBoard[row][col] === 0) {
                this.board[row][col] = value;
            }
        }
    }

    resetGame() {
        this.board = Array(9).fill().map(() => Array(9).fill(0));
        for (let i = 0; i < 9; i++) {
            for (let j = 0; j < 9; j++) {
                this.board[i][j] = this.originalBoard[i][j];
            }
        }
        this.mistakes = 0;
        this.gameOver = false;
        this.won = false;
        this.notes = Array(9).fill().map(() => Array(9).fill().map(() => new Set()));
    }

    isValidMove(row, col, value) {
        if (row < 0 || row >= 9 || col < 0 || col >= 9) return false;
        if (this.originalBoard[row][col] !== 0) return false;
        if (value < 0 || value > 9) return false;
        return this.isValidPlacement(row, col, value);
    }

    getElapsedTime() {
        return this.elapsedTime + Math.floor((Date.now() - this.startTime) / 1000);
    }

    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }

    getState() {
        // Convert Sets to arrays for JSON serialization
        const notesArray = this.notes.map(row => row.map(set => Array.from(set)));
        return {
            board: this.board,
            originalBoard: this.originalBoard,
            difficulty: this.difficulty,
            mistakes: this.mistakes,
            maxMistakes: this.maxMistakes,
            elapsedTime: this.getElapsedTime(),
            formattedTime: this.formatTime(this.getElapsedTime()),
            gameOver: this.gameOver,
            won: this.won,
            notes: notesArray
        };
    }

    toggleNoteMode() {
        this.noteMode = !this.noteMode;
    }

    setNote(row, col, value) {
        if (this.originalBoard[row][col] !== 0) return;
        if (this.board[row][col] !== 0) return;
        if (this.notes[row][col].has(value)) {
            this.notes[row][col].delete(value);
        } else {
            this.notes[row][col].add(value);
        }
    }

    makeMove(row, col, value) {
        if (this.gameOver) {
            return { success: false, message: 'Game is over' };
        }
        if (!this.isValidMove(row, col, value)) {
            this.mistakes++;
            if (this.mistakes >= this.maxMistakes) {
                this.gameOver = true;
                this.won = false;
            }
            return {
                success: false,
                message: 'Invalid move',
                mistakes: this.mistakes,
                gameOver: this.gameOver,
                won: this.won
            };
        }
        this.setValue(row, col, value);
        // Clear notes for this cell
        this.notes[row][col] = new Set();
        
        if (this.isSolved()) {
            this.gameOver = true;
            this.won = true;
            return {
                success: true,
                isSolved: true,
                won: true,
                gameOver: true
            };
        }
        return { success: true };
    }

    clearCell(row, col) {
        if (this.originalBoard[row][col] === 0) {
            this.board[row][col] = 0;
            this.notes[row][col] = new Set();
        }
    }

    highlightCells(value) {
        const cells = [];
        for (let i = 0; i < 9; i++) {
            for (let j = 0; j < 9; j++) {
                if (this.board[i][j] === value) {
                    cells.push({ row: i, col: j });
                }
            }
        }
        return cells;
    }
}

// In-memory game store (keyed by game ID)
const games = new Map();
let gameCounter = 0;

// Generate a unique game ID
function generateGameId() {
    return `game_${++gameCounter}_${Date.now()}`;
}

// Helper to get or create a game
function getGame(gameId) {
    const game = games.get(gameId);
    if (!game) {
        throw new Error('Game not found');
    }
    return game;
}

// Routes
app.post('/api/game/new', (req, res) => {
    try {
        const { difficulty } = req.body || {};
        const validDifficulties = ['easy', 'medium', 'hard', 'expert'];
        const diff = validDifficulties.includes(difficulty) ? difficulty : 'medium';
        const gameId = generateGameId();
        const game = new SudokuSession(diff);
        games.set(gameId, game);
        const state = game.getState();
        state.gameId = gameId;
        res.json(state);
    } catch (err) {
        res.status(500).json({ error: 'Failed to create new game' });
    }
});

app.post('/api/game/move', (req, res) => {
    try {
        const { gameId, row, col, value } = req.body;
        const game = getGame(gameId);
        const result = game.makeMove(row, col, value);
        const state = game.getState();
        state.gameId = gameId;
        res.json({ ...result, ...state });
    } catch (err) {
        res.status(404).json({ error: 'Game not found' });
    }
});

app.post('/api/game/note', (req, res) => {
    try {
        const { gameId, row, col, value } = req.body;
        const game = getGame(gameId);
        game.setNote(row, col, value);
        const state = game.getState();
        state.gameId = gameId;
        res.json(state);
    } catch (err) {
        res.status(404).json({ error: 'Game not found' });
    }
});

app.post('/api/game/clear', (req, res) => {
    try {
        const { gameId, row, col } = req.body;
        const game = getGame(gameId);
        game.clearCell(row, col);
        const state = game.getState();
        state.gameId = gameId;
        res.json(state);
    } catch (err) {
        res.status(404).json({ error: 'Game not found' });
    }
});

app.post('/api/game/reset', (req, res) => {
    try {
        const { gameId } = req.body;
        const game = getGame(gameId);
        game.resetGame();
        const state = game.getState();
        state.gameId = gameId;
        res.json(state);
    } catch (err) {
        res.status(404).json({ error: 'Game not found' });
    }
});

app.get('/api/game/:gameId', (req, res) => {
    try {
        const game = getGame(req.params.gameId);
        const state = game.getState();
        state.gameId = req.params.gameId;
        res.json(state);
    } catch (err) {
        res.status(404).json({ error: 'Game not found' });
    }
});

app.get('/api/game/:gameId/solution', (req, res) => {
    try {
        const game = getGame(req.params.gameId);
        res.json({ solution: game.solution });
    } catch (err) {
        res.status(404).json({ error: 'Game not found' });
    }
});

app.get('/api/game/:gameId/highlights', (req, res) => {
    try {
        const { gameId, value } = req.body || {};
        const game = getGame(gameId);
        const cells = game.highlightCells(parseInt(value));
        res.json({ cells });
    } catch (err) {
        res.status(404).json({ error: 'Game not found' });
    }
});

app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', games: games.size });
});

// Start server
app.listen(PORT, () => {
    console.log(`Sudoku backend server running on port ${PORT}`);
});
