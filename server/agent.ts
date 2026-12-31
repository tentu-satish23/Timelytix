import { GoogleGenAI } from '@google/genai';
import type {
  AlternativeSlotSuggestion,
  CandidateRank,
  DatabaseSchema,
  DayOfWeek,
  Faculty,
  LeaveRequest,
  LeaveType,
  ScoreBreakdown,
  Substitution,
  TimetableEntry,
} from '../src/types';
import {
  DAYS_OF_WEEK,
  DEFAULT_BATCH_SIZES,
  DEFAULT_ROOMS,
  TIME_SLOTS,
  computeWeeklyWorkloads,
  loadDatabase,
  saveDatabase,
} from './db';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

interface DomainRule {
  exact: string[];
  related: string[];
  generalAllowed: boolean;
}

const DOMAIN_MATRIX: Record<string, DomainRule> = {
  'python programming': {
    exact: ['python programming', 'python'],
    related: ['programming', 'data science', 'dsa', 'algorithms'],
    generalAllowed: true,
  },
  'data structures': {
    exact: ['data structures', 'dsa'],
    related: ['algorithms', 'programming', 'python', 'c programming'],
    generalAllowed: true,
  },
  'database management': {
    exact: ['database management', 'dbms'],
    related: ['sql', 'data warehousing', 'big data'],
    generalAllowed: true,
  },
  'machine learning': {
    exact: ['machine learning', 'ai'],
    related: ['deep learning', 'data science', 'python', 'statistics'],
    generalAllowed: true,
  },
  'computer networks': {
    exact: ['computer networks', 'networking'],
    related: ['cyber security', 'operating systems', 'system programming'],
    generalAllowed: true,
  },
  'operating systems': {
    exact: ['operating systems', 'os'],
    related: ['system programming', 'networking', 'compiler design'],
    generalAllowed: true,
  },
  mathematics: {
    exact: ['mathematics', 'statistics'],
    related: ['probability', 'discrete mathematics', 'linear algebra'],
    generalAllowed: false,
  },
};

function isLabSession(entry: TimetableEntry): boolean {
  const room = entry.room_id.toLowerCase();
  const subject = entry.subject.toLowerCase();
  return (
    room.includes('lab') ||
    subject.includes('lab') ||
    subject.includes('python')
  );
}

function parseDateToDay(dateStr: string): DayOfWeek | null {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [y, m, d] = parts;
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayIndex = dt.getUTCDay();
  // 0 = Sunday, 1 = Monday ... 6 = Saturday
  const map: Record<number, DayOfWeek | null> = {
    0: null,
    1: 'Monday',
    2: 'Tuesday',
    3: 'Wednesday',
    4: 'Thursday',
    5: 'Friday',
    6: 'Saturday',
  };
  return map[dayIndex] ?? null;
}

export function enumerateLeaveDates(
  startDate: string,
  endDate: string
): Array<{ date: string; day: DayOfWeek }> {
  const startParts = startDate.split('-').map(Number);
  const endParts = endDate.split('-').map(Number);
  if (startParts.length !== 3 || endParts.length !== 3) return [];

  const startMs = Date.UTC(startParts[0], startParts[1] - 1, startParts[2]);
  const endMs = Date.UTC(endParts[0], endParts[1] - 1, endParts[2]);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) return [];

  const results: Array<{ date: string; day: DayOfWeek }> = [];
  const oneDayMs = 86400000;
  // Cap at 31 days for safety
  for (let ms = startMs, guard = 0; ms <= endMs && guard < 31; ms += oneDayMs, guard++) {
    const dt = new Date(ms);
    const iso = dt.toISOString().slice(0, 10);
    const day = parseDateToDay(iso);
    if (day) {
      results.push({ date: iso, day });
    }
  }
  return results;
}

