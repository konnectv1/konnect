import {
  hashPasswordWeb,
  randomHexWeb,
  sanitizeVideoFilename,
  signHmacTokenWeb,
  verifyHmacTokenWeb,
  verifyPasswordWeb,
  verifyRoleAccessCodeWeb,
  VIDEO_MIME_BY_EXT,
} from '../../src/edge/webCryptoAuth';

interface CFKVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

interface CFR2Object {
  body: ReadableStream<Uint8Array>;
  httpMetadata?: { contentType?: string };
}

interface CFR2Bucket {
  get(key: string): Promise<CFR2Object | null>;
  put(
    key: string,
    value: ArrayBuffer | ReadableStream<Uint8Array> | null,
    options?: { httpMetadata?: { contentType?: string } }
  ): Promise<void>;
}

interface CFEnv {
  KONNECT_DB?: CFKVNamespace;
  KONNECT_VIDEOS?: CFR2Bucket;
  SESSION_SECRET?: string;
  TEACHER_SIGNUP_CODE?: string;
  ADMIN_SIGNUP_CODE?: string;
}

interface CFEventContext {
  request: Request;
  env: CFEnv;
}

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

const DB_KV_KEY = 'konnect_academy_db_v1';
const SECRET_KV_KEY = 'konnect_session_secret_v1';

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

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function sanitizeUser(u: StoredUser): Omit<StoredUser, 'passwordHash'> {
  const { passwordHash: _ignored, ...safe } = u;
  return safe;
}

function serializeDb(db: AcademyDb) {
  return {
    ...db,
    users: db.users.map(sanitizeUser),
  };
}

async function getSessionSecret(env: CFEnv): Promise<string> {
  if (env.SESSION_SECRET && env.SESSION_SECRET.trim().length > 0) {
    return env.SESSION_SECRET.trim();
  }
  if (env.KONNECT_DB) {
    const existing = await env.KONNECT_DB.get(SECRET_KV_KEY);
    if (existing) return existing;
    const generated = randomHexWeb(32);
    await env.KONNECT_DB.put(SECRET_KV_KEY, generated);
    return generated;
  }
  return randomHexWeb(32);
}

async function loadKvDb(kv: CFKVNamespace): Promise<AcademyDb> {
  const raw = await kv.get(DB_KV_KEY);
  if (!raw) return createEmptyDb();
  try {
    return { ...createEmptyDb(), ...(JSON.parse(raw) as Partial<AcademyDb>) };
  } catch {
    return createEmptyDb();
  }
}

async function saveKvDb(kv: CFKVNamespace, db: AcademyDb): Promise<void> {
  await kv.put(DB_KV_KEY, JSON.stringify(db));
}

async function authenticateRequest(
  request: Request,
  env: CFEnv,
  db: AcademyDb
): Promise<{ user?: StoredUser; errorResponse?: Response }> {
  const header = request.headers.get('Authorization') || '';
  if (!header.startsWith('Bearer ')) {
    return { errorResponse: jsonResponse({ error: 'Authentication required.' }, 401) };
  }
  const token = header.slice(7).trim();
  const secret = await getSessionSecret(env);
  const uid = await verifyHmacTokenWeb(token, secret);
  if (!uid) {
    return { errorResponse: jsonResponse({ error: 'Invalid or expired session.' }, 401) };
  }
  const user = db.users.find((u) => u.uid === uid);
  if (!user || !user.active) {
    return { errorResponse: jsonResponse({ error: 'Account not found or deactivated.' }, 401) };
  }
  return { user };
}

