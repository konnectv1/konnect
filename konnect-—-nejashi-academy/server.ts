import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, '.konnect-data');
const VIDEOS_DIR = path.resolve(DATA_DIR, 'videos');
const DB_FILE = path.resolve(DATA_DIR, 'academy-db.json');

fs.mkdirSync(VIDEOS_DIR, { recursive: true });

// Salted scrypt digests for default preview passcodes when env vars are unset
const DEFAULT_TEACHER_CODE_DIGEST =
  'bd8f5c659302386de877ae2958fbdb7f:f709df00876bf90cc3f962fd46e72867327021fe2d9198fe81c5f01d2d7508142318999ec754c3d849f3d571b15f6603ae07b3181792650e35c6956292d62a5b';
const DEFAULT_ADMIN_CODE_DIGEST =
  'fe92b6827c083414d23c8158d642087e:246d1a5b104dfd1ece1401339a1ce958c0d4784a1e56285a320c2c652b8d07ef0d46b750a5539ec81e5d5198afa7cc43345dd6b9e3089ace0e0f2ff2c7a3c269';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredUser {
  uid: string;
  displayName: string;
  username: string;
  studentId: string;
  email: string;
  role: 'student' | 'teacher' | 'admin';
  adminLevel: 'none' | 'moderator' | 'calendar_admin' | 'super_admin';
  grade: '9' | '10' | '11' | '12' | 'Faculty';
  section: 'A' | 'B' | 'C' | 'All';
  subjects: string[];
  bio: string;
  xp: number;
  focusMinutes: number;
  streakDays: number;
  mustChangePassword: boolean;
  active: boolean;
  avatarUrl?: string;
  passwordHash: string;
}

interface AcademyDb {
  initialized: boolean;
  termName: string;
  activeGrades: ('9' | '10' | '11' | '12')[];
  activeSections: ('A' | 'B' | 'C')[];
  subjectsCatalog: string[];
  users: StoredUser[];
  announcements: unknown[];
  resources: unknown[];
  schedule: unknown[];
  assignments: unknown[];
  calendarEvents: unknown[];
  communities: unknown[];
  posts: unknown[];
  focusSessions: unknown[];
  focusRooms: unknown[];
  gameScores: unknown[];
  boasts: unknown[];
  friendRequests: unknown[];
  notifications: unknown[];
  activityLogs: unknown[];
}

function createEmptyDb(): AcademyDb {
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

function loadDb(): AcademyDb {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      return { ...createEmptyDb(), ...(JSON.parse(raw) as Partial<AcademyDb>) };
    }
  } catch (err) {
    console.warn('Failed to load persisted DB, starting empty:', err);
  }
  return createEmptyDb();
}

let dbState: AcademyDb = loadDb();

function saveDb() {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(dbState, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to save DB:', err);
  }
}

