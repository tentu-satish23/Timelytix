import fs from 'fs';
import path from 'path';
import type {
  DatabaseSchema,
  DayOfWeek,
  Faculty,
  FacultyAvailability,
  RoomInfo,
  TimetableEntry,
} from '../src/types';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'smartsched_db.json');

export const TIME_SLOTS: Array<{ start: string; end: string }> = [
  { start: '09:00', end: '10:00' },
  { start: '10:00', end: '11:00' },
  { start: '11:15', end: '12:15' },
  { start: '13:15', end: '14:15' },
  { start: '14:15', end: '15:15' },
];

export const DAYS_OF_WEEK: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const DEFAULT_ROOMS: RoomInfo[] = [
  {
    room_id: 'LH-301',
    name: 'Lecture Hall 301',
    type: 'Lecture Hall',
    capacity: 72,
    building: 'CSD Block · Floor 3',
  },
  {
    room_id: 'LH-302',
    name: 'Lecture Hall 302',
    type: 'Lecture Hall',
    capacity: 72,
    building: 'CSD Block · Floor 3',
  },
  {
    room_id: 'Lab 1',
    name: 'Computing Systems Lab 1',
    type: 'Lab',
    capacity: 68,
    building: 'CSD Lab Wing · Floor 2',
  },
  {
    room_id: 'Lab 2',
    name: 'Python & Data Lab 2',
    type: 'Lab',
    capacity: 68,
    building: 'CSD Lab Wing · Floor 2',
  },
  {
    room_id: 'AI Lab',
    name: 'AI & ML Research Lab',
    type: 'Lab',
    capacity: 64,
    building: 'Data Science Center',
  },
];

export const DEFAULT_BATCH_SIZES: Record<string, number> = {
  'CSD-1': 64,
  'CSD-2': 62,
  'CSD-3': 60,
};

const CURRENT_SEED_VERSION = 2;

