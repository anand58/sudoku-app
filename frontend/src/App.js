import React, { useState, useEffect, useCallback, useRef } from 'react';
import './App.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const DIFFICULTIES = [
    { key: 'easy', label: 'Easy', color: '#4caf50' },
    { key: 'medium', label: 'Medium', color: '#ff9800' },
    { key: 'hard', label: 'Hard', color: '#f44336' },
    { key: 'expert', label: 'Expert', color: '#9c27b0' }
];

function App() {
  const [board, setBoard] = useState(Array(9).fill().map(() => Array(9).fill(0)));
  const [originalBoard, setOriginalBoard] = useState(Array(9).fill().map(() => Array(9).fill(0)));
  const [solution, setSolution] = useState(Array(9).fill().map(() => Array(9).fill(0)));
  const [selectedCell, setSelectedCell] = useState(null);
  const [gameId, setGameId] = useState(null);
  const [difficulty, setDifficulty] = useState('medium');
  const [mistakes, setMistakes] = useState(0);
  const [maxMistakes] = useState(3);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [won, setWon] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [noteMode, setNoteMode] = useState(false);
  const [notes, setNotes] = useState(Array(9).fill().map(() => Array(9).fill().map(() => [])));
  const [highlightedCells, setHighlightedCells] = useState([]);
  const [errorBlink, setErrorBlink] = useState(false);
  const [gameLoaded, setGameLoaded] = useState(false);
  const timerRef = useRef(null);
  const gameStartTimeRef = useRef(null);

  // Refs to avoid stale closures in the keyboard event handler.
  // All mutable game state is tracked via refs so the listener always
  // sees the freshest values regardless of which render created it.
  const boardRef = useRef(board);
  const notesRef = useRef(notes);
  const originalBoardRef = useRef(originalBoard);
  const solutionRef = useRef(solution);
  const selectedCellRef = useRef(selectedCell);
  const gameOverRef = useRef(gameOver);
  const wonRef = useRef(won);
  const noteModeRef = useRef(noteMode);
  const mistakesRef = useRef(mistakes);
  const gameIdRef = useRef(gameId);
  const elapsedTimeRef = useRef(elapsedTime);
  const highlightedCellsRef = useRef(highlightedCells);
  const errorBlinkRef = useRef(errorBlink);
  const gameLoadedRef = useRef(gameLoaded);

  // Keep refs in sync with state
  useEffect(() => { boardRef.current = board; }, [board]);
  useEffect(() => { notesRef.current = notes; }, [notes]);
  useEffect(() => { originalBoardRef.current = originalBoard; }, [originalBoard]);
  useEffect(() => { solutionRef.current = solution; }, [solution]);
  useEffect(() => { selectedCellRef.current = selectedCell; }, [selectedCell]);
  useEffect(() => { gameOverRef.current = gameOver; }, [gameOver]);
  useEffect(() => { wonRef.current = won; }, [won]);
  useEffect(() => { noteModeRef.current = noteMode; }, [noteMode]);
  useEffect(() => { mistakesRef.current = mistakes; }, [mistakes]);
  useEffect(() => { gameIdRef.current = gameId; }, [gameId]);
  useEffect(() => { elapsedTimeRef.current = elapsedTime; }, [elapsedTime]);
  useEffect(() => { highlightedCellsRef.current = highlightedCells; }, [highlightedCells]);
  useEffect(() => { errorBlinkRef.current = errorBlink; }, [errorBlink]);
  useEffect(() => { gameLoadedRef.current = gameLoaded; }, [gameLoaded]);

  // ---- generate a new puzzle from the backend (one-time setup) ----
  const fetchNewGame = useCallback(async (diff = difficulty) => {
    setLoading(true);
    setError('');
    setGameLoaded(false);
    try {
      // 1) get the playable board
      const gameRes = await fetch(`${API_BASE_URL}/api/game/new`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ difficulty: diff })
      });
      const gameData = await gameRes.json();
      if (gameData.error) throw new Error(gameData.error);

      // 2) fetch the solution for instant client-side validation
      const solRes = await fetch(`${API_BASE_URL}/api/game/${gameData.gameId}/solution`);
      const solData = await solRes.json();

      setBoard(gameData.board);
      setOriginalBoard(gameData.originalBoard);
      setSolution(solData.solution);
      setNotes(gameData.notes || Array(9).fill().map(() => Array(9).fill().map(() => [])));
      setMistakes(gameData.mistakes || 0);
      setElapsedTime(gameData.elapsedTime || 0);
      setGameOver(gameData.gameOver || false);
      setWon(gameData.won || false);
      setSelectedCell(null);
      setHighlightedCells([]);
      setNoteMode(false);
      setDifficulty(diff);
      setGameId(gameData.gameId);
      setGameLoaded(true);
      gameStartTimeRef.current = Date.now();
    } catch (err) {
      setError('Failed to connect to backend server. Is the backend running on port 5000?');
      console.error('Error fetching new game:', err);
    } finally {
      setLoading(false);
    }
  }, [difficulty]);

  // Initialise on mount (cleanup flag to prevent StrictMode double-mount race)
  useEffect(() => {
    let isCancelled = false;
    const initGame = async () => {
      if (!isCancelled) {
        await fetchNewGame();
      }
    };
    initGame();
    return () => { isCancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- timer ----
  useEffect(() => {
    if (gameOver || won) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      setElapsedTime(prev => prev + 1);
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [gameOver, won]);

  // ---- instant client-side move (no API round-trip) ----
  const applyMove = useCallback((row, col, value) => {
    // Guard: game must be fully loaded before processing moves
    if (!gameLoadedRef.current) {
      setError('Game not loaded yet. Click "New Game" to start playing.');
      return;
    }

    const origBoard = originalBoardRef.current;
    if (origBoard[row][col] !== 0) return; // immutable cell

    if (gameOverRef.current || wonRef.current) return;
    if (value === 0 && boardRef.current[row][col] === 0) return;

    const newBoard = boardRef.current.map(r => [...r]);
    const newNotes = notesRef.current.map(r => r.map(n => [...n]));

    if (noteModeRef.current && value >= 1 && value <= 9) {
      // --- note mode: toggle a candidate note ---
      const idx = newNotes[row][col].indexOf(value);
      if (idx > -1) newNotes[row][col].splice(idx, 1);
      else newNotes[row][col].push(value);
      setNotes(newNotes);
      return;
    }

    // --- normal number placement ---
    newBoard[row][col] = value;
    newNotes[row][col] = []; // clear notes when a number is placed

    if (value === 0) {
      // just clearing the cell
      setBoard(newBoard);
      setNotes(newNotes);
      setHighlightedCells([]);
      return;
    }

    // validate against the solution stored client-side
    const isValid = value === solutionRef.current[row][col];

    if (!isValid) {
      const newMistakes = mistakesRef.current + 1;
      setMistakes(newMistakes);
      setErrorBlink(true);
      setError(`Wrong! Mistake ${newMistakes}/${maxMistakes}`);
      setTimeout(() => { setErrorBlink(false); }, 400);
      setTimeout(() => setError(''), 2000);

      if (newMistakes >= maxMistakes) {
        setGameOver(true);
        setWon(false);
        if (timerRef.current) clearInterval(timerRef.current);
      }
    } else {
      // check win condition
      const isSolved = newBoard.every((r, i) =>
        r.every((v, j) => v === solutionRef.current[i][j])
      );
      if (isSolved) {
        setWon(true);
        setGameOver(true);
        if (timerRef.current) clearInterval(timerRef.current);
      }
    }

    setBoard(newBoard);
    setNotes(newNotes);

    // highlight peers of the placed number
    const cells = [];
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 9; j++) {
        if (newBoard[i][j] === value) cells.push(`${i}-${j}`);
      }
    }
    setHighlightedCells(cells);
  }, [maxMistakes]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- keyboard event listener (empty deps → always uses latest refs) ----
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ignore keys when the user is typing in an input / textarea
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (!gameLoadedRef.current) return;
      if (gameOverRef.current || wonRef.current) return;

      // --- number keys 1‑9 → place number ---
      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        const cell = selectedCellRef.current;
        if (cell) applyMove(cell.row, cell.col, parseInt(e.key));
        return;
      }

      // --- Backspace / Delete → clear cell ---
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        const cell = selectedCellRef.current;
        if (cell) applyMove(cell.row, cell.col, 0);
        return;
      }

      // --- arrow keys / WASD → navigate ---
      if (selectedCellRef.current) {
        const { row, col } = selectedCellRef.current;
        let newRow = row;
        let newCol = col;

        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { newRow = Math.max(0, row - 1); }
        else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { newRow = Math.min(8, row + 1); }
        else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { newCol = Math.max(0, col - 1); }
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { newCol = Math.min(8, col + 1); }
        else if (e.key === 'n' || e.key === 'N') {
          e.preventDefault();
          setNoteMode(prev => !prev);
          return;
        }
        else if (e.key === 'Escape') {
          setSelectedCell(null);
          setHighlightedCells([]);
          return;
        }
        else { return; }

        e.preventDefault();
        setSelectedCell({ row: newRow, col: newCol });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- cell click handler ----
  const handleCellClick = (row, col) => {
    if (!gameLoaded) return;
    if (gameOver || won) return;
    setSelectedCell({ row, col });

    const value = board[row][col];
    if (value !== 0) {
      const cells = [];
      for (let i = 0; i < 9; i++) {
        for (let j = 0; j < 9; j++) {
          if (board[i][j] === value) cells.push(`${i}-${j}`);
        }
      }
      setHighlightedCells(cells);
    } else {
      setHighlightedCells([]);
    }
  };

  // ---- number pad click (delegates to the same applyMove) ----
  const handleNumberPadClick = (num) => {
    const cell = selectedCellRef.current;
    if (!cell) return;
    applyMove(cell.row, cell.col, num);
  };

  // ---- reset game (re-fetches from backend) ----
  const resetGame = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const gameRes = await fetch(`${API_BASE_URL}/api/game/new`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ difficulty })
      });
      const gameData = await gameRes.json();
      const solRes = await fetch(`${API_BASE_URL}/api/game/${gameData.gameId}/solution`);
      const solData = await solRes.json();

      setBoard(gameData.board);
      setOriginalBoard(gameData.originalBoard);
      setSolution(solData.solution);
      setNotes(gameData.notes || Array(9).fill().map(() => Array(9).fill().map(() => [])));
      setMistakes(0);
      setElapsedTime(0);
      gameStartTimeRef.current = Date.now();
      setGameOver(false);
      setWon(false);
      setSelectedCell(null);
      setHighlightedCells([]);
      setNoteMode(false);
      setGameId(gameData.gameId);
      setGameLoaded(true);
    } catch (err) {
      setError('Failed to reset game. Is the backend running?');
      console.error('Error resetting game:', err);
    } finally {
      setLoading(false);
    }
  }, [difficulty]);

  // ---- show solution ----
  const getSolution = useCallback(() => {
    setBoard(solution.map(r => [...r]));
    setHighlightedCells([]);
  }, [solution]);

  // ---- helpers ----
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const difficultyColor = DIFFICULTIES.find(d => d.key === difficulty)?.color || '#ff9800';

  // ---- render a single cell ----
  const renderCell = (row, col, value) => {
    const isOriginal = originalBoard[row][col] !== 0;
    const isSelected = selectedCell && selectedCell.row === row && selectedCell.col === col;
    const isHighlighted = highlightedCells.includes(`${row}-${col}`);
    const isSameRowCol = selectedCell && (selectedCell.row === row || selectedCell.col === col);
    const isSameBox = selectedCell &&
      Math.floor(selectedCell.row / 3) === Math.floor(row / 3) &&
      Math.floor(selectedCell.col / 3) === Math.floor(col / 3);
    const isNoteCell = !value && notes[row][col].length > 0;

    const isError = !isOriginal && value !== 0 && solution[row][col] !== value && !gameOver;

    return (
      <div
        key={`${row}-${col}`}
        className={`cell ${isOriginal ? 'original' : 'editable'} ${isSelected ? 'selected' : ''} ${isHighlighted ? 'highlighted' : ''} ${isSameRowCol || isSameBox ? 'related' : ''}`}
        onClick={() => handleCellClick(row, col)}
        tabIndex={0}
        role="button"
        aria-label={`Row ${row + 1} column ${col + 1}${value ? `, value ${value}` : ''}`}
      >
        {value !== 0 ? (
          <span className={isError ? 'cell-error' : ''}>{value}</span>
        ) : isNoteCell ? (
          <span className="notes-grid">
            {[1,2,3,4,5,6,7,8,9].map(n => (
              <span key={n} className={`note ${notes[row][col].includes(n) ? 'note-active' : ''}`}>
                {n}
              </span>
            ))}
          </span>
        ) : null}
      </div>
    );
  };

  // ---- number pad ----
  const renderNumberPad = () => (
    <div className="number-pad">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
        <button
          key={num}
          className={`number-button ${noteMode ? 'note-mode' : ''}`}
          onClick={() => handleNumberPadClick(num)}
          disabled={gameOver || won || loading}
          title={`Enter ${num} (or press ${num})`}
        >
          {num}
        </button>
      ))}
      <button
        className="number-button clear-button"
        onClick={() => handleNumberPadClick(0)}
        disabled={gameOver || won || loading}
        title="Clear cell (or press Delete/Backspace)"
      >
        ⌫
      </button>
    </div>
  );

  return (
    <div className="App">
      <header className="App-header">
        <h1>🧩 Sudoku</h1>

        {/* Game info bar */}
        <div className="game-info">
          <div className="game-info-item">
            <span className="info-label">Difficulty</span>
            <span className="info-value" style={{ color: difficultyColor }}>{difficulty}</span>
          </div>
          <div className="game-info-item">
            <span className="info-label">Time</span>
            <span className="info-value">{formatTime(elapsedTime)}</span>
          </div>
          <div className="game-info-item">
            <span className="info-label">Mistakes</span>
            <span className={`info-value ${mistakes >= maxMistakes - 1 ? 'danger' : ''}`}>
              {mistakes}/{maxMistakes}
            </span>
          </div>
        </div>

        {/* Difficulty selector */}
        <div className="difficulty-selector">
          {DIFFICULTIES.map(d => (
            <button
              key={d.key}
              className={`difficulty-btn ${difficulty === d.key ? 'active' : ''}`}
              style={{
                borderColor: d.color,
                color: d.color,
                ...(difficulty === d.key ? { backgroundColor: d.color + '20', color: '#fff' } : {})
              }}
              onClick={() => { setDifficulty(d.key); fetchNewGame(d.key); }}
              disabled={loading}
            >
              {d.label}
            </button>
          ))}
        </div>

        {/* Loading / status indicator */}
        {loading && (
          <div className="status-message loading">⏳ Loading game…</div>
        )}
        {gameLoaded && !loading && !error && !gameOver && !won && (
          <div className="status-message ready">✅ Game ready — click a cell or press a number</div>
        )}

        {/* Controls */}
        <div className="game-controls">
          <button onClick={() => fetchNewGame()} disabled={loading || gameOver || won} className="btn-new">
            {loading ? '⏳' : '🎮'} New Game
          </button>
          <button onClick={resetGame} disabled={loading || gameOver || won} className="btn-reset">
            {loading ? '⏳' : '🔄'} Reset
          </button>
          <button
            onClick={() => setNoteMode(prev => !prev)}
            disabled={loading || gameOver || won}
            className={`btn-note ${noteMode ? 'active' : ''}`}
          >
            ✏️ Notes {noteMode ? 'ON' : 'OFF'}
          </button>
          <button onClick={getSolution} disabled={loading || gameOver || won} className="btn-solution">
            👁️ Solve
          </button>
        </div>

        {/* Error message */}
        {error && (
          <div className={`error ${errorBlink ? 'blink' : ''}`}>{error}</div>
        )}

        {/* Solved message */}
        {won && (
          <div className="solved-message">
            <h2>🎉 Congratulations!</h2>
            <p>You solved the puzzle in {formatTime(elapsedTime)} with {mistakes} mistake{mistakes !== 1 ? 's' : ''}!</p>
          </div>
        )}

        {/* Game over message */}
        {gameOver && !won && (
          <div className="game-over-message">
            <h2>😞 Game Over!</h2>
            <p>You made too many mistakes. Try again!</p>
          </div>
        )}

        {/* Sudoku board */}
        <div className="sudoku-board">
          {board.map((row, rowIndex) => (
            <div key={rowIndex} className="board-row">
              {row.map((cell, colIndex) => renderCell(rowIndex, colIndex, cell))}
            </div>
          ))}
        </div>

        {/* Keyboard shortcuts */}
        <div className="keyboard-shortcuts">
          <p>
            <kbd>1-9</kbd> Fill &nbsp;|&nbsp;
            <kbd>←↑→↓</kbd> Navigate &nbsp;|&nbsp;
            <kbd>Del</kbd> Clear &nbsp;|&nbsp;
            <kbd>N</kbd> Notes &nbsp;|&nbsp;
            <kbd>Esc</kbd> Deselect
          </p>
        </div>

        <div className="number-pad-container">
          {renderNumberPad()}
        </div>
      </header>
    </div>
  );
}

export default App;
