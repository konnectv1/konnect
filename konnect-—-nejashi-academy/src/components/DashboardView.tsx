import React from 'react';
import {
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Database,
  FolderOpen,
  Gamepad2,
  Heart,
  Megaphone,
  Shield,
  Timer,
  Users,
} from 'lucide-react';
import { useKonnect } from '../context/KonnectContext';
import {
  getAchievementBadges,
  getScheduleWeekday,
  getTodayScheduleForUser,
  getVisibleAnnouncements,
  getVisibleAssignments,
} from '../utils/konnectLogic';

export const DashboardView: React.FC = () => {
  const { currentUser, state, setActiveSection, toggleCheerBoast, toggleCompleteAssignment } =
    useKonnect();

  if (!currentUser) return null;

  const visibleAnnouncements = getVisibleAnnouncements(state.announcements, currentUser).slice(0, 3);
  const visibleAssignments = getVisibleAssignments(state.assignments, currentUser);
  const pendingAssignments = visibleAssignments.filter(
    (a) => !a.completedBy.includes(currentUser.uid)
  );
  const todayWeekday = getScheduleWeekday();
  const todaySchedule = getTodayScheduleForUser(state.schedule, currentUser, todayWeekday).slice(0, 4);
  const unlockedBadges = getAchievementBadges(currentUser).filter((b) => b.unlocked).length;

  return (
    <div className="space-y-8">
      {/* Dark Blue Gradient Glass Hero Banner */}
      <section className="rounded-2xl bg-gradient-to-br from-[#061530] via-[#0D2B63] to-[#1D4ED8] text-white p-6 sm:p-8 shadow-[0_20px_50px_rgba(12,35,75,0.25)] border border-blue-400/25 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-72 h-72 rounded-full bg-sky-400/20 blur-3xl"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-sky-300">
              Nejashi Academy here starts the success story ·{' '}
              {currentUser.role === 'student'
                ? `Grade ${currentUser.grade} Section ${currentUser.section}`
                : currentUser.role === 'teacher'
                ? 'Faculty Workspace'
                : 'Administration Console'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              Welcome back, {currentUser.displayName}
            </h1>
            <p className="text-sm text-blue-100/85 leading-relaxed">
              {currentUser.role === 'student'
                ? pendingAssignments.length === 0 && currentUser.streakDays === 0
                  ? 'Your workspace is ready. No assignments, announcements, or study sprints recorded yet.'
                  : `You have ${pendingAssignments.length} upcoming academic tasks and a ${currentUser.streakDays}-day study streak.`
                : currentUser.role === 'teacher'
                ? 'Publish announcements, upload class resources, and track section assignments in real time.'
                : 'Manage student & teacher accounts, grade sections, academic calendar events, and campus announcements.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection('focus')}
              className="px-4 py-2.5 rounded-xl bg-white text-[#0A2252] hover:bg-blue-50 text-xs font-bold shadow-sm transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Timer className="w-4 h-4" aria-hidden="true" />
              <span>Start Focus Session</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveSection(currentUser.role === 'admin' ? 'admin' : 'timetable')
              }
              className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              {currentUser.role === 'admin' ? (
                <>
                  <Shield className="w-4 h-4" aria-hidden="true" />
                  <span>Manage Academy</span>
                </>
              ) : (
                <>
                  <Calendar className="w-4 h-4" aria-hidden="true" />
                  <span>View Schedule</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 4-Column Real Metrics Strip */}
        <div className="relative z-10 mt-6 pt-6 border-t border-white/15 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/15 p-4">
            <div className="text-xs text-blue-200">Pending Tasks</div>
            <div className="font-mono text-2xl font-bold mt-1">{pendingAssignments.length}</div>
          </div>
          <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/15 p-4">
            <div className="text-xs text-blue-200">Focus Minutes</div>
            <div className="font-mono text-2xl font-bold mt-1">{currentUser.focusMinutes}m</div>
          </div>
          <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/15 p-4">
            <div className="text-xs text-blue-200">Academy XP</div>
            <div className="font-mono text-2xl font-bold mt-1">{currentUser.xp}</div>
          </div>
          <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/15 p-4">
            <div className="text-xs text-blue-200">Badges Unlocked</div>
            <div className="font-mono text-2xl font-bold mt-1">{unlockedBadges} / 4</div>
          </div>
        </div>
      </section>

      {currentUser.role === 'admin' && !state.initialized && (
        <section className="rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-300/80 dark:border-amber-600/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 shrink-0">
              <Database className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Academy Database Not Created Yet
              </h2>
              <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                Initialize Grades 9–12, sections, subject catalog, and homeroom channels from the
                Admin Console.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('admin')}
            className="px-4 py-2 rounded-xl bg-[#0C2D6B] hover:bg-[#092356] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Create Academy Database
          </button>
        </section>
      )}

      {/* Main 2-Column Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Tasks & Announcements */}
        <div className="lg:col-span-7 space-y-6">
          {/* Pending Assignments & Tasks */}
          <section className="rounded-2xl bg-white/80 dark:bg-[#0B1E3F]/80 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 shadow-[0_8px_32px_rgba(12,35,75,0.06)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Upcoming Tasks &amp; Assignments
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('timetable')}
                className="text-xs font-semibold text-blue-700 dark:text-sky-300 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Tasks</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {visibleAssignments.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No active assignments right now.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleAssignments.slice(0, 4).map((task) => {
                  const done = task.completedBy.includes(currentUser.uid);
                  return (
                    <div key={task.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-sm font-semibold truncate ${
                            done
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {task.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="whitespace-nowrap">{task.subject}</span>
                          <span aria-hidden="true">·</span>
                          <span className="whitespace-nowrap">{task.type}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono whitespace-nowrap">Due {task.dueDate}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleCompleteAssignment(task.id)}
                        aria-label={`Mark ${task.title} as ${done ? 'pending' : 'complete'}`}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer flex items-center gap-1.5 ${
                          done
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-200 border border-blue-200 dark:border-blue-800 hover:bg-blue-100'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{done ? 'Done' : 'Complete'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Latest Announcements */}
          <section className="rounded-2xl bg-white/80 dark:bg-[#0B1E3F]/80 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 shadow-[0_8px_32px_rgba(12,35,75,0.06)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Latest Announcements
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('announcements')}
                className="text-xs font-semibold text-blue-700 dark:text-sky-300 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>All Updates</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {visibleAnnouncements.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
                No announcements for your grade/section yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleAnnouncements.map((ann) => (
                  <article key={ann.id} className="py-3.5 space-y-1.5">
                    <div className="text-xs text-slate-500 dark:text-blue-200/70 flex items-center gap-2">
                      {ann.urgent && (
                        <>
                          <span className="font-semibold text-red-600 dark:text-red-400">
                            Urgent
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span>{ann.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Grade {ann.targetGrade}
                        {ann.targetSection !== 'All' ? `-${ann.targetSection}` : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ann.authorName}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {ann.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                      {ann.body}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Schedule & Boasts Feed */}
        <div className="lg:col-span-5 space-y-6">
          {/* Today's Class Schedule */}
          <section className="rounded-2xl bg-white/80 dark:bg-[#0B1E3F]/80 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 shadow-[0_8px_32px_rgba(12,35,75,0.06)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Today&apos;s Classes
              </h2>
              <span className="text-xs font-mono text-slate-500 dark:text-blue-200/70">
                {todayWeekday} ·{' '}
                {currentUser.grade === 'Faculty'
                  ? 'All Grades'
                  : `Grade ${currentUser.grade}${currentUser.section}`}
              </span>
            </div>
            {todaySchedule.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
                No classes scheduled for {todayWeekday} yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {todaySchedule.map((slot) => (
                  <div key={slot.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {slot.subject}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {currentUser.role !== 'student' ? `Grade ${slot.grade}${slot.section} · ` : ''}
                        {slot.teacherName} · {slot.room}
                      </div>
                    </div>
                    <div className="text-xs font-mono text-blue-700 dark:text-sky-300 flex items-center gap-1 shrink-0">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{slot.timeRange}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Boasts Feed (with Designed Empty State) */}
          <section className="rounded-2xl bg-white/80 dark:bg-[#0B1E3F]/80 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 shadow-[0_8px_32px_rgba(12,35,75,0.06)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Academy Boasts Feed
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('trophy3d')}
                className="text-xs font-semibold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer"
              >
                3D Trophies
              </button>
            </div>

            {state.boasts.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <Award className="w-8 h-8 text-blue-500 mx-auto" aria-hidden="true" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  No Boasts shared yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                  Finish a study sprint in Focus Hub or set a personal best in Game Hub to share an
                  optional achievement boast.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveSection('games')}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
                >
                  Open Game Hub
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.boasts.slice(0, 4).map((b) => {
                  const cheered = b.cheeredBy.includes(currentUser.uid);
                  return (
                    <article key={b.id} className="py-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-blue-200/75">
                        <span className="font-semibold text-slate-800 dark:text-white">
                          {b.userName} · Grade {b.grade}
                          {b.section !== 'All' ? b.section : ''}
                        </span>
                        <span className="font-mono text-blue-700 dark:text-sky-300">
                          {b.metricLabel}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {b.title}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{b.caption}</p>
                      <button
                        type="button"
                        onClick={() => toggleCheerBoast(b.id)}
                        className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          cheered
                            ? 'text-blue-700 dark:text-sky-300 font-semibold'
                            : 'text-slate-500 dark:text-slate-400 hover:text-blue-700'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${cheered ? 'fill-current' : ''}`} />
                        <span className="font-mono">{b.cheeredBy.length}</span>
                        <span>Cheers</span>
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Quick Access Shortcuts */}
          <section className="grid grid-cols-2 gap-3">
            {[
              { id: 'resources' as const, label: 'Study Library', icon: FolderOpen },
              { id: 'community' as const, label: 'Class Forums', icon: Users },
              { id: 'games' as const, label: 'Game Hub', icon: Gamepad2 },
              { id: 'announcements' as const, label: 'Notices', icon: Megaphone },
            ].map((q) => {
              const Icon = q.icon;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setActiveSection(q.id)}
                  className="p-4 rounded-2xl bg-white/80 dark:bg-[#0B1E3F]/80 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 hover:border-blue-400 text-left transition-all cursor-pointer flex items-center gap-3"
                >
                  <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-900/50 text-blue-700 dark:text-sky-300">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {q.label}
                  </span>
                </button>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
};