function evaluateDomainMatch(
  subject: string,
  faculty: Faculty
): {
  rawPct: number;
  tier: 'Exact Expertise' | 'Closely Related' | 'General CSE';
  competent: boolean;
} {
  const subjKey = subject.trim().toLowerCase();
  const expertiseLower = faculty.expertise.map((e) => e.toLowerCase());
  const rule = DOMAIN_MATRIX[subjKey];

  if (!rule) {
    const directHit = expertiseLower.some(
      (e) => e === subjKey || subjKey.includes(e) || e.includes(subjKey)
    );
    if (directHit) {
      return { rawPct: 100, tier: 'Exact Expertise', competent: true };
    }
    return { rawPct: 45, tier: 'General CSE', competent: true };
  }

  const exactHits = rule.exact.filter((tag) =>
    expertiseLower.some((exp) => exp === tag || exp.includes(tag))
  );
  if (exactHits.length >= 2 || expertiseLower.includes(subjKey)) {
    return { rawPct: 100, tier: 'Exact Expertise', competent: true };
  }
  if (exactHits.length === 1) {
    return { rawPct: 92, tier: 'Exact Expertise', competent: true };
  }

  const relatedHits = rule.related.filter((tag) =>
    expertiseLower.some((exp) => exp === tag || exp.includes(tag))
  );
  if (relatedHits.length >= 2) {
    return { rawPct: 80, tier: 'Closely Related', competent: true };
  }
  if (relatedHits.length === 1) {
    return { rawPct: 72, tier: 'Closely Related', competent: true };
  }

  if (rule.generalAllowed && expertiseLower.some((e) => e.includes('programming') || e.includes('data'))) {
    return { rawPct: 45, tier: 'General CSE', competent: true };
  }

  return { rawPct: 0, tier: 'General CSE', competent: false };
}

function evaluatePreviousExperience(subject: string, faculty: Faculty): number {
  const subjKey = subject.trim().toLowerCase();
  const prevLower = faculty.previous_subjects.map((p) => p.toLowerCase());
  if (prevLower.some((p) => p === subjKey || p.includes(subjKey))) {
    return 10;
  }
  const rule = DOMAIN_MATRIX[subjKey];
  if (
    rule &&
    prevLower.some((p) =>
      [...rule.exact, ...rule.related].some((tag) => p.includes(tag))
    )
  ) {
    return 6;
  }
  return 0;
}

function isFacultyOnApprovedLeave(
  db: DatabaseSchema,
  facultyId: string,
  date: string
): boolean {
  return db.Leave_Requests.some(
    (lr) =>
      lr.faculty_id === facultyId &&
      lr.status === 'Approved' &&
      date >= lr.start_date &&
      date <= lr.end_date
  );
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
}

/**
 * Tool 1: leave_request_processor()
 * Accepts faculty leave applications, validates constraints & affected classes,
 * stores the pending request, notifies the admin, and logs the event.
 */
