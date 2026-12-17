import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  addDoc,
  collection,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGooglePopup,
  signOutFirebase,
  testConnection,
} from '../lib/firebase';
import {
  staticGoogleBridge,
  staticInitializeDatabase,
  staticLogin,
  staticResetDatabase,
  staticSaveState,
  staticSignup,
  staticUploadVideo,
} from '../lib/cloudflareStaticStore';
import type {
  AcademyDatabaseMeta,
  ActivityLogEntry,
  AdminLevel,
  Announcement,
  AssignmentItem,
  BoastItem,
  CalendarEvent,
  ClassScheduleSlot,
  CommunityChannel,
  CommunityPost,
  FocusRoom,
  FocusSession,
  FriendRequest,
  GameId,
  GameScore,
  GradeLevel,
  NavSection,
  NotificationItem,
  ResourceItem,
  SectionCode,
  UIPreferences,
  UserAccount,
  UserRole,
} from '../types/konnect';
import { addNotificationDeduplicated } from '../utils/konnectLogic';

const PREFS_STORAGE_KEY = 'konnect_nejashi_prefs_v1';

export interface PersistedState extends AcademyDatabaseMeta {
  currentUserId: string | null;
  users: UserAccount[];
  announcements: Announcement[];
  resources: ResourceItem[];
  schedule: ClassScheduleSlot[];
  assignments: AssignmentItem[];
  calendarEvents: CalendarEvent[];
  communities: CommunityChannel[];
  posts: CommunityPost[];
  focusSessions: FocusSession[];
  focusRooms: FocusRoom[];
  gameScores: GameScore[];
  boasts: BoastItem[];
  friendRequests: FriendRequest[];
  notifications: NotificationItem[];
  activityLogs: ActivityLogEntry[];
  preferences: UIPreferences;
}

const DEFAULT_PREFS: UIPreferences = {
  theme: 'light',
  calendarView: 'month',
  showWeekends: true,
  distractionFreeFocus: false,
};

function loadSavedPreferences(): UIPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<UIPreferences>) };
    }
  } catch {
    // Ignore storage parse failures
  }
  return DEFAULT_PREFS;
}

function createEmptyClientState(): PersistedState {
  return {
    initialized: false,
    termName: '',
    activeGrades: ['9', '10', '11', '12'],
    activeSections: ['A', 'B', 'C'],
    subjectsCatalog: [],
    currentUserId: null,
    users: [],
    announcements: [],
    resources: [],
    schedule: [],
    assignments: [],
    calendarEvents: [],
    communities: [],
    posts: [],
    focusSessions: [],
    focusRooms: [],
    gameScores: [],
    boasts: [],
    friendRequests: [],
    notifications: [],
    activityLogs: [],
    preferences: loadSavedPreferences(),
  };
}

export interface SignupInput {
  role: UserRole;
  displayName: string;
  username: string;
  studentId: string;
  email?: string;
  password: string;
  accessCode?: string;
  grade?: GradeLevel;
  section?: SectionCode;
  adminLevel?: AdminLevel;
  subjects?: string[];
}

export interface InitializeDbInput {
  termName: string;
  grades: ('9' | '10' | '11' | '12')[];
  sections: ('A' | 'B' | 'C')[];
  subjects: string[];
  createHomerooms: boolean;
  createFocusRoom: boolean;
  welcomeTitle?: string;
  welcomeBody?: string;
}

export interface VideoUploadResult {
  ok: boolean;
  url?: string;
  fileName?: string;
  sizeLabel?: string;
  mimeType?: string;
  error?: string;
}

