import { useCallback, useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { ClassroomBackdrop } from './components/ClassroomBackdrop';
import { FacultyDashboard } from './components/FacultyDashboard';
import { LandingPage } from './components/LandingPage';
import {
  type AuthenticatedSession,
  LoginView,
} from './components/LoginView';
import { StudentPortalView } from './components/StudentPortalView';
import { signOutGoogle } from './lib/firebaseAuth';
import type { AuthStatusPayload, SystemStatePayload } from './types';

type UnauthView = 'landing' | 'login' | 'student';

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatusPayload | null>(null);
  const [session, setSession] = useState<AuthenticatedSession | null>(null);
  const [state, setState] = useState<SystemStatePayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [unauthView, setUnauthView] = useState<UnauthView>('landing');
  const [loginRole, setLoginRole] = useState<'faculty' | 'admin'>('faculty');

  const fetchAuthStatus = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/auth/status');
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as AuthStatusPayload;
      setAuthStatus(data);
    } catch {
      setError('Unable to reach Timelytix authentication service.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchProtectedState = useCallback(
    async (token: string) => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch('/api/state', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (res.status === 401 || res.status === 403) {
          setSession(null);
          setState(null);
          setUnauthView('login');
          await fetchAuthStatus();
          return;
        }
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as SystemStatePayload;
        setState(data);
      } catch {
        setError('Unable to load protected Timelytix workspace.');
      } finally {
        setLoading(false);
      }
    },
    [fetchAuthStatus]
  );

  useEffect(() => {
    fetchAuthStatus();
  }, [fetchAuthStatus]);

  const handleAuthenticated = useCallback(
    async (nextSession: AuthenticatedSession) => {
      setSession(nextSession);
      await fetchProtectedState(nextSession.token);
    },
    [fetchProtectedState]
  );

  const handleSignOut = useCallback(async () => {
    setSession(null);
    setState(null);
    setUnauthView('landing');
    await signOutGoogle();
    await fetchAuthStatus();
  }, [fetchAuthStatus]);

  const openLoginForRole = useCallback((role: 'faculty' | 'admin' = 'faculty') => {
    setLoginRole(role);
    setUnauthView('login');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openStudentPortal = useCallback(() => {
    setUnauthView('student');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  if (!session || !state) {
    if (unauthView === 'landing') {
      return (
        <LandingPage
          onGetStarted={openLoginForRole}
          onOpenStudentPortal={openStudentPortal}
        />
      );
    }

    if (unauthView === 'student') {
      return (
        <StudentPortalView
          onBack={() => setUnauthView('landing')}
          onOpenLogin={openLoginForRole}
        />
      );
    }

    if (loading && !authStatus) {
      return (
        <div className="relative min-h-screen bg-[#040814] flex items-center justify-center p-6 overflow-hidden">
          <ClassroomBackdrop variant="hero" />
          <div className="relative z-10 bg-white/95 border border-white/60 shadow-xl rounded-lg px-6 py-5 text-sm text-slate-700">
            Initializing Timelytix portal gateway...
          </div>
        </div>
      );
    }

    if (error || !authStatus) {
      return (
        <div className="relative min-h-screen bg-[#040814] flex items-center justify-center p-6 overflow-hidden">
          <ClassroomBackdrop variant="hero" />
          <div className="relative z-10 bg-white/95 border border-red-200 shadow-xl rounded-lg p-6 max-w-md space-y-3">
            <div className="text-sm font-semibold text-red-700">
              Connection Error
            </div>
            <p className="text-xs text-slate-600">
              {error ?? 'Authentication service is temporarily unavailable.'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={fetchAuthStatus}
                className="h-9 px-4 bg-blue-700 text-white text-xs font-medium rounded-md"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => setUnauthView('landing')}
                className="h-9 px-4 bg-slate-100 text-slate-700 text-xs font-medium rounded-md"
              >
                Back to Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <LoginView
        authStatus={authStatus}
        initialRole={loginRole}
        onBackToHome={() => setUnauthView('landing')}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (session.role === 'admin') {
    return (
      <AdminDashboard
        state={state}
        authToken={session.token}
        onStateUpdate={setState}
        onSignOut={handleSignOut}
      />
    );
  }

  const activeFaculty =
    state.Faculty.find((f) => f.faculty_id === session.facultyId) ??
    state.Faculty[0];

  return (
    <FacultyDashboard
      faculty={activeFaculty}
      state={state}
      authToken={session.token}
      onStateUpdate={setState}
      onSignOut={handleSignOut}
    />
  );
}
