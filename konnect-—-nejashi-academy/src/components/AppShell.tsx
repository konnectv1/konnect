import React, { useEffect, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Calendar,
  FolderOpen,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  MoreVertical,
  Shield,
  Sparkles,
  Sun,
  Timer,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useKonnect } from '../context/KonnectContext';
import type { NavSection } from '../types/konnect';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
  { id: 'resources', label: 'Resources', icon: FolderOpen },
  { id: 'timetable', label: 'Timetable & Tasks', icon: Calendar },
  { id: 'community', label: 'Community', icon: Users },
  { id: 'focus', label: 'Focus Hub', icon: Timer },
  { id: 'games', label: 'Game Hub', icon: Gamepad2 },
  { id: 'friends', label: 'Friends', icon: UserCheck },
  { id: 'trophy3d', label: 'Trophy Showcase', icon: Award },
  { id: 'profile', label: 'Profile & Settings', icon: User },
  { id: 'admin', label: 'Admin Console', icon: Shield, adminOnly: true },
];

export const AppShell: React.FC<{
  children: React.ReactNode;
  onReplayStory?: () => void;
}> = ({ children, onReplayStory }) => {
  const {
    currentUser,
    activeSection,
    setActiveSection,
    state,
    markNotificationRead,
    markAllNotificationsRead,
    updatePreferences,
    logout,
  } = useKonnect();

  const [navOpen, setNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Close overlays with Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNavOpen(false);
        setNotifOpen(false);
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!currentUser) return null;

  const userNotifications = state.notifications.filter(
    (n) => n.userId === currentUser.uid
  );
  const unreadCount = userNotifications.filter((n) => !n.read).length;
  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || currentUser.role === 'admin'
  );
  const activeNavMeta = visibleNavItems.find((i) => i.id === activeSection);

  const handleSelectSection = (id: NavSection) => {
    setActiveSection(id);
    setNavOpen(false);
    setNotifOpen(false);
    setMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#EEF4FF] via-[#F7FAFF] to-[#E3EEFF] dark:from-[#040D1E] dark:via-[#081734] dark:to-[#0D2552] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Collapsible Glassmorphic Side Navigation (slides cleanly over content) */}
      {navOpen && (
        <div
          aria-hidden="true"
          onClick={() => setNavOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-xs transition-opacity"
        />
      )}

      <aside
        aria-label="Primary Navigation"
        className={`fixed top-0 left-0 bottom-0 z-50 w-72 bg-gradient-to-b from-[#061530]/96 via-[#0B224C]/96 to-[#10326E]/96 backdrop-blur-2xl text-white border-r border-blue-300/20 shadow-2xl transform transition-transform duration-200 ease-out flex flex-col ${
          navOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-5 flex items-center justify-between border-b border-white/10">
          <div>
            <div className="font-display text-lg font-bold tracking-tight text-white">
              Konnect
            </div>
            <div className="text-xs text-blue-200/80">Nejashi Academy · Grades 9–12</div>
          </div>
          <button
            type="button"
            onClick={() => setNavOpen(false)}
            aria-label="Close navigation menu"
            className="p-2 rounded-xl hover:bg-white/10 text-blue-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-white/20 text-white shadow-sm border border-white/25'
                    : 'text-blue-100/80 hover:bg-white/10 hover:text-white border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 bg-black/15">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/30 border border-blue-300/30 flex items-center justify-center font-display font-bold text-sm text-white shrink-0">
              {currentUser.displayName
                .split(' ')
                .map((p) => p[0])
                .slice(0, 2)
                .join('')}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-white truncate">
                {currentUser.displayName}
              </div>
              <div className="text-xs text-blue-200/80 truncate">
                {currentUser.role.charAt(0).toUpperCase() + currentUser.role.slice(1)} ·{' '}
                {currentUser.grade === 'Faculty'
                  ? 'Faculty'
                  : `Grade ${currentUser.grade}${currentUser.section}`}
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 w-full bg-white/75 dark:bg-[#071633]/80 backdrop-blur-xl border-b border-blue-200/70 dark:border-blue-400/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Menu Trigger + Brand Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setNavOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={navOpen}
              className="p-2 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-200 border border-blue-200/80 dark:border-blue-400/20 transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => handleSelectSection('dashboard')}
              className="font-display text-lg font-bold tracking-tight text-[#0A2252] dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              Konnect
            </button>
            <span className="hidden sm:inline text-slate-300 dark:text-slate-600" aria-hidden="true">
              /
            </span>
            <span className="hidden sm:inline text-sm font-medium text-slate-600 dark:text-blue-200/80 whitespace-nowrap shrink-0">
              {activeNavMeta?.label ?? 'Dashboard'}
            </span>
          </div>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-blue-100/80">
            {(
              [
                ['announcements', 'Announcements'],
                ['resources', 'Resources'],
                ['timetable', 'Timetable'],
                ['focus', 'Focus Hub'],
                ['games', 'Game Hub'],
              ] as [NavSection, string][]
            ).map(([sec, label]) => (
              <button
                key={sec}
                type="button"
                onClick={() => handleSelectSection(sec)}
                className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                  activeSection === sec
                    ? 'text-blue-700 dark:text-sky-300 font-semibold border-b-2 border-blue-600 dark:border-sky-400'
                    : 'hover:text-blue-700 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Notification Bell + Three-Dot Panel + Primary Profile Action */}
          <div className="flex items-center gap-2.5 shrink-0 relative">
            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setMenuOpen(false);
              }}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative p-2 rounded-xl bg-white/80 hover:bg-blue-50 dark:bg-slate-800/80 dark:hover:bg-slate-700 border border-blue-200/70 dark:border-blue-400/20 text-slate-700 dark:text-blue-100 transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-mono font-semibold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Three-Dot Utility Panel */}
            <button
              type="button"
              onClick={() => {
                setMenuOpen((v) => !v);
                setNotifOpen(false);
              }}
              aria-label="Open workspace options"
              aria-expanded={menuOpen}
              className="p-2 rounded-xl bg-white/80 hover:bg-blue-50 dark:bg-slate-800/80 dark:hover:bg-slate-700 border border-blue-200/70 dark:border-blue-400/20 text-slate-700 dark:text-blue-100 transition-colors cursor-pointer"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {/* Primary Action: Profile Button */}
            <button
              type="button"
              onClick={() => handleSelectSection('profile')}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#0C2D6B] to-[#1D4ED8] hover:from-[#092356] hover:to-[#1E40AF] text-white text-xs font-semibold shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2"
            >
              <BookOpen className="w-3.5 h-3.5 hidden sm:inline" aria-hidden="true" />
              <span>{currentUser.displayName.split(' ')[0]}</span>
            </button>

            {/* Notifications Popover */}
            {notifOpen && (
              <div
                role="dialog"
                aria-label="Notifications"
                className="absolute right-0 top-12 w-80 sm:w-96 rounded-2xl bg-white/95 dark:bg-[#0B1E3F]/95 backdrop-blur-2xl border border-blue-200 dark:border-blue-400/20 shadow-2xl p-4 z-50 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Notifications
                  </h3>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-xs font-medium text-blue-700 dark:text-sky-300 hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                {userNotifications.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                    No notifications yet.
                  </p>
                ) : (
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {userNotifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          if (n.targetSection) handleSelectSection(n.targetSection);
                        }}
                        className={`w-full text-left py-2.5 px-2 rounded-lg transition-colors cursor-pointer ${
                          n.read
                            ? 'opacity-70 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                            : 'bg-blue-50/70 dark:bg-blue-900/30 hover:bg-blue-100/80'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          {n.title}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                          {n.body}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Three-Dot Panel Popover */}
            {menuOpen && (
              <div
                role="dialog"
                aria-label="Workspace options"
                className="absolute right-0 top-12 w-72 rounded-2xl bg-white/95 dark:bg-[#0B1E3F]/95 backdrop-blur-2xl border border-blue-200 dark:border-blue-400/20 shadow-2xl p-4 z-50 space-y-3"
              >
                <div className="text-xs font-semibold text-slate-500 dark:text-blue-200/70">
                  Appearance & Preferences
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updatePreferences({
                      theme: state.preferences.theme === 'light' ? 'dark' : 'light',
                    })
                  }
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-white cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    {state.preferences.theme === 'light' ? (
                      <Moon className="w-4 h-4 text-blue-700" aria-hidden="true" />
                    ) : (
                      <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
                    )}
                    <span>
                      {state.preferences.theme === 'light'
                        ? 'Switch to Dark Navy Glass'
                        : 'Switch to Ice Blue Glass'}
                    </span>
                  </span>
                </button>

                {onReplayStory && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onReplayStory();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-blue-600 dark:text-sky-300" aria-hidden="true" />
                      <span>Replay Opening Story</span>
                    </button>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">{children}</main>
    </div>
  );
};
