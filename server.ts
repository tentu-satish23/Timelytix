import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  enumerateLeaveDates,
  find_substitute_faculty,
  leave_request_processor,
  reject_leave_request,
  timetable_update_agent,
} from './server/agent';
import {
  type AuthenticatedRequest,
  getAuthStatus,
  issueFacultyAccessKey,
  loginAdminWithKey,
  loginFacultyWithAccessKey,
  loginFacultyWithGoogleToken,
  requireAdmin,
  requireAuth,
  revokeFacultyAccess,
  sanitizeFacultyWithAccess,
  setupInitialAdminKey,
  updateFacultyEmail,
} from './server/auth';
import {
  DEFAULT_BATCH_SIZES,
  DEFAULT_ROOMS,
  computeWeeklyWorkloads,
  loadDatabase,
  resetDatabase,
  saveDatabase,
} from './server/db';
import type { DatabaseSchema, RoomType, SystemStatePayload } from './src/types';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

function buildScopedState(
  db: DatabaseSchema,
  auth: NonNullable<AuthenticatedRequest['auth']>
): SystemStatePayload {
  const sanitizedFaculty = sanitizeFacultyWithAccess(db);
  const facultyWorkloads = computeWeeklyWorkloads(db);

  const rooms = db.Rooms ?? DEFAULT_ROOMS;
  const batchSizes = db.batch_sizes ?? DEFAULT_BATCH_SIZES;

  if (auth.role === 'admin') {
    return {
      Faculty: sanitizedFaculty,
      Leave_Requests: db.Leave_Requests,
      Timetable: db.Timetable,
      Substitution: db.Substitution,
      Faculty_Availability: db.Faculty_Availability,
      Notifications: db.Notifications,
      Activity_Logs: db.Activity_Logs,
      Rooms: rooms,
      batchSizes,
      facultyWorkloads,
    };
  }

  const fid = auth.facultyId ?? '';
  return {
    Faculty: sanitizedFaculty.map((f) => ({
      ...f,
      access_issued_at: undefined,
    })),
    Leave_Requests: db.Leave_Requests.filter((l) => l.faculty_id === fid),
    Timetable: db.Timetable,
    Substitution: db.Substitution.filter(
      (s) => s.original_faculty_id === fid || s.substitute_faculty_id === fid
    ),
    Faculty_Availability: db.Faculty_Availability.filter(
      (a) => a.faculty_id === fid
    ),
    Notifications: db.Notifications.filter((n) => n.recipient_id === fid),
    Activity_Logs: [],
    Rooms: rooms,
    batchSizes,
    facultyWorkloads,
  };
}

// Public auth status & non-sensitive department roster
app.get('/api/auth/status', (_req, res) => {
  res.json(getAuthStatus());
});

// Public read-only student batch timetable & active substitution notices (no PII)
app.get('/api/public/student-timetable', (_req, res) => {
  const db = loadDatabase();
  const facultyNames = new Map(
    db.Faculty.map((f) => [f.faculty_id, f.name])
  );
  const batches = Array.from(new Set(db.Timetable.map((t) => t.batch_id))).sort();
  const timetable = db.Timetable.map((entry) => ({
    ...entry,
    faculty_name: facultyNames.get(entry.faculty_id) ?? entry.faculty_id,
  }));
  const substitutions = db.Substitution.filter(
    (s) =>
      s.status === 'Confirmed' ||
      s.status === 'Modified' ||
      s.status === 'Rescheduled'
  ).map((s) => ({
    substitution_id: s.substitution_id,
    timetable_id: s.timetable_id,
    subject: s.subject,
    batch_id: s.batch_id,
    room_id: s.room_id,
    date: s.date,
    day: s.day,
    time_slot: s.time_slot,
    status: s.status,
    original_faculty_name:
      facultyNames.get(s.original_faculty_id) ?? s.original_faculty_id,
    substitute_faculty_name: s.substitute_faculty_id
      ? facultyNames.get(s.substitute_faculty_id) ?? s.substitute_faculty_id
      : null,
    rescheduled_to: s.rescheduled_to,
  }));

  const rooms = db.Rooms ?? DEFAULT_ROOMS;
  const batchSizes = db.batch_sizes ?? DEFAULT_BATCH_SIZES;

  res.json({ batches, timetable, substitutions, rooms, batchSizes });
});

