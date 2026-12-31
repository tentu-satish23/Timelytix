export type DayOfWeek =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday';

export type LeaveType =
  | 'Casual Leave'
  | 'Sick Leave'
  | 'Emergency Leave'
  | 'Other';

export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected';

export type SubstitutionStatus =
  | 'Recommended'
  | 'Confirmed'
  | 'Modified'
  | 'Unresolved'
  | 'Rescheduled';

export type AvailabilityStatus = 'Available' | 'Busy' | 'On Leave';

export type FacultyAccessStatus = 'Not Provisioned' | 'Active' | 'Revoked';

export interface Faculty {
  faculty_id: string;
  name: string;
  email: string;
  designation: string;
  department: string;
  expertise: string[];
  previous_subjects: string[];
  qualifications: string;
  maximum_weekly_hours: number;
  role: 'faculty' | 'admin';
  email_customized?: boolean;
  access_status?: FacultyAccessStatus;
  access_issued_at?: string;
}

export interface FacultyAccessCredential {
  faculty_id: string;
  access_status: FacultyAccessStatus;
  access_salt?: string;
  access_hash?: string;
  issued_at?: string;
  token_version: number;
}

export interface AuthConfigStore {
  admin_key_salt?: string;
  admin_key_hash?: string;
  admin_key_claimed_at?: string;
  faculty_access: Record<string, FacultyAccessCredential>;
}

export interface LeaveRequest {
  request_id: string;
  faculty_id: string;
  start_date: string;
  end_date: string;
  leave_type: LeaveType;
  reason: string;
  status: LeaveStatus;
  admin_comments: string;
  created_at: string;
}

export type RoomType = 'Lecture Hall' | 'Lab';

export interface RoomInfo {
  room_id: string;
  name: string;
  type: RoomType;
  capacity: number;
  building?: string;
}

export interface TimetableEntry {
  timetable_id: string;
  subject: string;
  domain: string;
  faculty_id: string;
  batch_id: string;
  room_id: string;
  day: DayOfWeek;
  start_time: string;
  end_time: string;
}

export interface ScoreBreakdown {
  domainSimilarity: number;     // weighted out of 40
  timeSlotAvailability: number; // weighted out of 30
  workloadScore: number;        // weighted out of 20
  previousExperience: number;   // weighted out of 10
  domainTier: 'Exact Expertise' | 'Closely Related' | 'General CSE';
  rawDomainMatchPct: number;
  currentWeeklyHours: number;
  maxWeeklyHours: number;
}

export interface CandidateRank {
  faculty_id: string;
  faculty_name: string;
  designation: string;
  expertise: string[];
  suitability_score: number;
  breakdown: ScoreBreakdown;
  eligible: boolean;
  disqualification_reason?: string;
}

export interface AlternativeSlotSuggestion {
  day: DayOfWeek;
  start_time: string;
  end_time: string;
  room_id: string;
  suggested_faculty_id: string;
  suggested_faculty_name: string;
  reason: string;
}

export interface Substitution {
  substitution_id: string;
  request_id: string;
  timetable_id: string;
  original_faculty_id: string;
  substitute_faculty_id: string | null;
  subject: string;
  batch_id: string;
  room_id: string;
  date: string;
  day: DayOfWeek;
  time_slot: string;
  status: SubstitutionStatus;
  suitability_score: number;
  score_breakdown: ScoreBreakdown | null;
  candidates: CandidateRank[];
  ai_rationale: string;
  suggested_alternatives: AlternativeSlotSuggestion[];
  rescheduled_to?: {
    day: DayOfWeek;
    start_time: string;
    end_time: string;
    room_id: string;
  };
}

export interface FacultyAvailability {
  faculty_id: string;
  day: DayOfWeek;
  start_time: string;
  end_time: string;
  availability_status: AvailabilityStatus;
}

export interface NotificationItem {
  notification_id: string;
  recipient_id: string;
  message: string;
  type:
    | 'leave_submitted'
    | 'leave_approved'
    | 'leave_rejected'
    | 'substitution_assigned'
    | 'timetable_updated'
    | 'conflict_alert'
    | 'access_granted';
  timestamp: string;
  read_status: boolean;
}

export interface ActivityLog {
  log_id: string;
  action: string;
  description: string;
  timestamp: string;
}

export interface EmailDeliveryResult {
  sent: boolean;
  recipient: string;
  messageId?: string;
  reason?: string;
}

export interface DatabaseSchema {
  seed_version?: number;
  Faculty: Faculty[];
  Leave_Requests: LeaveRequest[];
  Timetable: TimetableEntry[];
  Substitution: Substitution[];
  Faculty_Availability: FacultyAvailability[];
  Notifications: NotificationItem[];
  Activity_Logs: ActivityLog[];
  Rooms?: RoomInfo[];
  batch_sizes?: Record<string, number>;
  Auth?: AuthConfigStore;
}

export interface PublicRosterFaculty {
  faculty_id: string;
  name: string;
  designation: string;
  department: string;
  access_status: FacultyAccessStatus;
}

export interface AuthStatusPayload {
  adminConfigured: boolean;
  usingEnvKey: boolean;
  roster: PublicRosterFaculty[];
}

export interface SystemStatePayload {
  Faculty: Faculty[];
  Leave_Requests: LeaveRequest[];
  Timetable: TimetableEntry[];
  Substitution: Substitution[];
  Faculty_Availability: FacultyAvailability[];
  Notifications: NotificationItem[];
  Activity_Logs: ActivityLog[];
  Rooms: RoomInfo[];
  batchSizes: Record<string, number>;
  facultyWorkloads: Record<string, number>;
}