export function leave_request_processor(input: {
  faculty_id: string;
  start_date: string;
  end_date: string;
  leave_type: LeaveType;
  reason: string;
}): {
  ok: boolean;
  error?: string;
  request?: LeaveRequest;
  affectedClasses?: Array<{
    date: string;
    day: DayOfWeek;
    entry: TimetableEntry;
  }>;
} {
  const db = loadDatabase();
  const faculty = db.Faculty.find((f) => f.faculty_id === input.faculty_id);
  if (!faculty) {
    return { ok: false, error: `Faculty record ${input.faculty_id} not found.` };
  }

  if (!input.start_date || !input.end_date) {
    return { ok: false, error: 'Start date and end date are required.' };
  }

  if (input.end_date < input.start_date) {
    return { ok: false, error: 'End date cannot precede start date.' };
  }

  const trimmedReason = input.reason.trim();
  if (trimmedReason.length < 5) {
    return {
      ok: false,
      error: 'Please enter a valid leave reason (minimum 5 characters).',
    };
  }

  const overlapping = db.Leave_Requests.find(
    (lr) =>
      lr.faculty_id === input.faculty_id &&
      lr.status !== 'Rejected' &&
      !(input.end_date < lr.start_date || input.start_date > lr.end_date)
  );
  if (overlapping) {
    return {
      ok: false,
      error: `Overlapping leave request ${overlapping.request_id} (${overlapping.start_date} to ${overlapping.end_date}) already exists.`,
    };
  }

  const leaveDates = enumerateLeaveDates(input.start_date, input.end_date);
  const affectedClasses: Array<{
    date: string;
    day: DayOfWeek;
    entry: TimetableEntry;
  }> = [];

  for (const { date, day } of leaveDates) {
    const dayClasses = db.Timetable.filter(
      (t) => t.faculty_id === input.faculty_id && t.day === day
    );
    for (const entry of dayClasses) {
      affectedClasses.push({ date, day, entry });
    }
  }

  const newRequest: LeaveRequest = {
    request_id: `LR-2027-${String(db.Leave_Requests.length + 1).padStart(3, '0')}`,
    faculty_id: input.faculty_id,
    start_date: input.start_date,
    end_date: input.end_date,
    leave_type: input.leave_type,
    reason: trimmedReason,
    status: 'Pending',
    admin_comments: '',
    created_at: new Date().toISOString(),
  };

  db.Leave_Requests.unshift(newRequest);

  db.Notifications.unshift({
    notification_id: createId('NOTIF'),
    recipient_id: 'ADMIN',
    message: `New ${input.leave_type} request (${newRequest.request_id}) submitted by ${faculty.name} for ${input.start_date}${
      input.end_date !== input.start_date ? ` to ${input.end_date}` : ''
    } (${affectedClasses.length} ${affectedClasses.length === 1 ? 'class' : 'classes'} affected).`,
    type: 'leave_submitted',
    timestamp: new Date().toISOString(),
    read_status: false,
  });

  db.Activity_Logs.unshift({
    log_id: createId('LOG'),
    action: 'LEAVE_SUBMITTED',
    description: `${faculty.name} (${faculty.faculty_id}) submitted ${input.leave_type} request ${newRequest.request_id} (${input.start_date} to ${input.end_date}). ${affectedClasses.length} classes flagged for substitution.`,
    timestamp: new Date().toISOString(),
  });

  saveDatabase(db);

  return { ok: true, request: newRequest, affectedClasses };
}

function findAlternativeSlotsForUnresolved(
  db: DatabaseSchema,
  entry: TimetableEntry,
  workloads: Record<string, number>
): AlternativeSlotSuggestion[] {
  const suggestions: AlternativeSlotSuggestion[] = [];
  const rooms = db.Rooms && db.Rooms.length > 0 ? db.Rooms : DEFAULT_ROOMS;
  const batchSizes = db.batch_sizes ?? DEFAULT_BATCH_SIZES;
  const requiredCapacity = batchSizes[entry.batch_id] ?? 60;
  const needsLab = isLabSession(entry);

  for (const day of DAYS_OF_WEEK) {
    for (const slot of TIME_SLOTS) {
      if (day === entry.day && slot.start === entry.start_time) continue;

      const batchBusy = db.Timetable.some(
        (t) =>
          t.batch_id === entry.batch_id &&
          t.day === day &&
          t.start_time === slot.start
      );
      if (batchBusy) continue;

      const openRooms = rooms.filter(
        (room) =>
          room.capacity >= requiredCapacity &&
          !db.Timetable.some(
            (t) =>
              t.room_id === room.room_id &&
              t.day === day &&
              t.start_time === slot.start
          )
      );
      const preferredRoom =
        (needsLab
          ? openRooms.find((r) => r.type === 'Lab')
          : openRooms.find((r) => r.type === 'Lecture Hall')) ?? openRooms[0];
      if (!preferredRoom) continue;

      // Find any qualified faculty (including original faculty on a non-leave day) who is free
      const qualifiedFree = db.Faculty.find((f) => {
        const domain = evaluateDomainMatch(entry.subject, f);
        if (!domain.competent) return false;
        const avail = db.Faculty_Availability.find(
          (a) =>
            a.faculty_id === f.faculty_id &&
            a.day === day &&
            a.start_time === slot.start
        );
        const isFree =
          avail?.availability_status === 'Available' &&
          !db.Timetable.some(
            (t) =>
              t.faculty_id === f.faculty_id &&
              t.day === day &&
              t.start_time === slot.start
          );
        const load = workloads[f.faculty_id] ?? 0;
        return (
          isFree &&
          (f.faculty_id === entry.faculty_id || load + 1 <= f.maximum_weekly_hours)
        );
      });

      if (qualifiedFree) {
        suggestions.push({
          day,
          start_time: slot.start,
          end_time: slot.end,
          room_id: preferredRoom.room_id,
          suggested_faculty_id: qualifiedFree.faculty_id,
          suggested_faculty_name: qualifiedFree.name,
          reason:
            qualifiedFree.faculty_id === entry.faculty_id
              ? `Reschedule ${entry.batch_id} (${requiredCapacity} students) with original faculty ${qualifiedFree.name} in ${preferredRoom.room_id} (${preferredRoom.capacity} seats).`
              : `Reschedule ${entry.batch_id} (${requiredCapacity} students) to ${day} ${slot.start}-${slot.end} with ${qualifiedFree.name} in ${preferredRoom.room_id} (${preferredRoom.capacity} seats).`,
        });
        if (suggestions.length >= 3) return suggestions;
      }
    }
  }
  return suggestions;
}

