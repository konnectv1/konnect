import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  KeyRound,
  Shield,
  ShieldCheck,
  Timer,
  Trophy,
  UserCheck,
  Users,
  Video,
} from 'lucide-react';
import { useKonnect } from '../context/KonnectContext';
import type { AdminLevel, GradeLevel, SectionCode, UserRole } from '../types/konnect';

export const LoginScreen: React.FC = () => {
  const { signupWithRole, loginWithCredentials, loginWithGoogle } = useKonnect();

  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [signupRole, setSignupRole] = useState<UserRole>('student');

  // Sign-In state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Sign-Up state
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [studentId, setStudentId] = useState('');
  const [grade, setGrade] = useState<GradeLevel>('11');
  const [section, setSection] = useState<SectionCode>('A');
  const [subjectsRaw, setSubjectsRaw] = useState('Mathematics, Physics');
  const [adminLevel, setAdminLevel] = useState<AdminLevel>('super_admin');
  const [password, setPassword] = useState('');
  const [accessCode, setAccessCode] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await loginWithCredentials(identifier, loginPassword);
      if (!res.ok) {
        setError(res.error || 'Unable to sign in.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await signupWithRole({
        role: signupRole,
        displayName,
        username,
        studentId,
        password,
        accessCode: signupRole === 'student' ? undefined : accessCode,
        grade: signupRole === 'student' ? grade : 'Faculty',
        section: signupRole === 'student' ? section : 'All',
        adminLevel: signupRole === 'admin' ? adminLevel : 'none',
        subjects:
          signupRole === 'teacher'
            ? subjectsRaw
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            : [],
      });
      if (!res.ok) {
        setError(res.error || 'Unable to create account.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setGoogleBusy(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google Sign-In popup was closed or blocked in this environment.'
      );
    } finally {
      setGoogleBusy(false);
    }
  };

  const roleCards: { id: UserRole; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'student', label: 'Student', icon: GraduationCap },
    { id: 'teacher', label: 'Teacher', icon: UserCheck },
    { id: 'admin', label: 'Admin', icon: Shield },
  ];

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#051024] via-[#0B224B] to-[#133B7C] text-white flex flex-col justify-between relative overflow-hidden">
      {/* Subtle architectural ambient light orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-24 w-[520px] h-[520px] rounded-full bg-blue-500/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 w-[640px] h-[480px] rounded-full bg-sky-400/15 blur-3xl"
      />

      {/* Minimal Top Bar (Zero student previews — Sign Up required) */}
      <header className="relative z-10 w-full max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
        <span className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          Konnect
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm text-blue-100/80">
          <span className="whitespace-nowrap shrink-0">Grades 9–12</span>
          <span className="whitespace-nowrap shrink-0">Video Lessons</span>
          <span className="whitespace-nowrap shrink-0">Focus Rooms</span>
          <span className="whitespace-nowrap shrink-0">Competitive Play</span>
        </nav>
        <div className="px-3.5 py-1.5 rounded-xl bg-white/10 border border-white/20 text-xs font-semibold text-sky-200 whitespace-nowrap shrink-0">
          Account Required
        </div>
      </header>

      {/* Main Split Content */}
      <main className="relative z-10 w-full max-w-7xl mx-auto px-6 py-4 lg:py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Editorial Hero & Campus Showcase */}
        <section className="lg:col-span-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-sm font-medium text-sky-300 tracking-wide">
              Konnect · Grades 9–12 Platform
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-balance max-w-2xl text-white">
              Nejashi Academy here starts the success story
            </h1>
            <p className="text-base text-blue-100/85 max-w-xl leading-relaxed">
              Built exclusively for Nejashi Academy high school students, faculty, and
              administrators. Sign up with your role credentials to unlock resources, video lessons,
              communities, and timed focus sprints.
            </p>
          </div>

          {/* Architectural Study Photo with Contrast Scrim */}
          <div className="relative rounded-2xl overflow-hidden border border-white/15 shadow-2xl min-h-[240px] lg:h-[280px] bg-[#091A3A]">
            <img
              src="/src/assets/images/konnect_study_banner_1797243615866.jpg"
              alt="Nejashi Academy evening study desk inside the library"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#051024]/92 via-[#081A3B]/50 to-transparent flex flex-col justify-end p-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-left">
                <div>
                  <div className="flex items-center gap-1.5 text-sky-300 text-xs font-medium">
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Academics</span>
                  </div>
                  <p className="text-sm font-semibold text-white mt-1">Notes &amp; Tasks</p>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-sky-300 text-xs font-medium">
                    <Video className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Video Library</span>
                  </div>
                  <p className="text-sm font-semibold text-white mt-1">Class Lessons</p>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-sky-300 text-xs font-medium">
                    <Timer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Focus Hub</span>
                  </div>
                  <p className="text-sm font-semibold text-white mt-1">Study Rooms</p>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-sky-300 text-xs font-medium">
                    <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Game Hub</span>
                  </div>
                  <p className="text-sm font-semibold text-white mt-1">5 Brain Games</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right: Role-Enforced Sign Up / Sign In Glass Card */}
        <section className="lg:col-span-6 flex items-center">
          <div className="w-full rounded-2xl bg-white/95 dark:bg-slate-900/92 backdrop-blur-2xl text-slate-900 dark:text-slate-100 border border-white/60 dark:border-blue-400/20 shadow-[0_24px_64px_rgba(3,12,30,0.45)] p-6 sm:p-8 space-y-5">
            {/* Mode Switcher */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {mode === 'signup' ? 'Create Your Account' : 'Sign In to Konnect'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {mode === 'signup'
                    ? 'Choose Student, Teacher, or Admin to register before entering.'
                    : 'Access your Nejashi Academy workspace with your registered account.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-blue-600 text-blue-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Sign Up (New Account)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-white dark:bg-blue-600 text-blue-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Sign In (Existing)
              </button>
            </div>

            {mode === 'signup' ? (
              <form onSubmit={handleSignUp} className="space-y-3.5">
                {/* Role Selection Tabs */}
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Select Account Role
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {roleCards.map((rc) => {
                      const Icon = rc.icon;
                      const active = signupRole === rc.id;
                      return (
                        <button
                          key={rc.id}
                          type="button"
                          onClick={() => {
                            setSignupRole(rc.id);
                            setAccessCode('');
                            setError(null);
                          }}
                          className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                            active
                              ? 'bg-[#0C2D6B] text-white border-[#0C2D6B] shadow-sm'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{rc.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="su-name"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Full Name
                    </label>
                    <input
                      id="su-name"
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Yusuf Rahman"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="su-id"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      {signupRole === 'student'
                        ? 'Student ID'
                        : signupRole === 'teacher'
                        ? 'Staff ID'
                        : 'Admin ID'}
                    </label>
                    <input
                      id="su-id"
                      type="text"
                      required
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      placeholder={
                        signupRole === 'student'
                          ? 'NA-1104'
                          : signupRole === 'teacher'
                          ? 'FAC-204'
                          : 'ADM-001'
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="su-username"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Username
                    </label>
                    <input
                      id="su-username"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. yusuf.11a"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="su-pass"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Account Password (min 6 chars)
                    </label>
                    <input
                      id="su-pass"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create personal password"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                  </div>
                </div>

                {signupRole === 'student' && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="su-grade"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        High School Grade
                      </label>
                      <select
                        id="su-grade"
                        value={grade}
                        onChange={(e) => setGrade(e.target.value as GradeLevel)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                      >
                        <option value="9">Grade 9</option>
                        <option value="10">Grade 10</option>
                        <option value="11">Grade 11</option>
                        <option value="12">Grade 12</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="su-section"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Section
                      </label>
                      <select
                        id="su-section"
                        value={section}
                        onChange={(e) => setSection(e.target.value as SectionCode)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                      >
                        <option value="A">Section A</option>
                        <option value="B">Section B</option>
                        <option value="C">Section C</option>
                      </select>
                    </div>
                  </div>
                )}

                {signupRole === 'teacher' && (
                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="su-subjects"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Teaching Subjects
                      </label>
                      <input
                        id="su-subjects"
                        type="text"
                        value={subjectsRaw}
                        onChange={(e) => setSubjectsRaw(e.target.value)}
                        placeholder="e.g. Mathematics, Physics"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="su-teacher-code"
                        className="flex items-center gap-1.5 text-xs font-semibold text-blue-900 dark:text-sky-300 mb-1"
                      >
                        <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Teacher Authorization Password</span>
                      </label>
                      <input
                        id="su-teacher-code"
                        type="password"
                        required
                        value={accessCode}
                        onChange={(e) => setAccessCode(e.target.value)}
                        placeholder="Enter Teacher authorization password"
                        className="w-full px-3 py-2 rounded-xl bg-blue-50/60 dark:bg-slate-800 border border-blue-200 dark:border-blue-500/40 text-sm"
                      />
                    </div>
                  </div>
                )}

                {signupRole === 'admin' && (
                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="su-admin-tier"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Administrator Level
                      </label>
                      <select
                        id="su-admin-tier"
                        value={adminLevel}
                        onChange={(e) => setAdminLevel(e.target.value as AdminLevel)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                      >
                        <option value="super_admin">Super Admin (Full &amp; Database Access)</option>
                        <option value="calendar_admin">Calendar Admin</option>
                        <option value="moderator">Moderator</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="su-admin-code"
                        className="flex items-center gap-1.5 text-xs font-semibold text-blue-900 dark:text-sky-300 mb-1"
                      >
                        <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Admin Authorization Password</span>
                      </label>
                      <input
                        id="su-admin-code"
                        type="password"
                        required
                        value={accessCode}
                        onChange={(e) => setAccessCode(e.target.value)}
                        placeholder="Enter Admin authorization password"
                        className="w-full px-3 py-2 rounded-xl bg-blue-50/60 dark:bg-slate-800 border border-blue-200 dark:border-blue-500/40 text-sm"
                      />
                    </div>
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-200"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0C2D6B] to-[#1D4ED8] hover:from-[#092356] hover:to-[#1E40AF] text-white text-sm font-semibold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <span>
                    {busy
                      ? 'Creating Account...'
                      : `Sign Up as ${signupRole.charAt(0).toUpperCase() + signupRole.slice(1)}`}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-identifier"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Student / Staff ID, Username, or Email
                  </label>
                  <input
                    id="login-identifier"
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. NA-1104 or yusuf.11a"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-200"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0C2D6B] to-[#1D4ED8] hover:from-[#092356] hover:to-[#1E40AF] text-white text-sm font-semibold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <span>{busy ? 'Signing In...' : 'Enter Campus Portal'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            )}

            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
              <span className="mx-3 text-xs text-slate-500 dark:text-slate-400">or</span>
              <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={googleBusy}
              className="w-full py-2.5 px-4 rounded-xl bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <span>{googleBusy ? 'Connecting Google...' : 'Continue with Google Account'}</span>
            </button>
          </div>
        </section>
      </main>

      <footer className="relative z-10 w-full max-w-7xl mx-auto px-6 py-4 text-xs text-blue-200/75 flex flex-wrap items-center justify-between gap-2">
        <span>Nejashi Academy High School · English Edition</span>
        <span>Grades 9–12 · Sign-Up &amp; Role-Verified Access</span>
      </footer>
    </div>
  );
};
