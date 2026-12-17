import type {
  Announcement,
  AssignmentItem,
  ClassScheduleSlot,
  NotificationItem,
  UserAccount,
} from '../types/konnect';

// --- Permission & Role Guards (enforced in UI & mirrored in Firestore Rules) ---

export function canPublishAnnouncement(user: UserAccount): boolean {
  return user.active && (user.role === 'teacher' || user.role === 'admin');
}

export function canEditAcademicCalendar(user: UserAccount): boolean {
  if (!user.active) return false;
  return (
    user.role === 'admin' &&
    (user.adminLevel === 'super_admin' || user.adminLevel === 'calendar_admin')
  );
}

export function canManageUsers(user: UserAccount): boolean {
  return user.active && user.role === 'admin' && user.adminLevel === 'super_admin';
}

export function canModerateCommunity(user: UserAccount): boolean {
  return (
    user.active &&
    (user.role === 'admin' || user.role === 'teacher')
  );
}

export function isAudienceMatch(
  user: Pick<UserAccount, 'role' | 'grade' | 'section'>,
  targetGrade: 'All' | '9' | '10' | '11' | '12',
  targetSection: 'A' | 'B' | 'C' | 'All'
): boolean {
  if (user.role === 'admin' || user.role === 'teacher') return true;
  const gradeOk = targetGrade === 'All' || targetGrade === user.grade;
  const sectionOk = targetSection === 'All' || targetSection === user.section;
  return gradeOk && sectionOk;
}

export function getVisibleAnnouncements(
  announcements: Announcement[],
  user: UserAccount,
  includeArchived = false
): Announcement[] {
  return announcements.filter((a) => {
    if (!includeArchived && a.archived) return false;
    return isAudienceMatch(user, a.targetGrade, a.targetSection);
  });
}

