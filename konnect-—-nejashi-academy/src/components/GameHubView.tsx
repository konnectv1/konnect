import React, { useEffect, useMemo, useState } from 'react';
import { Crown, Pause, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { useKonnect } from '../context/KonnectContext';
import type { GameId } from '../types/konnect';
import { audioEngine } from '../utils/audioFx';
import {
  applyChessMove,
  createInitialChessBoard,
  generateMathQuestion,
  generateSudokuPuzzle,
  getAllLegalMovesForColor,
  getLegalChessMoves,
  isKingInCheck,
  isSudokuSolved,
  isSudokuValidMove,
  pickBotChessMove,
  scoreMathAnswer,
  type ChessBoard,
  type ChessCoord,
  type MathQuestion,
} from '../utils/konnectLogic';

const LOGIC_QUESTIONS = [
  {
    prompt: 'Sequence: 2, 6, 12, 20, 30, ? — What comes next?',
    options: ['38', '40', '42', '44'],
    answer: '42',
  },
  {
    prompt: 'If all Falcons are Scholars, and some Scholars are Debaters, which must be true?',
    options: [
      'All Falcons are Debaters',
      'Some Scholars are Falcons',
      'No Debaters are Falcons',
      'All Debaters are Scholars',
    ],
    answer: 'Some Scholars are Falcons',
  },
  {
    prompt: 'A clock shows 3:15. What is the acute angle in degrees between the hour and minute hands?',
    options: ['0°', '7.5°', '15°', '22.5°'],
    answer: '7.5°',
  },
  {
    prompt: 'Sequence: 3, 5, 9, 17, 33, ? — Find the next number.',
    options: ['49', '57', '65', '66'],
    answer: '65',
  },
];

const TRIVIA_BANK = [
  { q: 'What is the chemical symbol for Gold?', answers: ['au'] },
  { q: 'Which planet has the most confirmed moons in our solar system?', answers: ['saturn'] },
  { q: 'In calculus, what is the derivative of sin(x)?', answers: ['cos(x)', 'cos x', 'cosx'] },
  { q: 'What is the capital city of Ethiopia?', answers: ['addis ababa', 'addis'] },
  { q: 'Which mathematician formulated the three laws of motion?', answers: ['isaac newton', 'newton'] },
];

const PIECE_SYMBOL: Record<string, string> = {
  wK: '♚', wQ: '♛', wR: '♜', wB: '♝', wN: '♞', wP: '♟',
  bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
};

export const GameHubView: React.FC = () => {
  const { currentUser, state, recordGameScore, createBoast } = useKonnect();
  const [activeGame, setActiveGame] = useState<GameId>('fast_math');
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [boardScope, setBoardScope] = useState<'all' | 'class'>('all');
  const [lastResult, setLastResult] = useState<{
    game: GameId;
    score: number;
    label: string;
  } | null>(null);
  const [boasted, setBoasted] = useState(false);

  // 1. Fast Math State
  const [mathState, setMathState] = useState<'MENU' | 'PLAYING' | 'PAUSED' | 'OVER'>('MENU');
  const [mathTime, setMathTime] = useState(30);
  const [mathScore, setMathScore] = useState(0);
  const [mathStreak, setMathStreak] = useState(0);
  const [mathQ, setMathQ] = useState<MathQuestion>(() => generateMathQuestion('Medium'));

  // 2. Sudoku State
  const [sudokuData, setSudokuData] = useState(() => generateSudokuPuzzle('Easy'));
  const [sudokuBoard, setSudokuBoard] = useState<number[][]>(() =>
    sudokuData.puzzle.map((r) => [...r])
  );
  const [sudokuStatus, setSudokuStatus] = useState<string>('');

  // 3. Logic Puzzles State
  const [logicIdx, setLogicIdx] = useState(0);
  const [logicScore, setLogicScore] = useState(0);
  const [logicDone, setLogicDone] = useState(false);

  // 4. Trivia State
  const [triviaIdx, setTriviaIdx] = useState(0);
  const [triviaInput, setTriviaInput] = useState('');
  const [triviaScore, setTriviaScore] = useState(0);
  const [triviaFeedback, setTriviaFeedback] = useState<string | null>(null);

  // 5. Chess State
  const [chessBoard, setChessBoard] = useState<ChessBoard>(() => createInitialChessBoard());
  const [selectedSq, setSelectedSq] = useState<ChessCoord | null>(null);
  const [legalMoves, setLegalMoves] = useState<ChessCoord[]>([]);
  const [chessTurn, setChessTurn] = useState<'w' | 'b'>('w');
  const [chessStatus, setChessStatus] = useState<string>('Your move (White)');
  const [chessMovesCount, setChessMovesCount] = useState(0);

  // Fast Math Timer
  useEffect(() => {
    if (mathState !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setMathTime((prev) => {
        if (prev <= 1) {
          setMathState('OVER');
          audioEngine.playTone('bell');
          recordGameScore('fast_math', mathScore, difficulty);
          setLastResult({
            game: 'fast_math',
            score: mathScore,
            label: `${mathScore} pts · Fast Math (${difficulty})`,
          });
          setBoasted(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mathState, mathScore, difficulty, recordGameScore]);

  if (!currentUser) return null;

  const personalBest = useMemo(() => {
    const mine = state.gameScores.filter(
      (s) => s.userId === currentUser.uid && s.game === activeGame
    );
    return mine.length ? Math.max(...mine.map((m) => m.score)) : 0;
  }, [state.gameScores, currentUser.uid, activeGame]);

  const leaderboard = useMemo(() => {
    return state.gameScores
      .filter((s) => {
        if (s.game !== activeGame) return false;
        if (boardScope === 'class') {
          return s.grade === currentUser.grade && s.section === currentUser.section;
        }
        return true;
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
  }, [state.gameScores, activeGame, boardScope, currentUser.grade, currentUser.section]);

  const startFastMath = () => {
    setMathScore(0);
    setMathStreak(0);
    setMathTime(30);
    setMathQ(generateMathQuestion(difficulty));
    setMathState('PLAYING');
    setLastResult(null);
  };

  const handleMathAnswer = (val: number) => {
    if (mathState !== 'PLAYING') return;
    const ok = val === mathQ.answer;
    const res = scoreMathAnswer(ok, mathStreak, difficulty);
    audioEngine.playTone(ok ? 'success' : 'error');
    setMathScore((s) => s + res.points);
    setMathStreak(res.nextStreak);
    setMathQ(generateMathQuestion(difficulty));
  };

  const resetSudoku = (diff: 'Easy' | 'Medium' | 'Hard') => {
    const next = generateSudokuPuzzle(diff);
    setSudokuData(next);
    setSudokuBoard(next.puzzle.map((r) => [...r]));
    setSudokuStatus('');
  };

  const handleSudokuCell = (r: number, c: number, raw: string) => {
    if (sudokuData.puzzle[r][c] !== 0) return;
    const num = raw === '' ? 0 : Number(raw.slice(-1));
    if (Number.isNaN(num) || num < 0 || num > 9) return;
    const next = sudokuBoard.map((row) => [...row]);
    next[r][c] = num;
    setSudokuBoard(next);
    if (isSudokuSolved(next)) {
      const pts = difficulty === 'Hard' ? 900 : difficulty === 'Medium' ? 650 : 450;
      setSudokuStatus(`Solved! +${pts} pts`);
      audioEngine.playTone('success');
      recordGameScore('sudoku', pts, difficulty);
      setLastResult({ game: 'sudoku', score: pts, label: `${pts} pts · Sudoku` });
      setBoasted(false);
    }
  };

  const handleChessSquareClick = (r: number, c: number) => {
    if (chessTurn !== 'w') return;
    const isTarget = legalMoves.some((m) => m.r === r && m.c === c);
    if (selectedSq && isTarget) {
      const afterWhite = applyChessMove(chessBoard, { from: selectedSq, to: { r, c } });
      setChessBoard(afterWhite);
      setSelectedSq(null);
      setLegalMoves([]);
      setChessMovesCount((n) => n + 1);
      audioEngine.playTone('move');

      const botMoves = getAllLegalMovesForColor(afterWhite, 'b');
      if (botMoves.length === 0) {
        const winScore = 750;
        setChessStatus('Checkmate! White wins!');
        recordGameScore('chess', winScore, difficulty);
        setLastResult({ game: 'chess', score: winScore, label: `${winScore} pts · Chess Victory` });
        setBoasted(false);
        return;
      }

      setChessTurn('b');
      setChessStatus('Academy Bot is thinking...');
      window.setTimeout(() => {
        const botMove = pickBotChessMove(afterWhite, 'b');
        if (!botMove) {
          setChessStatus('Game ended');
          setChessTurn('w');
          return;
        }
        const afterBlack = applyChessMove(afterWhite, botMove);
        setChessBoard(afterBlack);
        setChessTurn('w');
        const whiteMoves = getAllLegalMovesForColor(afterBlack, 'w');
        if (whiteMoves.length === 0) {
          setChessStatus('Checkmate! Bot wins.');
        } else if (isKingInCheck(afterBlack, 'w')) {
          setChessStatus('Check! Your move (White)');
        } else {
          setChessStatus('Your move (White)');
        }
      }, 450);
      return;
    }

    const piece = chessBoard[r][c];
    if (piece && piece.color === 'w') {
      setSelectedSq({ r, c });
      setLegalMoves(getLegalChessMoves(chessBoard, r, c));
    } else {
      setSelectedSq(null);
      setLegalMoves([]);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Game Hub
          </h1>
          <p className="text-sm text-slate-600 dark:text-blue-200/80">
            5 interactive brain games with personal bests, XP rewards, and class leaderboards.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="game-diff" className="text-xs font-semibold">
            Difficulty
          </label>
          <select
            id="game-diff"
            value={difficulty}
            onChange={(e) => {
              const nextD = e.target.value as 'Easy' | 'Medium' | 'Hard';
              setDifficulty(nextD);
              if (activeGame === 'sudoku') resetSudoku(nextD);
            }}
            className="px-3 py-2 rounded-xl bg-white/85 dark:bg-slate-800 border border-blue-200 dark:border-slate-700 text-xs font-semibold"
          >
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
        </div>
      </div>

      {/* Game Selector Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white/80 dark:bg-slate-800/80 border border-blue-200/70 dark:border-blue-400/20 w-fit">
        {(
          [
            ['fast_math', 'Fast Math'],
            ['sudoku', 'Sudoku'],
            ['logic_puzzles', 'Logic Puzzles'],
            ['trivia', 'General Knowledge'],
            ['chess', 'Single-Player Chess'],
          ] as [GameId, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setActiveGame(id);
              setLastResult(null);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeGame === id
                ? 'bg-gradient-to-r from-[#0C2D6B] to-[#1D4ED8] text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Game Stage */}
        <section className="lg:col-span-8 rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-6 space-y-5">
          {/* 1. FAST MATH */}
          {activeGame === 'fast_math' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold">Fast Math Sprint</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Solve as many equations as possible in 30 seconds. Streaks multiply points!
                  </p>
                </div>
                <div className="font-mono text-sm font-bold text-blue-700 dark:text-sky-300">
                  Best: {personalBest}
                </div>
              </div>

              {mathState === 'MENU' && (
                <div className="py-10 text-center space-y-4 rounded-2xl bg-gradient-to-br from-[#061530] to-[#133B7C] text-white p-6">
                  <div className="font-display text-2xl font-bold">Ready for Fast Math?</div>
                  <p className="text-xs text-blue-100/80 max-w-md mx-auto">
                    Difficulty: {difficulty}. Build consecutive correct streaks up to 3x bonus.
                  </p>
                  <button
                    type="button"
                    onClick={startFastMath}
                    className="px-6 py-2.5 rounded-xl bg-white text-[#0A2252] text-sm font-bold cursor-pointer inline-flex items-center gap-2"
                  >
                    <Play className="w-4 h-4" />
                    <span>Start Game</span>
                  </button>
                </div>
              )}

              {(mathState === 'PLAYING' || mathState === 'PAUSED') && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between text-xs font-mono bg-blue-50 dark:bg-slate-800 px-4 py-2.5 rounded-xl">
                    <span>Time: {mathTime}s</span>
                    <span>Streak: {mathStreak}</span>
                    <span>Score: {mathScore}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setMathState((s) => (s === 'PLAYING' ? 'PAUSED' : 'PLAYING'))
                      }
                      className="text-blue-700 dark:text-sky-300 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      {mathState === 'PLAYING' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{mathState === 'PLAYING' ? 'Pause' : 'Resume'}</span>
                    </button>
                  </div>

                  {mathState === 'PAUSED' ? (
                    <div className="py-12 text-center text-sm font-semibold">
                      Game Paused — Click Resume to continue.
                    </div>
                  ) : (
                    <>
                      <div className="py-6 text-center font-mono text-4xl font-bold text-[#0A2252] dark:text-white">
                        {mathQ.prompt} = ?
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        {mathQ.options.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleMathAnswer(opt)}
                            className="py-4 rounded-xl bg-blue-50/90 hover:bg-blue-600 hover:text-white dark:bg-slate-800 dark:hover:bg-blue-600 border border-blue-200 dark:border-slate-700 font-mono text-xl font-bold transition-colors cursor-pointer"
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              {mathState === 'OVER' && (
                <div className="py-8 text-center space-y-4">
                  <div className="font-mono text-4xl font-bold text-blue-700 dark:text-sky-300">
                    {mathScore} pts
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Score saved to your profile and class leaderboard!
                  </p>
                  <button
                    type="button"
                    onClick={startFastMath}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Play Again</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 2. SUDOKU */}
          {activeGame === 'sudoku' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold">Sudoku 9×9</h2>
                  <p className="text-xs text-slate-500">
                    Fill every row, column, and 3×3 block with digits 1–9.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => resetSudoku(difficulty)}
                  className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
                >
                  New Board
                </button>
              </div>

              <div className="grid grid-cols-9 gap-1 max-w-md mx-auto bg-blue-900/15 dark:bg-blue-400/15 p-1.5 rounded-xl">
                {sudokuBoard.map((row, r) =>
                  row.map((val, c) => {
                    const locked = sudokuData.puzzle[r][c] !== 0;
                    const valid = val === 0 || isSudokuValidMove(sudokuBoard, r, c, val);
                    return (
                      <input
                        key={`${r}-${c}`}
                        type="text"
                        inputMode="numeric"
                        aria-label={`Sudoku row ${r + 1} col ${c + 1}`}
                        disabled={locked}
                        value={val === 0 ? '' : String(val)}
                        onChange={(e) => handleSudokuCell(r, c, e.target.value)}
                        className={`aspect-square text-center font-mono text-sm font-bold rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                          locked
                            ? 'bg-blue-100/90 dark:bg-slate-800 text-slate-900 dark:text-white border-blue-200 dark:border-slate-700'
                            : !valid
                            ? 'bg-red-50 text-red-700 border-red-400'
                            : 'bg-white dark:bg-slate-900 text-blue-700 dark:text-sky-300 border-slate-200 dark:border-slate-700'
                        }`}
                      />
                    );
                  })
                )}
              </div>
              {sudokuStatus && (
                <p className="text-center text-sm font-bold text-emerald-600">{sudokuStatus}</p>
              )}
            </div>
          )}

          {/* 3. LOGIC PUZZLES */}
          {activeGame === 'logic_puzzles' && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold">Deductive Logic Puzzles</h2>
              {logicDone ? (
                <div className="py-8 text-center space-y-3">
                  <div className="font-mono text-3xl font-bold text-blue-700 dark:text-sky-300">
                    {logicScore} pts
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLogicIdx(0);
                      setLogicScore(0);
                      setLogicDone(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Play Again
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="text-xs font-mono text-slate-500">
                    Puzzle {logicIdx + 1} of {LOGIC_QUESTIONS.length} · Score {logicScore}
                  </div>
                  <p className="text-base font-semibold text-slate-900 dark:text-white">
                    {LOGIC_QUESTIONS[logicIdx].prompt}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {LOGIC_QUESTIONS[logicIdx].options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          const ok = opt === LOGIC_QUESTIONS[logicIdx].answer;
                          audioEngine.playTone(ok ? 'success' : 'error');
                          const nextScore = logicScore + (ok ? 120 : 0);
                          setLogicScore(nextScore);
                          if (logicIdx + 1 >= LOGIC_QUESTIONS.length) {
                            setLogicDone(true);
                            recordGameScore('logic_puzzles', nextScore, difficulty);
                            setLastResult({
                              game: 'logic_puzzles',
                              score: nextScore,
                              label: `${nextScore} pts · Logic Puzzles`,
                            });
                            setBoasted(false);
                          } else {
                            setLogicIdx((i) => i + 1);
                          }
                        }}
                        className="p-3.5 rounded-xl bg-blue-50/80 hover:bg-blue-600 hover:text-white dark:bg-slate-800 dark:hover:bg-blue-600 border border-blue-200 dark:border-slate-700 text-sm font-medium text-left transition-colors cursor-pointer"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. GENERAL KNOWLEDGE TYPED-ANSWER TRIVIA */}
          {activeGame === 'trivia' && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold">General Knowledge (Typed-Answer)</h2>
              <div className="text-xs font-mono text-slate-500">
                Question {triviaIdx + 1} of {TRIVIA_BANK.length} · Score {triviaScore}
              </div>
              <p className="text-base font-semibold text-slate-900 dark:text-white">
                {TRIVIA_BANK[triviaIdx].q}
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = triviaInput.trim().toLowerCase();
                  const ok = TRIVIA_BANK[triviaIdx].answers.includes(clean);
                  audioEngine.playTone(ok ? 'success' : 'error');
                  const nextScore = triviaScore + (ok ? 100 : 0);
                  setTriviaScore(nextScore);
                  setTriviaFeedback(
                    ok ? 'Correct! +100 pts' : `Answer: ${TRIVIA_BANK[triviaIdx].answers[0]}`
                  );
                  setTriviaInput('');
                  if (triviaIdx + 1 >= TRIVIA_BANK.length) {
                    recordGameScore('trivia', nextScore, difficulty);
                    setLastResult({
                      game: 'trivia',
                      score: nextScore,
                      label: `${nextScore} pts · General Knowledge`,
                    });
                    setBoasted(false);
                    setTriviaIdx(0);
                  } else {
                    setTriviaIdx((i) => i + 1);
                  }
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={triviaInput}
                  onChange={(e) => setTriviaInput(e.target.value)}
                  placeholder="Type your exact answer..."
                  aria-label="Type trivia answer"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Submit
                </button>
              </form>
              {triviaFeedback && (
                <p className="text-xs font-semibold text-blue-700 dark:text-sky-300">
                  {triviaFeedback}
                </p>
              )}
            </div>
          )}

          {/* 5. SINGLE-PLAYER CHESS */}
          {activeGame === 'chess' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold flex items-center gap-2">
                    <Crown className="w-4 h-4 text-blue-600" aria-hidden="true" />
                    <span>Single-Player Chess</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {chessStatus} · Moves played: {chessMovesCount}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setChessBoard(createInitialChessBoard());
                    setSelectedSq(null);
                    setLegalMoves([]);
                    setChessTurn('w');
                    setChessMovesCount(0);
                    setChessStatus('Your move (White)');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
                >
                  Reset Board
                </button>
              </div>

              <div className="grid grid-cols-8 max-w-[420px] mx-auto rounded-xl overflow-hidden border-2 border-[#0C2D6B] shadow-lg">
                {chessBoard.map((row, r) =>
                  row.map((piece, c) => {
                    const isDarkSq = (r + c) % 2 === 1;
                    const isSel = selectedSq?.r === r && selectedSq?.c === c;
                    const isLegal = legalMoves.some((m) => m.r === r && m.c === c);
                    return (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        onClick={() => handleChessSquareClick(r, c)}
                        aria-label={`Chess square ${String.fromCharCode(97 + c)}${8 - r}`}
                        className={`aspect-square flex items-center justify-center text-2xl sm:text-3xl transition-colors cursor-pointer relative ${
                          isSel
                            ? 'bg-sky-400'
                            : isDarkSq
                            ? 'bg-[#173B7A] text-white'
                            : 'bg-[#EEF4FF] text-[#0A2252]'
                        }`}
                      >
                        {isLegal && (
                          <span
                            aria-hidden="true"
                            className="absolute w-3 h-3 rounded-full bg-sky-400/80 ring-2 ring-white"
                          />
                        )}
                        {piece ? (
                          <span
                            className={`relative z-10 ${
                              piece.color === 'w'
                                ? 'text-white drop-shadow-[0_1.5px_2px_rgba(10,34,82,0.95)]'
                                : 'text-[#071530] drop-shadow-[0_0_2px_rgba(255,255,255,0.7)]'
                            }`}
                          >
                            {PIECE_SYMBOL[`${piece.color}${piece.type}`]}
                          </span>
                        ) : null}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Optional Boast Callout after Game Completion */}
          {lastResult && (
            <div className="rounded-xl bg-blue-50/90 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-400/30 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-semibold text-blue-900 dark:text-sky-200">
                Completed: {lastResult.label}
              </div>
              {boasted ? (
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Shared to Boasts Feed!
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    createBoast(
                      'game',
                      `Game Hub Score: ${lastResult.label}`,
                      `${lastResult.score} pts`,
                      `Achieved on Konnect Game Hub.`
                    );
                    setBoasted(true);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Boast Score</span>
                </button>
              )}
            </div>
          )}
        </section>

        {/* Right Column: Leaderboards */}
        <aside className="lg:col-span-4 rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Trophy className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Leaderboard</span>
            </h2>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-blue-50 dark:bg-slate-800 text-[11px]">
              <button
                type="button"
                onClick={() => setBoardScope('all')}
                className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                  boardScope === 'all' ? 'bg-white dark:bg-blue-600 shadow-xs' : ''
                }`}
              >
                Academy
              </button>
              <button
                type="button"
                onClick={() => setBoardScope('class')}
                className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                  boardScope === 'class' ? 'bg-white dark:bg-blue-600 shadow-xs' : ''
                }`}
              >
                My Class
              </button>
            </div>
          </div>

          {leaderboard.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No scores recorded for this game yet. Be the first!
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {leaderboard.map((entry, i) => (
                <div key={entry.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-bold text-blue-700 dark:text-sky-300 w-5">
                      #{i + 1}
                    </span>
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {entry.userName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Grade {entry.grade}
                        {entry.section !== 'All' ? entry.section : ''} · {entry.difficulty}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {entry.score}
                  </span>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
