import {
  hashPasswordWeb,
  randomHexWeb,
  sanitizeVideoFilename,
  signHmacTokenWeb,
  verifyHmacTokenWeb,
  verifyPasswordWeb,
  verifyRoleAccessCodeWeb,
} from '../edge/webCryptoAuth';
import type { InitializeDbInput, PersistedState, SignupInput, VideoUploadResult } from '../context/KonnectContext';
import type { ResourceItem, UserAccount } from '../types/konnect';

const IDB_NAME = 'konnect_nejashi_db_v1';
const IDB_VERSION = 1;
const KV_STORE = 'kv';
const VIDEO_STORE = 'videos';
const DB_KEY = 'academy_db';

interface StoredStaticUser extends UserAccount {
  passwordHash: string;
}

interface StaticAcademyDb extends Omit<PersistedState, 'currentUserId' | 'preferences' | 'users'> {
  users: StoredStaticUser[];
}

interface StoredVideoRecord {
  id: string;
  fileName: string;
  mimeType: string;
  sizeLabel: string;
  blob: Blob;
}

// Per-session in-memory HMAC secret & blob URL mapping (never placed in localStorage)
const STATIC_SESSION_SECRET = randomHexWeb(32);
const blobUrlToKey = new Map<string, string>();
const keyToBlobUrl = new Map<string, string>();

function openStaticIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(KV_STORE)) {
        db.createObjectStore(KV_STORE);
      }
      if (!db.objectStoreNames.contains(VIDEO_STORE)) {
        db.createObjectStore(VIDEO_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | undefined> {
  const db = await openStaticIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(storeName: string, value: unknown, key?: string): Promise<void> {
  const db = await openStaticIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = key !== undefined ? store.put(value, key) : store.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

function createEmptyStaticDb(): StaticAcademyDb {
  return {
    initialized: false,
    termName: '',
    activeGrades: ['9', '10', '11', '12'],
    activeSections: ['A', 'B', 'C'],
    subjectsCatalog: [],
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
  };
}

function sanitizeUser(u: StoredStaticUser): UserAccount {
  const { passwordHash: _ignored, ...safe } = u;
  return safe;
}

async function rehydrateResourceVideos(resources: ResourceItem[]): Promise<ResourceItem[]> {
  const next: ResourceItem[] = [];
  for (const res of resources) {
    const files = [];
    for (const f of res.files) {
      if (f.fileType === 'VIDEO' && f.videoUrl?.startsWith('idb-video:')) {
        const videoId = f.videoUrl.slice('idb-video:'.length);
        let blobUrl = keyToBlobUrl.get(videoId);
        if (!blobUrl) {
          const rec = await idbGet<StoredVideoRecord>(VIDEO_STORE, videoId).catch(() => undefined);
          if (rec?.blob) {
            blobUrl = URL.createObjectURL(rec.blob);
            keyToBlobUrl.set(videoId, blobUrl);
            blobUrlToKey.set(blobUrl, videoId);
          }
        }
        files.push({ ...f, videoUrl: blobUrl || f.videoUrl });
      } else {
        files.push(f);
      }
    }
    next.push({ ...res, files });
  }
  return next;
}

function dehydrateResourceVideos(resources: ResourceItem[]): ResourceItem[] {
  return resources.map((res) => ({
    ...res,
    files: res.files.map((f) => {
      if (f.fileType === 'VIDEO' && f.videoUrl && blobUrlToKey.has(f.videoUrl)) {
        return { ...f, videoUrl: `idb-video:${blobUrlToKey.get(f.videoUrl)}` };
      }
      return f;
    }),
  }));
}

async function loadStaticDb(): Promise<StaticAcademyDb> {
  const saved = await idbGet<Partial<StaticAcademyDb>>(KV_STORE, DB_KEY).catch(() => undefined);
  const merged: StaticAcademyDb = { ...createEmptyStaticDb(), ...(saved || {}) };
  merged.resources = await rehydrateResourceVideos(merged.resources || []);
  return merged;
}

async function saveStaticDb(db: StaticAcademyDb): Promise<void> {
  const toPersist: StaticAcademyDb = {
    ...db,
    resources: dehydrateResourceVideos(db.resources || []),
  };
  await idbPut(KV_STORE, toPersist, DB_KEY);
}

function serializeStaticDb(db: StaticAcademyDb): Partial<PersistedState> {
  return {
    ...db,
    users: db.users.map(sanitizeUser),
  };
}

export async function staticSignup(
  input: SignupInput
): Promise<{ ok: boolean; token?: string; user?: UserAccount; state?: Partial<PersistedState>; error?: string }> {
  const role = input.role === 'teacher' || input.role === 'admin' ? input.role : 'student';
  const displayName = String(input.displayName || '').trim();
  const username = String(input.username || '').trim().toLowerCase();
  const studentId = String(input.studentId || '').trim();
  const email = String(input.email || '').trim().toLowerCase() || `${username}@nejashi.edu`;
  const password = String(input.password || '');
  const accessCode = String(input.accessCode || '');

  if (!displayName || !username || !studentId) {
    return { ok: false, error: 'Full name, username, and ID are required.' };
  }
  if (password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }
  if (role === 'teacher' && !(await verifyRoleAccessCodeWeb('teacher', accessCode))) {
    return { ok: false, error: 'Invalid Teacher authorization password.' };
  }
  if (role === 'admin' && !(await verifyRoleAccessCodeWeb('admin', accessCode))) {
    return { ok: false, error: 'Invalid Admin authorization password.' };
  }

  const db = await loadStaticDb();
  const duplicate = db.users.some(
    (u) =>
      u.username.toLowerCase() === username ||
      u.studentId.toLowerCase() === studentId.toLowerCase()
  );
  if (duplicate) {
    return { ok: false, error: 'An account with that username or ID already exists.' };
  }

  const grade = (
    role === 'student' && input.grade && ['9', '10', '11', '12'].includes(input.grade)
      ? input.grade
      : 'Faculty'
  ) as UserAccount['grade'];
  const section = (
    role === 'student' && input.section && ['A', 'B', 'C'].includes(input.section)
      ? input.section
      : 'All'
  ) as UserAccount['section'];
  const adminLevel = (
    role === 'admin' &&
    input.adminLevel &&
    ['super_admin', 'calendar_admin', 'moderator'].includes(input.adminLevel)
      ? input.adminLevel
      : 'none'
  ) as UserAccount['adminLevel'];

  const newUser: StoredStaticUser = {
    uid: `usr_${Date.now()}_${randomHexWeb(3)}`,
    displayName,
    username,
    studentId,
    email,
    role,
    adminLevel,
    grade,
    section,
    subjects: input.subjects || [],
    bio:
      role === 'student'
        ? `Grade ${grade}${section} · Nejashi Academy`
        : role === 'teacher'
        ? 'Faculty · Nejashi Academy'
        : 'Administrator · Nejashi Academy',
    xp: 0,
    focusMinutes: 0,
    streakDays: 0,
    mustChangePassword: false,
    active: true,
    passwordHash: await hashPasswordWeb(password),
  };

  db.users = [newUser, ...db.users];
  await saveStaticDb(db);
  const token = await signHmacTokenWeb(newUser.uid, STATIC_SESSION_SECRET);
  return { ok: true, token, user: sanitizeUser(newUser), state: serializeStaticDb(db) };
}

export async function staticLogin(
  identifier: string,
  password: string
): Promise<{ ok: boolean; token?: string; user?: UserAccount; state?: Partial<PersistedState>; error?: string }> {
  const clean = identifier.trim().toLowerCase();
  if (!clean || !password) {
    return { ok: false, error: 'Enter your ID/username and password.' };
  }
  const db = await loadStaticDb();
  const match = db.users.find(
    (u) =>
      u.username.toLowerCase() === clean ||
      u.studentId.toLowerCase() === clean ||
      u.email.toLowerCase() === clean
  );
  if (!match || !(await verifyPasswordWeb(password, match.passwordHash))) {
    return { ok: false, error: 'Invalid credentials. Please check your ID and password.' };
  }
  if (!match.active) {
    return { ok: false, error: 'This account has been deactivated by an administrator.' };
  }
  const token = await signHmacTokenWeb(match.uid, STATIC_SESSION_SECRET);
  return { ok: true, token, user: sanitizeUser(match), state: serializeStaticDb(db) };
}

export async function staticGoogleBridge(
  uid: string,
  email: string,
  displayName: string
): Promise<{ token: string; user: UserAccount; state: Partial<PersistedState> }> {
  const db = await loadStaticDb();
  const cleanEmail = email.trim().toLowerCase();
  let existing = db.users.find((u) => u.uid === uid || u.email.toLowerCase() === cleanEmail);
  if (!existing) {
    const isInitialAdmin = cleanEmail === 'epasmosh@gmail.com';
    existing = {
      uid,
      displayName: displayName || 'Nejashi Scholar',
      username: cleanEmail.split('@')[0],
      studentId: isInitialAdmin ? 'ADM-GOOGLE' : `NA-${Math.floor(1000 + Math.random() * 9000)}`,
      email: cleanEmail,
      role: isInitialAdmin ? 'admin' : 'student',
      adminLevel: isInitialAdmin ? 'super_admin' : 'none',
      grade: isInitialAdmin ? 'Faculty' : '11',
      section: isInitialAdmin ? 'All' : 'A',
      subjects: [],
      bio: 'Verified Google Account · Nejashi Academy',
      xp: 0,
      focusMinutes: 0,
      streakDays: 0,
      mustChangePassword: false,
      active: true,
      passwordHash: await hashPasswordWeb(randomHexWeb(24)),
    };
    db.users = [existing, ...db.users];
    await saveStaticDb(db);
  }
  const token = await signHmacTokenWeb(existing.uid, STATIC_SESSION_SECRET);
  return { token, user: sanitizeUser(existing), state: serializeStaticDb(db) };
}

async function verifyStaticToken(token: string, db: StaticAcademyDb): Promise<StoredStaticUser | null> {
  const uid = await verifyHmacTokenWeb(token, STATIC_SESSION_SECRET);
  if (!uid) return null;
  const user = db.users.find((u) => u.uid === uid);
  return user && user.active ? user : null;
}

export async function staticSaveState(
  token: string,
  incoming: Omit<PersistedState, 'currentUserId' | 'preferences'>
): Promise<void> {
  const db = await loadStaticDb();
  const authUser = await verifyStaticToken(token, db);
  if (!authUser) return;
  const existingHashes = new Map(db.users.map((u) => [u.uid, u.passwordHash]));
  const mergedUsers: StoredStaticUser[] = [];
  for (const u of incoming.users) {
    if (!u || !u.uid) continue;
    const knownHash = existingHashes.get(u.uid);
    mergedUsers.push({
      ...u,
      passwordHash: knownHash || (await hashPasswordWeb(u.studentId || randomHexWeb(12))),
    });
  }
  const nextDb: StaticAcademyDb = {
    ...incoming,
    users: mergedUsers,
  };
  await saveStaticDb(nextDb);
}

export async function staticInitializeDatabase(
  token: string,
  config: InitializeDbInput
): Promise<{ ok: boolean; state?: Partial<PersistedState>; error?: string }> {
  const db = await loadStaticDb();
  const user = await verifyStaticToken(token, db);
  if (!user || user.role !== 'admin') {
    return { ok: false, error: 'Only administrators can create or configure the academy database.' };
  }

  const grades = config.grades.length > 0 ? config.grades : (['9', '10', '11', '12'] as const);
  const sections = config.sections.length > 0 ? config.sections : (['A', 'B', 'C'] as const);

  db.initialized = true;
  db.termName = config.termName || '2026–2027 Academic Year';
  db.activeGrades = [...grades];
  db.activeSections = [...sections];
  db.subjectsCatalog = config.subjects;

  if (config.createHomerooms) {
    const existingIds = new Set(db.communities.map((c) => c.id));
    const created = [];
    for (const g of grades) {
      for (const sec of sections) {
        const id = `comm_${g}${sec.toLowerCase()}`;
        if (existingIds.has(id)) continue;
        const members = db.users
          .filter(
            (u) =>
              u.role === 'admin' || u.role === 'teacher' || (u.grade === g && u.section === sec)
          )
          .map((u) => u.uid);
        created.push({
          id,
          name: `Grade ${g} — Section ${sec}`,
          description: `Official homeroom channel for Grade ${g}${sec} (${db.termName}).`,
          type: 'auto_class' as const,
          grade: g,
          section: sec,
          memberIds: members,
          pendingRequestIds: [],
          moderatorIds: [user.uid],
        });
      }
    }
    db.communities = [...created, ...db.communities];
  }

  if (config.welcomeTitle && config.welcomeTitle.trim()) {
    db.announcements = [
      {
        id: `ann_init_${Date.now()}`,
        title: config.welcomeTitle.trim(),
        body: (config.welcomeBody || 'Welcome to Nejashi Academy!').trim(),
        category: 'Academic',
        targetGrade: 'All',
        targetSection: 'All',
        urgent: false,
        archived: false,
        authorId: user.uid,
        authorName: user.displayName,
        readCount: 1,
        createdAt: new Date().toISOString(),
        editHistory: [],
      },
      ...db.announcements,
    ];
  }

  if (config.createFocusRoom) {
    db.focusRooms = [
      {
        id: `room_init_${Date.now()}`,
        name: 'Nejashi Academy Main Study Hall',
        topic: `${db.termName} Deep Focus`,
        hostId: user.uid,
        hostName: user.displayName,
        isPublic: true,
        capacity: 30,
        participantIds: [user.uid],
        groupStreakMinutes: 0,
        timerMinutes: 25,
        isRunning: false,
      },
      ...db.focusRooms,
    ];
  }

  db.activityLogs = [
    {
      id: `log_db_${Date.now()}`,
      actorName: user.displayName,
      action: 'Created Academy Database',
      target: `${db.termName} (${grades.length} grades × ${sections.length} sections)`,
      timestamp: new Date().toISOString(),
    },
    ...db.activityLogs,
  ];

  await saveStaticDb(db);
  return { ok: true, state: serializeStaticDb(db) };
}

export async function staticResetDatabase(
  token: string
): Promise<{ ok: boolean; state?: Partial<PersistedState>; error?: string }> {
  const db = await loadStaticDb();
  const user = await verifyStaticToken(token, db);
  if (!user || user.role !== 'admin') {
    return { ok: false, error: 'Only administrators can reset the academy database.' };
  }
  const resetDb: StaticAcademyDb = {
    ...createEmptyStaticDb(),
    users: db.users,
  };
  await saveStaticDb(resetDb);
  return { ok: true, state: serializeStaticDb(resetDb) };
}

export async function staticUploadVideo(token: string, file: File): Promise<VideoUploadResult> {
  const db = await loadStaticDb();
  const user = await verifyStaticToken(token, db);
  if (!user || (user.role !== 'teacher' && user.role !== 'admin')) {
    return { ok: false, error: 'Only signed-in teachers and admins can upload videos.' };
  }
  const parsed = sanitizeVideoFilename(file.name || 'lesson.mp4');
  if (!parsed) {
    return { ok: false, error: 'Supported video formats: MP4, WebM, OGG, MOV.' };
  }
  if (file.size === 0 || file.size > 30 * 1024 * 1024) {
    return { ok: false, error: 'Video must be between 1 byte and 30 MB.' };
  }

  const videoId = `vid_${Date.now()}_${randomHexWeb(4)}`;
  const sizeLabel = `${Math.max(0.1, file.size / (1024 * 1024)).toFixed(1)} MB`;
  await idbPut(VIDEO_STORE, {
    id: videoId,
    fileName: parsed.base,
    mimeType: parsed.mime,
    sizeLabel,
    blob: file,
  });

  const blobUrl = URL.createObjectURL(file);
  blobUrlToKey.set(blobUrl, videoId);
  keyToBlobUrl.set(videoId, blobUrl);

  return {
    ok: true,
    url: blobUrl,
    fileName: parsed.base,
    sizeLabel,
    mimeType: parsed.mime,
  };
}