export function getVisibleAssignments(
  assignments: AssignmentItem[],
  user: UserAccount
): AssignmentItem[] {
  return assignments
    .filter((item) => {
      if (item.cancelled) return false;
      if (user.role === 'admin' || user.role === 'teacher') return true;
      return isAudienceMatch(user, item.grade, item.section);
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export type ScheduleWeekday = ClassScheduleSlot['day'];

const WEEKDAY_MAP: Record<number, ScheduleWeekday> = {
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
};

export function getScheduleWeekday(date: Date = new Date()): ScheduleWeekday {
  return WEEKDAY_MAP[date.getDay()] ?? 'Mon';
}

export function getVisibleScheduleSlots(
  schedule: ClassScheduleSlot[],
  grade: '9' | '10' | '11' | '12',
  section: 'A' | 'B' | 'C',
  day?: ScheduleWeekday
): ClassScheduleSlot[] {
  return schedule
    .filter(
      (slot) =>
        slot.grade === grade &&
        slot.section === section &&
        (!day || slot.day === day)
    )
    .sort((a, b) => a.period - b.period);
}

export function getTodayScheduleForUser(
  schedule: ClassScheduleSlot[],
  user: Pick<UserAccount, 'role' | 'grade' | 'section'>,
  day: ScheduleWeekday = getScheduleWeekday()
): ClassScheduleSlot[] {
  return schedule
    .filter((slot) => {
      if (slot.day !== day) return false;
      if (user.role === 'student') {
        return slot.grade === user.grade && slot.section === user.section;
      }
      return true;
    })
    .sort((a, b) => a.period - b.period);
}

// --- Central Notification System with Duplicate Prevention ---

export function addNotificationDeduplicated(
  existing: NotificationItem[],
  incoming: Omit<NotificationItem, 'id' | 'read' | 'createdAt'>
): NotificationItem[] {
  const alreadyExists = existing.some(
    (n) => n.userId === incoming.userId && n.dedupeKey === incoming.dedupeKey
  );
  if (alreadyExists) return existing;
  const created: NotificationItem = {
    ...incoming,
    id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    read: false,
    createdAt: new Date().toISOString(),
  };
  return [created, ...existing];
}

// --- Safe Media URL Validation ---

export function isSafeMediaUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/^\/api\/videos\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return true;
  }
  if (trimmed.startsWith('blob:')) {
    return trimmed.startsWith('blob:http://') || trimmed.startsWith('blob:https://');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

// --- Gamification & Achievements ---

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  tier: 'Bronze' | 'Silver' | 'Gold' | 'Sapphire';
  unlocked: boolean;
}

export function getAchievementBadges(user: UserAccount): AchievementBadge[] {
  return [
    {
      id: 'ach_focus_60',
      title: 'Deep Focus Scholar',
      description: 'Complete 60+ minutes of focused study.',
      tier: 'Bronze',
      unlocked: user.focusMinutes >= 60,
    },
    {
      id: 'ach_focus_300',
      title: 'Iron Concentration',
      description: 'Log 300+ total minutes in Focus Hub.',
      tier: 'Silver',
      unlocked: user.focusMinutes >= 300,
    },
    {
      id: 'ach_streak_7',
      title: 'Seven-Day Rhythm',
      description: 'Maintain a 7-day academic & focus streak.',
      tier: 'Gold',
      unlocked: user.streakDays >= 7,
    },
    {
      id: 'ach_xp_1500',
      title: 'Nejashi Honor Roll',
      description: 'Earn 1,500+ XP across games and focus sessions.',
      tier: 'Sapphire',
      unlocked: user.xp >= 1500,
    },
  ];
}

// --- Fast Math Generator & Scoring ---

export interface MathQuestion {
  prompt: string;
  answer: number;
  options: number[];
}

export function generateMathQuestion(
  difficulty: 'Easy' | 'Medium' | 'Hard',
  rng: () => number = Math.random
): MathQuestion {
  const ops = difficulty === 'Easy' ? ['+', '-'] : ['+', '-', '×'];
  const op = ops[Math.floor(rng() * ops.length)];
  const maxVal = difficulty === 'Easy' ? 20 : difficulty === 'Medium' ? 45 : 95;
  let a = Math.floor(rng() * maxVal) + 3;
  let b = Math.floor(rng() * (op === '×' ? 12 : maxVal)) + 2;
  if (op === '-' && b > a) [a, b] = [b, a];

  const answer = op === '+' ? a + b : op === '-' ? a - b : a * b;
  const distractorSet = new Set<number>([answer]);
  let attempts = 0;
  while (distractorSet.size < 4 && attempts < 24) {
    attempts++;
    const delta = Math.floor(rng() * 11) - 5;
    const candidate = answer + (delta === 0 ? attempts : delta);
    if (candidate >= 0 && !distractorSet.has(candidate)) {
      distractorSet.add(candidate);
    } else {
      const fallback = answer + attempts;
      if (fallback >= 0) distractorSet.add(fallback);
    }
  }
  const options = Array.from(distractorSet).sort((x, y) => x - y);
  return { prompt: `${a} ${op} ${b}`, answer, options };
}

export function scoreMathAnswer(
  isCorrect: boolean,
  streak: number,
  difficulty: 'Easy' | 'Medium' | 'Hard'
): { points: number; nextStreak: number } {
  if (!isCorrect) return { points: 0, nextStreak: 0 };
  const base = difficulty === 'Easy' ? 10 : difficulty === 'Medium' ? 15 : 25;
  const multiplier = Math.min(3, 1 + Math.floor(streak / 3) * 0.5);
  return {
    points: Math.round(base * multiplier),
    nextStreak: streak + 1,
  };
}

// --- Sudoku 9x9 Logic ---

const BASE_SUDOKU_SOLVED: number[][] = [
  [5, 3, 4, 6, 7, 8, 9, 1, 2],
  [6, 7, 2, 1, 9, 5, 3, 4, 8],
  [1, 9, 8, 3, 4, 2, 5, 6, 7],
  [8, 5, 9, 7, 6, 1, 4, 2, 3],
  [4, 2, 6, 8, 5, 3, 7, 9, 1],
  [7, 1, 3, 9, 2, 4, 8, 5, 6],
  [9, 6, 1, 5, 3, 7, 2, 8, 4],
  [2, 8, 7, 4, 1, 9, 6, 3, 5],
  [3, 4, 5, 2, 8, 6, 1, 7, 9],
];

export function generateSudokuPuzzle(difficulty: 'Easy' | 'Medium' | 'Hard'): {
  puzzle: number[][];
  solution: number[][];
} {
  const removals = difficulty === 'Easy' ? 28 : difficulty === 'Medium' ? 38 : 46;
  const solution = BASE_SUDOKU_SOLVED.map((row) => [...row]);
  const puzzle = solution.map((row) => [...row]);
  // Deterministic pattern spread across boxes so puzzles are reliably solvable
  let removed = 0;
  for (let i = 0; i < 81 && removed < removals; i++) {
    const r = Math.floor((i * 7 + 3) % 9);
    const c = Math.floor((i * 5 + 2) % 9);
    if (puzzle[r][c] !== 0) {
      puzzle[r][c] = 0;
      removed++;
    }
  }
  return { puzzle, solution };
}

export function isSudokuValidMove(
  board: number[][],
  row: number,
  col: number,
  val: number
): boolean {
  if (val === 0) return true;
  for (let i = 0; i < 9; i++) {
    if (i !== col && board[row][i] === val) return false;
    if (i !== row && board[i][col] === val) return false;
  }
  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;
  for (let r = boxRow; r < boxRow + 3; r++) {
    for (let c = boxCol; c < boxCol + 3; c++) {
      if ((r !== row || c !== col) && board[r][c] === val) return false;
    }
  }
  return true;
}

export function isSudokuSolved(board: number[][]): boolean {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const v = board[r][c];
      if (v < 1 || v > 9 || !isSudokuValidMove(board, r, c, v)) {
        return false;
      }
    }
  }
  return true;
}

// --- Single-Player Chess Engine (Full Legal Moves + Material Bot) ---

