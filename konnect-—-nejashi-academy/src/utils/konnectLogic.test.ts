import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addNotificationDeduplicated,
  applyChessMove,
  canEditAcademicCalendar,
  canManageUsers,
  canPublishAnnouncement,
  createInitialChessBoard,
  generateMathQuestion,
  generateSudokuPuzzle,
  getAllLegalMovesForColor,
  getLegalChessMoves,
  getScheduleWeekday,
  getTodayScheduleForUser,
  getVisibleAssignments,
  getVisibleScheduleSlots,
  isAudienceMatch,
  isSafeMediaUrl,
  isSudokuSolved,
  isSudokuValidMove,
  pickBotChessMove,
  scoreMathAnswer,
} from './konnectLogic';
import type {
  AssignmentItem,
  ClassScheduleSlot,
  NotificationItem,
  UserAccount,
} from '../types/konnect';

const studentUser: UserAccount = {
  uid: 'stu_1',
  displayName: 'Yusuf Ali',
  username: 'yusuf.11a',
  studentId: 'NA-1104',
  email: 'yusuf@nejashi.edu',
  role: 'student',
  adminLevel: 'none',
  grade: '11',
  section: 'A',
  subjects: ['Mathematics', 'Physics'],
  bio: '',
  xp: 1200,
  focusMinutes: 140,
  streakDays: 5,
  mustChangePassword: false,
  active: true,
};

const teacherUser: UserAccount = {
  ...studentUser,
  uid: 'tch_1',
  role: 'teacher',
  grade: 'Faculty',
  section: 'All',
};

const calendarAdminUser: UserAccount = {
  ...studentUser,
  uid: 'adm_cal',
  role: 'admin',
  adminLevel: 'calendar_admin',
  grade: 'Faculty',
  section: 'All',
};

const superAdminUser: UserAccount = {
  ...calendarAdminUser,
  uid: 'adm_super',
  adminLevel: 'super_admin',
};

test('RBAC permission gates enforce role and adminLevel hierarchy', () => {
  assert.equal(canPublishAnnouncement(studentUser), false);
  assert.equal(canPublishAnnouncement(teacherUser), true);
  assert.equal(canEditAcademicCalendar(teacherUser), false);
  assert.equal(canEditAcademicCalendar(calendarAdminUser), true);
  assert.equal(canManageUsers(calendarAdminUser), false);
  assert.equal(canManageUsers(superAdminUser), true);
});

test('Audience matching scopes Grade/Section strictly for students', () => {
  assert.equal(isAudienceMatch(studentUser, '11', 'A'), true);
  assert.equal(isAudienceMatch(studentUser, '11', 'All'), true);
  assert.equal(isAudienceMatch(studentUser, '11', 'B'), false);
  assert.equal(isAudienceMatch(studentUser, '12', 'A'), false);
  assert.equal(isAudienceMatch(teacherUser, '12', 'C'), true);
});

test('Cancelled assignments disappear from student task lists', () => {
  const items: AssignmentItem[] = [
    {
      id: 'a1',
      title: 'Calculus Lab',
      subject: 'Math',
      type: 'Assignment',
      grade: '11',
      section: 'A',
      dueDate: '2026-12-18',
      description: '',
      cancelled: false,
      completedBy: [],
      authorId: 'tch_1',
      authorName: 'Mr. Tariq',
      createdAt: '2026-12-10T08:00:00Z',
    },
    {
      id: 'a2',
      title: 'Cancelled Quiz',
      subject: 'Math',
      type: 'Test',
      grade: '11',
      section: 'A',
      dueDate: '2026-12-17',
      description: '',
      cancelled: true,
      completedBy: [],
      authorId: 'tch_1',
      authorName: 'Mr. Tariq',
      createdAt: '2026-12-10T08:00:00Z',
    },
  ];
  const visible = getVisibleAssignments(items, studentUser);
  assert.equal(visible.length, 1);
  assert.equal(visible[0].id, 'a1');
});

test('Notification deduplication prevents duplicate entries per user and key', () => {
  const initial: NotificationItem[] = [];
  const afterFirst = addNotificationDeduplicated(initial, {
    userId: 'stu_1',
    dedupeKey: 'ann_101',
    title: 'Midterm Schedule Released',
    body: 'Check Grade 11 dates.',
    type: 'announcement',
  });
  assert.equal(afterFirst.length, 1);

  const afterDuplicate = addNotificationDeduplicated(afterFirst, {
    userId: 'stu_1',
    dedupeKey: 'ann_101',
    title: 'Midterm Schedule Released',
    body: 'Duplicate payload',
    type: 'announcement',
  });
  assert.equal(afterDuplicate.length, 1);
});

