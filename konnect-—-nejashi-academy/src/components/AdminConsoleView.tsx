import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  RefreshCw,
  Shield,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useKonnect } from '../context/KonnectContext';
import type { AdminLevel, GradeLevel, SectionCode, UserRole } from '../types/konnect';

export const AdminConsoleView: React.FC = () => {
  const {
    currentUser,
    state,
    initializeDatabase,
    resetDatabase,
    createUserAccount,
    bulkImportCsvUsers,
    toggleUserActive,
    updateUserAssignment,
  } = useKonnect();

  // Academy Database Builder state
  const [termName, setTermName] = useState(state.termName || '2026–2027 Academic Year');
  const [selectedGrades, setSelectedGrades] = useState<('9' | '10' | '11' | '12')[]>(
    state.activeGrades.length ? state.activeGrades : ['9', '10', '11', '12']
  );
  const [selectedSections, setSelectedSections] = useState<('A' | 'B' | 'C')[]>(
    state.activeSections.length ? state.activeSections : ['A', 'B', 'C']
  );
  const [catalogRaw, setCatalogRaw] = useState(
    state.subjectsCatalog.length
      ? state.subjectsCatalog.join(', ')
      : 'Mathematics, Physics, Chemistry, Biology, English Literature, Computer Science, Islamic Studies, History'
  );
  const [createHomerooms, setCreateHomerooms] = useState(true);
  const [createFocusRoom, setCreateFocusRoom] = useState(true);
  const [welcomeTitle, setWelcomeTitle] = useState('Welcome to Nejashi Academy');
  const [welcomeBody, setWelcomeBody] = useState(
    'Academic channels, subjects, and study spaces are now ready for Grades 9–12.'
  );
  const [dbBusy, setDbBusy] = useState(false);
  const [dbFeedback, setDbFeedback] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // User creation form state
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [studentId, setStudentId] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('student');
  const [adminLevel, setAdminLevel] = useState<AdminLevel>('none');
  const [grade, setGrade] = useState<GradeLevel>('11');
  const [section, setSection] = useState<SectionCode>('A');
  const [subjectsRaw, setSubjectsRaw] = useState('Mathematics, Physics');

  const [csvText, setCsvText] = useState(
    'Name,ID,Grade,Section,Role\nHana Girma,NA-1042,10,B,student\nBilal Osman,NA-0918,9,A,student'
  );
  const [csvMsg, setCsvMsg] = useState<string | null>(null);

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200 p-10 text-center space-y-2">
        <Shield className="w-8 h-8 text-red-500 mx-auto" aria-hidden="true" />
        <h2 className="font-display text-lg font-bold">Administrator Access Required</h2>
        <p className="text-xs text-slate-500">
          Only Nejashi Academy administrators can manage the database, accounts, and sections.
        </p>
      </div>
    );
  }

  const toggleGradeSelection = (g: '9' | '10' | '11' | '12') => {
    setSelectedGrades((prev) =>
      prev.includes(g) ? (prev.length > 1 ? prev.filter((x) => x !== g) : prev) : [...prev, g]
    );
  };

  const toggleSectionSelection = (s: 'A' | 'B' | 'C') => {
    setSelectedSections((prev) =>
      prev.includes(s) ? (prev.length > 1 ? prev.filter((x) => x !== s) : prev) : [...prev, s]
    );
  };

  const handleInitializeDatabase = async (e: React.FormEvent) => {
    e.preventDefault();
    setDbFeedback(null);
    setDbBusy(true);
    try {
      const subjects = catalogRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await initializeDatabase({
        termName: termName.trim() || '2026–2027 Academic Year',
        grades: selectedGrades,
        sections: selectedSections,
        subjects,
        createHomerooms,
        createFocusRoom,
        welcomeTitle: welcomeTitle.trim() || undefined,
        welcomeBody: welcomeBody.trim() || undefined,
      });
      if (!res.ok) {
        setDbFeedback(res.error || 'Failed to create academy database.');
      } else {
        setDbFeedback(
          `Academy database initialized (${selectedGrades.length} grades × ${selectedSections.length} sections, ${subjects.length} subjects).`
        );
      }
    } finally {
      setDbBusy(false);
    }
  };

  const handleResetDatabase = async () => {
    setDbBusy(true);
    setDbFeedback(null);
    try {
      const res = await resetDatabase();
      if (!res.ok) {
        setDbFeedback(res.error || 'Could not reset database.');
      } else {
        setDbFeedback('All academy content collections reset to empty (user accounts kept).');
        setConfirmReset(false);
      }
    } finally {
      setDbBusy(false);
    }
  };

  const handleExportDatabase = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nejashi_konnect_db_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || !studentId.trim()) return;
    createUserAccount({
      displayName,
      username: username || studentId.toLowerCase(),
      studentId,
      email: email || `${studentId.toLowerCase()}@nejashi.edu`,
      role,
      adminLevel: role === 'admin' ? adminLevel : 'none',
      grade: role === 'student' ? grade : 'Faculty',
      section: role === 'student' ? section : 'All',
      subjects: subjectsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setDisplayName('');
    setUsername('');
    setStudentId('');
    setEmail('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Admin Database, User &amp; Section Console
        </h1>
        <p className="text-sm text-slate-600 dark:text-blue-200/80">
          Create and structure the Nejashi Academy database, manage accounts (Grades 9–12), and
          audit workspace activity.
        </p>
      </div>

      {/* School Overview Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-gradient-to-br from-[#061530] to-[#133B7C] text-white p-5">
          <div className="text-xs text-blue-200">Database Status</div>
          <div className="font-display text-lg font-bold mt-1 flex items-center gap-1.5">
            {state.initialized ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
                <span>Initialized</span>
              </>
            ) : (
              <span>Empty / Setup Needed</span>
            )}
          </div>
        </div>
        <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 p-5">
          <div className="text-xs text-slate-500">Registered Accounts</div>
          <div className="font-mono text-2xl font-bold mt-1">{state.users.length}</div>
        </div>
        <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 p-5">
          <div className="text-xs text-slate-500">Class Channels</div>
          <div className="font-mono text-2xl font-bold mt-1">{state.communities.length}</div>
        </div>
        <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 p-5">
          <div className="text-xs text-slate-500">Subjects &amp; Resources</div>
          <div className="font-mono text-2xl font-bold mt-1">
            {state.subjectsCatalog.length} / {state.resources.length}
          </div>
        </div>
      </div>

      {/* Academy Database Creator & Manager */}
      <form
        onSubmit={(e) => void handleInitializeDatabase(e)}
        className="rounded-2xl bg-white/90 dark:bg-[#0B1E3F]/90 backdrop-blur-xl border border-blue-300/80 dark:border-blue-400/25 shadow-lg p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold flex items-center gap-2 text-slate-900 dark:text-white">
              <Database className="w-4 h-4 text-blue-600 dark:text-sky-300" aria-hidden="true" />
              <span>Create &amp; Structure Academy Database</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Define active high school grades, sections, subject catalog, homeroom channels, and
              initial campus setup.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportDatabase}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export JSON</span>
            </button>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-800 text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Collections</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={dbBusy}
                  onClick={() => void handleResetDatabase()}
                  className="px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm Empty Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="db-term" className="block text-xs font-semibold mb-1">
              Academic Term / Year
            </label>
            <input
              id="db-term"
              type="text"
              required
              value={termName}
              onChange={(e) => setTermName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold mb-1">Active High School Grades</span>
            <div className="flex flex-wrap gap-1.5">
              {(['9', '10', '11', '12'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => toggleGradeSelection(g)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    selectedGrades.includes(g)
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Grade {g}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold mb-1">Sections</span>
            <div className="flex flex-wrap gap-1.5">
              {(['A', 'B', 'C'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleSectionSelection(s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    selectedSections.includes(s)
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Section {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="db-subjects" className="block text-xs font-semibold mb-1">
            Official Subject Catalog (comma-separated)
          </label>
          <input
            id="db-subjects"
            type="text"
            value={catalogRaw}
            onChange={(e) => setCatalogRaw(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="db-welcome-title" className="block text-xs font-semibold mb-1">
              Initial Welcome Announcement Title (optional)
            </label>
            <input
              id="db-welcome-title"
              type="text"
              value={welcomeTitle}
              onChange={(e) => setWelcomeTitle(e.target.value)}
              placeholder="Leave blank for no initial announcement"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>
          <div>
            <label htmlFor="db-welcome-body" className="block text-xs font-semibold mb-1">
              Welcome Message Body
            </label>
            <input
              id="db-welcome-body"
              type="text"
              value={welcomeBody}
              onChange={(e) => setWelcomeBody(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={createHomerooms}
                onChange={(e) => setCreateHomerooms(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Create Grade/Section Homeroom Channels</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={createFocusRoom}
                onChange={(e) => setCreateFocusRoom(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Create Main Public Study Hall</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={dbBusy}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0C2D6B] to-[#1D4ED8] hover:from-[#092356] hover:to-[#1E40AF] text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-60"
          >
            {dbBusy
              ? 'Building Database...'
              : state.initialized
              ? 'Update Academy Database'
              : 'Create Academy Database'}
          </button>
        </div>

        {dbFeedback && (
          <div
            role="status"
            className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200"
          >
            {dbFeedback}
          </div>
        )}
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Account Creation Form */}
        <form
          onSubmit={handleCreateUser}
          className="lg:col-span-6 rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <span>Create Admin-Issued Account</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="adm-name" className="block text-xs font-semibold mb-1">
                Full Name
              </label>
              <input
                id="adm-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Mariam Ahmed"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>
            <div>
              <label htmlFor="adm-sid" className="block text-xs font-semibold mb-1">
                Student / Staff ID
              </label>
              <input
                id="adm-sid"
                type="text"
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                placeholder="e.g. NA-1155"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="adm-user" className="block text-xs font-semibold mb-1">
                Username
              </label>
              <input
                id="adm-user"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="mariam.11a"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>
            <div>
              <label htmlFor="adm-email" className="block text-xs font-semibold mb-1">
                Email (optional)
              </label>
              <input
                id="adm-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="mariam@nejashi.edu"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label htmlFor="adm-role" className="block text-xs font-semibold mb-1">
                Role
              </label>
              <select
                id="adm-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-2 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              >
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label htmlFor="adm-grade" className="block text-xs font-semibold mb-1">
                Grade
              </label>
              <select
                id="adm-grade"
                value={grade}
                onChange={(e) => setGrade(e.target.value as GradeLevel)}
                className="w-full px-2 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              >
                <option value="9">Grade 9</option>
                <option value="10">Grade 10</option>
                <option value="11">Grade 11</option>
                <option value="12">Grade 12</option>
                <option value="Faculty">Faculty</option>
              </select>
            </div>
            <div>
              <label htmlFor="adm-sec" className="block text-xs font-semibold mb-1">
                Section
              </label>
              <select
                id="adm-sec"
                value={section}
                onChange={(e) => setSection(e.target.value as SectionCode)}
                className="w-full px-2 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              >
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C</option>
                <option value="All">All</option>
              </select>
            </div>
            <div>
              <label htmlFor="adm-level" className="block text-xs font-semibold mb-1">
                Admin Tier
              </label>
              <select
                id="adm-level"
                value={adminLevel}
                onChange={(e) => setAdminLevel(e.target.value as AdminLevel)}
                className="w-full px-2 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              >
                <option value="none">None</option>
                <option value="moderator">Moderator</option>
                <option value="calendar_admin">CalendarAdmin</option>
                <option value="super_admin">SuperAdmin</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="adm-subj" className="block text-xs font-semibold mb-1">
              Assigned Subjects (comma-separated)
            </label>
            <input
              id="adm-subj"
              type="text"
              value={subjectsRaw}
              onChange={(e) => setSubjectsRaw(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#0C2D6B] to-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
          >
            Create Account (Initial Password = Student/Staff ID)
          </button>
        </form>

        {/* CSV Bulk Import + Activity Log */}
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 p-6 space-y-3">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Upload className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Bulk CSV Class Roster Import</span>
            </h2>
            <textarea
              rows={4}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              aria-label="CSV roster input"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs"
            />
            <div className="flex items-center justify-between gap-3">
              {csvMsg ? (
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {csvMsg}
                </span>
              ) : (
                <span className="text-xs text-slate-500">Format: Name,ID,Grade,Section,Role</span>
              )}
              <button
                type="button"
                onClick={() => {
                  const count = bulkImportCsvUsers(csvText);
                  setCsvMsg(`Imported ${count} account(s) successfully.`);
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
              >
                Import CSV Roster
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 p-6 space-y-3">
            <h2 className="font-display text-base font-bold">Recent Audit Activity</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-44 overflow-y-auto">
              {state.activityLogs.length === 0 ? (
                <p className="py-4 text-xs text-slate-500">No activity recorded yet.</p>
              ) : (
                state.activityLogs.slice(0, 6).map((log) => (
                  <div key={log.id} className="py-2 text-xs flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold">{log.actorName}</span> · {log.action}:{' '}
                      <span className="text-blue-700 dark:text-sky-300">{log.target}</span>
                    </div>
                    <span className="font-mono text-slate-400 shrink-0">
                      {log.timestamp.slice(0, 10)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* User Directory Table */}
      <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-blue-200/75">
            <tr>
              <th className="py-3.5 px-4 font-semibold">Name &amp; ID</th>
              <th className="py-3.5 px-4 font-semibold">Role</th>
              <th className="py-3.5 px-4 font-semibold">Grade / Section</th>
              <th className="py-3.5 px-4 font-semibold">Status</th>
              <th className="py-3.5 px-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.users.map((u) => (
              <tr key={u.uid} className="hover:bg-blue-50/40 dark:hover:bg-slate-800/40">
                <td className="py-3 px-4">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {u.displayName}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500">
                    {u.studentId} · {u.username}
                  </div>
                </td>
                <td className="py-3 px-4 capitalize">
                  {u.role}
                  {u.adminLevel !== 'none' ? ` (${u.adminLevel})` : ''}
                </td>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label={`Grade for ${u.displayName}`}
                      value={u.grade}
                      onChange={(e) =>
                        updateUserAssignment(
                          u.uid,
                          e.target.value as GradeLevel,
                          u.section,
                          u.adminLevel
                        )
                      }
                      className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
                      <option value="9">9</option>
                      <option value="10">10</option>
                      <option value="11">11</option>
                      <option value="12">12</option>
                      <option value="Faculty">Faculty</option>
                    </select>
                    <select
                      aria-label={`Section for ${u.displayName}`}
                      value={u.section}
                      onChange={(e) =>
                        updateUserAssignment(
                          u.uid,
                          u.grade,
                          e.target.value as SectionCode,
                          u.adminLevel
                        )
                      }
                      className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
                      <option value="A">A</option>
                      <option value="B">B</option>
                      <option value="C">C</option>
                      <option value="All">All</option>
                    </select>
                  </div>
                </td>
                <td className="py-3 px-4">
                  <span
                    className={
                      u.active
                        ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                        : 'text-red-600 font-semibold'
                    }
                  >
                    {u.active ? 'Active' : 'Deactivated'}
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  {u.uid !== currentUser.uid && (
                    <button
                      type="button"
                      onClick={() => toggleUserActive(u.uid)}
                      className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-100 text-xs font-semibold cursor-pointer"
                    >
                      {u.active ? 'Deactivate' : 'Reactivate'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