/**
 * Tool 2: find_substitute_faculty()
 * Runs domain matching, hard constraint validation, and 40/30/20/10 suitability scoring
 * across all classes impacted by a leave request, augmented with Gemini reasoning.
 */
export async function find_substitute_faculty(requestId: string): Promise<{
  ok: boolean;
  error?: string;
  leaveRequest?: LeaveRequest;
  faculty?: Faculty;
  recommendations: Substitution[];
  aiMeta: {
    usedGemini: boolean;
    model?: string;
    agentSummary?: string;
    error?: string;
  };
}> {
  const db = loadDatabase();
  const leaveRequest = db.Leave_Requests.find((r) => r.request_id === requestId);
  if (!leaveRequest) {
    return {
      ok: false,
      error: `Leave request ${requestId} not found.`,
      recommendations: [],
      aiMeta: { usedGemini: false },
    };
  }

  const absentFaculty = db.Faculty.find(
    (f) => f.faculty_id === leaveRequest.faculty_id
  );
  if (!absentFaculty) {
    return {
      ok: false,
      error: `Faculty ${leaveRequest.faculty_id} not found.`,
      recommendations: [],
      aiMeta: { usedGemini: false },
    };
  }

  const workloads = computeWeeklyWorkloads(db);
  const leaveDates = enumerateLeaveDates(
    leaveRequest.start_date,
    leaveRequest.end_date
  );

  // Track slots tentatively assigned during this multi-class batch so one substitute isn't double-booked
  const batchAssignedSlots = new Set<string>();
  const recommendations: Substitution[] = [];

  for (const { date, day } of leaveDates) {
    const dayClasses = db.Timetable.filter(
      (t) => t.faculty_id === leaveRequest.faculty_id && t.day === day
    );

    for (const cls of dayClasses) {
      const timeSlot = `${cls.start_time} - ${cls.end_time}`;
      const candidateRanks: CandidateRank[] = [];

      for (const candidate of db.Faculty) {
        if (candidate.faculty_id === absentFaculty.faculty_id) continue;

        const domainEval = evaluateDomainMatch(cls.subject, candidate);
        const currentHours = workloads[candidate.faculty_id] ?? 0;
        const maxHours = candidate.maximum_weekly_hours;

        const availRecord = db.Faculty_Availability.find(
          (a) =>
            a.faculty_id === candidate.faculty_id &&
            a.day === day &&
            a.start_time === cls.start_time
        );
        const hasTimetableConflict = db.Timetable.some(
          (t) =>
            t.faculty_id === candidate.faculty_id &&
            t.day === day &&
            t.start_time === cls.start_time
        );
        const hasConfirmedSubConflict = db.Substitution.some(
          (s) =>
            s.substitute_faculty_id === candidate.faculty_id &&
            s.date === date &&
            s.time_slot === timeSlot &&
            (s.status === 'Confirmed' || s.status === 'Modified')
        );
        const hasBatchTentativeConflict = batchAssignedSlots.has(
          `${candidate.faculty_id}|${date}|${timeSlot}`
        );
        const onLeave = isFacultyOnApprovedLeave(db, candidate.faculty_id, date);

        let disqualificationReason: string | undefined;
        if (!domainEval.competent) {
          disqualificationReason = `Lacks minimum subject competency for ${cls.subject}`;
        } else if (onLeave) {
          disqualificationReason = `On approved leave on ${date}`;
        } else if (hasTimetableConflict || hasConfirmedSubConflict || hasBatchTentativeConflict) {
          disqualificationReason = `Schedule conflict at ${day} ${timeSlot}`;
        } else if (availRecord?.availability_status !== 'Available') {
          disqualificationReason = `Marked ${availRecord?.availability_status ?? 'Unavailable'} at ${day} ${timeSlot}`;
        } else if (currentHours + 1 > maxHours) {
          disqualificationReason = `Exceeds max weekly workload (${currentHours}/${maxHours} hrs)`;
        }

        const domainSimilarity = Math.round(domainEval.rawPct * 0.4 * 10) / 10;
        const timeSlotAvailability = disqualificationReason ? 0 : 30;
        const workloadRatio = Math.max(0, (maxHours - currentHours) / maxHours);
        const workloadScore = Math.round(workloadRatio * 20 * 10) / 10;
        const previousExperience = evaluatePreviousExperience(cls.subject, candidate);

        const totalScore = disqualificationReason
          ? 0
          : Math.round(
              (domainSimilarity +
                timeSlotAvailability +
                workloadScore +
                previousExperience) *
                10
            ) / 10;

        const breakdown: ScoreBreakdown = {
          domainSimilarity,
          timeSlotAvailability,
          workloadScore,
          previousExperience,
          domainTier: domainEval.tier,
          rawDomainMatchPct: domainEval.rawPct,
          currentWeeklyHours: currentHours,
          maxWeeklyHours: maxHours,
        };

        candidateRanks.push({
          faculty_id: candidate.faculty_id,
          faculty_name: candidate.name,
          designation: candidate.designation,
          expertise: candidate.expertise,
          suitability_score: totalScore,
          breakdown,
          eligible: !disqualificationReason,
          disqualification_reason: disqualificationReason,
        });
      }

      candidateRanks.sort((a, b) => {
        if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
        return b.suitability_score - a.suitability_score;
      });

      const best = candidateRanks.find((c) => c.eligible) ?? null;

      if (best) {
        batchAssignedSlots.add(`${best.faculty_id}|${date}|${timeSlot}`);
        workloads[best.faculty_id] = (workloads[best.faculty_id] ?? 0) + 1;
      }

      const alternatives = best
        ? []
        : findAlternativeSlotsForUnresolved(db, cls, workloads);

      const fallbackRationale = best
        ? `${best.faculty_name} ranked #1 (${best.suitability_score}/100) with ${best.breakdown.domainTier} (${best.breakdown.rawDomainMatchPct}%), open ${day} ${timeSlot} slot, and ${best.breakdown.currentWeeklyHours}/${best.breakdown.maxWeeklyHours} hrs weekly load.`
        : `No eligible substitute available for ${cls.subject} (${cls.batch_id}, ${day} ${timeSlot}): all domain-qualified faculty have schedule conflicts or lack required competency. ${
            alternatives.length > 0
              ? `Suggested rescheduling to ${alternatives[0].day} ${alternatives[0].start_time}-${alternatives[0].end_time} in ${alternatives[0].room_id}.`
              : ''
          }`;

      recommendations.push({
        substitution_id: createId('SUB'),
        request_id: leaveRequest.request_id,
        timetable_id: cls.timetable_id,
        original_faculty_id: absentFaculty.faculty_id,
        substitute_faculty_id: best ? best.faculty_id : null,
        subject: cls.subject,
        batch_id: cls.batch_id,
        room_id: cls.room_id,
        date,
        day,
        time_slot: timeSlot,
        status: best ? 'Recommended' : 'Unresolved',
        suitability_score: best ? best.suitability_score : 0,
        score_breakdown: best ? best.breakdown : null,
        candidates: candidateRanks,
        ai_rationale: fallbackRationale,
        suggested_alternatives: alternatives,
      });
    }
  }

  let aiMeta: {
    usedGemini: boolean;
    model?: string;
    agentSummary?: string;
    error?: string;
  } = { usedGemini: false };

  const ai = getGeminiClient();
  if (ai && recommendations.length > 0) {
    try {
      const promptContext = recommendations.map((rec) => ({
        timetable_id: rec.timetable_id,
        subject: rec.subject,
        batch: rec.batch_id,
        room: rec.room_id,
        date: rec.date,
        day: rec.day,
        time_slot: rec.time_slot,
        selected_substitute: rec.substitute_faculty_id
          ? rec.candidates.find((c) => c.faculty_id === rec.substitute_faculty_id)?.faculty_name
          : 'UNRESOLVED',
        score: rec.suitability_score,
        top_candidates: rec.candidates.slice(0, 3).map((c) => ({
          name: c.faculty_name,
          eligible: c.eligible,
          score: c.suitability_score,
          tier: c.breakdown.domainTier,
          reason: c.disqualification_reason ?? 'Eligible',
        })),
        alternatives: rec.suggested_alternatives.slice(0, 2),
      }));

      const interactionPromise = ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are SmartSched AI, the Academic Scheduling Agent for ANITS Department of Computer Science and Data Science (CSD). Be concise, factual, and strictly cite only the provided candidate scores, expertise tiers, and constraint checks.',
        input: `Analyze these faculty substitution recommendations for ${absentFaculty.name} (${leaveRequest.start_date} to ${leaveRequest.end_date}) and produce a brief executive summary plus a 1-2 sentence rationale per timetable_id:\n${JSON.stringify(
          promptContext
        )}`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              agentSummary: {
                type: 'string',
                description: '2-sentence executive summary of substitution coverage.',
              },
              sessionRationales: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    timetable_id: { type: 'string' },
                    rationale: { type: 'string' },
                  },
                  required: ['timetable_id', 'rationale'],
                },
              },
            },
            required: ['agentSummary', 'sessionRationales'],
          },
        },
      });

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Gemini request timed out')), 6000)
      );

      const interaction = await Promise.race([
        interactionPromise,
        timeoutPromise,
      ]);

      const parsed = JSON.parse(interaction.output_text || '{}') as {
        agentSummary?: string;
        sessionRationales?: Array<{ timetable_id: string; rationale: string }>;
      };

      if (parsed.sessionRationales) {
        for (const item of parsed.sessionRationales) {
          const target = recommendations.find(
            (r) => r.timetable_id === item.timetable_id
          );
          if (target && item.rationale) {
            target.ai_rationale = item.rationale;
          }
        }
      }

      aiMeta = {
        usedGemini: true,
        model: 'gemini-helium',
        agentSummary: parsed.agentSummary,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini API call failed';
      aiMeta = {
        usedGemini: false,
        error: msg,
      };
    }
  }

  return {
    ok: true,
    leaveRequest,
    faculty: absentFaculty,
    recommendations,
    aiMeta,
  };
}