function hashPassword(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const dk = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${dk}`;
}

function verifyScryptDigest(candidate: string, digest: string): boolean {
  const parts = digest.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const candidateBuf = crypto.scryptSync(candidate, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (candidateBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, expectedBuf);
}

function verifyRoleAccessCode(role: 'teacher' | 'admin', code: string): boolean {
  const envVal =
    role === 'teacher' ? process.env.TEACHER_SIGNUP_CODE : process.env.ADMIN_SIGNUP_CODE;
  if (envVal && envVal.trim().length > 0) {
    const a = Buffer.from(code);
    const b = Buffer.from(envVal.trim());
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const digest = role === 'teacher' ? DEFAULT_TEACHER_CODE_DIGEST : DEFAULT_ADMIN_CODE_DIGEST;
  return verifyScryptDigest(code, digest);
}

function signSessionToken(uid: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid, iat: Date.now(), exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid: string;
      exp: number;
    };
    if (Date.now() > parsed.exp) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

function sanitizeUser(u: StoredUser): Omit<StoredUser, 'passwordHash'> {
  const { passwordHash: _ignored, ...safe } = u;
  return safe;
}

function serializeDbForClient() {
  return {
    ...dbState,
    users: dbState.users.map(sanitizeUser),
  };
}

interface AuthedRequest extends Request {
  authUser?: StoredUser;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign up or sign in.' });
    return;
  }
  const token = header.slice(7).trim();
  const uid = verifySessionToken(token);
  if (!uid) {
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
    return;
  }
  const user = dbState.users.find((u) => u.uid === uid);
  if (!user || !user.active) {
    res.status(401).json({ error: 'Account not found or deactivated.' });
    return;
  }
  req.authUser = user;
  next();
}

const MIME_BY_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ogg': 'video/ogg',
  '.ogv': 'video/ogg',
  '.mov': 'video/quicktime',
};

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      backend: 'node',
      persistent: true,
      initialized: dbState.initialized,
      userCount: dbState.users.length,
    });
  });

  // Video binary upload endpoint (must precede express.json)
  app.post(
    '/api/videos/upload',
    requireAuth,
    express.raw({
      type: ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime', 'application/octet-stream'],
      limit: '30mb',
    }),
    (req: AuthedRequest, res: Response) => {
      const user = req.authUser;
      if (!user || (user.role !== 'teacher' && user.role !== 'admin')) {
        res.status(403).json({ error: 'Only teachers and administrators can upload videos.' });
        return;
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Empty video file payload.' });
        return;
      }

      const rawName = String(req.headers['x-file-name'] || 'lesson.mp4');
      const base = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, '_');
      const ext = path.extname(base).toLowerCase();
      if (!MIME_BY_EXT[ext]) {
        res.status(400).json({ error: 'Supported video formats: MP4, WebM, OGG, MOV.' });
        return;
      }

      const safeFileName = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}_${base}`;
      const resolved = path.resolve(VIDEOS_DIR, safeFileName);
      if (!resolved.startsWith(VIDEOS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload path.' });
        return;
      }

      fs.writeFileSync(resolved, req.body);
      const sizeMb = Math.max(0.1, req.body.length / (1024 * 1024));
      res.json({
        url: `/api/videos/${safeFileName}`,
        fileName: base,
        sizeLabel: `${sizeMb.toFixed(1)} MB`,
        mimeType: MIME_BY_EXT[ext],
      });
    }
  );

  // Serve uploaded video files safely
  app.get('/api/videos/:fileName', (req: Request, res: Response) => {
    const safeBase = path.basename(String(req.params.fileName || ''));
    const ext = path.extname(safeBase).toLowerCase();
    const mime = MIME_BY_EXT[ext];
    if (!mime) {
      res.status(400).json({ error: 'Invalid video format.' });
      return;
    }
    const resolved = path.resolve(VIDEOS_DIR, safeBase);
    if (!resolved.startsWith(VIDEOS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }
    res.setHeader('Content-Type', mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  });

  app.use(express.json({ limit: '5mb' }));

  // Role-specific Sign Up (Student / Teacher / Admin)
  app.post('/api/auth/signup', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const role = body.role === 'teacher' || body.role === 'admin' ? body.role : 'student';
    const displayName = String(body.displayName || '').trim();
    const username = String(body.username || '').trim().toLowerCase();
    const studentId = String(body.studentId || '').trim();
    const email = String(body.email || '').trim().toLowerCase() || `${username}@nejashi.edu`;
    const password = String(body.password || '');
    const accessCode = String(body.accessCode || '');

    if (!displayName || !username || !studentId) {
      res.status(400).json({ error: 'Full name, username, and ID are required.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (role === 'teacher' && !verifyRoleAccessCode('teacher', accessCode)) {
      res.status(403).json({ error: 'Invalid Teacher authorization password.' });
      return;
    }
    if (role === 'admin' && !verifyRoleAccessCode('admin', accessCode)) {
      res.status(403).json({ error: 'Invalid Admin authorization password.' });
      return;
    }

    const duplicate = dbState.users.some(
      (u) =>
        u.username.toLowerCase() === username ||
        u.studentId.toLowerCase() === studentId.toLowerCase()
    );
    if (duplicate) {
      res.status(409).json({ error: 'An account with that username or ID already exists.' });
      return;
    }

    const gradeRaw = String(body.grade || '11');
    const sectionRaw = String(body.section || 'A');
    const grade = (
      role === 'student' && ['9', '10', '11', '12'].includes(gradeRaw) ? gradeRaw : 'Faculty'
    ) as StoredUser['grade'];
    const section = (
      role === 'student' && ['A', 'B', 'C'].includes(sectionRaw) ? sectionRaw : 'All'
    ) as StoredUser['section'];

    const adminLevelRaw = String(body.adminLevel || 'super_admin');
    const adminLevel = (
      role === 'admin' && ['super_admin', 'calendar_admin', 'moderator'].includes(adminLevelRaw)
        ? adminLevelRaw
        : 'none'
    ) as StoredUser['adminLevel'];

    const subjects = Array.isArray(body.subjects)
      ? body.subjects.map((s) => String(s).trim()).filter(Boolean)
      : [];

    const newUser: StoredUser = {
      uid: `usr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      displayName,
      username,
      studentId,
      email,
      role,
      adminLevel,
      grade,
      section,
      subjects,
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
      passwordHash: hashPassword(password),
    };

    dbState.users = [newUser, ...dbState.users];
    saveDb();

    const token = signSessionToken(newUser.uid);
    res.status(201).json({
      token,
      user: sanitizeUser(newUser),
      state: serializeDbForClient(),
    });
  });

  // Credentials Login
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const identifier = String(body.identifier || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!identifier || !password) {
      res.status(400).json({ error: 'Enter your ID/username and password.' });
      return;
    }

    const match = dbState.users.find(
      (u) =>
        u.username.toLowerCase() === identifier ||
        u.studentId.toLowerCase() === identifier ||
        u.email.toLowerCase() === identifier
    );
    if (!match || !verifyScryptDigest(password, match.passwordHash)) {
      res.status(401).json({ error: 'Invalid credentials. Please check your ID and password.' });
      return;
    }
    if (!match.active) {
      res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
      return;
    }

    const token = signSessionToken(match.uid);
    res.json({
      token,
      user: sanitizeUser(match),
      state: serializeDbForClient(),
    });
  });

  // Google Auth Bridge (creates or retrieves verified Google user record)
  app.post('/api/auth/google', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const uid = String(body.uid || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const displayName = String(body.displayName || 'Nejashi Scholar').trim();
    if (!uid || !email) {
      res.status(400).json({ error: 'Missing Google account details.' });
      return;
    }

    let existing = dbState.users.find((u) => u.uid === uid || u.email.toLowerCase() === email);
    if (!existing) {
      const isInitialAdmin = email === 'epasmosh@gmail.com';
      existing = {
        uid,
        displayName,
        username: email.split('@')[0],
        studentId: isInitialAdmin ? 'ADM-GOOGLE' : `NA-${Math.floor(1000 + Math.random() * 9000)}`,
        email,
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
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
      };
      dbState.users = [existing, ...dbState.users];
      saveDb();
    }

    const token = signSessionToken(existing.uid);
    res.json({
      token,
      user: sanitizeUser(existing),
      state: serializeDbForClient(),
    });
  });

  // Authenticated state fetch
  app.get('/api/state', requireAuth, (req: AuthedRequest, res: Response) => {
    res.json({
      user: req.authUser ? sanitizeUser(req.authUser) : null,
      state: serializeDbForClient(),
    });
  });

  // Authenticated state sync (preserves server password hashes)
  app.put('/api/state', requireAuth, (req: AuthedRequest, res: Response) => {
    const incoming = req.body as Partial<AcademyDb>;
    const existingHashes = new Map(dbState.users.map((u) => [u.uid, u.passwordHash]));

    if (Array.isArray(incoming.users)) {
      const mergedUsers: StoredUser[] = [];
      for (const u of incoming.users) {
        if (!u || !u.uid) continue;
        const knownHash = existingHashes.get(u.uid);
        mergedUsers.push({
          ...u,
          passwordHash: knownHash || hashPassword(u.studentId || crypto.randomBytes(12).toString('hex')),
        });
      }
      dbState.users = mergedUsers;
    }

    if (Array.isArray(incoming.announcements)) dbState.announcements = incoming.announcements;
    if (Array.isArray(incoming.resources)) dbState.resources = incoming.resources;
    if (Array.isArray(incoming.schedule)) dbState.schedule = incoming.schedule;
    if (Array.isArray(incoming.assignments)) dbState.assignments = incoming.assignments;
    if (Array.isArray(incoming.calendarEvents)) dbState.calendarEvents = incoming.calendarEvents;
    if (Array.isArray(incoming.communities)) dbState.communities = incoming.communities;
    if (Array.isArray(incoming.posts)) dbState.posts = incoming.posts;
    if (Array.isArray(incoming.focusSessions)) dbState.focusSessions = incoming.focusSessions;
    if (Array.isArray(incoming.focusRooms)) dbState.focusRooms = incoming.focusRooms;
    if (Array.isArray(incoming.gameScores)) dbState.gameScores = incoming.gameScores;
    if (Array.isArray(incoming.boasts)) dbState.boasts = incoming.boasts;
    if (Array.isArray(incoming.friendRequests)) dbState.friendRequests = incoming.friendRequests;
    if (Array.isArray(incoming.notifications)) dbState.notifications = incoming.notifications;
    if (Array.isArray(incoming.activityLogs)) dbState.activityLogs = incoming.activityLogs;
    if (typeof incoming.initialized === 'boolean') dbState.initialized = incoming.initialized;
    if (typeof incoming.termName === 'string') dbState.termName = incoming.termName;
    if (Array.isArray(incoming.activeGrades)) dbState.activeGrades = incoming.activeGrades;
    if (Array.isArray(incoming.activeSections)) dbState.activeSections = incoming.activeSections;
    if (Array.isArray(incoming.subjectsCatalog)) dbState.subjectsCatalog = incoming.subjectsCatalog;

    saveDb();
    res.json({ ok: true, state: serializeDbForClient() });
  });

  // Admin-only: Create / Initialize Academy Database Structure
  app.post('/api/db/initialize', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser;
    if (!user || user.role !== 'admin') {
      res.status(403).json({ error: 'Only administrators can create or configure the academy database.' });
      return;
    }

    const body = req.body as {
      termName?: string;
      grades?: ('9' | '10' | '11' | '12')[];
      sections?: ('A' | 'B' | 'C')[];
      subjects?: string[];
      createHomerooms?: boolean;
      welcomeTitle?: string;
      welcomeBody?: string;
      createFocusRoom?: boolean;
    };

    const grades = (Array.isArray(body.grades) && body.grades.length > 0
      ? body.grades
      : ['9', '10', '11', '12']
    ).filter((g): g is '9' | '10' | '11' | '12' => ['9', '10', '11', '12'].includes(g));

    const sections = (Array.isArray(body.sections) && body.sections.length > 0
      ? body.sections
      : ['A', 'B', 'C']
    ).filter((s): s is 'A' | 'B' | 'C' => ['A', 'B', 'C'].includes(s));

    const subjects = Array.isArray(body.subjects)
      ? body.subjects.map((s) => String(s).trim()).filter(Boolean)
      : [];

    dbState.initialized = true;
    dbState.termName = String(body.termName || '2026–2027 Academic Year').trim();
    dbState.activeGrades = grades;
    dbState.activeSections = sections;
    dbState.subjectsCatalog = subjects;

    if (body.createHomerooms !== false) {
      const existingIds = new Set(
        (dbState.communities as { id: string }[]).map((c) => c.id)
      );
      const createdChannels: unknown[] = [];
      for (const g of grades) {
        for (const sec of sections) {
          const id = `comm_${g}${sec.toLowerCase()}`;
          if (existingIds.has(id)) continue;
          const members = dbState.users
            .filter(
              (u) =>
                u.role === 'admin' ||
                u.role === 'teacher' ||
                (u.grade === g && u.section === sec)
            )
            .map((u) => u.uid);
          createdChannels.push({
            id,
            name: `Grade ${g} — Section ${sec}`,
            description: `Official homeroom channel for Grade ${g}${sec} (${dbState.termName}).`,
            type: 'auto_class',
            grade: g,
            section: sec,
            memberIds: members,
            pendingRequestIds: [],
            moderatorIds: [user.uid],
          });
        }
      }
      dbState.communities = [...createdChannels, ...dbState.communities];
    }

    if (body.welcomeTitle && body.welcomeTitle.trim()) {
      const annId = `ann_init_${Date.now()}`;
      dbState.announcements = [
        {
          id: annId,
          title: body.welcomeTitle.trim(),
          body: String(body.welcomeBody || 'Welcome to Nejashi Academy!').trim(),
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
        ...dbState.announcements,
      ];
    }

    if (body.createFocusRoom) {
      dbState.focusRooms = [
        {
          id: `room_init_${Date.now()}`,
          name: 'Nejashi Academy Main Study Hall',
          topic: `${dbState.termName} Deep Focus`,
          hostId: user.uid,
          hostName: user.displayName,
          isPublic: true,
          capacity: 30,
          participantIds: [user.uid],
          groupStreakMinutes: 0,
          timerMinutes: 25,
          isRunning: false,
        },
        ...dbState.focusRooms,
      ];
    }

    dbState.activityLogs = [
      {
        id: `log_db_${Date.now()}`,
        actorName: user.displayName,
        action: 'Created Academy Database',
        target: `${dbState.termName} (${grades.length} grades × ${sections.length} sections)`,
        timestamp: new Date().toISOString(),
      },
      ...dbState.activityLogs,
    ];

    saveDb();
    res.json({ ok: true, state: serializeDbForClient() });
  });

  // Admin-only: Reset all content collections back to empty (preserves registered accounts)
  app.post('/api/db/reset', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser;
    if (!user || user.role !== 'admin') {
      res.status(403).json({ error: 'Only administrators can reset the academy database.' });
      return;
    }
    const keptUsers = dbState.users;
    dbState = {
      ...createEmptyDb(),
      users: keptUsers,
    };
    saveDb();
    res.json({ ok: true, state: serializeDbForClient() });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Konnect server listening on http://localhost:${PORT}`);
  });
}

void startServer();