// First-run Admin encryption key setup (locked once claimed or env key is set)
app.post('/api/auth/admin/setup', (req, res) => {
  const { encryption_key } = req.body as { encryption_key?: string };
  const result = setupInitialAdminKey(encryption_key ?? '');
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.json({ ok: true, token: result.token, role: 'admin' });
});

// Admin login with encryption key
app.post('/api/auth/admin/login', (req, res) => {
  const { encryption_key } = req.body as { encryption_key?: string };
  const result = loginAdminWithKey(encryption_key ?? '');
  if (!result.ok) {
    res.status(401).json(result);
    return;
  }
  res.json({ ok: true, token: result.token, role: 'admin' });
});

// Faculty login with email and Admin-issued access key
app.post('/api/auth/faculty/login', (req, res) => {
  const { faculty_id, email, access_key } = req.body as {
    faculty_id?: string;
    email?: string;
    access_key?: string;
  };
  const result = loginFacultyWithAccessKey(
    faculty_id ?? '',
    email ?? '',
    access_key ?? ''
  );
  if (!result.ok) {
    res.status(401).json(result);
    return;
  }
  res.json({
    ok: true,
    token: result.token,
    role: 'faculty',
    facultyId: result.faculty?.faculty_id,
  });
});

// Faculty login via Google (Firebase ID Token verified against Google public certs + Admin access grant)
app.post('/api/auth/faculty/google', async (req, res) => {
  const { id_token, faculty_id } = req.body as {
    id_token?: unknown;
    faculty_id?: unknown;
  };
  if (
    typeof id_token !== 'string' ||
    id_token.trim().length === 0 ||
    id_token.length > 16384
  ) {
    res.status(400).json({ ok: false, error: 'A valid Google ID token is required.' });
    return;
  }

  const selectedFacultyId =
    typeof faculty_id === 'string' && faculty_id.trim().length > 0
      ? faculty_id.trim()
      : undefined;

  const result = await loginFacultyWithGoogleToken(
    id_token.trim(),
    selectedFacultyId
  );
  if (!result.ok || !result.token) {
    res.status(result.status ?? 401).json({
      ok: false,
      error: result.error ?? 'Google authentication failed.',
    });
    return;
  }

  res.json({
    ok: true,
    token: result.token,
    role: 'faculty',
    facultyId: result.faculty?.faculty_id,
  });
});

// Return authenticated, role-scoped database state
app.get('/api/state', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = loadDatabase();
  res.json(buildScopedState(db, req.auth!));
});

// Admin: Issue or rotate encrypted portal access key and email directly to faculty
app.post(
  '/api/admin/faculty-access/issue',
  requireAdmin,
  async (req: AuthenticatedRequest, res) => {
    const { faculty_id, email } = req.body as {
      faculty_id?: string;
      email?: string;
    };
    if (!faculty_id) {
      res.status(400).json({ ok: false, error: 'faculty_id is required.' });
      return;
    }
    const result = await issueFacultyAccessKey(faculty_id, email);
    if (!result.ok) {
      const status = result.error?.includes('not found') ? 404 : 400;
      res.status(status).json(result);
      return;
    }
    const db = loadDatabase();
    res.json({
      ok: true,
      access_key: result.accessKey,
      faculty_id,
      faculty_name: result.faculty?.name,
      faculty_email: result.faculty?.email,
      email_delivery: result.emailDelivery,
      state: buildScopedState(db, req.auth!),
    });
  }
);

// Admin: Update faculty institutional email address
app.patch(
  '/api/admin/faculty-email',
  requireAdmin,
  (req: AuthenticatedRequest, res) => {
    const { faculty_id, email } = req.body as {
      faculty_id?: string;
      email?: string;
    };
    if (!faculty_id || !email) {
      res
        .status(400)
        .json({ ok: false, error: 'faculty_id and email are required.' });
      return;
    }
    const result = updateFacultyEmail(faculty_id, email);
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    const db = loadDatabase();
    res.json({
      ok: true,
      state: buildScopedState(db, req.auth!),
    });
  }
);

