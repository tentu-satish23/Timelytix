import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { signInWithGoogleForIdToken } from '../lib/firebaseAuth';
import type { AuthStatusPayload } from '../types';
import { ClassroomBackdrop } from './ClassroomBackdrop';
import { Login3DScene } from './Login3DScene';
import { StatusText } from './StatusText';

export interface AuthenticatedSession {
  role: 'faculty' | 'admin';
  facultyId?: string;
  token: string;
}

interface LoginViewProps {
  authStatus: AuthStatusPayload;
  initialRole?: 'faculty' | 'admin';
  onBackToHome?: () => void;
  onAuthenticated: (session: AuthenticatedSession) => void;
}

export function LoginView({
  authStatus,
  initialRole,
  onBackToHome,
  onAuthenticated,
}: LoginViewProps) {
  const [selectedRole, setSelectedRole] = useState<'faculty' | 'admin'>(
    !authStatus.adminConfigured ? 'admin' : (initialRole ?? 'faculty')
  );

  useEffect(() => {
    if (!authStatus.adminConfigured) {
      setSelectedRole('admin');
    } else if (initialRole) {
      setSelectedRole(initialRole);
    }
  }, [authStatus.adminConfigured, initialRole]);
  const [selectedFacultyId, setSelectedFacultyId] = useState<string>(
    authStatus.roster[0]?.faculty_id ?? 'FAC-001'
  );
  const [facultyEmail, setFacultyEmail] = useState<string>('');
  const [accessKey, setAccessKey] = useState<string>('');
  const [adminKey, setAdminKey] = useState<string>('');
  const [confirmAdminKey, setConfirmAdminKey] = useState<string>('');
  const [showKey, setShowKey] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [googleSubmitting, setGoogleSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const chosenFaculty = authStatus.roster.find(
    (f) => f.faculty_id === selectedFacultyId
  );

  async function handleAdminSetup(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (adminKey.trim().length < 8) {
      setErrorMsg('Admin encryption key must be at least 8 characters.');
      return;
    }
    if (adminKey !== confirmAdminKey) {
      setErrorMsg('Encryption keys do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ encryption_key: adminKey }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        token?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        setErrorMsg(data.error ?? 'Failed to initialize Admin encryption key.');
        return;
      }
      onAuthenticated({ role: 'admin', token: data.token });
    } catch {
      setErrorMsg('Network error during Admin key setup.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ encryption_key: adminKey }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        token?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        setErrorMsg(data.error ?? 'Invalid Admin encryption key.');
        return;
      }
      onAuthenticated({ role: 'admin', token: data.token });
    } catch {
      setErrorMsg('Network error verifying encryption key.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleFacultyLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/faculty/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          faculty_id: selectedFacultyId,
          email: facultyEmail,
          access_key: accessKey,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        token?: string;
        facultyId?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        setErrorMsg(data.error ?? 'Invalid Faculty credentials.');
        return;
      }
      onAuthenticated({
        role: 'faculty',
        facultyId: data.facultyId ?? selectedFacultyId,
        token: data.token,
      });
    } catch {
      setErrorMsg('Network error verifying Faculty access key.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleFacultyGoogleLogin() {
    setErrorMsg(null);
    setGoogleSubmitting(true);
    try {
      const cred = await signInWithGoogleForIdToken();
      const res = await fetch('/api/auth/faculty/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_token: cred.idToken,
          faculty_id: selectedFacultyId,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        token?: string;
        facultyId?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        setErrorMsg(
          data.error ?? 'Unable to complete Google sign-in for Faculty portal.'
        );
        return;
      }
      onAuthenticated({
        role: 'faculty',
        facultyId: data.facultyId,
        token: data.token,
      });
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        setErrorMsg('Google sign-in was cancelled before completion.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg(
          'Pop-up was blocked by your browser. Please allow pop-ups and try again.'
        );
      } else {
        setErrorMsg('Unable to sign in with Google. Please try again.');
      }
    } finally {
      setGoogleSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-screen bg-slate-900 flex flex-col justify-between overflow-x-hidden overflow-y-auto">
      <ClassroomBackdrop variant="hero" />
      <Login3DScene
        cameraPreset="cinematic"
        activeRole={selectedRole}
        autoOrbit={true}
      />

      <header className="relative z-10 bg-white/95 border-b border-slate-200/90 px-4 sm:px-6 lg:px-8 h-14 shrink-0 flex items-center justify-between gap-4 sm:gap-8">
        <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
          {onBackToHome && (
            <button
              type="button"
              onClick={onBackToHome}
              className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>
          )}
          <div className="h-9 rounded-lg bg-[#f8f8fb] px-1.5 py-0.5 overflow-hidden shrink-0">
            <img
              src="/assets/aistudio/WhatsApp_Image_2026-12-31_at_1.16.38_PM_b9e42363.jpeg"
              alt="TimelyTix Logo"
              className="h-full w-auto object-contain"
            />
          </div>
        </div>
        <div className="hidden lg:flex items-center gap-6 text-xs text-slate-600">
          <span>ANITS · Dept. of Computer Science &amp; Data Science (CSD)</span>
          <span aria-hidden="true">·</span>
          <span>SPIRIT 2027 · PS036</span>
        </div>
        <div className="text-xs font-mono text-slate-600 whitespace-nowrap shrink-0">
          Team VC019 – doom
        </div>
      </header>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center lg:items-end px-4 sm:px-6 lg:px-12 py-6 pointer-events-none">
        <div className="w-full max-w-[400px] pointer-events-auto bg-white/95 border border-slate-200/90 shadow-2xl rounded-xl p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 leading-tight">
                Portal Sign In
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                CSD Department · ANITS
              </p>
            </div>
            {selectedRole === 'faculty' && chosenFaculty && (
              <StatusText status={chosenFaculty.access_status} />
            )}
          </div>

          {/* Role Switch */}
          <div className="mt-4 grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setSelectedRole('faculty');
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 py-1.5 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                selectedRole === 'faculty'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Faculty</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedRole('admin');
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 py-1.5 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                selectedRole === 'admin'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin</span>
            </button>
          </div>

          {errorMsg && (
            <div className="mt-3.5 p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {selectedRole === 'faculty' ? (
            <form onSubmit={handleFacultyLogin} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="faculty-select"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Faculty Account
                </label>
                <select
                  id="faculty-select"
                  value={selectedFacultyId}
                  onChange={(e) => {
                    setSelectedFacultyId(e.target.value);
                    setErrorMsg(null);
                  }}
                  className="w-full h-11 sm:h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {authStatus.roster.map((f) => (
                    <option key={f.faculty_id} value={f.faculty_id}>
                      {f.name} · {f.designation}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleFacultyGoogleLogin}
                disabled={submitting || googleSubmitting}
                className="w-full h-11 sm:h-10 px-4 bg-white hover:bg-slate-50 active:bg-slate-100 disabled:opacity-50 text-slate-800 border border-slate-300 text-sm font-medium rounded-lg flex items-center justify-center gap-2.5 shadow-xs transition-colors whitespace-nowrap"
              >
                <svg
                  viewBox="0 0 48 48"
                  className="w-4 h-4 shrink-0"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span>
                  {googleSubmitting
                    ? 'Connecting with Google...'
                    : 'Continue with Google'}
                </span>
              </button>

              <div className="relative py-0.5">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                  <span className="bg-white px-2.5 text-slate-400 font-medium">
                    or use access key
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="faculty-email"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="faculty-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={facultyEmail}
                    onChange={(e) => setFacultyEmail(e.target.value)}
                    placeholder="name@gmail.com or @anits.edu.in"
                    className="w-full h-11 sm:h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="faculty-access-key"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Access Key
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="faculty-access-key"
                    type={showKey ? 'text' : 'password'}
                    required
                    autoComplete="off"
                    value={accessKey}
                    onChange={(e) => setAccessKey(e.target.value)}
                    placeholder="CSD-XXXX-XXXX-XXXX"
                    className="w-full h-11 sm:h-10 pl-9 pr-10 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={showKey ? 'Hide access key' : 'Show access key'}
                    className="absolute right-0 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-600"
                  >
                    {showKey ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || googleSubmitting}
                className="w-full h-11 sm:h-10 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </form>
          ) : !authStatus.adminConfigured ? (
            <form onSubmit={handleAdminSetup} className="mt-4 space-y-3">
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900">
                <div className="font-semibold">First-Run Admin Setup</div>
                <p className="text-blue-800 mt-0.5">
                  Create an encryption key to unlock Admin controls.
                </p>
              </div>

              <div>
                <label
                  htmlFor="setup-admin-key"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Create Encryption Key (min 8 chars)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="setup-admin-key"
                    type={showKey ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={adminKey}
                    onChange={(e) => setAdminKey(e.target.value)}
                    placeholder="Enter encryption key"
                    className="w-full h-11 sm:h-10 pl-9 pr-10 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={showKey ? 'Hide key' : 'Show key'}
                    className="absolute right-0 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-600"
                  >
                    {showKey ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm-admin-key"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Confirm Encryption Key
                </label>
                <input
                  id="confirm-admin-key"
                  type={showKey ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmAdminKey}
                  onChange={(e) => setConfirmAdminKey(e.target.value)}
                  placeholder="Re-enter encryption key"
                  className="w-full h-11 sm:h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 sm:h-10 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>
                  {submitting ? 'Configuring...' : 'Save Key & Continue'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdminLogin} className="mt-4 space-y-3">
              <div className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                <div className="font-semibold text-slate-900">
                  Dr. Adhi Narayana
                </div>
                <div className="text-slate-500">
                  Head of Department · CSD
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-encryption-key"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Admin Encryption Key
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-encryption-key"
                    type={showKey ? 'text' : 'password'}
                    required
                    autoComplete="off"
                    value={adminKey}
                    onChange={(e) => setAdminKey(e.target.value)}
                    placeholder="Enter encryption key"
                    className="w-full h-11 sm:h-10 pl-9 pr-10 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={showKey ? 'Hide key' : 'Show key'}
                    className="absolute right-0 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-600"
                  >
                    {showKey ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 sm:h-10 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>
                  {submitting ? 'Verifying...' : 'Unlock Admin Portal'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </main>

      <footer className="relative z-10 border-t border-slate-200/90 bg-white/95 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4 text-xs text-slate-600">
        <span>Anil Neerukonda Institute of Technology &amp; Sciences (ANITS)</span>
        <span>Department of Computer Science and Data Science (CSD)</span>
      </footer>
    </div>
  );
}