test('Fast Math generator and streak multiplier scoring work accurately', () => {
  const q = generateMathQuestion('Medium', () => 0.4);
  assert.equal(q.options.includes(q.answer), true);
  assert.equal(q.options.length, 4);

  const correct = scoreMathAnswer(true, 6, 'Hard');
  assert.equal(correct.nextStreak, 7);
  assert.equal(correct.points, 50);

  const maxMultiplier = scoreMathAnswer(true, 12, 'Hard');
  assert.equal(maxMultiplier.points, 75);

  const wrong = scoreMathAnswer(false, 6, 'Hard');
  assert.equal(wrong.nextStreak, 0);
  assert.equal(wrong.points, 0);
});

test('Sudoku generator produces valid board and detects solved state', () => {
  const { puzzle, solution } = generateSudokuPuzzle('Easy');
  assert.equal(isSudokuSolved(puzzle), false);
  assert.equal(isSudokuSolved(solution), true);
  assert.equal(isSudokuValidMove(solution, 0, 0, solution[0][0]), true);
});

test('Chess engine generates legal opening moves and bot responds legally', () => {
  let board = createInitialChessBoard();
  const pawnMoves = getLegalChessMoves(board, 6, 4); // e2 pawn
  assert.equal(pawnMoves.length, 2);

  board = applyChessMove(board, { from: { r: 6, c: 4 }, to: { r: 4, c: 4 } });
  const blackMoves = getAllLegalMovesForColor(board, 'b');
  assert.equal(blackMoves.length, 20);

  const botMove = pickBotChessMove(board, 'b');
  assert.ok(botMove !== null);
});

test('Safe media URL validator permits uploaded API videos and HTTPS, blocking unsafe schemes', () => {
  assert.equal(isSafeMediaUrl('/api/videos/1700_lesson.mp4'), true);
  assert.equal(isSafeMediaUrl('https://cdn.nejashi.edu/physics-lab.webm'), true);
  assert.equal(isSafeMediaUrl('blob:https://example.com/1234-5678'), true);
  assert.equal(isSafeMediaUrl('javascript:alert(1)'), false);
  assert.equal(isSafeMediaUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeMediaUrl('/api/videos/../secret.json'), false);
});

test('Class schedule filters strictly by grade and section across Grades 9-12', () => {
  const slots: ClassScheduleSlot[] = [
    {
      id: 's1',
      day: 'Mon',
      period: 2,
      timeRange: '09:00 – 09:50',
      subject: 'Biology',
      room: 'Lab 1',
      teacherName: 'Ms. Hana',
      grade: '9',
      section: 'B',
    },
    {
      id: 's2',
      day: 'Mon',
      period: 1,
      timeRange: '08:00 – 08:50',
      subject: 'Algebra I',
      room: 'Rm 102',
      teacherName: 'Mr. Dawit',
      grade: '9',
      section: 'B',
    },
    {
      id: 's3',
      day: 'Mon',
      period: 1,
      timeRange: '08:00 – 08:50',
      subject: 'Calculus',
      room: 'Rm 206',
      teacherName: 'Mr. Tariq',
      grade: '11',
      section: 'A',
    },
  ];

  const grade9B = getVisibleScheduleSlots(slots, '9', 'B', 'Mon');
  assert.equal(grade9B.length, 2);
  assert.deepEqual(
    grade9B.map((s) => s.subject),
    ['Algebra I', 'Biology']
  );

  const grade9BStudent: UserAccount = {
    ...studentUser,
    uid: 'stu_9b',
    grade: '9',
    section: 'B',
  };
  const studentToday = getTodayScheduleForUser(slots, grade9BStudent, 'Mon');
  assert.equal(studentToday.length, 2);
  assert.equal(studentToday.every((s) => s.grade === '9' && s.section === 'B'), true);

  const teacherToday = getTodayScheduleForUser(slots, teacherUser, 'Mon');
  assert.equal(teacherToday.length, 3);

  assert.equal(getScheduleWeekday(new Date('2026-12-16T10:00:00Z')), 'Wed');
  assert.equal(getScheduleWeekday(new Date('2026-12-19T10:00:00Z')), 'Mon');
});
