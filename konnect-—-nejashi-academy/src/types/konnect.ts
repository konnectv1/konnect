export type UserRole = 'student' | 'teacher' | 'admin';
export type AdminLevel = 'none' | 'moderator' | 'calendar_admin' | 'super_admin';
export type GradeLevel = '9' | '10' | '11' | '12' | 'Faculty';
export type SectionCode = 'A' | 'B' | 'C' | 'All';

export type NavSection =
  | 'dashboard'
  | 'announcements'
  | 'resources'
  | 'timetable'
  | 'community'
  | 'focus'
  | 'games'
  | 'friends'
  | 'trophy3d'
  | 'admin'
  | 'profile';

export interface UserAccount {
  uid: string;
  displayName: string;
  username: string;
  studentId: string;
  email: string;
  role: UserRole;
  adminLevel: AdminLevel;
  grade: GradeLevel;
  section: SectionCode;
  subjects: string[];
  bio: string;
  xp: number;
  focusMinutes: number;
  streakDays: number;
  mustChangePassword: boolean;
  active: boolean;
  avatarUrl?: string;
}

export type AnnouncementCategory = 'Academic' | 'General' | 'Exam' | 'Club' | 'Urgent';

export interface AnnouncementEditRecord {
  editedAt: string;
  editorName: string;
  summary: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  targetGrade: 'All' | '9' | '10' | '11' | '12';
  targetSection: SectionCode;
  urgent: boolean;
  archived: boolean;
  scheduledFor?: string;
  authorId: string;
  authorName: string;
  readCount: number;
  createdAt: string;
  editHistory: AnnouncementEditRecord[];
}

export type ResourceClassification =
  | 'Lecture Notes'
  | 'Worksheet'
  | 'Exam Prep'
  | 'Syllabus'
  | 'Lab Guide'
  | 'Video Lesson';

export interface ResourceAttachment {
  name: string;
  sizeLabel: string;
  fileType: 'PDF' | 'DOCX' | 'SLIDES' | 'TXT' | 'VIDEO';
  previewContent: string;
  videoUrl?: string;
  mimeType?: string;
}

export interface ResourceQuestion {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  pinned: boolean;
  answered: boolean;
  answerText?: string;
  createdAt: string;
}

export interface ResourceItem {
  id: string;
  title: string;
  description: string;
  subject: string;
  grade: 'All' | '9' | '10' | '11' | '12';
  section: SectionCode;
  classification: ResourceClassification;
  files: ResourceAttachment[];
  authorId: string;
  authorName: string;
  downloads: number;
  favoritedBy: string[];
  recentViewers: string[];
  comments: ResourceQuestion[];
  archived: boolean;
  createdAt: string;
}

export type AssignmentType = 'Assignment' | 'Test' | 'Homework';

export interface AssignmentItem {
  id: string;
  title: string;
  subject: string;
  type: AssignmentType;
  grade: '9' | '10' | '11' | '12';
  section: SectionCode;
  dueDate: string; // YYYY-MM-DD
  description: string;
  cancelled: boolean;
  completedBy: string[];
  authorId: string;
  authorName: string;
  createdAt: string;
}

export interface ClassScheduleSlot {
  id: string;
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri';
  period: number;
  timeRange: string;
  subject: string;
  room: string;
  teacherName: string;
  grade: '9' | '10' | '11' | '12';
  section: 'A' | 'B' | 'C';
}

export type CalendarEventScope = 'academic' | 'personal';
export type PersonalEventColor = 'blue' | 'cyan' | 'indigo' | 'emerald' | 'amber';

export interface CalendarEvent {
  id: string;
  title: string;
  eventScope: CalendarEventScope;
  category: 'Exam' | 'Holiday' | 'Assembly' | 'Study' | 'Club' | 'Personal';
  date: string; // YYYY-MM-DD
  startTime: string;
  color: PersonalEventColor;
  ownerId: string;
  gradeScope?: 'All' | '9' | '10' | '11' | '12';
  completed: boolean;
  reminderMinutes: number;
}

export type ReactionKey = 'insight' | 'helpful' | 'celebrate' | 'question' | 'bookmark';

export interface PollOption {
  id: string;
  label: string;
  voterIds: string[];
}

export interface CommunityComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  body: string;
  parentCommentId?: string;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  communityId: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  title: string;
  body: string;
  category: 'Question' | 'Discussion' | 'Study Tip' | 'Poll';
  pinned: boolean;
  edited: boolean;
  bookmarkedBy: string[];
  reactions: Record<'insight' | 'helpful' | 'celebrate' | 'question' | 'applause', string[]>;
  pollOptions?: PollOption[];
  comments: CommunityComment[];
  createdAt: string;
}

export interface CommunityChannel {
  id: string;
  name: string;
  description: string;
  type: 'auto_class' | 'club';
  grade?: '9' | '10' | '11' | '12';
  section?: 'A' | 'B' | 'C';
  memberIds: string[];
  pendingRequestIds: string[];
  moderatorIds: string[];
}

export interface FocusSession {
  id: string;
  userId: string;
  userName: string;
  taskId?: string;
  taskTitle: string;
  durationMinutes: number;
  completedAt: string;
}

export interface FocusRoom {
  id: string;
  name: string;
  topic: string;
  hostId: string;
  hostName: string;
  isPublic: boolean;
  inviteCode?: string;
  capacity: number;
  participantIds: string[];
  groupStreakMinutes: number;
  timerMinutes: number;
  isRunning: boolean;
}

export type GameId = 'fast_math' | 'sudoku' | 'logic_puzzles' | 'trivia' | 'chess';

export interface GameScore {
  id: string;
  userId: string;
  userName: string;
  grade: GradeLevel;
  section: SectionCode;
  game: GameId;
  score: number;
  xpEarned: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  createdAt: string;
}

export interface BoastItem {
  id: string;
  userId: string;
  userName: string;
  grade: GradeLevel;
  section: SectionCode;
  sourceType: 'focus' | 'game' | 'achievement';
  title: string;
  metricLabel: string;
  caption: string;
  cheeredBy: string[];
  createdAt: string;
}

export interface FriendRequest {
  id: string;
  fromUid: string;
  toUid: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  dedupeKey: string;
  title: string;
  body: string;
  type: 'announcement' | 'assignment' | 'friend' | 'focus' | 'system';
  targetSection?: NavSection;
  read: boolean;
  createdAt: string;
}

export interface ActivityLogEntry {
  id: string;
  actorName: string;
  action: string;
  target: string;
  timestamp: string;
}

export interface UIPreferences {
  theme: 'light' | 'dark';
  calendarView: 'month' | 'week' | 'day' | 'agenda';
  showWeekends: boolean;
  distractionFreeFocus: boolean;
}

export interface AcademyDatabaseMeta {
  initialized: boolean;
  termName: string;
  activeGrades: ('9' | '10' | '11' | '12')[];
  activeSections: ('A' | 'B' | 'C')[];
  subjectsCatalog: string[];
}