// Admin: Revoke portal access for a faculty member
app.post(
  '/api/admin/faculty-access/revoke',
  requireAdmin,
  (req: AuthenticatedRequest, res) => {
    const { faculty_id } = req.body as { faculty_id?: string };
    if (!faculty_id) {
      res.status(400).json({ ok: false, error: 'faculty_id is required.' });
      return;
    }
    const result = revokeFacultyAccess(faculty_id);
    if (!result.ok) {
      res.status(404).json(result);
      return;
    }
    const db = loadDatabase();
    res.json({
      ok: true,
      state: buildScopedState(db, req.auth!),
    });
  }
);

// Preview classes affected by a proposed leave range
app.post(
  '/api/leave/preview',
  requireAuth,
  (req: AuthenticatedRequest, res) => {
    const { faculty_id, start_date, end_date } = req.body as {
      faculty_id: string;
      start_date: string;
      end_date: string;
    };

    const targetFacultyId =
      req.auth?.role === 'faculty' ? req.auth.facultyId! : faculty_id;

    const db = loadDatabase();
    const dates = enumerateLeaveDates(start_date, end_date);
    const affected: Array<{
      date: string;
      day: string;
      timetable_id: string;
      subject: string;
      batch_id: string;
      room_id: string;
      start_time: string;
      end_time: string;
    }> = [];

    for (const { date, day } of dates) {
      const classes = db.Timetable.filter(
        (t) => t.faculty_id === targetFacultyId && t.day === day
      );
      for (const c of classes) {
        affected.push({
          date,
          day,
          timetable_id: c.timetable_id,
          subject: c.subject,
          batch_id: c.batch_id,
          room_id: c.room_id,
          start_time: c.start_time,
          end_time: c.end_time,
        });
      }
    }
    res.json({ affected });
  }
);

// Tool 1: Submit & validate leave request (enforces caller identity for faculty)
app.post(
  '/api/leave/submit',
  requireAuth,
  (req: AuthenticatedRequest, res) => {
    const body = req.body as {
      faculty_id: string;
      start_date: string;
      end_date: string;
      leave_type: 'Casual Leave' | 'Sick Leave' | 'Emergency Leave' | 'Other';
      reason: string;
    };

    if (req.auth?.role === 'faculty' && body.faculty_id !== req.auth.facultyId) {
      res.status(403).json({
        ok: false,
        error: 'You may only submit leave applications for your own account.',
      });
      return;
    }

    const result = leave_request_processor(body);
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    const db = loadDatabase();
    res.json({
      ...result,
      state: buildScopedState(db, req.auth!),
    });
  }
);

// Tool 2: Run AI Faculty Substitution Agent for a leave request (Admin only)
app.post('/api/agent/recommend', requireAdmin, async (req, res) => {
  const { request_id } = req.body as { request_id: string };
  if (!request_id) {
    res.status(400).json({ ok: false, error: 'request_id is required' });
    return;
  }
  const result = await find_substitute_faculty(request_id);
  if (!result.ok) {
    res.status(404).json(result);
    return;
  }
  res.json(result);
});

// Tool 3: Confirm substitutions & automatically update timetable (Admin only)
app.post('/api/agent/confirm', requireAdmin, (req: AuthenticatedRequest, res) => {
  const result = timetable_update_agent(req.body);
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  const db = loadDatabase();
  res.json({
    ...result,
    state: buildScopedState(db, req.auth!),
  });
});

// Reject leave request (Admin only)
app.post('/api/leave/reject', requireAdmin, (req: AuthenticatedRequest, res) => {
  const result = reject_leave_request(req.body);
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  const db = loadDatabase();
  res.json({
    ...result,
    state: buildScopedState(db, req.auth!),
  });
});

// Mark notification(s) as read (ownership enforced)
app.post(
  '/api/notifications/read',
  requireAuth,
  (req: AuthenticatedRequest, res) => {
    const { notification_id, recipient_id } = req.body as {
      notification_id?: string;
      recipient_id?: string;
    };
    const allowedRecipient =
      req.auth?.role === 'admin' ? 'ADMIN' : req.auth?.facultyId ?? '';

    const db = loadDatabase();
    for (const n of db.Notifications) {
      if (
        notification_id &&
        n.notification_id === notification_id &&
        (req.auth?.role === 'admin' || n.recipient_id === allowedRecipient)
      ) {
        n.read_status = true;
      } else if (
        recipient_id &&
        recipient_id === allowedRecipient &&
        n.recipient_id === allowedRecipient
      ) {
        n.read_status = true;
      }
    }
    saveDatabase(db);
    res.json({
      ok: true,
      state: buildScopedState(db, req.auth!),
    });
  }
);