interface KonnectContextValue {
  state: PersistedState;
  currentUser: UserAccount | null;
  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  firebaseReady: boolean;
  firebaseConnected: boolean;
  isGoogleAuthenticated: boolean;
  signupWithRole: (input: SignupInput) => Promise<{ ok: boolean; error?: string }>;
  loginWithCredentials: (
    identifier: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  updatePreferences: (patch: Partial<UIPreferences>) => void;
  updateProfile: (
    patch: Partial<Pick<UserAccount, 'displayName' | 'bio' | 'mustChangePassword'>>
  ) => void;

  // Admin Database Builder
  initializeDatabase: (config: InitializeDbInput) => Promise<{ ok: boolean; error?: string }>;
  resetDatabase: () => Promise<{ ok: boolean; error?: string }>;

  // Announcements
  createAnnouncement: (
    input: Omit<
      Announcement,
      'id' | 'authorId' | 'authorName' | 'readCount' | 'createdAt' | 'editHistory' | 'archived'
    >
  ) => void;
  toggleArchiveAnnouncement: (id: string) => void;

  // Resources & Video Upload
  uploadVideoFile: (file: File) => Promise<VideoUploadResult>;
  createResource: (
    input: Omit<
      ResourceItem,
      | 'id'
      | 'authorId'
      | 'authorName'
      | 'downloads'
      | 'favoritedBy'
      | 'recentViewers'
      | 'comments'
      | 'archived'
      | 'createdAt'
    >
  ) => void;
  toggleFavoriteResource: (id: string) => void;
  recordResourceDownload: (id: string) => void;
  addResourceQuestion: (resourceId: string, body: string) => void;
  togglePinResourceQuestion: (resourceId: string, questionId: string) => void;
  answerResourceQuestion: (resourceId: string, questionId: string, answerText: string) => void;
  toggleArchiveResource: (id: string) => void;

  // Timetable, Calendar & Tasks
  createAssignment: (
    input: Omit<
      AssignmentItem,
      'id' | 'authorId' | 'authorName' | 'cancelled' | 'completedBy' | 'createdAt'
    >
  ) => void;
  cancelAssignment: (id: string) => void;
  toggleCompleteAssignment: (id: string) => void;
  createCalendarEvent: (input: Omit<CalendarEvent, 'id' | 'ownerId' | 'completed'>) => void;
  toggleCompleteCalendarEvent: (id: string) => void;
  deleteCalendarEvent: (id: string) => void;
  addScheduleSlot: (slot: Omit<ClassScheduleSlot, 'id'>) => void;
  deleteScheduleSlot: (id: string) => void;

  // Community
  createCommunityPost: (input: {
    communityId: string;
    title: string;
    body: string;
    category: CommunityPost['category'];
    pollOptions?: string[];
  }) => void;
  editCommunityPost: (postId: string, title: string, body: string) => void;
  deleteCommunityPost: (postId: string) => void;
  togglePinPost: (postId: string) => void;
  toggleBookmarkPost: (postId: string) => void;
  togglePostReaction: (postId: string, key: keyof CommunityPost['reactions']) => void;
  votePoll: (postId: string, optionId: string) => void;
  addCommunityComment: (postId: string, body: string, parentCommentId?: string) => void;
  createClubCommunity: (name: string, description: string) => void;
  requestJoinClub: (communityId: string) => void;
  approveClubMember: (communityId: string, userId: string) => void;

  // Focus Hub
  recordFocusSession: (taskTitle: string, durationMinutes: number, taskId?: string) => void;
  createFocusRoom: (name: string, topic: string, isPublic: boolean, capacity: number) => void;
  joinFocusRoom: (roomId: string) => void;
  leaveFocusRoom: (roomId: string) => void;

  // Games & Boasts
  recordGameScore: (game: GameId, score: number, difficulty: 'Easy' | 'Medium' | 'Hard') => void;
  createBoast: (
    sourceType: BoastItem['sourceType'],
    title: string,
    metricLabel: string,
    caption: string
  ) => void;
  toggleCheerBoast: (boastId: string) => void;

  // Friends (no messaging)
  sendFriendRequest: (toUid: string) => void;
  respondFriendRequest: (requestId: string, status: 'accepted' | 'declined') => void;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Admin Users
  createUserAccount: (input: {
    displayName: string;
    username: string;
    studentId: string;
    email: string;
    role: UserRole;
    adminLevel: AdminLevel;
    grade: GradeLevel;
    section: SectionCode;
    subjects: string[];
  }) => void;
  bulkImportCsvUsers: (csvText: string) => number;
  toggleUserActive: (uid: string) => void;
  updateUserAssignment: (
    uid: string,
    grade: GradeLevel,
    section: SectionCode,
    adminLevel: AdminLevel
  ) => void;
}

const KonnectContext = createContext<KonnectContextValue | null>(null);

export function KonnectProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(createEmptyClientState);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const skipNextSyncRef = useRef<boolean>(false);
  const backendModePromiseRef = useRef<Promise<'server' | 'static'> | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [firebaseConnected, setFirebaseConnected] = useState(false);
  const [isGoogleAuthenticated, setIsGoogleAuthenticated] = useState(false);

  const getBackendMode = useCallback((): Promise<'server' | 'static'> => {
    if (!backendModePromiseRef.current) {
      backendModePromiseRef.current = (async () => {
        try {
          const resp = await fetch('/api/health', { cache: 'no-store' });
          const contentType = resp.headers.get('content-type') || '';
          if (!resp.ok || !contentType.includes('application/json')) {
            return 'static';
          }
          const data = (await resp.json()) as { ok?: boolean; persistent?: boolean };
          return data.ok && data.persistent === true ? 'server' : 'static';
        } catch {
          return 'static';
        }
      })();
    }
    return backendModePromiseRef.current;
  }, []);

  const applyServerState = useCallback(
    (serverState: Partial<PersistedState>, uid: string, token: string) => {
      tokenRef.current = token;
      setAuthToken(token);
      skipNextSyncRef.current = true;
      setState((prev) => ({
        ...createEmptyClientState(),
        ...serverState,
        currentUserId: uid,
        preferences: prev.preferences,
      }));
    },
    []
  );

