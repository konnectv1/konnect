import React, { useMemo } from 'react';
import { Check, Trophy, UserPlus, Users, X } from 'lucide-react';
import { useKonnect } from '../context/KonnectContext';

export const FriendsView: React.FC = () => {
  const { currentUser, state, sendFriendRequest, respondFriendRequest } = useKonnect();

  if (!currentUser) return null;

  const incomingRequests = useMemo(
    () =>
      state.friendRequests.filter(
        (fr) => fr.toUid === currentUser.uid && fr.status === 'pending'
      ),
    [state.friendRequests, currentUser.uid]
  );

  const acceptedFriendUids = useMemo(() => {
    const set = new Set<string>();
    for (const fr of state.friendRequests) {
      if (fr.status === 'accepted') {
        if (fr.fromUid === currentUser.uid) set.add(fr.toUid);
        if (fr.toUid === currentUser.uid) set.add(fr.fromUid);
      }
    }
    return set;
  }, [state.friendRequests, currentUser.uid]);

  const friendsLeaderboard = useMemo(() => {
    const ids = new Set<string>([currentUser.uid, ...acceptedFriendUids]);
    return state.users
      .filter((u) => ids.has(u.uid))
      .sort((a, b) => b.xp - a.xp);
  }, [state.users, acceptedFriendUids, currentUser.uid]);

  const discoverPeers = useMemo(() => {
    return state.users.filter((u) => {
      if (u.uid === currentUser.uid || u.role !== 'student' || !u.active) return false;
      if (acceptedFriendUids.has(u.uid)) return false;
      return true;
    });
  }, [state.users, currentUser.uid, acceptedFriendUids]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Friends &amp; Peer Leaderboards
        </h1>
        <p className="text-sm text-slate-600 dark:text-blue-200/80">
          Connect with Nejashi Academy classmates to compare focus streaks and Game Hub XP.
          Direct messaging is intentionally disabled to keep study time focused.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Incoming Requests + Peer Discovery */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">
              Incoming Friend Requests ({incomingRequests.length})
            </h2>
            {incomingRequests.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No pending incoming friend requests.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {incomingRequests.map((req) => {
                  const sender = state.users.find((u) => u.uid === req.fromUid);
                  if (!sender) return null;
                  return (
                    <div
                      key={req.id}
                      className="py-3 flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {sender.displayName}
                        </div>
                        <div className="text-xs text-slate-500">
                          Grade {sender.grade}
                          {sender.section} · {sender.studentId}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => respondFriendRequest(req.id, 'accepted')}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => respondFriendRequest(req.id, 'declined')}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Decline</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-6 space-y-4">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Nejashi Academy Classmates</span>
            </h2>
            {discoverPeers.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                {acceptedFriendUids.size === 0
                  ? 'No other students registered yet. Administrators can add student accounts in Admin Console.'
                  : 'You are already connected with all listed students.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {discoverPeers.map((peer) => {
                  const sent = state.friendRequests.some(
                    (fr) =>
                      fr.fromUid === currentUser.uid &&
                      fr.toUid === peer.uid &&
                      fr.status === 'pending'
                  );
                  return (
                    <div
                      key={peer.uid}
                      className="py-3 flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {peer.displayName}
                        </div>
                        <div className="text-xs text-slate-500">
                          Grade {peer.grade}
                          {peer.section} · {peer.xp} XP
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={sent}
                        onClick={() => sendFriendRequest(peer.uid)}
                        className="px-3.5 py-1.5 rounded-xl bg-blue-50 dark:bg-slate-800 hover:bg-blue-600 hover:text-white disabled:opacity-60 text-blue-800 dark:text-sky-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{sent ? 'Request Sent' : 'Add Friend'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Friends Leaderboard */}
        <aside className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#061530] via-[#0B224C] to-[#163F8A] text-white p-6 space-y-4 h-fit shadow-xl">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Trophy className="w-5 h-5 text-sky-300" aria-hidden="true" />
            <span>Friends XP Leaderboard</span>
          </h2>
          <div className="divide-y divide-white/10">
            {friendsLeaderboard.map((u, idx) => (
              <div key={u.uid} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-bold text-sky-300 w-6">
                    #{idx + 1}
                  </span>
                  <div>
                    <div className="text-sm font-semibold">
                      {u.displayName}
                      {u.uid === currentUser.uid ? ' (You)' : ''}
                    </div>
                    <div className="text-xs text-blue-200/80">
                      {u.focusMinutes}m focus · {u.streakDays}d streak
                    </div>
                  </div>
                </div>
                <span className="font-mono text-sm font-bold">{u.xp} XP</span>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
};
