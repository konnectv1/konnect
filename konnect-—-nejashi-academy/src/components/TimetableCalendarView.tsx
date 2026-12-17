import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, CheckCircle2, Plus, Trash2, XCircle } from 'lucide-react';
import { useKonnect } from '../context/KonnectContext';
import type { AssignmentType, CalendarEvent, PersonalEventColor, SectionCode } from '../types/konnect';
import {
  canEditAcademicCalendar,
  canPublishAnnouncement,
  getVisibleAssignments,
  getVisibleScheduleSlots,
} from '../utils/konnectLogic';

const DAYS_FULL = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const;

export const TimetableCalendarView: React.FC = () => {
  const {
    currentUser,
    state,
    updatePreferences,
    createAssignment,
    cancelAssignment,
    toggleCompleteAssignment,
    createCalendarEvent,
    toggleCompleteCalendarEvent,
    deleteCalendarEvent,
    addScheduleSlot,
    deleteScheduleSlot,
  } = useKonnect();

  const availableGrades: ('9' | '10' | '11' | '12')[] =
    state.activeGrades.length > 0 ? state.activeGrades : ['9', '10', '11', '12'];
  const availableSections: ('A' | 'B' | 'C')[] =
    state.activeSections.length > 0 ? state.activeSections : ['A', 'B', 'C'];

  const [subTab, setSubTab] = useState<'tasks' | 'schedule' | 'calendar'>('tasks');
  const [selectedDay, setSelectedDay] = useState<string>('2026-12-15');

  // Schedule class viewer filter (Grades 9-12, Sections A-C)
  const [scheduleGrade, setScheduleGrade] = useState<'9' | '10' | '11' | '12'>(
    currentUser?.role === 'student' && currentUser.grade !== 'Faculty'
      ? currentUser.grade
      : availableGrades[0] ?? '9'
  );
  const [scheduleSection, setScheduleSection] = useState<'A' | 'B' | 'C'>(
    currentUser?.role === 'student' && currentUser.section !== 'All'
      ? currentUser.section
      : availableSections[0] ?? 'A'
  );

  // Assignment form (Teacher / Admin)
  const [asgTitle, setAsgTitle] = useState('');
  const [asgSubject, setAsgSubject] = useState('Mathematics');
  const [asgType, setAsgType] = useState<AssignmentType>('Assignment');
  const [asgGrade, setAsgGrade] = useState<'9' | '10' | '11' | '12'>(availableGrades[0] ?? '9');
  const [asgSection, setAsgSection] = useState<SectionCode>('A');
  const [asgDue, setAsgDue] = useState('2026-12-19');
  const [asgDesc, setAsgDesc] = useState('');

  // Personal or Academic Event form
  const [evtTitle, setEvtTitle] = useState('');
  const [evtDate, setEvtDate] = useState('2026-12-16');
  const [evtTime, setEvtTime] = useState('17:00');
  const [evtColor, setEvtColor] = useState<PersonalEventColor>('blue');
  const [evtScope, setEvtScope] = useState<'personal' | 'academic'>('personal');
  const [evtReminder, setEvtReminder] = useState(15);

  // Schedule slot form (Admin)
  const [slotGrade, setSlotGrade] = useState<'9' | '10' | '11' | '12'>(availableGrades[0] ?? '9');
  const [slotSection, setSlotSection] = useState<'A' | 'B' | 'C'>(availableSections[0] ?? 'A');
  const [slotDay, setSlotDay] = useState<'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri'>('Mon');
  const [slotSubject, setSlotSubject] = useState('Mathematics');
  const [slotRoom, setSlotRoom] = useState('Rm 104');
  const [slotTime, setSlotTime] = useState('08:30 – 09:20');
  const [slotTeacher, setSlotTeacher] = useState(currentUser?.displayName ?? '');

  if (!currentUser) return null;
  const canTeach = canPublishAnnouncement(currentUser);
  const canAcademicCal = canEditAcademicCalendar(currentUser);
  const activeScheduleGrade: '9' | '10' | '11' | '12' =
    currentUser.role === 'student' && currentUser.grade !== 'Faculty'
      ? currentUser.grade
      : scheduleGrade;
  const activeScheduleSection: 'A' | 'B' | 'C' =
    currentUser.role === 'student' && currentUser.section !== 'All'
      ? currentUser.section
      : scheduleSection;

  const visibleAssignments = useMemo(
    () => getVisibleAssignments(state.assignments, currentUser),
    [state.assignments, currentUser]
  );

  const visibleEvents = useMemo(
    () =>
      state.calendarEvents
        .filter((e) => e.eventScope === 'academic' || e.ownerId === currentUser.uid)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [state.calendarEvents, currentUser.uid]
  );

  const calView = state.preferences.calendarView;

  // December 2026 calendar grid (Dec 1, 2026 is Tuesday)
  const decDays = useMemo(() => {
    const arr: { date: string; dayNum: number; isWeekend: boolean }[] = [];
    for (let d = 1; d <= 31; d++) {
      const dateStr = `2026-12-${String(d).padStart(2, '0')}`;
      const dow = new Date(`${dateStr}T12:00:00Z`).getUTCDay();
      arr.push({ date: dateStr, dayNum: d, isWeekend: dow === 0 || dow === 6 });
    }
    return state.preferences.showWeekends ? arr : arr.filter((d) => !d.isWeekend);
  }, [state.preferences.showWeekends]);

  const handleCreateAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!asgTitle.trim()) return;
    createAssignment({
      title: asgTitle.trim(),
      subject: asgSubject.trim(),
      type: asgType,
      grade: asgGrade,
      section: asgSection,
      dueDate: asgDue,
      description: asgDesc.trim(),
    });
    setAsgTitle('');
    setAsgDesc('');
  };

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evtTitle.trim()) return;
    createCalendarEvent({
      title: evtTitle.trim(),
      eventScope: evtScope === 'academic' && canAcademicCal ? 'academic' : 'personal',
      category: evtScope === 'academic' && canAcademicCal ? 'Assembly' : 'Personal',
      date: evtDate,
      startTime: evtTime,
      color: evtColor,
      gradeScope: 'All',
      reminderMinutes: evtReminder,
    });
    setEvtTitle('');
  };

  const colorAccent: Record<PersonalEventColor, string> = {
    blue: 'bg-blue-600 text-white',
    cyan: 'bg-cyan-600 text-white',
    indigo: 'bg-indigo-600 text-white',
    emerald: 'bg-emerald-600 text-white',
    amber: 'bg-amber-600 text-white',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Timetable, Calendar &amp; Tasks
          </h1>
          <p className="text-sm text-slate-600 dark:text-blue-200/80">
            Academic deadlines, weekly class periods, and your personal study schedule.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-white/80 dark:bg-slate-800/90 border border-blue-200/70 dark:border-blue-400/20 w-fit">
          {(
            [
              ['tasks', 'Tasks & Assignments'],
              ['schedule', 'Class Schedule'],
              ['calendar', 'Calendar'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                subTab === id
                  ? 'bg-gradient-to-r from-[#0C2D6B] to-[#1D4ED8] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: TASKS & ASSIGNMENTS */}
      {subTab === 'tasks' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className={`${canTeach ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-4`}>
            <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 divide-y divide-slate-100 dark:divide-slate-800">
              {visibleAssignments.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  No active assignments or tests scheduled.
                </div>
              ) : (
                visibleAssignments.map((item) => {
                  const done = item.completedBy.includes(currentUser.uid);
                  return (
                    <div
                      key={item.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="text-xs text-slate-500 dark:text-blue-200/75 flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-blue-700 dark:text-sky-300">
                            {item.type}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.subject}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            Grade {item.grade}
                            {item.section !== 'All' ? `-${item.section}` : ''}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">Due {item.dueDate}</span>
                        </div>
                        <h3
                          className={`font-display text-base font-bold ${
                            done
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {item.title}
                        </h3>
                        {item.description && (
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            {item.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleCompleteAssignment(item.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                            done
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200'
                              : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-200 border border-blue-200'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{done ? 'Completed' : 'Mark Done'}</span>
                        </button>

                        {canTeach && (
                          <button
                            type="button"
                            onClick={() => cancelAssignment(item.id)}
                            aria-label={`Cancel ${item.title}`}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Cancel</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {canTeach && (
            <form
              onSubmit={handleCreateAssignment}
              className="lg:col-span-4 rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-5 space-y-3 h-fit"
            >
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Post Assignment or Test
              </h2>
              <div>
                <label htmlFor="asg-title" className="block text-xs font-semibold mb-1">
                  Title
                </label>
                <input
                  id="asg-title"
                  type="text"
                  required
                  value={asgTitle}
                  onChange={(e) => setAsgTitle(e.target.value)}
                  placeholder="e.g. Integration Quiz #2"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="asg-sub" className="block text-xs font-semibold mb-1">
                    Subject
                  </label>
                  <input
                    id="asg-sub"
                    type="text"
                    value={asgSubject}
                    onChange={(e) => setAsgSubject(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="asg-type" className="block text-xs font-semibold mb-1">
                    Type
                  </label>
                  <select
                    id="asg-type"
                    value={asgType}
                    onChange={(e) => setAsgType(e.target.value as AssignmentType)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <option value="Assignment">Assignment</option>
                    <option value="Test">Test</option>
                    <option value="Homework">Homework</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="asg-grade" className="block text-xs font-semibold mb-1">
                    Grade
                  </label>
                  <select
                    id="asg-grade"
                    value={asgGrade}
                    onChange={(e) => setAsgGrade(e.target.value as '9' | '10' | '11' | '12')}
                    className="w-full px-2 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <option value="9">9</option>
                    <option value="10">10</option>
                    <option value="11">11</option>
                    <option value="12">12</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="asg-sec" className="block text-xs font-semibold mb-1">
                    Section
                  </label>
                  <select
                    id="asg-sec"
                    value={asgSection}
                    onChange={(e) => setAsgSection(e.target.value as SectionCode)}
                    className="w-full px-2 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <option value="All">All</option>
                    <option value="A">A</option>
                    <option value="B">B</option>
                    <option value="C">C</option>
                    <option value="D">D</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="asg-due" className="block text-xs font-semibold mb-1">
                    Due
                  </label>
                  <input
                    id="asg-due"
                    type="date"
                    value={asgDue}
                    onChange={(e) => setAsgDue(e.target.value)}
                    className="w-full px-2 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
              </div>
              <textarea
                rows={2}
                value={asgDesc}
                onChange={(e) => setAsgDesc(e.target.value)}
                placeholder="Instructions..."
                aria-label="Assignment instructions"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                Create &amp; Notify Students
              </button>
            </form>
          )}
        </div>
      )}

      {/* TAB 2: WEEKLY CLASS SCHEDULE */}
      {subTab === 'schedule' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {currentUser.role === 'student'
                  ? `Your Class Timetable · Grade ${activeScheduleGrade}${activeScheduleSection}`
                  : `Viewing Schedule · Grade ${activeScheduleGrade}${activeScheduleSection}`}
              </h2>
              <p className="text-xs text-slate-500 dark:text-blue-200/75">
                {currentUser.role === 'student'
                  ? 'Schedules are scoped to your assigned high school grade and section (Grades 9–12).'
                  : 'Switch Grade (9–12) and Section (A–D) to view or manage any class timetable.'}
              </p>
            </div>

            {currentUser.role !== 'student' ? (
              <div className="flex flex-wrap items-center gap-2">
                <div>
                  <label htmlFor="view-sched-grade" className="sr-only">
                    Filter schedule grade
                  </label>
                  <select
                    id="view-sched-grade"
                    value={activeScheduleGrade}
                    onChange={(e) => {
                      const nextGrade = e.target.value as '9' | '10' | '11' | '12';
                      setScheduleGrade(nextGrade);
                      setSlotGrade(nextGrade);
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    {availableGrades.map((g) => (
                      <option key={g} value={g}>
                        Grade {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="view-sched-section" className="sr-only">
                    Filter schedule section
                  </label>
                  <select
                    id="view-sched-section"
                    value={activeScheduleSection}
                    onChange={(e) => {
                      const nextSec = e.target.value as 'A' | 'B' | 'C';
                      setScheduleSection(nextSec);
                      setSlotSection(nextSec);
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    {availableSections.map((sec) => (
                      <option key={sec} value={sec}>
                        Section {sec}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <span className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-xs font-semibold text-blue-700 dark:text-sky-300 w-fit">
                Grade {activeScheduleGrade} · Section {activeScheduleSection}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {DAYS_FULL.map((day) => {
              const slots = getVisibleScheduleSlots(
                state.schedule,
                activeScheduleGrade,
                activeScheduleSection,
                day
              );
              return (
                <div
                  key={day}
                  className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-4 space-y-3"
                >
                  <div className="font-display text-sm font-bold text-blue-900 dark:text-sky-300 border-b border-blue-100 dark:border-slate-800 pb-2">
                    {day} · Grade {activeScheduleGrade}
                    {activeScheduleSection}
                  </div>
                  {slots.length === 0 ? (
                    <p className="text-xs text-slate-400">No periods scheduled</p>
                  ) : (
                    <div className="space-y-2.5">
                      {slots.map((slot) => (
                        <div
                          key={slot.id}
                          className="p-2.5 rounded-xl bg-blue-50/70 dark:bg-slate-800/70 space-y-0.5 relative group"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <div className="text-xs font-mono text-blue-700 dark:text-sky-300">
                              P{slot.period} · {slot.timeRange}
                            </div>
                            {currentUser.role === 'admin' && (
                              <button
                                type="button"
                                onClick={() => deleteScheduleSlot(slot.id)}
                                aria-label={`Remove ${slot.subject} from ${day} Grade ${slot.grade}${slot.section}`}
                                className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {slot.subject}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {slot.room} · {slot.teacherName}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {currentUser.role === 'admin' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!slotSubject.trim() || !slotTime.trim() || !slotRoom.trim()) return;
                const periodNumber =
                  state.schedule.filter(
                    (s) =>
                      s.day === slotDay &&
                      s.grade === slotGrade &&
                      s.section === slotSection
                  ).length + 1;
                addScheduleSlot({
                  day: slotDay,
                  period: periodNumber,
                  timeRange: slotTime.trim(),
                  subject: slotSubject.trim(),
                  room: slotRoom.trim(),
                  teacherName: slotTeacher.trim() || currentUser.displayName,
                  grade: slotGrade,
                  section: slotSection,
                });
                setScheduleGrade(slotGrade);
                setScheduleSection(slotSection);
              }}
              className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 p-5 space-y-3"
            >
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Add Class Period (Any Grade 9–12 &amp; Section)
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="slot-grade" className="block text-xs font-semibold mb-1">
                    Grade
                  </label>
                  <select
                    id="slot-grade"
                    value={slotGrade}
                    onChange={(e) => setSlotGrade(e.target.value as '9' | '10' | '11' | '12')}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    {availableGrades.map((g) => (
                      <option key={g} value={g}>
                        Grade {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="slot-section" className="block text-xs font-semibold mb-1">
                    Section
                  </label>
                  <select
                    id="slot-section"
                    value={slotSection}
                    onChange={(e) => setSlotSection(e.target.value as 'A' | 'B' | 'C')}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    {availableSections.map((sec) => (
                      <option key={sec} value={sec}>
                        Section {sec}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="slot-day" className="block text-xs font-semibold mb-1">
                    Day
                  </label>
                  <select
                    id="slot-day"
                    value={slotDay}
                    onChange={(e) => setSlotDay(e.target.value as typeof slotDay)}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    {DAYS_FULL.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="slot-subject" className="block text-xs font-semibold mb-1">
                    Subject
                  </label>
                  <input
                    id="slot-subject"
                    type="text"
                    required
                    list="academy-subjects-list"
                    value={slotSubject}
                    onChange={(e) => setSlotSubject(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  {state.subjectsCatalog.length > 0 && (
                    <datalist id="academy-subjects-list">
                      {state.subjectsCatalog.map((sub) => (
                        <option key={sub} value={sub} />
                      ))}
                    </datalist>
                  )}
                </div>
                <div>
                  <label htmlFor="slot-time" className="block text-xs font-semibold mb-1">
                    Time
                  </label>
                  <input
                    id="slot-time"
                    type="text"
                    required
                    value={slotTime}
                    onChange={(e) => setSlotTime(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="slot-room" className="block text-xs font-semibold mb-1">
                    Room
                  </label>
                  <input
                    id="slot-room"
                    type="text"
                    required
                    value={slotRoom}
                    onChange={(e) => setSlotRoom(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="slot-teacher" className="block text-xs font-semibold mb-1">
                    Teacher
                  </label>
                  <input
                    id="slot-teacher"
                    type="text"
                    value={slotTeacher}
                    onChange={(e) => setSlotTeacher(e.target.value)}
                    placeholder="Instructor name"
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Add Class Period
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 3: CALENDAR (MONTH / WEEK / DAY / AGENDA + PERSONAL EVENTS) */}
      {subTab === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-4">
            {/* Calendar View Switcher & Weekend Toggle */}
            <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-blue-50/80 dark:bg-slate-800/80">
                {(['month', 'week', 'day', 'agenda'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => updatePreferences({ calendarView: v })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                      calView === v
                        ? 'bg-white dark:bg-blue-600 text-blue-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-4 text-xs">
                <span className="font-display font-bold text-slate-800 dark:text-white">
                  December 2026
                </span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={state.preferences.showWeekends}
                    onChange={(e) => updatePreferences({ showWeekends: e.target.checked })}
                  />
                  <span>Show Weekends</span>
                </label>
              </div>
            </div>

            {calView === 'month' && (
              <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 p-4">
                <div
                  className={`grid gap-2 ${
                    state.preferences.showWeekends ? 'grid-cols-7' : 'grid-cols-5'
                  }`}
                >
                  {decDays.map((d) => {
                    const dayEvts = visibleEvents.filter((e) => e.date === d.date);
                    const isToday = d.date === '2026-12-14';
                    const isSelected = d.date === selectedDay;
                    return (
                      <button
                        key={d.date}
                        type="button"
                        onClick={() => setSelectedDay(d.date)}
                        className={`min-h-[82px] p-2 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                          isToday
                            ? 'bg-gradient-to-br from-[#0C2D6B] to-[#1D4ED8] text-white border-blue-500'
                            : isSelected
                            ? 'bg-blue-50 dark:bg-blue-900/40 border-blue-500'
                            : 'bg-slate-50/70 dark:bg-slate-900/50 border-slate-200/70 dark:border-slate-800 hover:border-blue-300'
                        }`}
                      >
                        <span className="font-mono text-xs font-bold">{d.dayNum}</span>
                        <div className="space-y-1">
                          {dayEvts.slice(0, 2).map((ev) => (
                            <div
                              key={ev.id}
                              className={`text-[10px] px-1.5 py-0.5 rounded truncate ${
                                isToday ? 'bg-white/20 text-white' : colorAccent[ev.color]
                              }`}
                            >
                              {ev.title}
                            </div>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {calView === 'week' && (
              <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3">
                {['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'].map(
                  (dateStr) => {
                    const evts = visibleEvents.filter((e) => e.date === dateStr);
                    return (
                      <div
                        key={dateStr}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 space-y-2"
                      >
                        <div className="font-mono text-xs font-bold text-blue-700 dark:text-sky-300">
                          {dateStr.slice(5)}
                        </div>
                        {evts.length === 0 ? (
                          <p className="text-[11px] text-slate-400">Clear</p>
                        ) : (
                          evts.map((e) => (
                            <div
                              key={e.id}
                              className={`p-2 rounded-lg text-xs ${colorAccent[e.color]}`}
                            >
                              {e.startTime} {e.title}
                            </div>
                          ))
                        )}
                      </div>
                    );
                  }
                )}
              </div>
            )}

            {(calView === 'day' || calView === 'agenda') && (
              <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 divide-y divide-slate-100 dark:divide-slate-800">
                {(calView === 'day'
                  ? visibleEvents.filter((e) => e.date === selectedDay)
                  : visibleEvents
                ).map((ev: CalendarEvent) => (
                  <div key={ev.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-mono text-slate-500 dark:text-blue-200/75">
                        {ev.date} · {ev.startTime} ·{' '}
                        {ev.eventScope === 'academic' ? 'Academic Calendar' : 'Personal'}
                      </div>
                      <div
                        className={`text-sm font-bold mt-0.5 ${
                          ev.completed ? 'line-through text-slate-400' : ''
                        }`}
                      >
                        {ev.title}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {ev.eventScope === 'personal' && (
                        <>
                          <button
                            type="button"
                            onClick={() => toggleCompleteCalendarEvent(ev.id)}
                            className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
                          >
                            {ev.completed ? 'Undo' : 'Done'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteCalendarEvent(ev.id)}
                            aria-label={`Delete ${ev.title}`}
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Panel: Create Personal / Academic Event */}
          <form
            onSubmit={handleCreateEvent}
            className="lg:col-span-4 rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-5 space-y-3.5 h-fit"
          >
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Add Calendar Event</span>
            </h2>
            <div>
              <label htmlFor="evt-title" className="block text-xs font-semibold mb-1">
                Event Title
              </label>
              <input
                id="evt-title"
                type="text"
                required
                value={evtTitle}
                onChange={(e) => setEvtTitle(e.target.value)}
                placeholder="e.g. Chemistry Chapter 7 Review"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>

            {canAcademicCal && (
              <div>
                <label htmlFor="evt-scope" className="block text-xs font-semibold mb-1">
                  Calendar Scope
                </label>
                <select
                  id="evt-scope"
                  value={evtScope}
                  onChange={(e) => setEvtScope(e.target.value as 'personal' | 'academic')}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <option value="personal">Personal Event</option>
                  <option value="academic">School Academic Calendar (Admin)</option>
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="evt-date" className="block text-xs font-semibold mb-1">
                  Date
                </label>
                <input
                  id="evt-date"
                  type="date"
                  value={evtDate}
                  onChange={(e) => setEvtDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
              <div>
                <label htmlFor="evt-time" className="block text-xs font-semibold mb-1">
                  Time
                </label>
                <input
                  id="evt-time"
                  type="time"
                  value={evtTime}
                  onChange={(e) => setEvtTime(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="evt-color" className="block text-xs font-semibold mb-1">
                  Color Label
                </label>
                <select
                  id="evt-color"
                  value={evtColor}
                  onChange={(e) => setEvtColor(e.target.value as PersonalEventColor)}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <option value="blue">Royal Blue</option>
                  <option value="cyan">Sky Cyan</option>
                  <option value="indigo">Deep Indigo</option>
                  <option value="emerald">Emerald</option>
                  <option value="amber">Amber</option>
                </select>
              </div>
              <div>
                <label htmlFor="evt-rem" className="block text-xs font-semibold mb-1">
                  Reminder
                </label>
                <select
                  id="evt-rem"
                  value={evtReminder}
                  onChange={(e) => setEvtReminder(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <option value={15}>15 min before</option>
                  <option value={30}>30 min before</option>
                  <option value={60}>1 hour before</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#0C2D6B] to-[#1D4ED8] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Save Event</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