function createSeedFaculty(): Faculty[] {
  return [
    {
      faculty_id: 'FAC-001',
      name: 'Dr. Renuka',
      email: 'renuka.csd@anits.edu.in',
      designation: 'Associate Professor',
      department: 'Computer Science and Data Science (CSD)',
      expertise: ['Python Programming', 'Python', 'Programming', 'Data Science'],
      previous_subjects: ['Python Programming', 'Data Structures', 'C Programming'],
      qualifications: 'Ph.D. (CSE), M.Tech (Data Science)',
      maximum_weekly_hours: 16,
      role: 'faculty',
    },
    {
      faculty_id: 'FAC-002',
      name: 'Dr. Uday Bhaskar',
      email: 'udaybhaskar.csd@anits.edu.in',
      designation: 'Assistant Professor',
      department: 'Computer Science and Data Science (CSD)',
      expertise: ['Python Programming', 'Python', 'Programming', 'Machine Learning', 'AI'],
      previous_subjects: ['Python Programming', 'Machine Learning', 'Data Science'],
      qualifications: 'Ph.D. (AI & ML), M.Tech (CSE)',
      maximum_weekly_hours: 18,
      role: 'faculty',
    },
    {
      faculty_id: 'FAC-003',
      name: 'Dr. Seethaya',
      email: 'seethaya.csd@anits.edu.in',
      designation: 'Assistant Professor',
      department: 'Computer Science and Data Science (CSD)',
      expertise: ['Data Structures', 'DSA', 'Algorithms', 'Python', 'Programming'],
      previous_subjects: ['Data Structures', 'Algorithms', 'Python Programming'],
      qualifications: 'Ph.D. (CSE), M.Tech (CSE)',
      maximum_weekly_hours: 18,
      role: 'faculty',
    },
    {
      faculty_id: 'FAC-004',
      name: 'Dr. Swathi Idium',
      email: 'swathiidium.csd@anits.edu.in',
      designation: 'Professor',
      department: 'Computer Science and Data Science (CSD)',
      expertise: ['Database Management', 'DBMS', 'SQL', 'Data Warehousing'],
      previous_subjects: ['Database Management', 'SQL', 'Big Data Analytics'],
      qualifications: 'Ph.D. (Database Systems), M.E. (CSE)',
      maximum_weekly_hours: 14,
      role: 'faculty',
    },
    {
      faculty_id: 'FAC-005',
      name: 'Dr. Sujatha',
      email: 'sujatha.csd@anits.edu.in',
      designation: 'Assistant Professor',
      department: 'Computer Science and Data Science (CSD)',
      expertise: ['Machine Learning', 'AI', 'Database Management', 'DBMS', 'SQL'],
      previous_subjects: ['Machine Learning', 'Database Management'],
      qualifications: 'Ph.D. (AI & Data Science), M.Tech (CSE)',
      maximum_weekly_hours: 18,
      role: 'faculty',
    },
    {
      faculty_id: 'FAC-006',
      name: 'Dr. Karun Sagar',
      email: 'karunsagar.csd@anits.edu.in',
      designation: 'Associate Professor',
      department: 'Computer Science and Data Science (CSD)',
      expertise: ['Computer Networks', 'Networking', 'Operating Systems', 'OS', 'System Programming'],
      previous_subjects: ['Computer Networks', 'Operating Systems', 'Cyber Security'],
      qualifications: 'Ph.D. (Networks & Security), M.Tech (CSE)',
      maximum_weekly_hours: 16,
      role: 'faculty',
    },
    {
      faculty_id: 'FAC-007',
      name: 'Dr. Naveen',
      email: 'naveen.csd@anits.edu.in',
      designation: 'Assistant Professor',
      department: 'Computer Science and Data Science (CSD)',
      expertise: ['Mathematics', 'Statistics', 'Probability', 'Discrete Mathematics'],
      previous_subjects: ['Mathematics', 'Statistics', 'Operations Research'],
      qualifications: 'M.Sc. (Applied Mathematics), Ph.D. (Statistics)',
      maximum_weekly_hours: 16,
      role: 'faculty',
    },
    {
      faculty_id: 'FAC-008',
      name: 'Dr. Srinivas',
      email: 'srinivas.csd@anits.edu.in',
      designation: 'Assistant Professor',
      department: 'Computer Science and Data Science (CSD)',
      expertise: ['Operating Systems', 'OS', 'System Programming', 'Data Structures', 'DSA', 'Networking'],
      previous_subjects: ['Operating Systems', 'Data Structures', 'Computer Networks'],
      qualifications: 'Ph.D. (Systems Engineering), M.Tech (CSE)',
      maximum_weekly_hours: 18,
      role: 'faculty',
    },
  ];
}