export async function onRequest(context: CFEventContext): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);
  const subPath = url.pathname.replace(/^\/api\/?/, '');
  const method = request.method.toUpperCase();

  if (subPath === 'health' && method === 'GET') {
    if (!env.KONNECT_DB) {
      return jsonResponse({
        ok: true,
        backend: 'cloudflare-pages-unbound',
        persistent: false,
        initialized: false,
        userCount: 0,
      });
    }
    const db = await loadKvDb(env.KONNECT_DB);
    return jsonResponse({
      ok: true,
      backend: 'cloudflare-kv',
      persistent: true,
      initialized: db.initialized,
      userCount: db.users.length,
    });
  }

  if (!env.KONNECT_DB) {
    return jsonResponse(
      { error: 'Cloudflare KV binding KONNECT_DB is not configured.' },
      503
    );
  }

  const kv = env.KONNECT_DB;

  if (subPath === 'auth/signup' && method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const role = body.role === 'teacher' || body.role === 'admin' ? body.role : 'student';
    const displayName = String(body.displayName || '').trim();
    const username = String(body.username || '').trim().toLowerCase();
    const studentId = String(body.studentId || '').trim();
    const email = String(body.email || '').trim().toLowerCase() || `${username}@nejashi.edu`;
    const password = String(body.password || '');
    const accessCode = String(body.accessCode || '');

    if (!displayName || !username || !studentId) {
      return jsonResponse({ error: 'Full name, username, and ID are required.' }, 400);
    }
    if (password.length < 6) {
      return jsonResponse({ error: 'Password must be at least 6 characters.' }, 400);
    }
    if (
      role === 'teacher' &&
      !(await verifyRoleAccessCodeWeb('teacher', accessCode, env.TEACHER_SIGNUP_CODE))
    ) {
      return jsonResponse({ error: 'Invalid Teacher authorization password.' }, 403);
    }
    if (
      role === 'admin' &&
      !(await verifyRoleAccessCodeWeb('admin', accessCode, env.ADMIN_SIGNUP_CODE))
    ) {
      return jsonResponse({ error: 'Invalid Admin authorization password.' }, 403);
    }

    const db = await loadKvDb(kv);
    const duplicate = db.users.some(
      (u) =>
        u.username.toLowerCase() === username ||
        u.studentId.toLowerCase() === studentId.toLowerCase()
    );
    if (duplicate) {
      return jsonResponse({ error: 'An account with that username or ID already exists.' }, 409);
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
      uid: `usr_${Date.now()}_${randomHexWeb(3)}`,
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
      passwordHash: await hashPasswordWeb(password),
    };

    db.users = [newUser, ...db.users];
    await saveKvDb(kv, db);
    const token = await signHmacTokenWeb(newUser.uid, await getSessionSecret(env));
    return jsonResponse({ token, user: sanitizeUser(newUser), state: serializeDb(db) }, 201);
  }

  if (subPath === 'auth/login' && method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const identifier = String(body.identifier || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!identifier || !password) {
      return jsonResponse({ error: 'Enter your ID/username and password.' }, 400);
    }

    const db = await loadKvDb(kv);
    const match = db.users.find(
      (u) =>
        u.username.toLowerCase() === identifier ||
        u.studentId.toLowerCase() === identifier ||
        u.email.toLowerCase() === identifier
    );
    if (!match || !(await verifyPasswordWeb(password, match.passwordHash))) {
      return jsonResponse({ error: 'Invalid credentials.' }, 401);
    }
    if (!match.active) {
      return jsonResponse({ error: 'This account has been deactivated.' }, 403);
    }
    const token = await signHmacTokenWeb(match.uid, await getSessionSecret(env));
    return jsonResponse({ token, user: sanitizeUser(match), state: serializeDb(db) });
  }

  if (subPath === 'auth/google' && method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const uid = String(body.uid || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const displayName = String(body.displayName || 'Nejashi Scholar').trim();
    if (!uid || !email) {
      return jsonResponse({ error: 'Missing Google account details.' }, 400);
    }

    const db = await loadKvDb(kv);
    let existing = db.users.find((u) => u.uid === uid || u.email.toLowerCase() === email);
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
        passwordHash: await hashPasswordWeb(randomHexWeb(24)),
      };
      db.users = [existing, ...db.users];
      await saveKvDb(kv, db);
    }
    const token = await signHmacTokenWeb(existing.uid, await getSessionSecret(env));
    return jsonResponse({ token, user: sanitizeUser(existing), state: serializeDb(db) });
  }

  if (subPath === 'state' && method === 'GET') {
    const db = await loadKvDb(kv);
    const { user, errorResponse } = await authenticateRequest(request, env, db);
    if (errorResponse || !user) return errorResponse!;
    return jsonResponse({ user: sanitizeUser(user), state: serializeDb(db) });
  }

  if (subPath === 'state' && method === 'PUT') {
    const db = await loadKvDb(kv);
    const { user, errorResponse } = await authenticateRequest(request, env, db);
    if (errorResponse || !user) return errorResponse!;
    const incoming = (await request.json().catch(() => ({}))) as Partial<AcademyDb>;
    const existingHashes = new Map(db.users.map((u) => [u.uid, u.passwordHash]));

    if (Array.isArray(incoming.users)) {
      const merged: StoredUser[] = [];
      for (const u of incoming.users) {
        if (!u || !u.uid) continue;
        const knownHash = existingHashes.get(u.uid);
        merged.push({
          ...u,
          passwordHash: knownHash || (await hashPasswordWeb(u.studentId || randomHexWeb(12))),
        });
      }
      db.users = merged;
    }

    if (Array.isArray(incoming.announcements)) db.announcements = incoming.announcements;
    if (Array.isArray(incoming.resources)) db.resources = incoming.resources;
    if (Array.isArray(incoming.schedule)) db.schedule = incoming.schedule;
    if (Array.isArray(incoming.assignments)) db.assignments = incoming.assignments;
    if (Array.isArray(incoming.calendarEvents)) db.calendarEvents = incoming.calendarEvents;
    if (Array.isArray(incoming.communities)) db.communities = incoming.communities;
    if (Array.isArray(incoming.posts)) db.posts = incoming.posts;
    if (Array.isArray(incoming.focusSessions)) db.focusSessions = incoming.focusSessions;
    if (Array.isArray(incoming.focusRooms)) db.focusRooms = incoming.focusRooms;
    if (Array.isArray(incoming.gameScores)) db.gameScores = incoming.gameScores;
    if (Array.isArray(incoming.boasts)) db.boasts = incoming.boasts;
    if (Array.isArray(incoming.friendRequests)) db.friendRequests = incoming.friendRequests;
    if (Array.isArray(incoming.notifications)) db.notifications = incoming.notifications;
    if (Array.isArray(incoming.activityLogs)) db.activityLogs = incoming.activityLogs;
    if (typeof incoming.initialized === 'boolean') db.initialized = incoming.initialized;
    if (typeof incoming.termName === 'string') db.termName = incoming.termName;
    if (Array.isArray(incoming.activeGrades)) db.activeGrades = incoming.activeGrades;
    if (Array.isArray(incoming.activeSections)) db.activeSections = incoming.activeSections;
    if (Array.isArray(incoming.subjectsCatalog)) db.subjectsCatalog = incoming.subjectsCatalog;

    await saveKvDb(kv, db);
    return jsonResponse({ ok: true, state: serializeDb(db) });
  }

  if (subPath === 'db/initialize' && method === 'POST') {
    const db = await loadKvDb(kv);
    const { user, errorResponse } = await authenticateRequest(request, env, db);
    if (errorResponse || !user) return errorResponse!;
    if (user.role !== 'admin') {
      return jsonResponse({ error: 'Only administrators can create the academy database.' }, 403);
    }

    const body = (await request.json().catch(() => ({}))) as {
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

    db.initialized = true;
    db.termName = String(body.termName || '2026–2027 Academic Year').trim();
    db.activeGrades = grades;
    db.activeSections = sections;
    db.subjectsCatalog = subjects;

    if (body.createHomerooms !== false) {
      const existingIds = new Set((db.communities as { id: string }[]).map((c) => c.id));
      const createdChannels: unknown[] = [];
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
          createdChannels.push({
            id,
            name: `Grade ${g} — Section ${sec}`,
            description: `Official homeroom channel for Grade ${g}${sec} (${db.termName}).`,
            type: 'auto_class',
            grade: g,
            section: sec,
            memberIds: members,
            pendingRequestIds: [],
            moderatorIds: [user.uid],
          });
        }
      }
      db.communities = [...createdChannels, ...db.communities];
    }

    if (body.welcomeTitle && body.welcomeTitle.trim()) {
      db.announcements = [
        {
          id: `ann_init_${Date.now()}`,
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
        ...db.announcements,
      ];
    }

    if (body.createFocusRoom) {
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

    await saveKvDb(kv, db);
    return jsonResponse({ ok: true, state: serializeDb(db) });
  }

  if (subPath === 'db/reset' && method === 'POST') {
    const db = await loadKvDb(kv);
    const { user, errorResponse } = await authenticateRequest(request, env, db);
    if (errorResponse || !user) return errorResponse!;
    if (user.role !== 'admin') {
      return jsonResponse({ error: 'Only administrators can reset the database.' }, 403);
    }
    const keptUsers = db.users;
    const resetDb: AcademyDb = { ...createEmptyDb(), users: keptUsers };
    await saveKvDb(kv, resetDb);
    return jsonResponse({ ok: true, state: serializeDb(resetDb) });
  }

  if (subPath === 'videos/upload' && method === 'POST') {
    const db = await loadKvDb(kv);
    const { user, errorResponse } = await authenticateRequest(request, env, db);
    if (errorResponse || !user) return errorResponse!;
    if (user.role !== 'teacher' && user.role !== 'admin') {
      return jsonResponse({ error: 'Only teachers and administrators can upload videos.' }, 403);
    }
    if (!env.KONNECT_VIDEOS) {
      return jsonResponse(
        { error: 'Cloudflare R2 bucket KONNECT_VIDEOS is not bound.' },
        503
      );
    }

    const parsedName = sanitizeVideoFilename(request.headers.get('x-file-name') || 'lesson.mp4');
    if (!parsedName) {
      return jsonResponse({ error: 'Supported video formats: MP4, WebM, OGG, MOV.' }, 400);
    }
    const buf = await request.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > 30 * 1024 * 1024) {
      return jsonResponse({ error: 'Video must be between 1 byte and 30 MB.' }, 400);
    }

    const safeFileName = `${Date.now()}_${randomHexWeb(4)}_${parsedName.base}`;
    await env.KONNECT_VIDEOS.put(safeFileName, buf, {
      httpMetadata: { contentType: parsedName.mime },
    });
    const sizeMb = Math.max(0.1, buf.byteLength / (1024 * 1024));
    return jsonResponse({
      url: `/api/videos/${safeFileName}`,
      fileName: parsedName.base,
      sizeLabel: `${sizeMb.toFixed(1)} MB`,
      mimeType: parsedName.mime,
    });
  }

  if (subPath.startsWith('videos/') && method === 'GET') {
    if (!env.KONNECT_VIDEOS) {
      return jsonResponse({ error: 'Video storage not configured.' }, 404);
    }
    const rawKey = subPath.slice('videos/'.length);
    const safeKey = rawKey.split(/[\\/]/).pop() || '';
    const dotIdx = safeKey.lastIndexOf('.');
    const ext = dotIdx > 0 ? safeKey.slice(dotIdx).toLowerCase() : '';
    const mime = VIDEO_MIME_BY_EXT[ext];
    if (!mime) {
      return jsonResponse({ error: 'Invalid video format.' }, 400);
    }
    const obj = await env.KONNECT_VIDEOS.get(safeKey);
    if (!obj) {
      return jsonResponse({ error: 'Video not found.' }, 404);
    }
    return new Response(obj.body, {
      status: 200,
      headers: {
        'Content-Type': obj.httpMetadata?.contentType || mime,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  return jsonResponse({ error: 'Not found' }, 404);
}
