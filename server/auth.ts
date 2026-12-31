import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import type {
  AuthConfigStore,
  AuthStatusPayload,
  DatabaseSchema,
  EmailDeliveryResult,
  Faculty,
  FacultyAccessCredential,
} from '../src/types';
import { loadDatabase, saveDatabase } from './db';
import { isValidEmailAddress, sendFacultyAccessKeyEmail } from './mail';

// Session signing secret: uses env var if provided, else an ephemeral in-memory 256-bit key
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export interface VerifiedSession {
  role: 'admin' | 'faculty';
  facultyId?: string;
  tokenVersion?: number;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  auth?: VerifiedSession;
}

export function ensureAuthStore(db: DatabaseSchema): AuthConfigStore {
  if (!db.Auth) {
    db.Auth = { faculty_access: {} };
  }
  if (!db.Auth.faculty_access) {
    db.Auth.faculty_access = {};
  }
  for (const f of db.Faculty) {
    if (!db.Auth.faculty_access[f.faculty_id]) {
      db.Auth.faculty_access[f.faculty_id] = {
        faculty_id: f.faculty_id,
        access_status: 'Not Provisioned',
        token_version: 1,
      };
    }
  }
  return db.Auth;
}

function hashSecretScrypt(
  secret: string,
  saltHex?: string
): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifySecretScrypt(
  secret: string,
  salt: string,
  expectedHashHex: string
): boolean {
  const derived = crypto.scryptSync(secret, salt, 64);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyEnvKeyEqual(submitted: string, envKey: string): boolean {
  const a = crypto.createHash('sha256').update(submitted).digest();
  const b = crypto.createHash('sha256').update(envKey).digest();
  return crypto.timingSafeEqual(a, b);
}

export function signSessionToken(payload: Omit<VerifiedSession, 'exp'>): string {
  const full: VerifiedSession = {
    ...payload,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(full), 'utf-8').toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

export function verifySessionToken(token: string): VerifiedSession | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf-8')
    ) as VerifiedSession;
    if (!parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    if (parsed.role !== 'admin' && parsed.role !== 'faculty') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getAuthStatus(): AuthStatusPayload {
  const db = loadDatabase();
  const authStore = ensureAuthStore(db);
  const envKey = process.env.ADMIN_ENCRYPTION_KEY?.trim() || '';
  const usingEnvKey = envKey.length > 0;
  const adminConfigured =
    usingEnvKey || Boolean(authStore.admin_key_hash && authStore.admin_key_salt);

  const roster = db.Faculty.map((f) => ({
    faculty_id: f.faculty_id,
    name: f.name,
    designation: f.designation,
    department: f.department,
    access_status:
      authStore.faculty_access[f.faculty_id]?.access_status ?? 'Not Provisioned',
  }));

  return {
    adminConfigured,
    usingEnvKey,
    roster,
  };
}

export function setupInitialAdminKey(encryptionKey: string): {
  ok: boolean;
  error?: string;
  token?: string;
} {
  const envKey = process.env.ADMIN_ENCRYPTION_KEY?.trim() || '';
  if (envKey.length > 0) {
    return {
      ok: false,
      error:
        'An Admin Encryption Key is already configured via server environment.',
    };
  }

  const trimmed = encryptionKey.trim();
  if (trimmed.length < 8) {
    return {
      ok: false,
      error: 'Admin encryption key must be at least 8 characters.',
    };
  }

  const db = loadDatabase();
  const authStore = ensureAuthStore(db);
  if (authStore.admin_key_hash && authStore.admin_key_salt) {
    return {
      ok: false,
      error: 'Admin encryption key has already been claimed.',
    };
  }

  const { salt, hash } = hashSecretScrypt(trimmed);
  authStore.admin_key_salt = salt;
  authStore.admin_key_hash = hash;
  authStore.admin_key_claimed_at = new Date().toISOString();

  db.Activity_Logs.unshift({
    log_id: `LOG-${Date.now().toString(36).toUpperCase()}`,
    action: 'ADMIN_KEY_CLAIMED',
    description:
      'Administrator encryption key was initialized and locked via first-run setup.',
    timestamp: new Date().toISOString(),
  });

  saveDatabase(db);
  const token = signSessionToken({ role: 'admin' });
  return { ok: true, token };
}

export function loginAdminWithKey(encryptionKey: string): {
  ok: boolean;
  error?: string;
  token?: string;
} {
  const submitted = encryptionKey.trim();
  if (!submitted) {
    return { ok: false, error: 'Encryption key is required.' };
  }

  const envKey = process.env.ADMIN_ENCRYPTION_KEY?.trim() || '';
  const db = loadDatabase();
  const authStore = ensureAuthStore(db);

  if (envKey.length > 0) {
    if (!verifyEnvKeyEqual(submitted, envKey)) {
      return { ok: false, error: 'Invalid Admin encryption key.' };
    }
    const token = signSessionToken({ role: 'admin' });
    return { ok: true, token };
  }

  if (!authStore.admin_key_hash || !authStore.admin_key_salt) {
    return {
      ok: false,
      error: 'Admin encryption key has not been configured yet.',
    };
  }

  if (
    !verifySecretScrypt(
      submitted,
      authStore.admin_key_salt,
      authStore.admin_key_hash
    )
  ) {
    return { ok: false, error: 'Invalid Admin encryption key.' };
  }

  const token = signSessionToken({ role: 'admin' });
  return { ok: true, token };
}

const DEFAULT_SEED_EMAILS = new Set([
  'renuka.csd@anits.edu.in',
  'udaybhaskar.csd@anits.edu.in',
  'seethaya.csd@anits.edu.in',
  'swathiidium.csd@anits.edu.in',
  'sujatha.csd@anits.edu.in',
  'karunsagar.csd@anits.edu.in',
  'naveen.csd@anits.edu.in',
  'srinivas.csd@anits.edu.in',
]);

function isDefaultSeedEmail(email: string): boolean {
  return DEFAULT_SEED_EMAILS.has(email.trim().toLowerCase());
}

function findEmailConflict(
  db: DatabaseSchema,
  emailLower: string,
  excludeFacultyId: string
): Faculty | undefined {
  return db.Faculty.find(
    (f) =>
      f.faculty_id !== excludeFacultyId &&
      f.email.trim().toLowerCase() === emailLower
  );
}

export async function issueFacultyAccessKey(
  facultyId: string,
  optionalEmail?: string
): Promise<{
  ok: boolean;
  error?: string;
  accessKey?: string;
  faculty?: Faculty;
  emailDelivery?: EmailDeliveryResult;
}> {
  const db = loadDatabase();
  const authStore = ensureAuthStore(db);
  const faculty = db.Faculty.find((f) => f.faculty_id === facultyId);
  if (!faculty) {
    return { ok: false, error: `Faculty ${facultyId} not found.` };
  }

  if (typeof optionalEmail === 'string' && optionalEmail.trim().length > 0) {
    const trimmedEmail = optionalEmail.trim();
    if (!isValidEmailAddress(trimmedEmail)) {
      return { ok: false, error: 'Please enter a valid faculty email address.' };
    }
    const conflict = findEmailConflict(db, trimmedEmail.toLowerCase(), facultyId);
    if (conflict) {
      return {
        ok: false,
        error: `${trimmedEmail} is already assigned to ${conflict.name} (${conflict.faculty_id}).`,
      };
    }
    faculty.email = trimmedEmail;
    faculty.email_customized = true;
  }

  // Generate high-entropy human-typeable access key
  const rawBytes = crypto.randomBytes(6).toString('hex').toUpperCase();
  const accessKey = `CSD-${rawBytes.slice(0, 4)}-${rawBytes.slice(4, 8)}-${rawBytes.slice(8, 12)}`;

  const { salt, hash } = hashSecretScrypt(accessKey);
  const prevVersion =
    authStore.faculty_access[facultyId]?.token_version ?? 0;

  const cred: FacultyAccessCredential = {
    faculty_id: facultyId,
    access_status: 'Active',
    access_salt: salt,
    access_hash: hash,
    issued_at: new Date().toISOString(),
    token_version: prevVersion + 1,
  };

  authStore.faculty_access[facultyId] = cred;

  const emailDelivery = await sendFacultyAccessKeyEmail(faculty, accessKey);

  db.Notifications.unshift({
    notification_id: `NOTIF-${Date.now().toString(36).toUpperCase()}`,
    recipient_id: facultyId,
    message: emailDelivery.sent
      ? `Your Faculty Portal access key was issued by Dr. Adhi Narayana and emailed directly to ${faculty.email}.`
      : `Your Faculty Portal access key was issued by Dr. Adhi Narayana (${faculty.email}).`,
    type: 'access_granted',
    timestamp: new Date().toISOString(),
    read_status: false,
  });

  db.Activity_Logs.unshift({
    log_id: `LOG-${Date.now().toString(36).toUpperCase()}`,
    action: emailDelivery.sent ? 'FACULTY_KEY_EMAILED' : 'FACULTY_ACCESS_ISSUED',
    description: emailDelivery.sent
      ? `Dr. Adhi Narayana issued a portal access key for ${faculty.name} (${faculty.faculty_id}) and sent it directly to ${faculty.email}.`
      : `Dr. Adhi Narayana issued a portal access key for ${faculty.name} (${faculty.faculty_id}) [Target email: ${faculty.email}; ${emailDelivery.reason ?? 'manual dispatch required'}].`,
    timestamp: new Date().toISOString(),
  });

  saveDatabase(db);

  return {
    ok: true,
    accessKey,
    faculty,
    emailDelivery,
  };
}

export function updateFacultyEmail(
  facultyId: string,
  newEmail: string
): { ok: boolean; error?: string; faculty?: Faculty } {
  const trimmed = newEmail.trim();
  if (!isValidEmailAddress(trimmed)) {
    return { ok: false, error: 'Please enter a valid faculty email address.' };
  }
  const db = loadDatabase();
  const faculty = db.Faculty.find((f) => f.faculty_id === facultyId);
  if (!faculty) {
    return { ok: false, error: `Faculty ${facultyId} not found.` };
  }
  const conflict = findEmailConflict(db, trimmed.toLowerCase(), facultyId);
  if (conflict) {
    return {
      ok: false,
      error: `${trimmed} is already assigned to ${conflict.name} (${conflict.faculty_id}).`,
    };
  }
  faculty.email = trimmed;
  faculty.email_customized = true;
  db.Activity_Logs.unshift({
    log_id: `LOG-${Date.now().toString(36).toUpperCase()}`,
    action: 'FACULTY_EMAIL_UPDATED',
    description: `Dr. Adhi Narayana updated email address for ${faculty.name} (${faculty.faculty_id}) to ${trimmed}.`,
    timestamp: new Date().toISOString(),
  });
  saveDatabase(db);
  return { ok: true, faculty };
}

export function revokeFacultyAccess(facultyId: string): {
  ok: boolean;
  error?: string;
} {
  const db = loadDatabase();
  const authStore = ensureAuthStore(db);
  const faculty = db.Faculty.find((f) => f.faculty_id === facultyId);
  if (!faculty) {
    return { ok: false, error: `Faculty ${facultyId} not found.` };
  }

  const prevVersion =
    authStore.faculty_access[facultyId]?.token_version ?? 0;

  authStore.faculty_access[facultyId] = {
    faculty_id: facultyId,
    access_status: 'Revoked',
    token_version: prevVersion + 1,
  };

  db.Activity_Logs.unshift({
    log_id: `LOG-${Date.now().toString(36).toUpperCase()}`,
    action: 'FACULTY_ACCESS_REVOKED',
    description: `Administrator revoked portal access for ${faculty.name} (${faculty.faculty_id}).`,
    timestamp: new Date().toISOString(),
  });

  saveDatabase(db);
  return { ok: true };
}

export function loginFacultyWithAccessKey(
  facultyId: string,
  email: string,
  accessKey: string
): {
  ok: boolean;
  error?: string;
  token?: string;
  faculty?: Faculty;
} {
  const trimmedEmail = email.trim().toLowerCase();
  const trimmedKey = accessKey.trim();
  if (!facultyId || !trimmedEmail || !trimmedKey) {
    return {
      ok: false,
      error: 'Faculty account, email address, and access key are required.',
    };
  }

  if (!isValidEmailAddress(trimmedEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  const db = loadDatabase();
  const authStore = ensureAuthStore(db);
  const faculty = db.Faculty.find((f) => f.faculty_id === facultyId);
  if (!faculty) {
    return { ok: false, error: 'Invalid Faculty email or Access Key.' };
  }

  const cred = authStore.faculty_access[facultyId];
  if (
    !cred ||
    cred.access_status !== 'Active' ||
    !cred.access_hash ||
    !cred.access_salt
  ) {
    return {
      ok: false,
      error:
        'Portal access has not been granted by the Administrator or has been revoked.',
    };
  }

  const keyMatches = verifySecretScrypt(
    trimmedKey,
    cred.access_salt,
    cred.access_hash
  );

  if (!keyMatches) {
    return { ok: false, error: 'Invalid Faculty email or Access Key.' };
  }

  const canBindCustomEmail =
    !faculty.email_customized && isDefaultSeedEmail(faculty.email);

  if (canBindCustomEmail) {
    const conflict = findEmailConflict(db, trimmedEmail, faculty.faculty_id);
    if (conflict) {
      return {
        ok: false,
        error: `Email ${trimmedEmail} is already assigned to ${conflict.name}. Use your own email or select that profile.`,
      };
    }
    if (trimmedEmail !== faculty.email.trim().toLowerCase()) {
      faculty.email = trimmedEmail;
      faculty.email_customized = true;
      db.Activity_Logs.unshift({
        log_id: `LOG-${Date.now().toString(36).toUpperCase()}`,
        action: 'FACULTY_EMAIL_BOUND',
        description: `${faculty.name} (${faculty.faculty_id}) registered personal email (${trimmedEmail}) via verified access key sign-in.`,
        timestamp: new Date().toISOString(),
      });
      saveDatabase(db);
    }
  } else {
    const emailMatches = verifyEnvKeyEqual(
      trimmedEmail,
      faculty.email.trim().toLowerCase()
    );
    if (!emailMatches) {
      return { ok: false, error: 'Invalid Faculty email or Access Key.' };
    }
  }

  const token = signSessionToken({
    role: 'faculty',
    facultyId: faculty.faculty_id,
    tokenVersion: cred.token_version,
  });

  return { ok: true, token, faculty };
}

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let cachedFirebaseProjectId: string | null = null;
let cachedFirebaseCerts: Record<string, string> = {};
let cachedFirebaseCertsExpiresAt = 0;

function getFirebaseProjectId(): string | null {
  if (cachedFirebaseProjectId) return cachedFirebaseProjectId;
  try {
    const configPath = path.resolve(
      process.cwd(),
      'firebase-applet-config.json'
    );
    if (!fs.existsSync(configPath)) return null;
    const raw = fs.readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
      cachedFirebaseProjectId = parsed.projectId.trim();
      return cachedFirebaseProjectId;
    }
    return null;
  } catch {
    return null;
  }
}

async function getFirebasePublicCerts(
  forceRefresh = false
): Promise<Record<string, string>> {
  const now = Date.now();
  if (
    !forceRefresh &&
    now < cachedFirebaseCertsExpiresAt &&
    Object.keys(cachedFirebaseCerts).length > 0
  ) {
    return cachedFirebaseCerts;
  }
  const res = await fetch(FIREBASE_CERTS_URL);
  if (!res.ok) {
    throw new Error(`Certificate fetch failed (HTTP ${res.status}).`);
  }
  const cacheControl = res.headers.get('cache-control') ?? '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const certs = (await res.json()) as Record<string, string>;
  cachedFirebaseCerts = certs;
  cachedFirebaseCertsExpiresAt = now + Math.max(60, maxAgeSec) * 1000;
  return cachedFirebaseCerts;
}

async function verifyFirebaseGoogleIdToken(idToken: string): Promise<{
  ok: boolean;
  email?: string;
  error?: string;
}> {
  const projectId = getFirebaseProjectId();
  if (!projectId) {
    return {
      ok: false,
      error: 'Google sign-in is not configured on the server.',
    };
  }

  const segments = idToken.split('.');
  if (segments.length !== 3) {
    return { ok: false, error: 'Malformed Google authentication token.' };
  }

  const [headerB64, payloadB64, sigB64] = segments;
  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  try {
    header = JSON.parse(
      Buffer.from(headerB64, 'base64url').toString('utf-8')
    ) as { alg?: string; kid?: string };
    payload = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf-8')
    );
  } catch {
    return { ok: false, error: 'Unable to decode Google authentication token.' };
  }

  if (
    header.alg !== 'RS256' ||
    typeof header.kid !== 'string' ||
    !header.kid
  ) {
    return { ok: false, error: 'Unsupported Google token algorithm or key.' };
  }

  let certs: Record<string, string>;
  try {
    certs = await getFirebasePublicCerts(false);
    if (!certs[header.kid]) {
      certs = await getFirebasePublicCerts(true);
    }
  } catch {
    return {
      ok: false,
      error: 'Unable to verify Google public certificates. Please try again.',
    };
  }

  const certPem = certs[header.kid];
  if (!certPem) {
    return { ok: false, error: 'Unrecognized Google signing key.' };
  }

  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signatureBuffer = Buffer.from(sigB64, 'base64url');
    if (!verifier.verify(certPem, signatureBuffer)) {
      return { ok: false, error: 'Invalid Google token signature.' };
    }
  } catch {
    return { ok: false, error: 'Failed to verify Google token signature.' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== projectId ||
    payload.iss !== `https://securetoken.google.com/${projectId}` ||
    typeof payload.sub !== 'string' ||
    payload.sub.length === 0 ||
    payload.sub.length > 128 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300
  ) {
    return { ok: false, error: 'Expired or invalid Google session token.' };
  }

  if (
    typeof payload.email !== 'string' ||
    !isValidEmailAddress(payload.email) ||
    payload.email_verified !== true
  ) {
    return {
      ok: false,
      error: 'A verified Google email address is required to continue.',
    };
  }

  return {
    ok: true,
    email: payload.email.trim().toLowerCase(),
  };
}

export async function loginFacultyWithGoogleToken(
  idToken: string,
  selectedFacultyId?: string
): Promise<{
  ok: boolean;
  status?: number;
  error?: string;
  token?: string;
  faculty?: Faculty;
}> {
  const verified = await verifyFirebaseGoogleIdToken(idToken);
  if (!verified.ok || !verified.email) {
    return {
      ok: false,
      status: 401,
      error: verified.error ?? 'Google authentication failed.',
    };
  }

  const db = loadDatabase();
  const authStore = ensureAuthStore(db);
  let faculty = db.Faculty.find(
    (f) => f.email.trim().toLowerCase() === verified.email
  );
  let boundOnSignIn = false;

  if (!faculty && selectedFacultyId) {
    const selected = db.Faculty.find(
      (f) => f.faculty_id === selectedFacultyId
    );
    if (selected) {
      const selectedCred = authStore.faculty_access[selected.faculty_id];
      if (!selectedCred || selectedCred.access_status !== 'Active') {
        return {
          ok: false,
          status: 403,
          error: `Portal access for ${selected.name} is currently ${selectedCred?.access_status ?? 'Not Provisioned'}. Ask Dr. Adhi Narayana (Admin) to grant portal access in the Faculty Directory.`,
        };
      }

      if (!selected.email_customized && isDefaultSeedEmail(selected.email)) {
        selected.email = verified.email;
        selected.email_customized = true;
        faculty = selected;
        boundOnSignIn = true;
      } else {
        return {
          ok: false,
          status: 403,
          error: `Google account (${verified.email}) does not match the registered email for ${selected.name}. Select your own profile or ask Dr. Adhi Narayana (Admin) to update your email in the Faculty Directory.`,
        };
      }
    }
  }

  if (!faculty) {
    return {
      ok: false,
      status: 403,
      error: `Google account (${verified.email}) is not registered to any CSD faculty profile. Select your Active faculty profile or ask Dr. Adhi Narayana (Admin) to update your email in the Faculty Directory.`,
    };
  }

  const cred = authStore.faculty_access[faculty.faculty_id];
  if (!cred || cred.access_status !== 'Active') {
    return {
      ok: false,
      status: 403,
      error: `Google account (${verified.email}) matches ${faculty.name}, but portal access is currently ${cred?.access_status ?? 'Not Provisioned'}. Ask Dr. Adhi Narayana (Admin) to grant access in the Faculty Directory.`,
    };
  }

  const token = signSessionToken({
    role: 'faculty',
    facultyId: faculty.faculty_id,
    tokenVersion: cred.token_version,
  });

  db.Activity_Logs.unshift({
    log_id: `LOG-${Date.now().toString(36).toUpperCase()}`,
    action: boundOnSignIn
      ? 'FACULTY_GOOGLE_EMAIL_BOUND'
      : 'FACULTY_GOOGLE_LOGIN',
    description: boundOnSignIn
      ? `${faculty.name} (${faculty.faculty_id}) linked Google email (${verified.email}) and signed in.`
      : `${faculty.name} (${faculty.faculty_id}) signed in via Google (${verified.email}).`,
    timestamp: new Date().toISOString(),
  });
  saveDatabase(db);

  return { ok: true, token, faculty };
}

export function sanitizeFacultyWithAccess(db: DatabaseSchema): Faculty[] {
  const authStore = ensureAuthStore(db);
  return db.Faculty.map((f) => ({
    ...f,
    access_status:
      authStore.faculty_access[f.faculty_id]?.access_status ?? 'Not Provisioned',
    access_issued_at: authStore.faculty_access[f.faculty_id]?.issued_at,
  }));
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ ok: false, error: 'Authentication required.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  const session = verifySessionToken(token);
  if (!session) {
    res
      .status(401)
      .json({ ok: false, error: 'Invalid or expired session token.' });
    return;
  }

  if (session.role === 'faculty') {
    const db = loadDatabase();
    const authStore = ensureAuthStore(db);
    const cred = session.facultyId
      ? authStore.faculty_access[session.facultyId]
      : undefined;
    if (
      !cred ||
      cred.access_status !== 'Active' ||
      cred.token_version !== session.tokenVersion
    ) {
      res.status(403).json({
        ok: false,
        error: 'Faculty access key was rotated or revoked by Administrator.',
      });
      return;
    }
  }

  req.auth = session;
  next();
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  requireAuth(req, res, () => {
    if (req.auth?.role !== 'admin') {
      res.status(403).json({
        ok: false,
        error: 'Administrator privileges required for this action.',
      });
      return;
    }
    next();
  });
}