/**
 * Tool 3: timetable_update_agent()
 * Validates all proposed substitute assignments or reschedules, approves the leave request,
 * saves updated substitution & timetable records, sends notifications, and logs activity.
 */
export function timetable_update_agent(input: {
  request_id: string;
  admin_comments?: string;
  decisions: Array<{
    substitution_id: string;
    timetable_id: string;
    date: string;
    day: DayOfWeek;
    time_slot: string;
    subject: string;
    batch_id: string;
    room_id: string;
    original_faculty_id: string;
    substitute_faculty_id: string | null;
    status: 'Confirmed' | 'Modified' | 'Unresolved' | 'Rescheduled';
    suitability_score: number;
    score_breakdown: ScoreBreakdown | null;
    ai_rationale: string;
    rescheduled_to?: {
      day: DayOfWeek;
      start_time: string;
      end_time: string;
      room_id: string;
    };
  }>;
}): {
  ok: boolean;
  error?: string;
  confirmedCount: number;
  unresolvedCount: number;
} {
  const db = loadDatabase();
  const reqIdx = db.Leave_Requests.findIndex(
    (r) => r.request_id === input.request_id
  );
  if (reqIdx === -1) {
    return {
      ok: false,
      error: `Leave request ${input.request_id} not found.`,
      confirmedCount: 0,
      unresolvedCount: 0,
    };
  }

  const leaveReq = db.Leave_Requests[reqIdx];
  const originalFaculty = db.Faculty.find(
    (f) => f.faculty_id === leaveReq.faculty_id
  );

  // Validate zero hard conflicts before committing
  const usedSlots = new Set<string>();
  for (const dec of input.decisions) {
    if (dec.substitute_faculty_id && (dec.status === 'Confirmed' || dec.status === 'Modified')) {
      const subFac = db.Faculty.find(
        (f) => f.faculty_id === dec.substitute_faculty_id
      );
      if (!subFac) {
        return {
          ok: false,
          error: `Selected substitute faculty ${dec.substitute_faculty_id} does not exist.`,
          confirmedCount: 0,
          unresolvedCount: 0,
        };
      }
      const key = `${dec.substitute_faculty_id}|${dec.date}|${dec.time_slot}`;
      if (usedSlots.has(key)) {
        return {
          ok: false,
          error: `Conflict detected: ${subFac.name} cannot cover two classes at ${dec.date} ${dec.time_slot}.`,
          confirmedCount: 0,
          unresolvedCount: 0,
        };
      }
      usedSlots.add(key);
    }
  }

  // Remove any prior recommendations for this request_id
  db.Substitution = db.Substitution.filter(
    (s) => s.request_id !== input.request_id
  );

  let confirmedCount = 0;
  let unresolvedCount = 0;
  const subSummaries: string[] = [];

  for (const dec of input.decisions) {
    const newSub: Substitution = {
      substitution_id: dec.substitution_id || createId('SUB'),
      request_id: input.request_id,
      timetable_id: dec.timetable_id,
      original_faculty_id: dec.original_faculty_id,
      substitute_faculty_id: dec.substitute_faculty_id,
      subject: dec.subject,
      batch_id: dec.batch_id,
      room_id: dec.room_id,
      date: dec.date,
      day: dec.day,
      time_slot: dec.time_slot,
      status: dec.status,
      suitability_score: dec.suitability_score,
      score_breakdown: dec.score_breakdown,
      candidates: [],
      ai_rationale: dec.ai_rationale,
      suggested_alternatives: [],
      rescheduled_to: dec.rescheduled_to,
    };
    db.Substitution.unshift(newSub);

    if (dec.status === 'Confirmed' || dec.status === 'Modified') {
      confirmedCount++;
      const subFac = db.Faculty.find(
        (f) => f.faculty_id === dec.substitute_faculty_id
      );
      if (subFac) {
        subSummaries.push(
          `${dec.subject} (${dec.batch_id}, ${dec.date} ${dec.time_slot}) -> ${subFac.name}`
        );

        // Notify substitute faculty
        db.Notifications.unshift({
          notification_id: createId('NOTIF'),
          recipient_id: subFac.faculty_id,
          message: `Substitution Assigned: ${dec.subject} for ${dec.batch_id} in ${dec.room_id} on ${dec.date} (${dec.time_slot}), covering for ${originalFaculty?.name ?? dec.original_faculty_id}.`,
          type: 'substitution_assigned',
          timestamp: new Date().toISOString(),
          read_status: false,
        });

        db.Activity_Logs.unshift({
          log_id: createId('LOG'),
          action: 'TIMETABLE_UPDATED',
          description: `Confirmed substitution ${newSub.substitution_id}: ${subFac.name} assigned to ${dec.subject} (${dec.batch_id}, ${dec.room_id}) on ${dec.date} ${dec.time_slot} replacing ${originalFaculty?.name ?? dec.original_faculty_id}.`,
          timestamp: new Date().toISOString(),
        });
      }
    } else if (dec.status === 'Rescheduled' && dec.rescheduled_to) {
      confirmedCount++;
      subSummaries.push(
        `${dec.subject} (${dec.batch_id}) rescheduled to ${dec.rescheduled_to.day} ${dec.rescheduled_to.start_time}-${dec.rescheduled_to.end_time} (${dec.rescheduled_to.room_id})`
      );
      db.Activity_Logs.unshift({
        log_id: createId('LOG'),
        action: 'SESSION_RESCHEDULED',
        description: `Rescheduled ${dec.subject} (${dec.batch_id}) from ${dec.date} ${dec.time_slot} to ${dec.rescheduled_to.day} ${dec.rescheduled_to.start_time}-${dec.rescheduled_to.end_time} in ${dec.rescheduled_to.room_id}.`,
        timestamp: new Date().toISOString(),
      });
    } else {
      unresolvedCount++;
      db.Notifications.unshift({
        notification_id: createId('NOTIF'),
        recipient_id: 'ADMIN',
        message: `Conflict Alert: ${dec.subject} (${dec.batch_id}) on ${dec.date} ${dec.time_slot} remains unresolved and requires manual slot adjustment.`,
        type: 'conflict_alert',
        timestamp: new Date().toISOString(),
        read_status: false,
      });
      db.Activity_Logs.unshift({
        log_id: createId('LOG'),
        action: 'CONFLICT_FLAGGED',
        description: `Unresolved substitution for ${dec.subject} (${dec.batch_id}) on ${dec.date} ${dec.time_slot}. No qualified faculty available.`,
        timestamp: new Date().toISOString(),
      });
    }
  }

  db.Leave_Requests[reqIdx] = {
    ...leaveReq,
    status: 'Approved',
    admin_comments:
      input.admin_comments?.trim() ||
      `Approved via SmartSched AI. ${confirmedCount} session(s) covered${
        unresolvedCount > 0 ? `, ${unresolvedCount} unresolved` : ''
      }.`,
  };

  // Notify original faculty member
  db.Notifications.unshift({
    notification_id: createId('NOTIF'),
    recipient_id: leaveReq.faculty_id,
    message:
      subSummaries.length > 0
        ? `Your ${leaveReq.leave_type} (${leaveReq.request_id}) was Approved. Assignments: ${subSummaries.join('; ')}.`
        : `Your ${leaveReq.leave_type} (${leaveReq.request_id}) for ${leaveReq.start_date} was Approved.`,
    type: 'leave_approved',
    timestamp: new Date().toISOString(),
    read_status: false,
  });

  // Notify Admin summary
  db.Notifications.unshift({
    notification_id: createId('NOTIF'),
    recipient_id: 'ADMIN',
    message: `Timetable updated for ${originalFaculty?.name ?? leaveReq.faculty_id} (${leaveReq.request_id}): ${confirmedCount} covered/rescheduled, ${unresolvedCount} unresolved.`,
    type: 'timetable_updated',
    timestamp: new Date().toISOString(),
    read_status: false,
  });

  saveDatabase(db);

  return { ok: true, confirmedCount, unresolvedCount };
}

