import React, { useState } from 'react';
import { Award, KeyRound, Moon, Sun, User } from 'lucide-react';
import { useKonnect } from '../context/KonnectContext';
import { getAchievementBadges } from '../utils/konnectLogic';

export const ProfileView: React.FC = () => {
  const { currentUser, state, updateProfile, updatePreferences } = useKonnect();
  const [displayName, setDisplayName] = useState(currentUser?.displayName || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [newPassword, setNewPassword] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  if (!currentUser) return null;
  const badges = getAchievementBadges(currentUser);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      displayName: displayName.trim() || currentUser.displayName,
      bio: bio.trim(),
      mustChangePassword: newPassword.trim() ? false : currentUser.mustChangePassword,
    });
    setNewPassword('');
    setSavedMsg('Profile & account preferences updated.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Profile &amp; Account Settings
        </h1>
        <p className="text-sm text-slate-600 dark:text-blue-200/80">
          Your Nejashi Academy record, achievements, and interface preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Profile Card & Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-6 space-y-5"
        >
          <div className="flex items-center gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            {currentUser.avatarUrl ? (
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.displayName}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover border border-blue-200"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0C2D6B] to-[#1D4ED8] text-white flex items-center justify-center">
                <User className="w-7 h-7" />
              </div>
            )}
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {currentUser.displayName}
              </h2>
              <div className="text-xs text-slate-500 dark:text-blue-200/75">
                {currentUser.studentId} · {currentUser.role.toUpperCase()} ·{' '}
                {currentUser.grade === 'Faculty'
                  ? 'Faculty'
                  : `Grade ${currentUser.grade}${currentUser.section}`}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-semibold mb-1">
                Display Name
              </label>
              <input
                id="prof-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prof-pass" className="block text-xs font-semibold mb-1">
                Change Password
              </label>
              <div className="relative">
                <KeyRound
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="prof-pass"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="prof-bio" className="block text-xs font-semibold mb-1">
              Academic Bio &amp; Clubs
            </label>
            <textarea
              id="prof-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() =>
                updatePreferences({
                  theme: state.preferences.theme === 'light' ? 'dark' : 'light',
                })
              }
              className="px-4 py-2 rounded-xl bg-blue-50 dark:bg-slate-800 text-xs font-semibold flex items-center gap-2 cursor-pointer"
            >
              {state.preferences.theme === 'light' ? (
                <Moon className="w-4 h-4 text-blue-700" />
              ) : (
                <Sun className="w-4 h-4 text-amber-400" />
              )}
              <span>
                Theme: {state.preferences.theme === 'light' ? 'Ice Blue Glass' : 'Dark Navy Glass'}
              </span>
            </button>

            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#0C2D6B] to-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
            >
              Save Changes
            </button>
          </div>
          {savedMsg && (
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {savedMsg}
            </p>
          )}
        </form>

        {/* Right: Stats & Achievements */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-gradient-to-br from-[#061530] to-[#133B7C] text-white p-6 grid grid-cols-3 gap-3 text-center">
            <div>
              <div className="text-xs text-blue-200">XP</div>
              <div className="font-mono text-xl font-bold mt-1">{currentUser.xp}</div>
            </div>
            <div>
              <div className="text-xs text-blue-200">Focus</div>
              <div className="font-mono text-xl font-bold mt-1">{currentUser.focusMinutes}m</div>
            </div>
            <div>
              <div className="text-xs text-blue-200">Streak</div>
              <div className="font-mono text-xl font-bold mt-1">{currentUser.streakDays}d</div>
            </div>
          </div>

          <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 p-6 space-y-3">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Award className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Achievements</span>
            </h2>
            <div className="space-y-2.5">
              {badges.map((b) => (
                <div
                  key={b.id}
                  className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                    b.unlocked
                      ? 'bg-blue-50/70 dark:bg-blue-900/30 border-blue-200 dark:border-sky-400/30'
                      : 'opacity-55 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{b.title}</div>
                    <div className="text-slate-500 dark:text-slate-300">{b.description}</div>
                  </div>
                  <span className="font-mono font-semibold text-blue-700 dark:text-sky-300 shrink-0">
                    {b.unlocked ? b.tier : 'Locked'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