// Admin: Update room or lab capacity / metadata
app.put(
  '/api/admin/rooms/:roomId',
  requireAdmin,
  (req: AuthenticatedRequest, res) => {
    const roomId = decodeURIComponent(String(req.params.roomId ?? '')).trim();
    const { capacity, type, building, name } = req.body as {
      capacity?: number;
      type?: RoomType;
      building?: string;
      name?: string;
    };

    const parsedCap = Number(capacity);
    if (!Number.isInteger(parsedCap) || parsedCap < 10 || parsedCap > 500) {
      res.status(400).json({
        ok: false,
        error: 'Capacity must be a whole number between 10 and 500 seats.',
      });
      return;
    }

    const db = loadDatabase();
    if (!db.Rooms) {
      db.Rooms = DEFAULT_ROOMS.map((r) => ({ ...r }));
    }

    const idx = db.Rooms.findIndex((r) => r.room_id === roomId);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: `Room "${roomId}" not found.` });
      return;
    }

    const prevCap = db.Rooms[idx].capacity;
    db.Rooms[idx] = {
      ...db.Rooms[idx],
      capacity: parsedCap,
      ...(type === 'Lecture Hall' || type === 'Lab' ? { type } : {}),
      ...(typeof building === 'string' && building.trim()
        ? { building: building.trim() }
        : {}),
      ...(typeof name === 'string' && name.trim() ? { name: name.trim() } : {}),
    };

    db.Activity_Logs.unshift({
      log_id: `LOG-${Date.now().toString(36).toUpperCase()}`,
      action: 'ROOM_CAPACITY_UPDATED',
      description: `Admin updated ${roomId} (${db.Rooms[idx].type}) seating capacity from ${prevCap} to ${parsedCap}.`,
      timestamp: new Date().toISOString(),
    });

    saveDatabase(db);
    res.json({ ok: true, state: buildScopedState(db, req.auth!) });
  }
);

// Admin: Add a new lecture hall or laboratory with capacity
app.post('/api/admin/rooms', requireAdmin, (req: AuthenticatedRequest, res) => {
  const { room_id, name, type, capacity, building } = req.body as {
    room_id?: string;
    name?: string;
    type?: RoomType;
    capacity?: number;
    building?: string;
  };

  const cleanId = (room_id ?? '').trim();
  const parsedCap = Number(capacity);
  if (!cleanId || cleanId.length > 32) {
    res.status(400).json({
      ok: false,
      error: 'Room or Lab ID is required (max 32 characters).',
    });
    return;
  }
  if (!Number.isInteger(parsedCap) || parsedCap < 10 || parsedCap > 500) {
    res.status(400).json({
      ok: false,
      error: 'Capacity must be a whole number between 10 and 500 seats.',
    });
    return;
  }
  const cleanType: RoomType = type === 'Lab' ? 'Lab' : 'Lecture Hall';

  const db = loadDatabase();
  if (!db.Rooms) {
    db.Rooms = DEFAULT_ROOMS.map((r) => ({ ...r }));
  }
  if (
    db.Rooms.some((r) => r.room_id.toLowerCase() === cleanId.toLowerCase())
  ) {
    res.status(409).json({
      ok: false,
      error: `Room "${cleanId}" already exists.`,
    });
    return;
  }

  db.Rooms.push({
    room_id: cleanId,
    name: name?.trim() || cleanId,
    type: cleanType,
    capacity: parsedCap,
    building: building?.trim() || 'CSD Department Block',
  });

  db.Activity_Logs.unshift({
    log_id: `LOG-${Date.now().toString(36).toUpperCase()}`,
    action: 'ROOM_ADDED',
    description: `Admin added ${cleanId} (${cleanType}, ${parsedCap} seats).`,
    timestamp: new Date().toISOString(),
  });

  saveDatabase(db);
  res.json({ ok: true, state: buildScopedState(db, req.auth!) });
});

// Reset demo database back to initial seed state (Admin only, preserves Auth keys)
app.post('/api/demo/reset', requireAdmin, (req: AuthenticatedRequest, res) => {
  const db = resetDatabase();
  res.json({
    ok: true,
    state: buildScopedState(db, req.auth!),
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartSched AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