export function reject_leave_request(input: {
  request_id: string;
  admin_comments?: string;
}): { ok: boolean; error?: string } {
  const db = loadDatabase();
  const reqIdx = db.Leave_Requests.findIndex(
    (r) => r.request_id === input.request_id
  );
  if (reqIdx === -1) {
    return { ok: false, error: `Leave request ${input.request_id} not found.` };
  }

  const leaveReq = db.Leave_Requests[reqIdx];
  const faculty = db.Faculty.find((f) => f.faculty_id === leaveReq.faculty_id);
  const reasonNote =
    input.admin_comments?.trim() ||
    'Request declined due to departmental scheduling requirements.';

  db.Leave_Requests[reqIdx] = {
    ...leaveReq,
    status: 'Rejected',
    admin_comments: reasonNote,
  };

  db.Notifications.unshift({
    notification_id: createId('NOTIF'),
    recipient_id: leaveReq.faculty_id,
    message: `Your ${leaveReq.leave_type} (${leaveReq.request_id}) for ${leaveReq.start_date} was Rejected. Reason: ${reasonNote}`,
    type: 'leave_rejected',
    timestamp: new Date().toISOString(),
    read_status: false,
  });

  db.Activity_Logs.unshift({
    log_id: createId('LOG'),
    action: 'LEAVE_REJECTED',
    description: `Admin rejected leave request ${leaveReq.request_id} for ${faculty?.name ?? leaveReq.faculty_id}. Comment: ${reasonNote}`,
    timestamp: new Date().toISOString(),
  });

  saveDatabase(db);
  return { ok: true };
}