  // Persist UI preferences only (never auth tokens or DB records)
  useEffect(() => {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(state.preferences));
    } catch {
      // Ignore quota errors
    }
  }, [state.preferences]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.preferences.theme]);

  // Persist authenticated domain state changes to server API or Cloudflare static IndexedDB
  useEffect(() => {
    const token = tokenRef.current;
    if (!token || !state.currentUserId) return;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }

    const { preferences: _prefs, currentUserId: _uid, ...payload } = state;
    void (async () => {
      const mode = await getBackendMode();
      if (mode === 'static') {
        await staticSaveState(token, payload);
        return;
      }
      await fetch('/api/state', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
    })().catch((err) => {
      console.warn('Background state sync failed:', err);
    });
  }, [state, authToken, getBackendMode]);

  // Initialize Firebase connection check and Auth listener
  useEffect(() => {
    let mounted = true;
    void testConnection().then((ok) => {
      if (mounted) setFirebaseConnected(ok);
    });

    if (!auth) {
      setFirebaseReady(true);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!mounted) return;
      setFirebaseReady(true);
      if (fbUser) {
        setIsGoogleAuthenticated(true);
        try {
          const mode = await getBackendMode();
          if (mode === 'static') {
            const data = await staticGoogleBridge(
              fbUser.uid,
              fbUser.email || '',
              fbUser.displayName || 'Nejashi Scholar'
            );
            if (mounted) applyServerState(data.state, data.user.uid, data.token);
            return;
          }
          const resp = await fetch('/api/auth/google', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              uid: fbUser.uid,
              email: fbUser.email || '',
              displayName: fbUser.displayName || 'Nejashi Scholar',
            }),
          });
          if (resp.ok && mounted) {
            const data = (await resp.json()) as {
              token: string;
              user: UserAccount;
              state: Partial<PersistedState>;
            };
            applyServerState(data.state, data.user.uid, data.token);
          }
        } catch (err) {
          console.warn('Google sync failed:', err);
        }
      } else {
        setIsGoogleAuthenticated(false);
      }
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, [applyServerState, getBackendMode]);

  const currentUser = useMemo(
    () => state.users.find((u) => u.uid === state.currentUserId) ?? null,
    [state.users, state.currentUserId]
  );

  const pushLog = useCallback((actorName: string, action: string, target: string) => {
    const entry: ActivityLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      actorName,
      action,
      target,
      timestamp: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      activityLogs: [entry, ...prev.activityLogs].slice(0, 60),
    }));
  }, []);

  const signupWithRole = useCallback(
    async (input: SignupInput): Promise<{ ok: boolean; error?: string }> => {
      try {
        const mode = await getBackendMode();
        if (mode === 'static') {
          const res = await staticSignup(input);
          if (!res.ok || !res.token || !res.user || !res.state) {
            return { ok: false, error: res.error || 'Could not complete sign up.' };
          }
          applyServerState(res.state, res.user.uid, res.token);
          setActiveSection('dashboard');
          return { ok: true };
        }

        const resp = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = (await resp.json()) as {
          token?: string;
          user?: UserAccount;
          state?: Partial<PersistedState>;
          error?: string;
        };
        if (!resp.ok || !data.token || !data.user || !data.state) {
          return { ok: false, error: data.error || 'Could not complete sign up.' };
        }
        applyServerState(data.state, data.user.uid, data.token);
        setActiveSection('dashboard');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Unable to complete account creation.' };
      }
    },
    [applyServerState, getBackendMode]
  );

  const loginWithCredentials = useCallback(
    async (identifier: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      if (!identifier.trim() || !password) {
        return { ok: false, error: 'Please enter both your ID/username and password.' };
      }
      try {
        const mode = await getBackendMode();
        if (mode === 'static') {
          const res = await staticLogin(identifier, password);
          if (!res.ok || !res.token || !res.user || !res.state) {
            return { ok: false, error: res.error || 'Invalid credentials.' };
          }
          applyServerState(res.state, res.user.uid, res.token);
          setActiveSection('dashboard');
          return { ok: true };
        }

        const resp = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier, password }),
        });
        const data = (await resp.json()) as {
          token?: string;
          user?: UserAccount;
          state?: Partial<PersistedState>;
          error?: string;
        };
        if (!resp.ok || !data.token || !data.user || !data.state) {
          return { ok: false, error: data.error || 'Invalid credentials.' };
        }
        applyServerState(data.state, data.user.uid, data.token);
        setActiveSection('dashboard');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Unable to connect to authentication service.' };
      }
    },
    [applyServerState, getBackendMode]
  );

  const loginWithGoogle = useCallback(async () => {
    await signInWithGooglePopup();
  }, []);

  const logout = useCallback(async () => {
    await signOutFirebase();
    tokenRef.current = null;
    setAuthToken(null);
    skipNextSyncRef.current = true;
    setState(createEmptyClientState());
    setActiveSection('dashboard');
  }, []);

  const updatePreferences = useCallback((patch: Partial<UIPreferences>) => {
    setState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
  }, []);

  const updateProfile = useCallback(
    (patch: Partial<Pick<UserAccount, 'displayName' | 'bio' | 'mustChangePassword'>>) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.uid === currentUser.uid ? { ...u, ...patch } : u)),
      }));
    },
    [currentUser]
  );

  const initializeDatabase = useCallback(
    async (config: InitializeDbInput): Promise<{ ok: boolean; error?: string }> => {
      const token = tokenRef.current;
      if (!currentUser || currentUser.role !== 'admin' || !token) {
        return { ok: false, error: 'Administrator authentication required.' };
      }
      try {
        const mode = await getBackendMode();
        if (mode === 'static') {
          const res = await staticInitializeDatabase(token, config);
          if (!res.ok || !res.state) {
            return { ok: false, error: res.error || 'Database creation failed.' };
          }
          applyServerState(res.state, currentUser.uid, token);
          return { ok: true };
        }

        const resp = await fetch('/api/db/initialize', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(config),
        });
        const data = (await resp.json()) as {
          ok?: boolean;
          state?: Partial<PersistedState>;
          error?: string;
        };
        if (!resp.ok || !data.state) {
          return { ok: false, error: data.error || 'Database creation failed.' };
        }
        applyServerState(data.state, currentUser.uid, token);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while initializing database.' };
      }
    },
    [currentUser, applyServerState, getBackendMode]
  );

  const resetDatabase = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const token = tokenRef.current;
    if (!currentUser || currentUser.role !== 'admin' || !token) {
      return { ok: false, error: 'Administrator authentication required.' };
    }
    try {
      const mode = await getBackendMode();
      if (mode === 'static') {
        const res = await staticResetDatabase(token);
        if (!res.ok || !res.state) {
          return { ok: false, error: res.error || 'Database reset failed.' };
        }
        applyServerState(res.state, currentUser.uid, token);
        return { ok: true };
      }

      const resp = await fetch('/api/db/reset', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        state?: Partial<PersistedState>;
        error?: string;
      };
      if (!resp.ok || !data.state) {
        return { ok: false, error: data.error || 'Database reset failed.' };
      }
      applyServerState(data.state, currentUser.uid, token);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while resetting database.' };
    }
  }, [currentUser, applyServerState, getBackendMode]);

  const uploadVideoFile = useCallback(
    async (file: File): Promise<VideoUploadResult> => {
      const token = tokenRef.current;
      if (!currentUser || !token || (currentUser.role !== 'teacher' && currentUser.role !== 'admin')) {
        return { ok: false, error: 'Only signed-in teachers and admins can upload videos.' };
      }
      try {
        const mode = await getBackendMode();
        if (mode === 'static') {
          return staticUploadVideo(token, file);
        }

        const resp = await fetch('/api/videos/upload', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': file.type || 'application/octet-stream',
            'X-File-Name': file.name,
          },
          body: file,
        });
        if (resp.status === 503) {
          return staticUploadVideo(token, file);
        }
        const data = (await resp.json()) as {
          url?: string;
          fileName?: string;
          sizeLabel?: string;
          mimeType?: string;
          error?: string;
        };
        if (!resp.ok || !data.url) {
          return { ok: false, error: data.error || 'Video upload failed.' };
        }
        return {
          ok: true,
          url: data.url,
          fileName: data.fileName,
          sizeLabel: data.sizeLabel,
          mimeType: data.mimeType,
        };
      } catch {
        return { ok: false, error: 'Network error during video upload.' };
      }
    },
    [currentUser, getBackendMode]
  );

  const createAnnouncement: KonnectContextValue['createAnnouncement'] = useCallback(
    (input) => {
      if (!currentUser || !tokenRef.current) return;
      if (currentUser.role !== 'teacher' && currentUser.role !== 'admin') return;
      const id = `ann_${Date.now()}`;
      const newAnn: Announcement = {
        ...input,
        id,
        authorId: currentUser.uid,
        authorName: currentUser.displayName,
        readCount: 1,
        archived: false,
        createdAt: new Date().toISOString(),
        editHistory: [],
      };
      setState((prev) => {
        let nextNotifications = prev.notifications;
        for (const u of prev.users) {
          if (u.uid === currentUser.uid) continue;
          const matchGrade = input.targetGrade === 'All' || u.grade === input.targetGrade;
          const matchSection = input.targetSection === 'All' || u.section === input.targetSection;
          if (u.role === 'student' && matchGrade && matchSection) {
            nextNotifications = addNotificationDeduplicated(nextNotifications, {
              userId: u.uid,
              dedupeKey: id,
              title: input.urgent ? `Urgent: ${input.title}` : input.title,
              body: `${currentUser.displayName} posted a ${input.category} announcement.`,
              type: 'announcement',
              targetSection: 'announcements',
            });
          }
        }
        return {
          ...prev,
          announcements: [newAnn, ...prev.announcements],
          notifications: nextNotifications,
        };
      });
      pushLog(currentUser.displayName, 'Published Announcement', input.title);

      if (db && auth?.currentUser?.emailVerified) {
        addDoc(collection(db, 'announcements'), {
          title: input.title,
          body: input.body,
          category: input.category,
          targetGrade: input.targetGrade,
          targetSection: input.targetSection,
          urgent: input.urgent,
          archived: false,
          authorId: auth.currentUser.uid,
          authorName: currentUser.displayName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((e) => handleFirestoreError(e, OperationType.CREATE, 'announcements'));
      }
    },
    [currentUser, pushLog]
  );

  const toggleArchiveAnnouncement = useCallback(
    (id: string) => {
      if (!currentUser || !tokenRef.current) return;
      if (currentUser.role !== 'teacher' && currentUser.role !== 'admin') return;
      setState((prev) => ({
        ...prev,
        announcements: prev.announcements.map((a) =>
          a.id === id ? { ...a, archived: !a.archived } : a
        ),
      }));
    },
    [currentUser]
  );

  const createResource: KonnectContextValue['createResource'] = useCallback(
    (input) => {
      if (!currentUser || !tokenRef.current) return;
      if (currentUser.role !== 'teacher' && currentUser.role !== 'admin') return;
      const newRes: ResourceItem = {
        ...input,
        id: `res_${Date.now()}`,
        authorId: currentUser.uid,
        authorName: currentUser.displayName,
        downloads: 0,
        favoritedBy: [],
        recentViewers: [],
        comments: [],
        archived: false,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        resources: [newRes, ...prev.resources],
      }));
      pushLog(currentUser.displayName, 'Uploaded Resource', input.title);
    },
    [currentUser, pushLog]
  );

  const toggleFavoriteResource = useCallback(
    (id: string) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        resources: prev.resources.map((r) => {
          if (r.id !== id) return r;
          const exists = r.favoritedBy.includes(currentUser.uid);
          return {
            ...r,
            favoritedBy: exists
              ? r.favoritedBy.filter((uid) => uid !== currentUser.uid)
              : [...r.favoritedBy, currentUser.uid],
          };
        }),
      }));
    },
    [currentUser]
  );

  const recordResourceDownload = useCallback(
    (id: string) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        resources: prev.resources.map((r) => {
          if (r.id !== id) return r;
          const viewers = r.recentViewers.includes(currentUser.uid)
            ? r.recentViewers
            : [currentUser.uid, ...r.recentViewers];
          return { ...r, downloads: r.downloads + 1, recentViewers: viewers };
        }),
      }));
    },
    [currentUser]
  );

  const addResourceQuestion = useCallback(
    (resourceId: string, body: string) => {
      if (!currentUser || !tokenRef.current || !body.trim()) return;
      setState((prev) => ({
        ...prev,
        resources: prev.resources.map((r) => {
          if (r.id !== resourceId) return r;
          return {
            ...r,
            comments: [
              ...r.comments,
              {
                id: `rq_${Date.now()}`,
                authorId: currentUser.uid,
                authorName: currentUser.displayName,
                body: body.trim(),
                pinned: false,
                answered: false,
                createdAt: new Date().toISOString(),
              },
            ],
          };
        }),
      }));
    },
    [currentUser]
  );

  const togglePinResourceQuestion = useCallback(
    (resourceId: string, questionId: string) => {
      if (!currentUser || !tokenRef.current) return;
      if (currentUser.role !== 'teacher' && currentUser.role !== 'admin') return;
      setState((prev) => ({
        ...prev,
        resources: prev.resources.map((r) =>
          r.id !== resourceId
            ? r
            : {
                ...r,
                comments: r.comments.map((c) =>
                  c.id === questionId ? { ...c, pinned: !c.pinned } : c
                ),
              }
        ),
      }));
    },
    [currentUser]
  );

  const answerResourceQuestion = useCallback(
    (resourceId: string, questionId: string, answerText: string) => {
      if (!currentUser || !tokenRef.current) return;
      if (currentUser.role !== 'teacher' && currentUser.role !== 'admin') return;
      setState((prev) => ({
        ...prev,
        resources: prev.resources.map((r) =>
          r.id !== resourceId
            ? r
            : {
                ...r,
                comments: r.comments.map((c) =>
                  c.id === questionId ? { ...c, answered: true, answerText } : c
                ),
              }
        ),
      }));
    },
    [currentUser]
  );

  const toggleArchiveResource = useCallback(
    (id: string) => {
      if (!currentUser || !tokenRef.current) return;
      if (currentUser.role !== 'teacher' && currentUser.role !== 'admin') return;
      setState((prev) => ({
        ...prev,
        resources: prev.resources.map((r) => (r.id === id ? { ...r, archived: !r.archived } : r)),
      }));
    },
    [currentUser]
  );

  const createAssignment: KonnectContextValue['createAssignment'] = useCallback(
    (input) => {
      if (!currentUser || !tokenRef.current) return;
      if (currentUser.role !== 'teacher' && currentUser.role !== 'admin') return;
      const id = `asg_${Date.now()}`;
      const newAsg: AssignmentItem = {
        ...input,
        id,
        authorId: currentUser.uid,
        authorName: currentUser.displayName,
        cancelled: false,
        completedBy: [],
        createdAt: new Date().toISOString(),
      };
      setState((prev) => {
        let nextNotifs = prev.notifications;
        for (const u of prev.users) {
          if (
            u.role === 'student' &&
            u.grade === input.grade &&
            (input.section === 'All' || u.section === input.section)
          ) {
            nextNotifs = addNotificationDeduplicated(nextNotifs, {
              userId: u.uid,
              dedupeKey: id,
              title: `New ${input.type}: ${input.title}`,
              body: `${input.subject} · Due ${input.dueDate}`,
              type: 'assignment',
              targetSection: 'timetable',
            });
          }
        }
        return {
          ...prev,
          assignments: [newAsg, ...prev.assignments],
          notifications: nextNotifs,
        };
      });
      pushLog(currentUser.displayName, `Created ${input.type}`, input.title);
    },
    [currentUser, pushLog]
  );

  const cancelAssignment = useCallback(
    (id: string) => {
      if (!currentUser || !tokenRef.current) return;
      if (currentUser.role !== 'teacher' && currentUser.role !== 'admin') return;
      setState((prev) => ({
        ...prev,
        assignments: prev.assignments.map((a) => (a.id === id ? { ...a, cancelled: true } : a)),
      }));
      pushLog(currentUser.displayName, 'Cancelled Assignment', id);
    },
    [currentUser, pushLog]
  );

  const toggleCompleteAssignment = useCallback(
    (id: string) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        assignments: prev.assignments.map((a) => {
          if (a.id !== id) return a;
          const done = a.completedBy.includes(currentUser.uid);
          return {
            ...a,
            completedBy: done
              ? a.completedBy.filter((uid) => uid !== currentUser.uid)
              : [...a.completedBy, currentUser.uid],
          };
        }),
      }));
    },
    [currentUser]
  );

  const createCalendarEvent: KonnectContextValue['createCalendarEvent'] = useCallback(
    (input) => {
      if (!currentUser || !tokenRef.current) return;
      const newEvt: CalendarEvent = {
        ...input,
        id: `cal_${Date.now()}`,
        ownerId: currentUser.uid,
        completed: false,
      };
      setState((prev) => ({
        ...prev,
        calendarEvents: [newEvt, ...prev.calendarEvents],
      }));
    },
    [currentUser]
  );

  const toggleCompleteCalendarEvent = useCallback(
    (id: string) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        calendarEvents: prev.calendarEvents.map((e) =>
          e.id === id ? { ...e, completed: !e.completed } : e
        ),
      }));
    },
    [currentUser]
  );

  const deleteCalendarEvent = useCallback(
    (id: string) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        calendarEvents: prev.calendarEvents.filter(
          (e) => e.id !== id || (e.ownerId !== currentUser.uid && currentUser.role !== 'admin')
        ),
      }));
    },
    [currentUser]
  );

  const addScheduleSlot = useCallback(
    (slot: Omit<ClassScheduleSlot, 'id'>) => {
      if (!currentUser || !tokenRef.current || currentUser.role !== 'admin') return;
      setState((prev) => ({
        ...prev,
        schedule: [...prev.schedule, { ...slot, id: `sch_${Date.now()}` }],
      }));
    },
    [currentUser]
  );

  const deleteScheduleSlot = useCallback(
    (id: string) => {
      if (!currentUser || !tokenRef.current || currentUser.role !== 'admin') return;
      setState((prev) => ({
        ...prev,
        schedule: prev.schedule.filter((s) => s.id !== id),
      }));
    },
    [currentUser]
  );

  const createCommunityPost: KonnectContextValue['createCommunityPost'] = useCallback(
    ({ communityId, title, body, category, pollOptions }) => {
      if (!currentUser || !tokenRef.current) return;
      const newPost: CommunityPost = {
        id: `post_${Date.now()}`,
        communityId,
        authorId: currentUser.uid,
        authorName: currentUser.displayName,
        authorRole: currentUser.role,
        title: title.trim(),
        body: body.trim(),
        category,
        pinned: false,
        edited: false,
        bookmarkedBy: [],
        reactions: {
          insight: [],
          helpful: [],
          celebrate: [],
          question: [],
          applause: [],
        },
        pollOptions:
          pollOptions && pollOptions.length >= 2
            ? pollOptions.map((label, idx) => ({
                id: `opt_${idx}_${Date.now()}`,
                label,
                voterIds: [],
              }))
            : undefined,
        comments: [],
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, posts: [newPost, ...prev.posts] }));
    },
    [currentUser]
  );

  const editCommunityPost = useCallback(
    (postId: string, title: string, body: string) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        posts: prev.posts.map((p) =>
          p.id === postId && (p.authorId === currentUser.uid || currentUser.role === 'admin')
            ? { ...p, title, body, edited: true }
            : p
        ),
      }));
    },
    [currentUser]
  );

  const deleteCommunityPost = useCallback(
    (postId: string) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        posts: prev.posts.filter(
          (p) =>
            p.id !== postId ||
            (p.authorId !== currentUser.uid &&
              currentUser.role !== 'admin' &&
              currentUser.role !== 'teacher')
        ),
      }));
    },
    [currentUser]
  );

  const togglePinPost = useCallback(
    (postId: string) => {
      if (!currentUser || !tokenRef.current) return;
      if (currentUser.role !== 'admin' && currentUser.role !== 'teacher') return;
      setState((prev) => ({
        ...prev,
        posts: prev.posts.map((p) => (p.id === postId ? { ...p, pinned: !p.pinned } : p)),
      }));
    },
    [currentUser]
  );

  const toggleBookmarkPost = useCallback(
    (postId: string) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        posts: prev.posts.map((p) => {
          if (p.id !== postId) return p;
          const exists = p.bookmarkedBy.includes(currentUser.uid);
          return {
            ...p,
            bookmarkedBy: exists
              ? p.bookmarkedBy.filter((uid) => uid !== currentUser.uid)
              : [...p.bookmarkedBy, currentUser.uid],
          };
        }),
      }));
    },
    [currentUser]
  );

  const togglePostReaction = useCallback(
    (postId: string, key: keyof CommunityPost['reactions']) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        posts: prev.posts.map((p) => {
          if (p.id !== postId) return p;
          const list = p.reactions[key];
          const exists = list.includes(currentUser.uid);
          return {
            ...p,
            reactions: {
              ...p.reactions,
              [key]: exists
                ? list.filter((uid) => uid !== currentUser.uid)
                : [...list, currentUser.uid],
            },
          };
        }),
      }));
    },
    [currentUser]
  );

  const votePoll = useCallback(
    (postId: string, optionId: string) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        posts: prev.posts.map((p) => {
          if (p.id !== postId || !p.pollOptions) return p;
          return {
            ...p,
            pollOptions: p.pollOptions.map((opt) => ({
              ...opt,
              voterIds:
                opt.id === optionId
                  ? opt.voterIds.includes(currentUser.uid)
                    ? opt.voterIds
                    : [...opt.voterIds, currentUser.uid]
                  : opt.voterIds.filter((uid) => uid !== currentUser.uid),
            })),
          };
        }),
      }));
    },
    [currentUser]
  );

  const addCommunityComment = useCallback(
    (postId: string, body: string, parentCommentId?: string) => {
      if (!currentUser || !tokenRef.current || !body.trim()) return;
      setState((prev) => ({
        ...prev,
        posts: prev.posts.map((p) => {
          if (p.id !== postId) return p;
          return {
            ...p,
            comments: [
              ...p.comments,
              {
                id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                authorId: currentUser.uid,
                authorName: currentUser.displayName,
                authorRole: currentUser.role,
                body: body.trim(),
                parentCommentId,
                createdAt: new Date().toISOString(),
              },
            ],
          };
        }),
      }));
    },
    [currentUser]
  );

  const createClubCommunity = useCallback(
    (name: string, description: string) => {
      if (!currentUser || !tokenRef.current) return;
      const newComm: CommunityChannel = {
        id: `comm_club_${Date.now()}`,
        name: name.trim(),
        description: description.trim(),
        type: 'club',
        memberIds: [currentUser.uid],
        pendingRequestIds: [],
        moderatorIds: [currentUser.uid],
      };
      setState((prev) => ({ ...prev, communities: [...prev.communities, newComm] }));
    },
    [currentUser]
  );

  const requestJoinClub = useCallback(
    (communityId: string) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        communities: prev.communities.map((c) => {
          if (c.id !== communityId) return c;
          if (
            c.memberIds.includes(currentUser.uid) ||
            c.pendingRequestIds.includes(currentUser.uid)
          ) {
            return c;
          }
          return { ...c, pendingRequestIds: [...c.pendingRequestIds, currentUser.uid] };
        }),
      }));
    },
    [currentUser]
  );

  const approveClubMember = useCallback(
    (communityId: string, userId: string) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        communities: prev.communities.map((c) => {
          if (c.id !== communityId) return c;
          if (currentUser.role !== 'admin' && !c.moderatorIds.includes(currentUser.uid)) {
            return c;
          }
          return {
            ...c,
            pendingRequestIds: c.pendingRequestIds.filter((id) => id !== userId),
            memberIds: c.memberIds.includes(userId) ? c.memberIds : [...c.memberIds, userId],
          };
        }),
      }));
    },
    [currentUser]
  );

  const recordFocusSession = useCallback(
    (taskTitle: string, durationMinutes: number, taskId?: string) => {
      if (!currentUser || !tokenRef.current) return;
      const mins = Math.max(1, Math.round(durationMinutes));
      const xpEarned = mins * 3;
      const session: FocusSession = {
        id: `foc_${Date.now()}`,
        userId: currentUser.uid,
        userName: currentUser.displayName,
        taskId,
        taskTitle: taskTitle || 'Independent Study',
        durationMinutes: mins,
        completedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        focusSessions: [session, ...prev.focusSessions],
        users: prev.users.map((u) =>
          u.uid === currentUser.uid
            ? { ...u, focusMinutes: u.focusMinutes + mins, xp: u.xp + xpEarned }
            : u
        ),
      }));
    },
    [currentUser]
  );

  const createFocusRoom = useCallback(
    (name: string, topic: string, isPublic: boolean, capacity: number) => {
      if (!currentUser || !tokenRef.current) return;
      const room: FocusRoom = {
        id: `room_${Date.now()}`,
        name: name.trim(),
        topic: topic.trim() || 'Focused Revision',
        hostId: currentUser.uid,
        hostName: currentUser.displayName,
        isPublic,
        inviteCode: isPublic ? undefined : `NJ-${Math.floor(1000 + Math.random() * 9000)}`,
        capacity,
        participantIds: [currentUser.uid],
        groupStreakMinutes: 0,
        timerMinutes: 25,
        isRunning: true,
      };
      setState((prev) => ({ ...prev, focusRooms: [room, ...prev.focusRooms] }));
    },
    [currentUser]
  );

  const joinFocusRoom = useCallback(
    (roomId: string) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        focusRooms: prev.focusRooms.map((r) => {
          if (r.id !== roomId) return r;
          if (r.participantIds.includes(currentUser.uid) || r.participantIds.length >= r.capacity) {
            return r;
          }
          return { ...r, participantIds: [...r.participantIds, currentUser.uid] };
        }),
      }));
    },
    [currentUser]
  );

  const leaveFocusRoom = useCallback(
    (roomId: string) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        focusRooms: prev.focusRooms.map((r) =>
          r.id === roomId
            ? { ...r, participantIds: r.participantIds.filter((id) => id !== currentUser.uid) }
            : r
        ),
      }));
    },
    [currentUser]
  );

  const recordGameScore = useCallback(
    (game: GameId, score: number, difficulty: 'Easy' | 'Medium' | 'Hard') => {
      if (!currentUser || !tokenRef.current) return;
      const xpEarned = Math.max(20, Math.round(score / 4));
      const record: GameScore = {
        id: `gs_${Date.now()}`,
        userId: currentUser.uid,
        userName: currentUser.displayName,
        grade: currentUser.grade,
        section: currentUser.section,
        game,
        score,
        xpEarned,
        difficulty,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        gameScores: [record, ...prev.gameScores],
        users: prev.users.map((u) =>
          u.uid === currentUser.uid ? { ...u, xp: u.xp + xpEarned } : u
        ),
      }));
    },
    [currentUser]
  );

  const createBoast: KonnectContextValue['createBoast'] = useCallback(
    (sourceType, title, metricLabel, caption) => {
      if (!currentUser || !tokenRef.current) return;
      const newBoast: BoastItem = {
        id: `bst_${Date.now()}`,
        userId: currentUser.uid,
        userName: currentUser.displayName,
        grade: currentUser.grade,
        section: currentUser.section,
        sourceType,
        title,
        metricLabel,
        caption: caption.trim() || 'Shared from Konnect',
        cheeredBy: [],
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, boasts: [newBoast, ...prev.boasts] }));
    },
    [currentUser]
  );

  const toggleCheerBoast = useCallback(
    (boastId: string) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        boasts: prev.boasts.map((b) => {
          if (b.id !== boastId) return b;
          const cheered = b.cheeredBy.includes(currentUser.uid);
          return {
            ...b,
            cheeredBy: cheered
              ? b.cheeredBy.filter((uid) => uid !== currentUser.uid)
              : [...b.cheeredBy, currentUser.uid],
          };
        }),
      }));
    },
    [currentUser]
  );

  const sendFriendRequest = useCallback(
    (toUid: string) => {
      if (!currentUser || !tokenRef.current || toUid === currentUser.uid) return;
      setState((prev) => {
        const exists = prev.friendRequests.some(
          (fr) =>
            (fr.fromUid === currentUser.uid && fr.toUid === toUid) ||
            (fr.fromUid === toUid && fr.toUid === currentUser.uid)
        );
        if (exists) return prev;
        const reqId = `fr_${Date.now()}`;
        const newReq: FriendRequest = {
          id: reqId,
          fromUid: currentUser.uid,
          toUid,
          status: 'pending',
          createdAt: new Date().toISOString(),
        };
        const nextNotifs = addNotificationDeduplicated(prev.notifications, {
          userId: toUid,
          dedupeKey: reqId,
          title: 'New Friend Request',
          body: `${currentUser.displayName} sent you a friend request.`,
          type: 'friend',
          targetSection: 'friends',
        });
        return {
          ...prev,
          friendRequests: [newReq, ...prev.friendRequests],
          notifications: nextNotifs,
        };
      });
    },
    [currentUser]
  );

  const respondFriendRequest = useCallback(
    (requestId: string, status: 'accepted' | 'declined') => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        friendRequests: prev.friendRequests.map((fr) =>
          fr.id === requestId && fr.toUid === currentUser.uid ? { ...fr, status } : fr
        ),
      }));
    },
    [currentUser]
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      if (!currentUser || !tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.id === id && n.userId === currentUser.uid ? { ...n, read: true } : n
        ),
      }));
    },
    [currentUser]
  );

  const markAllNotificationsRead = useCallback(() => {
    if (!currentUser || !tokenRef.current) return;
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.userId === currentUser.uid ? { ...n, read: true } : n
      ),
    }));
  }, [currentUser]);

  const createUserAccount: KonnectContextValue['createUserAccount'] = useCallback(
    (input) => {
      if (!currentUser || !tokenRef.current || currentUser.role !== 'admin') return;
      const uid = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newUser: UserAccount = {
        uid,
        displayName: input.displayName.trim(),
        username: input.username.trim(),
        studentId: input.studentId.trim(),
        email: input.email.trim(),
        role: input.role,
        adminLevel: input.adminLevel,
        grade: input.grade,
        section: input.section,
        subjects: input.subjects,
        bio: `${
          input.role === 'student' ? `Grade ${input.grade}${input.section}` : 'Faculty'
        } · Nejashi Academy`,
        xp: 0,
        focusMinutes: 0,
        streakDays: 0,
        mustChangePassword: true,
        active: true,
      };
      setState((prev) => ({ ...prev, users: [newUser, ...prev.users] }));
      pushLog(currentUser.displayName, 'Created Account', `${newUser.displayName} (${newUser.studentId})`);
    },
    [currentUser, pushLog]
  );

  const bulkImportCsvUsers = useCallback(
    (csvText: string): number => {
      if (!currentUser || !tokenRef.current || currentUser.role !== 'admin') return 0;
      const lines = csvText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const added: UserAccount[] = [];
      for (const line of lines) {
        const parts = line.split(',').map((s) => s.trim());
        if (parts.length < 4 || parts[0].toLowerCase() === 'name') continue;
        const [displayName, studentId, gradeRaw, sectionRaw, roleRaw] = parts;
        const grade = (
          ['9', '10', '11', '12', 'Faculty'].includes(gradeRaw) ? gradeRaw : '10'
        ) as GradeLevel;
        const section = (
          ['A', 'B', 'C', 'All'].includes(sectionRaw) ? sectionRaw : 'A'
        ) as SectionCode;
        const role = (
          ['student', 'teacher', 'admin'].includes(roleRaw || '') ? roleRaw : 'student'
        ) as UserRole;
        added.push({
          uid: `csv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          displayName,
          username: studentId.toLowerCase().replace(/[^a-z0-9]/g, '.'),
          studentId,
          email: `${studentId.toLowerCase()}@nejashi.edu`,
          role,
          adminLevel: 'none',
          grade,
          section,
          subjects: ['Core Curriculum'],
          bio: `Imported account · Grade ${grade}${section}`,
          xp: 0,
          focusMinutes: 0,
          streakDays: 0,
          mustChangePassword: true,
          active: true,
        });
      }
      if (added.length > 0) {
        setState((prev) => ({ ...prev, users: [...added, ...prev.users] }));
        pushLog(currentUser.displayName, 'Bulk CSV Import', `${added.length} accounts created`);
      }
      return added.length;
    },
    [currentUser, pushLog]
  );

  const toggleUserActive = useCallback(
    (uid: string) => {
      if (!currentUser || !tokenRef.current || currentUser.role !== 'admin') return;
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.uid === uid ? { ...u, active: !u.active } : u)),
      }));
      pushLog(currentUser.displayName, 'Toggled Account Status', uid);
    },
    [currentUser, pushLog]
  );

  const updateUserAssignment = useCallback(
    (uid: string, grade: GradeLevel, section: SectionCode, adminLevel: AdminLevel) => {
      if (!currentUser || !tokenRef.current || currentUser.role !== 'admin') return;
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.uid === uid ? { ...u, grade, section, adminLevel } : u
        ),
      }));
      pushLog(currentUser.displayName, 'Updated Grade/Section Assignment', uid);
    },
    [currentUser, pushLog]
  );

  const value: KonnectContextValue = {
    state,
    currentUser,
    activeSection,
    setActiveSection,
    firebaseReady,
    firebaseConnected,
    isGoogleAuthenticated,
    signupWithRole,
    loginWithCredentials,
    loginWithGoogle,
    logout,
    updatePreferences,
    updateProfile,
    initializeDatabase,
    resetDatabase,
    createAnnouncement,
    toggleArchiveAnnouncement,
    uploadVideoFile,
    createResource,
    toggleFavoriteResource,
    recordResourceDownload,
    addResourceQuestion,
    togglePinResourceQuestion,
    answerResourceQuestion,
    toggleArchiveResource,
    createAssignment,
    cancelAssignment,
    toggleCompleteAssignment,
    createCalendarEvent,
    toggleCompleteCalendarEvent,
    deleteCalendarEvent,
    addScheduleSlot,
    deleteScheduleSlot,
    createCommunityPost,
    editCommunityPost,
    deleteCommunityPost,
    togglePinPost,
    toggleBookmarkPost,
    togglePostReaction,
    votePoll,
    addCommunityComment,
    createClubCommunity,
    requestJoinClub,
    approveClubMember,
    recordFocusSession,
    createFocusRoom,
    joinFocusRoom,
    leaveFocusRoom,
    recordGameScore,
    createBoast,
    toggleCheerBoast,
    sendFriendRequest,
    respondFriendRequest,
    markNotificationRead,
    markAllNotificationsRead,
    createUserAccount,
    bulkImportCsvUsers,
    toggleUserActive,
    updateUserAssignment,
  };

  return <KonnectContext.Provider value={value}>{children}</KonnectContext.Provider>;
}

export function useKonnect(): KonnectContextValue {
  const ctx = useContext(KonnectContext);
  if (!ctx) {
    throw new Error('useKonnect must be used inside KonnectProvider');
  }
  return ctx;
}