function createSeedTimetable(): TimetableEntry[] {
  return [
    // Monday (Includes Dr. Kumar Monday 10:00-11:00 Python Programming Lab 2 CSD-2)
    {
      timetable_id: 'TT-001',
      subject: 'Data Structures',
      domain: 'DSA, Algorithms',
      faculty_id: 'FAC-003',
      batch_id: 'CSD-1',
      room_id: 'LH-301',
      day: 'Monday',
      start_time: '09:00',
      end_time: '10:00',
    },
    {
      timetable_id: 'TT-002',
      subject: 'Python Programming',
      domain: 'Python, Programming',
      faculty_id: 'FAC-001',
      batch_id: 'CSD-2',
      room_id: 'Lab 2',
      day: 'Monday',
      start_time: '10:00',
      end_time: '11:00',
    },
    {
      timetable_id: 'TT-003',
      subject: 'Database Management',
      domain: 'DBMS, SQL',
      faculty_id: 'FAC-004',
      batch_id: 'CSD-1',
      room_id: 'Lab 1',
      day: 'Monday',
      start_time: '10:00',
      end_time: '11:00',
    },
    {
      timetable_id: 'TT-004',
      subject: 'Computer Networks',
      domain: 'Networking',
      faculty_id: 'FAC-006',
      batch_id: 'CSD-3',
      room_id: 'LH-302',
      day: 'Monday',
      start_time: '10:00',
      end_time: '11:00',
    },
    {
      timetable_id: 'TT-005',
      subject: 'Machine Learning',
      domain: 'AI, Machine Learning',
      faculty_id: 'FAC-005',
      batch_id: 'CSD-3',
      room_id: 'AI Lab',
      day: 'Monday',
      start_time: '11:15',
      end_time: '12:15',
    },
    {
      timetable_id: 'TT-006',
      subject: 'Python Programming',
      domain: 'Python, Programming',
      faculty_id: 'FAC-001',
      batch_id: 'CSD-1',
      room_id: 'Lab 2',
      day: 'Monday',
      start_time: '13:15',
      end_time: '14:15',
    },
    {
      timetable_id: 'TT-007',
      subject: 'Operating Systems',
      domain: 'OS, System Programming',
      faculty_id: 'FAC-008',
      batch_id: 'CSD-2',
      room_id: 'LH-301',
      day: 'Monday',
      start_time: '14:15',
      end_time: '15:15',
    },

    // Tuesday
    {
      timetable_id: 'TT-008',
      subject: 'Database Management',
      domain: 'DBMS, SQL',
      faculty_id: 'FAC-004',
      batch_id: 'CSD-2',
      room_id: 'LH-301',
      day: 'Tuesday',
      start_time: '09:00',
      end_time: '10:00',
    },
    {
      timetable_id: 'TT-009',
      subject: 'Machine Learning',
      domain: 'AI, Machine Learning',
      faculty_id: 'FAC-002',
      batch_id: 'CSD-3',
      room_id: 'AI Lab',
      day: 'Tuesday',
      start_time: '10:00',
      end_time: '11:00',
    },
    {
      timetable_id: 'TT-010',
      subject: 'Data Structures',
      domain: 'DSA, Algorithms',
      faculty_id: 'FAC-003',
      batch_id: 'CSD-2',
      room_id: 'Lab 1',
      day: 'Tuesday',
      start_time: '11:15',
      end_time: '12:15',
    },
    {
      timetable_id: 'TT-011',
      subject: 'Mathematics',
      domain: 'Mathematics, Statistics',
      faculty_id: 'FAC-007',
      batch_id: 'CSD-1',
      room_id: 'LH-302',
      day: 'Tuesday',
      start_time: '13:15',
      end_time: '14:15',
    },
    {
      timetable_id: 'TT-012',
      subject: 'Python Programming',
      domain: 'Python, Programming',
      faculty_id: 'FAC-001',
      batch_id: 'CSD-3',
      room_id: 'Lab 2',
      day: 'Tuesday',
      start_time: '14:15',
      end_time: '15:15',
    },

    // Wednesday
    {
      timetable_id: 'TT-013',
      subject: 'Mathematics',
      domain: 'Mathematics, Statistics',
      faculty_id: 'FAC-007',
      batch_id: 'CSD-2',
      room_id: 'LH-301',
      day: 'Wednesday',
      start_time: '09:00',
      end_time: '10:00',
    },
    {
      timetable_id: 'TT-014',
      subject: 'Operating Systems',
      domain: 'OS, System Programming',
      faculty_id: 'FAC-008',
      batch_id: 'CSD-1',
      room_id: 'LH-302',
      day: 'Wednesday',
      start_time: '10:00',
      end_time: '11:00',
    },
    {
      timetable_id: 'TT-015',
      subject: 'Python Programming',
      domain: 'Python, Programming',
      faculty_id: 'FAC-002',
      batch_id: 'CSD-1',
      room_id: 'Lab 2',
      day: 'Wednesday',
      start_time: '11:15',
      end_time: '12:15',
    },
    {
      timetable_id: 'TT-016',
      subject: 'Computer Networks',
      domain: 'Networking',
      faculty_id: 'FAC-006',
      batch_id: 'CSD-2',
      room_id: 'Lab 1',
      day: 'Wednesday',
      start_time: '13:15',
      end_time: '14:15',
    },

    // Thursday
    {
      timetable_id: 'TT-017',
      subject: 'Machine Learning',
      domain: 'AI, Machine Learning',
      faculty_id: 'FAC-005',
      batch_id: 'CSD-2',
      room_id: 'AI Lab',
      day: 'Thursday',
      start_time: '09:00',
      end_time: '10:00',
    },
    {
      timetable_id: 'TT-018',
      subject: 'Python Programming',
      domain: 'Python, Programming',
      faculty_id: 'FAC-001',
      batch_id: 'CSD-2',
      room_id: 'Lab 2',
      day: 'Thursday',
      start_time: '10:00',
      end_time: '11:00',
    },
    {
      timetable_id: 'TT-019',
      subject: 'Database Management',
      domain: 'DBMS, SQL',
      faculty_id: 'FAC-004',
      batch_id: 'CSD-3',
      room_id: 'Lab 1',
      day: 'Thursday',
      start_time: '11:15',
      end_time: '12:15',
    },
    {
      timetable_id: 'TT-020',
      subject: 'Data Structures',
      domain: 'DSA, Algorithms',
      faculty_id: 'FAC-003',
      batch_id: 'CSD-3',
      room_id: 'LH-301',
      day: 'Thursday',
      start_time: '14:15',
      end_time: '15:15',
    },

    // Friday
    {
      timetable_id: 'TT-021',
      subject: 'Computer Networks',
      domain: 'Networking',
      faculty_id: 'FAC-006',
      batch_id: 'CSD-1',
      room_id: 'LH-302',
      day: 'Friday',
      start_time: '09:00',
      end_time: '10:00',
    },
    {
      timetable_id: 'TT-022',
      subject: 'Operating Systems',
      domain: 'OS, System Programming',
      faculty_id: 'FAC-008',
      batch_id: 'CSD-3',
      room_id: 'Lab 1',
      day: 'Friday',
      start_time: '10:00',
      end_time: '11:00',
    },
    {
      timetable_id: 'TT-023',
      subject: 'Machine Learning',
      domain: 'AI, Machine Learning',
      faculty_id: 'FAC-002',
      batch_id: 'CSD-2',
      room_id: 'AI Lab',
      day: 'Friday',
      start_time: '13:15',
      end_time: '14:15',
    },
    {
      timetable_id: 'TT-024',
      subject: 'Mathematics',
      domain: 'Mathematics, Statistics',
      faculty_id: 'FAC-007',
      batch_id: 'CSD-3',
      room_id: 'LH-301',
      day: 'Friday',
      start_time: '14:15',
      end_time: '15:15',
    },

    // Saturday
    {
      timetable_id: 'TT-025',
      subject: 'Python Programming',
      domain: 'Python, Programming',
      faculty_id: 'FAC-001',
      batch_id: 'CSD-1',
      room_id: 'Lab 2',
      day: 'Saturday',
      start_time: '09:00',
      end_time: '10:00',
    },
    {
      timetable_id: 'TT-026',
      subject: 'Data Structures',
      domain: 'DSA, Algorithms',
      faculty_id: 'FAC-003',
      batch_id: 'CSD-2',
      room_id: 'Lab 1',
      day: 'Saturday',
      start_time: '10:00',
      end_time: '11:00',
    },
  ];
}

