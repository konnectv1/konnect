import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Coffee,
  EyeOff,
  Lock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useKonnect } from '../context/KonnectContext';
import { audioEngine, type AmbientPreset } from '../utils/audioFx';
import { getVisibleAssignments } from '../utils/konnectLogic';

export const FocusHubView: React.FC = () => {
  const {
    currentUser,
    state,
    recordFocusSession,
    createBoast,
    createFocusRoom,
    joinFocusRoom,
    leaveFocusRoom,
    updatePreferences,
  } = useKonnect();

  const [tab, setTab] = useState<'solo' | 'rooms' | 'leaderboard'>('solo');
  const [durationMins, setDurationMins] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [running, setRunning] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [customTask, setCustomTask] = useState<string>('Midterm Deep Revision');
  const [ambient, setAmbient] = useState<AmbientPreset>('none');
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [lastCompletedMinutes, setLastCompletedMinutes] = useState(0);
  const [boastCaption, setBoastCaption] = useState('');
  const [boastShared, setBoastShared] = useState(false);

  // Room creator
  const [roomName, setRoomName] = useState('');
  const [roomTopic, setRoomTopic] = useState('');
  const [roomPublic, setRoomPublic] = useState(true);

  const tasks = useMemo(
    () => (currentUser ? getVisibleAssignments(state.assignments, currentUser) : []),
    [state.assignments, currentUser]
  );

  // Countdown tick
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          audioEngine.playTone('bell');
          const taskName =
            tasks.find((t) => t.id === selectedTaskId)?.title || customTask || 'Independent Study';
          recordFocusSession(taskName, durationMins, selectedTaskId || undefined);
          setLastCompletedMinutes(durationMins);
          setBoastShared(false);
          setShowSummaryModal(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, durationMins, tasks, selectedTaskId, customTask, recordFocusSession]);

  // Stop ambient sound when leaving Focus Hub
  useEffect(() => {
    return () => {
      audioEngine.stopAmbient();
    };
  }, []);

  if (!currentUser) return null;

  const handleSelectDuration = (mins: number) => {
    setRunning(false);
    setDurationMins(mins);
    setSecondsLeft(mins * 60);
  };

  const handleAmbientChange = (preset: AmbientPreset) => {
    setAmbient(preset);
    if (preset === 'none') {
      audioEngine.stopAmbient();
    } else {
      audioEngine.startAmbient(preset, 0.25);
    }
  };

  const handleExtend5 = () => {
    setSecondsLeft((s) => s + 5 * 60);
    setDurationMins((m) => m + 5);
    setRunning(true);
  };

  const handleEndSessionNow = () => {
    setRunning(false);
    const elapsedSeconds = Math.max(60, durationMins * 60 - secondsLeft);
    const completedMins = Math.max(1, Math.round(elapsedSeconds / 60));
    const taskName =
      tasks.find((t) => t.id === selectedTaskId)?.title || customTask || 'Independent Study';
    recordFocusSession(taskName, completedMins, selectedTaskId || undefined);
    setLastCompletedMinutes(completedMins);
    setBoastShared(false);
    setShowSummaryModal(true);
    setSecondsLeft(durationMins * 60);
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const elapsedMins = Math.floor((durationMins * 60 - secondsLeft) / 60);
  const showBreakSuggestion = elapsedMins >= 30;

  const focusLeaderboard = useMemo(
    () =>
      [...state.users]
        .filter((u) => u.role === 'student')
        .sort((a, b) => b.focusMinutes - a.focusMinutes),
    [state.users]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Focus Hub
          </h1>
          <p className="text-sm text-slate-600 dark:text-blue-200/80">
            Distraction-free study sprints, ambient soundscapes, and Nejashi-only group rooms.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-white/80 dark:bg-slate-800/90 border border-blue-200/70 dark:border-blue-400/20 w-fit">
          {(
            [
              ['solo', 'Solo Timer'],
              ['rooms', 'Nejashi Group Rooms'],
              ['leaderboard', 'Focus Streaks'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === id
                  ? 'bg-gradient-to-r from-[#0C2D6B] to-[#1D4ED8] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: SOLO FOCUS TIMER */}
      {tab === 'solo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Timer Glass Stage */}
          <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-[#061530] via-[#0B224C] to-[#163F8A] text-white p-7 sm:p-8 shadow-2xl border border-blue-400/25 flex flex-col justify-between gap-6">
            <div className="flex items-center justify-between gap-3">
              <div className="text-xs font-medium text-sky-300">
                {running ? 'Active Focus Sprint' : 'Ready for Deep Work'} · Streak{' '}
                {currentUser.streakDays} days
              </div>
              <button
                type="button"
                onClick={() =>
                  updatePreferences({
                    distractionFreeFocus: !state.preferences.distractionFreeFocus,
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {state.preferences.distractionFreeFocus ? 'Standard View' : 'Distraction-Free'}
                </span>
              </button>
            </div>

            <div className="text-center py-4 space-y-3">
              <div
                aria-live="polite"
                className="font-mono text-6xl sm:text-7xl font-bold tracking-tight text-white"
              >
                {mm}:{ss}
              </div>
              <p className="text-sm text-blue-100/85">
                {tasks.find((t) => t.id === selectedTaskId)?.title || customTask}
              </p>
              {running && (
                <p className="text-xs text-sky-300">
                  Stay focused—keep social tabs closed until the bell chimes.
                </p>
              )}
              {showBreakSuggestion && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-400/20 border border-amber-300/30 text-amber-200 text-xs">
                  <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>You&apos;ve crossed 30 minutes—consider a 5-minute stretch break soon.</span>
                </div>
              )}
            </div>

            {/* Duration Presets & Controls */}
            <div className="space-y-4">
              <div className="flex flex-wrap justify-center gap-2">
                {[15, 25, 45, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleSelectDuration(m)}
                    className={`px-3.5 py-1.5 rounded-lg font-mono text-xs font-semibold transition-colors cursor-pointer ${
                      durationMins === m
                        ? 'bg-white text-[#0A2252]'
                        : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="px-6 py-2.5 rounded-xl bg-white text-[#0A2252] hover:bg-blue-50 text-sm font-bold flex items-center gap-2 cursor-pointer"
                >
                  {running ? (
                    <>
                      <Pause className="w-4 h-4" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" aria-hidden="true" />
                      <span>Start Sprint</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleExtend5}
                  className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer"
                >
                  +5 Min
                </button>

                <button
                  type="button"
                  onClick={handleEndSessionNow}
                  className="px-4 py-2.5 rounded-xl bg-sky-400/20 hover:bg-sky-400/30 border border-sky-300/30 text-sky-100 text-xs font-semibold cursor-pointer"
                >
                  Complete &amp; Log
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setSecondsLeft(durationMins * 60);
                  }}
                  aria-label="Reset focus timer"
                  className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Panel: Task Selector & Ambient Soundscape */}
          {!state.preferences.distractionFreeFocus && (
            <div className="lg:col-span-5 space-y-5">
              <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-5 space-y-3">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Target Study Task
                </h2>
                <div>
                  <label htmlFor="focus-task-select" className="block text-xs font-semibold mb-1">
                    Pick from Academic Tasks
                  </label>
                  <select
                    id="focus-task-select"
                    value={selectedTaskId}
                    onChange={(e) => setSelectedTaskId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <option value="">Custom Study Goal</option>
                    {tasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.subject}: {t.title}
                      </option>
                    ))}
                  </select>
                </div>

                {!selectedTaskId && (
                  <div>
                    <label htmlFor="focus-custom-task" className="block text-xs font-semibold mb-1">
                      Custom Task Label
                    </label>
                    <input
                      id="focus-custom-task"
                      type="text"
                      value={customTask}
                      onChange={(e) => setCustomTask(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-5 space-y-3">
                <h2 className="font-display text-base font-bold flex items-center gap-2">
                  {ambient === 'none' ? (
                    <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-blue-600" aria-hidden="true" />
                  )}
                  <span>Ambient Soundscape</span>
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['none', 'Silent'],
                      ['rain', 'Gentle Rain'],
                      ['cafe', 'Library Café'],
                      ['deep', 'Harmonic Drone'],
                    ] as [AmbientPreset, string][]
                  ).map(([preset, label]) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleAmbientChange(preset)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                        ambient === preset
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: NEJASHI-ONLY GROUP FOCUS ROOMS */}
      {tab === 'rooms' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.focusRooms.length === 0 ? (
              <div className="md:col-span-2 rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-10 text-center space-y-2">
                <Users className="w-8 h-8 text-blue-500 mx-auto" aria-hidden="true" />
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  No focus rooms open yet
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Use the form to launch the first Nejashi Academy study room.
                </p>
              </div>
            ) : (
              state.focusRooms.map((room) => {
                const joined = room.participantIds.includes(currentUser.uid);
                return (
                  <div
                    key={room.id}
                    className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="text-xs text-slate-500 dark:text-blue-200/75 flex items-center justify-between">
                        <span className="flex items-center gap-1">
                          {!room.isPublic && <Lock className="w-3 h-3" aria-hidden="true" />}
                          <span>
                            {room.isPublic
                              ? 'Nejashi Public Room'
                              : `Private · Code ${room.inviteCode}`}
                          </span>
                        </span>
                        <span className="font-mono">
                          {room.participantIds.length}/{room.capacity}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {room.name}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{room.topic}</p>
                      <div className="text-xs font-mono text-blue-700 dark:text-sky-300 pt-1">
                        Host: {room.hostName} · Group Streak {room.groupStreakMinutes}m
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => (joined ? leaveFocusRoom(room.id) : joinFocusRoom(room.id))}
                      className={`w-full py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                        joined
                          ? 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200'
                          : 'bg-gradient-to-r from-[#0C2D6B] to-[#1D4ED8] text-white'
                      }`}
                    >
                      {joined ? 'Leave Study Room' : 'Join Room'}
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!roomName.trim()) return;
              createFocusRoom(roomName, roomTopic, roomPublic, 12);
              setRoomName('');
              setRoomTopic('');
            }}
            className="lg:col-span-4 rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 p-5 space-y-3 h-fit"
          >
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Host Nejashi Focus Room</span>
            </h2>
            <div>
              <label className="block text-xs font-semibold mb-1">Room Name</label>
              <input
                type="text"
                required
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="e.g. Grade 11 Biology Revision"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Study Topic</label>
              <input
                type="text"
                value={roomTopic}
                onChange={(e) => setRoomTopic(e.target.value)}
                placeholder="e.g. Cellular Respiration Past Papers"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={roomPublic}
                onChange={(e) => setRoomPublic(e.target.checked)}
              />
              <span>Public to all Nejashi Academy Students</span>
            </label>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Open Focus Room</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: FOCUS LEADERBOARDS */}
      {tab === 'leaderboard' && (
        <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 overflow-hidden">
          <div className="p-5 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-lg font-bold">Total Focus Time Leaderboard</h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {focusLeaderboard.map((stu, idx) => (
              <div key={stu.uid} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-bold text-blue-700 dark:text-sky-300 w-6">
                    #{idx + 1}
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {stu.displayName}
                    </div>
                    <div className="text-xs text-slate-500">
                      Grade {stu.grade}
                      {stu.section} · {stu.streakDays}-day streak
                    </div>
                  </div>
                </div>
                <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                  {stu.focusMinutes} min
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Session Completed + Optional Boast Modal */}
      {showSummaryModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Focus session complete"
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B1E3F] border border-blue-200 dark:border-blue-400/25 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-blue-700 dark:text-sky-300">
              <Award className="w-5 h-5" aria-hidden="true" />
              <span className="text-xs font-bold uppercase tracking-wider">Session Recorded</span>
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {lastCompletedMinutes} Minutes Logged
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              You earned +{lastCompletedMinutes * 3} Academy XP. Would you like to share an optional
              Boast to the dashboard feed?
            </p>

            {!boastShared ? (
              <div className="space-y-3">
                <input
                  type="text"
                  value={boastCaption}
                  onChange={(e) => setBoastCaption(e.target.value)}
                  placeholder="Optional note (e.g. Finished Calculus Unit 4!)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSummaryModal(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
                  >
                    Skip
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      createBoast(
                        'focus',
                        `${lastCompletedMinutes}-Minute Focus Sprint`,
                        `${lastCompletedMinutes} min · Focus Hub`,
                        boastCaption || 'Completed a distraction-free study block.'
                      );
                      setBoastShared(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Publish Boast</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Boast published to the Academy Dashboard feed!
                </div>
                <button
                  type="button"
                  onClick={() => setShowSummaryModal(false)}
                  className="w-full py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
