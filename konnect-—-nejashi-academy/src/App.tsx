/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useState } from 'react';
import { KonnectProvider, useKonnect } from './context/KonnectContext';
import { CREDITS_SEEN_KEY, IntroSplash } from './components/IntroSplash';
import { LoginScreen } from './components/LoginScreen';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { AnnouncementsView } from './components/AnnouncementsView';
import { ResourcesView } from './components/ResourcesView';
import { TimetableCalendarView } from './components/TimetableCalendarView';
import { CommunityView } from './components/CommunityView';
import { FocusHubView } from './components/FocusHubView';
import { GameHubView } from './components/GameHubView';
import { FriendsView } from './components/FriendsView';
import { Trophy3DView } from './components/Trophy3DView';
import { AdminConsoleView } from './components/AdminConsoleView';
import { ProfileView } from './components/ProfileView';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#061530] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 p-6 space-y-3">
            <h1 className="font-display text-lg font-bold">Konnect Encountered an Error</h1>
            <p className="text-xs text-blue-100/80 break-words">{this.state.error.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-white text-[#0A2252] text-xs font-bold cursor-pointer"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function isFirstVisitCreditsPending(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(CREDITS_SEEN_KEY) !== '1';
  } catch {
    return true;
  }
}

const KonnectRouter: React.FC = () => {
  const { currentUser, activeSection } = useKonnect();
  const [introState, setIntroState] = useState<{ visible: boolean; showCredits: boolean }>(() => ({
    visible: true,
    showCredits: isFirstVisitCreditsPending(),
  }));

  const handleIntroComplete = useCallback(() => {
    setIntroState({ visible: false, showCredits: false });
  }, []);

  const handleReplayStory = useCallback(() => {
    setIntroState({ visible: true, showCredits: false });
  }, []);

  if (introState.visible) {
    return (
      <IntroSplash showCredits={introState.showCredits} onComplete={handleIntroComplete} />
    );
  }

  if (!currentUser) {
    return <LoginScreen />;
  }

  return (
    <AppShell onReplayStory={handleReplayStory}>
      {activeSection === 'dashboard' && <DashboardView />}
      {activeSection === 'announcements' && <AnnouncementsView />}
      {activeSection === 'resources' && <ResourcesView />}
      {activeSection === 'timetable' && <TimetableCalendarView />}
      {activeSection === 'community' && <CommunityView />}
      {activeSection === 'focus' && <FocusHubView />}
      {activeSection === 'games' && <GameHubView />}
      {activeSection === 'friends' && <FriendsView />}
      {activeSection === 'trophy3d' && <Trophy3DView />}
      {activeSection === 'admin' && <AdminConsoleView />}
      {activeSection === 'profile' && <ProfileView />}
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <KonnectProvider>
        <KonnectRouter />
      </KonnectProvider>
    </ErrorBoundary>
  );
}