function createSeedAvailability(
  faculty: Faculty[],
  timetable: TimetableEntry[]
): FacultyAvailability[] {
  const rows: FacultyAvailability[] = [];
  for (const f of faculty) {
    for (const day of DAYS_OF_WEEK) {
      for (const slot of TIME_SLOTS) {
        const hasClass = timetable.some(
          (t) =>
            t.faculty_id === f.faculty_id &&
            t.day === day &&
            t.start_time === slot.start
        );
        // Realistic: Prof. Kavitha Devi is marked Busy Monday 13:15-14:15 (research seminar)
        const isSeminarBusy =
          f.faculty_id === 'FAC-005' &&
          day === 'Monday' &&
          slot.start === '13:15';
        rows.push({
          faculty_id: f.faculty_id,
          day,
          start_time: slot.start,
          end_time: slot.end,
          availability_status: hasClass || isSeminarBusy ? 'Busy' : 'Available',
        });
      }
    }
  }
  return rows;
}

export function createInitialSeed(): DatabaseSchema {
  const Faculty = createSeedFaculty();
  const Timetable = createSeedTimetable();
  const Faculty_Availability = createSeedAvailability(Faculty, Timetable);

  return {
    seed_version: CURRENT_SEED_VERSION,
    Faculty,
    Rooms: DEFAULT_ROOMS.map((r) => ({ ...r })),
    batch_sizes: { ...DEFAULT_BATCH_SIZES },
    Leave_Requests: [
      {
        request_id: 'LR-2027-001',
        faculty_id: 'FAC-001',
        start_date: '2027-01-04',
        end_date: '2027-01-04',
        leave_type: 'Casual Leave',
        reason:
          'Invited panelist at National Symposium on Applied Data Science & Python Curriculum Review.',
        status: 'Pending',
        admin_comments: '',
        created_at: '2026-12-30T09:15:00.000Z',
      },
      {
        request_id: 'LR-2027-002',
        faculty_id: 'FAC-004',
        start_date: '2027-01-05',
        end_date: '2027-01-05',
        leave_type: 'Sick Leave',
        reason: 'Scheduled dental surgery and rest advised for 24 hours.',
        status: 'Pending',
        admin_comments: '',
        created_at: '2026-12-30T11:40:00.000Z',
      },
      {
        request_id: 'LR-2027-003',
        faculty_id: 'FAC-007',
        start_date: '2027-01-06',
        end_date: '2027-01-06',
        leave_type: 'Emergency Leave',
        reason: 'Urgent family medical travel; unable to handle Wednesday morning lecture.',
        status: 'Pending',
        admin_comments: '',
        created_at: '2026-12-30T14:20:00.000Z',
      },
      {
        request_id: 'LR-2026-098',
        faculty_id: 'FAC-006',
        start_date: '2026-12-28',
        end_date: '2026-12-28',
        leave_type: 'Casual Leave',
        reason: 'University academic audit committee duty at central campus.',
        status: 'Approved',
        admin_comments: 'Approved. Substitution confirmed via SmartSched AI.',
        created_at: '2026-12-26T10:00:00.000Z',
      },
    ],
    Timetable,
    Substitution: [
      {
        substitution_id: 'SUB-2026-091',
        request_id: 'LR-2026-098',
        timetable_id: 'TT-004',
        original_faculty_id: 'FAC-006',
        substitute_faculty_id: 'FAC-008',
        subject: 'Computer Networks',
        batch_id: 'CSD-3',
        room_id: 'LH-302',
        date: '2026-12-28',
        day: 'Monday',
        time_slot: '10:00 - 11:00',
        status: 'Confirmed',
        suitability_score: 89,
        score_breakdown: {
          domainSimilarity: 36,
          timeSlotAvailability: 30,
          workloadScore: 15,
          previousExperience: 8,
          domainTier: 'Exact Expertise',
          rawDomainMatchPct: 90,
          currentWeeklyHours: 3,
          maxWeeklyHours: 18,
        },
        candidates: [],
        ai_rationale:
          'Dr. Srinivas holds Networking expertise and prior Computer Networks teaching experience with an open Monday 10:00-11:00 slot.',
        suggested_alternatives: [],
      },
    ],
    Faculty_Availability,
    Notifications: [
      {
        notification_id: 'NOTIF-001',
        recipient_id: 'ADMIN',
        message:
          'New Casual Leave request (LR-2027-001) submitted by Dr. Renuka for 2027-01-04 (2 classes affected).',
        type: 'leave_submitted',
        timestamp: '2026-12-30T09:15:05.000Z',
        read_status: false,
      },
      {
        notification_id: 'NOTIF-002',
        recipient_id: 'ADMIN',
        message:
          'New Sick Leave request (LR-2027-002) submitted by Dr. Swathi Idium for 2027-01-05 (1 class affected).',
        type: 'leave_submitted',
        timestamp: '2026-12-30T11:40:05.000Z',
        read_status: false,
      },
      {
        notification_id: 'NOTIF-003',
        recipient_id: 'FAC-006',
        message:
          'Your leave request LR-2026-098 (2026-12-28) was Approved. Dr. Srinivas has been assigned to Computer Networks (CSD-3, LH-302).',
        type: 'leave_approved',
        timestamp: '2026-12-26T14:10:00.000Z',
        read_status: true,
      },
      {
        notification_id: 'NOTIF-004',
        recipient_id: 'FAC-008',
        message:
          'Substitution Assigned: Computer Networks for CSD-3 in LH-302 on 2026-12-28 (10:00 - 11:00), covering for Dr. Karun Sagar.',
        type: 'substitution_assigned',
        timestamp: '2026-12-26T14:10:02.000Z',
        read_status: false,
      },
    ],
    Activity_Logs: [
      {
        log_id: 'LOG-001',
        action: 'TIMETABLE_UPDATED',
        description:
          'Confirmed substitution SUB-2026-091: Dr. Srinivas assigned to Computer Networks (CSD-3, LH-302) on 2026-12-28 10:00-11:00 replacing Dr. Karun Sagar.',
        timestamp: '2026-12-26T14:10:00.000Z',
      },
      {
        log_id: 'LOG-002',
        action: 'LEAVE_SUBMITTED',
        description:
          'Dr. Renuka (FAC-001) submitted Casual Leave request LR-2027-001 for 2027-01-04.',
        timestamp: '2026-12-30T09:15:00.000Z',
      },
      {
        log_id: 'LOG-003',
        action: 'LEAVE_SUBMITTED',
        description:
          'Dr. Swathi Idium (FAC-004) submitted Sick Leave request LR-2027-002 for 2027-01-05.',
        timestamp: '2026-12-30T11:40:00.000Z',
      },
      {
        log_id: 'LOG-004',
        action: 'LEAVE_SUBMITTED',
        description:
          'Dr. Naveen (FAC-007) submitted Emergency Leave request LR-2027-003 for 2027-01-06.',
        timestamp: '2026-12-30T14:20:00.000Z',
      },
    ],
  };
}