export type ChessColor = 'w' | 'b';
export type ChessPieceType = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K';
export interface ChessPiece {
  color: ChessColor;
  type: ChessPieceType;
}
export type ChessBoard = (ChessPiece | null)[][];
export interface ChessCoord {
  r: number;
  c: number;
}
export interface ChessMove {
  from: ChessCoord;
  to: ChessCoord;
  captured?: ChessPiece | null;
}

const PIECE_VALUE: Record<ChessPieceType, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000,
};

export function createInitialChessBoard(): ChessBoard {
  const backRank: ChessPieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const board: ChessBoard = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: backRank[c] };
    board[1][c] = { color: 'b', type: 'P' };
    board[6][c] = { color: 'w', type: 'P' };
    board[7][c] = { color: 'w', type: backRank[c] };
  }
  return board;
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function getPseudoMovesForSquare(board: ChessBoard, r: number, c: number): ChessCoord[] {
  const piece = board[r][c];
  if (!piece) return [];
  const moves: ChessCoord[] = [];
  const enemy: ChessColor = piece.color === 'w' ? 'b' : 'w';

  if (piece.type === 'P') {
    const dir = piece.color === 'w' ? -1 : 1;
    const startRow = piece.color === 'w' ? 6 : 1;
    if (inBounds(r + dir, c) && !board[r + dir][c]) {
      moves.push({ r: r + dir, c });
      if (r === startRow && !board[r + 2 * dir][c]) {
        moves.push({ r: r + 2 * dir, c });
      }
    }
    for (const dc of [-1, 1]) {
      const nr = r + dir;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc]?.color === enemy) {
        moves.push({ r: nr, c: nc });
      }
    }
    return moves;
  }

  if (piece.type === 'N') {
    const jumps = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of jumps) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc]?.color !== piece.color) {
        moves.push({ r: nr, c: nc });
      }
    }
    return moves;
  }

  if (piece.type === 'K') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && board[nr][nc]?.color !== piece.color) {
          moves.push({ r: nr, c: nc });
        }
      }
    }
    return moves;
  }

  const dirs: number[][] = [];
  if (piece.type === 'B' || piece.type === 'Q') {
    dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  }
  if (piece.type === 'R' || piece.type === 'Q') {
    dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
  }

  for (const [dr, dc] of dirs) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const target = board[nr][nc];
      if (!target) {
        moves.push({ r: nr, c: nc });
      } else {
        if (target.color === enemy) moves.push({ r: nr, c: nc });
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  return moves;
}

export function applyChessMove(board: ChessBoard, move: ChessMove): ChessBoard {
  const next = board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
  const moving = next[move.from.r][move.from.c];
  if (!moving) return next;
  next[move.from.r][move.from.c] = null;
  // Auto-promote pawns reaching the final rank
  if (moving.type === 'P' && (move.to.r === 0 || move.to.r === 7)) {
    moving.type = 'Q';
  }
  next[move.to.r][move.to.c] = moving;
  return next;
}

export function isKingInCheck(board: ChessBoard, color: ChessColor): boolean {
  let kingPos: ChessCoord | null = null;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.color === color && board[r][c]?.type === 'K') {
        kingPos = { r, c };
        break;
      }
    }
  }
  if (!kingPos) return true;
  const enemy: ChessColor = color === 'w' ? 'b' : 'w';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.color === enemy) {
        const attacks = getPseudoMovesForSquare(board, r, c);
        if (attacks.some((m) => m.r === kingPos!.r && m.c === kingPos!.c)) {
          return true;
        }
      }
    }
  }
  return false;
}

export function getLegalChessMoves(
  board: ChessBoard,
  r: number,
  c: number
): ChessCoord[] {
  const piece = board[r][c];
  if (!piece) return [];
  const pseudo = getPseudoMovesForSquare(board, r, c);
  return pseudo.filter((to) => {
    const nextBoard = applyChessMove(board, { from: { r, c }, to });
    return !isKingInCheck(nextBoard, piece.color);
  });
}

export function getAllLegalMovesForColor(
  board: ChessBoard,
  color: ChessColor
): ChessMove[] {
  const all: ChessMove[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.color === color) {
        const legal = getLegalChessMoves(board, r, c);
        for (const to of legal) {
          all.push({ from: { r, c }, to, captured: board[to.r][to.c] });
        }
      }
    }
  }
  return all;
}

export function pickBotChessMove(
  board: ChessBoard,
  botColor: ChessColor = 'b'
): ChessMove | null {
  const moves = getAllLegalMovesForColor(board, botColor);
  if (moves.length === 0) return null;

  let bestScore = -Infinity;
  let bestMoves: ChessMove[] = [];

  for (const move of moves) {
    let score = 0;
    if (move.captured) {
      score += PIECE_VALUE[move.captured.type];
    }
    const nextBoard = applyChessMove(board, move);
    const opponent: ChessColor = botColor === 'w' ? 'b' : 'w';
    if (isKingInCheck(nextBoard, opponent)) score += 65;
    // Slight center control bonus
    const centerDist = Math.abs(3.5 - move.to.r) + Math.abs(3.5 - move.to.c);
    score += (7 - centerDist) * 4;

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}