export function loadDatabase(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const seed = createInitialSeed();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf-8');
  const parsed = JSON.parse(raw) as DatabaseSchema;
  if (parsed.seed_version !== CURRENT_SEED_VERSION) {
    const upgraded = createInitialSeed();
    if (parsed.Auth) {
      upgraded.Auth = parsed.Auth;
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(upgraded, null, 2), 'utf-8');
    return upgraded;
  }
  let dirty = false;
  if (!Array.isArray(parsed.Rooms) || parsed.Rooms.length === 0) {
    parsed.Rooms = DEFAULT_ROOMS.map((r) => ({ ...r }));
    dirty = true;
  }
  if (!parsed.batch_sizes) {
    parsed.batch_sizes = { ...DEFAULT_BATCH_SIZES };
    dirty = true;
  }
  if (dirty) {
    fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2), 'utf-8');
  }
  return parsed;
}

export function saveDatabase(db: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

export function resetDatabase(): DatabaseSchema {
  const existing = loadDatabase();
  const seed = createInitialSeed();
  if (existing.Auth) {
    seed.Auth = existing.Auth;
  }
  saveDatabase(seed);
  return seed;
}

export function computeWeeklyWorkloads(db: DatabaseSchema): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const f of db.Faculty) {
    counts[f.faculty_id] = 0;
  }
  for (const entry of db.Timetable) {
    counts[entry.faculty_id] = (counts[entry.faculty_id] ?? 0) + 1;
  }
  return counts;
}
