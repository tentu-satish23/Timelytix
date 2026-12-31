import { ArrowRight, Calendar, Clock, MapPin, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  DayOfWeek,
  Faculty,
  RoomInfo,
  Substitution,
  TimetableEntry,
} from '../types';

const DAYS: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const SLOTS = [
  { start: '09:00', end: '10:00', label: '09:00 – 10:00' },
  { start: '10:00', end: '11:00', label: '10:00 – 11:00' },
  { start: '11:15', end: '12:15', label: '11:15 – 12:15' },
  { start: '13:15', end: '14:15', label: '13:15 – 14:15' },
  { start: '14:15', end: '15:15', label: '14:15 – 15:15' },
];

interface TimetableGridProps {
  timetable: TimetableEntry[];
  substitutions: Substitution[];
  faculty: Faculty[];
  rooms?: RoomInfo[];
  batchSizes?: Record<string, number>;
  viewerFacultyId?: string;
  title?: string;
}

export function TimetableGrid({
  timetable,
  substitutions,
  faculty,
  rooms = [],
  batchSizes = {},
  viewerFacultyId,
  title = 'Weekly Academic Schedule',
}: TimetableGridProps) {
  const [batchFilter, setBatchFilter] = useState<string>('ALL');
  const [mobileDay, setMobileDay] = useState<DayOfWeek>('Monday');
  const [selectedDayDateMap] = useState<string>('ALL_ACTIVE');

  const facultyName = (id: string | null) => {
    if (!id) return 'Unassigned';
    return faculty.find((f) => f.faculty_id === id)?.name ?? id;
  };

  // Active confirmed/modified/rescheduled substitutions
  const activeSubstitutions = useMemo(
    () =>
      substitutions.filter(
        (s) =>
          s.status === 'Confirmed' ||
          s.status === 'Modified' ||
          s.status === 'Rescheduled' ||
          s.status === 'Unresolved'
      ),
    [substitutions]
  );

  // Filter regular entries
  const visibleEntries = useMemo(() => {
    return timetable.filter((entry) => {
      if (batchFilter !== 'ALL' && entry.batch_id !== batchFilter) {
        return false;
      }
      if (viewerFacultyId) {
        const isRegular = entry.faculty_id === viewerFacultyId;
        const isCovering = activeSubstitutions.some(
          (s) =>
            s.timetable_id === entry.timetable_id &&
            s.substitute_faculty_id === viewerFacultyId &&
            (s.status === 'Confirmed' || s.status === 'Modified')
        );
        return isRegular || isCovering;
      }
      return true;
    });
  }, [timetable, batchFilter, viewerFacultyId, activeSubstitutions]);

  const batches = ['ALL', 'CSD-1', 'CSD-2', 'CSD-3'];

  const renderSessionCard = (entry: TimetableEntry) => {
    const sub =
      selectedDayDateMap === 'ALL_ACTIVE'
        ? activeSubstitutions.find((s) => s.timetable_id === entry.timetable_id)
        : undefined;

    const isViewerCovering =
      viewerFacultyId &&
      sub &&
      sub.substitute_faculty_id === viewerFacultyId &&
      (sub.status === 'Confirmed' || sub.status === 'Modified');

    const isViewerReplaced =
      viewerFacultyId && sub && sub.original_faculty_id === viewerFacultyId;

    let surfaceClass = 'bg-slate-50/70 border-slate-200';
    if (sub) {
      if (sub.status === 'Unresolved') {
        surfaceClass = 'bg-red-50/60 border-red-200';
      } else if (sub.status === 'Rescheduled') {
        surfaceClass = 'bg-slate-100/80 border-slate-200 opacity-75';
      } else if (isViewerCovering) {
        surfaceClass = 'bg-blue-50/80 border-blue-300';
      } else {
        surfaceClass = 'bg-emerald-50/60 border-emerald-200';
      }
    }

    const roomMeta = rooms.find((r) => r.room_id === entry.room_id);
    const batchHeadcount = batchSizes[entry.batch_id];
    const overCapacity =
      typeof roomMeta?.capacity === 'number' &&
      typeof batchHeadcount === 'number' &&
      batchHeadcount > roomMeta.capacity;

    return (
      <div
        key={entry.timetable_id}
        className={`p-2.5 rounded-md border text-xs transition-colors ${surfaceClass}`}
      >
        <div className="font-semibold text-slate-900 leading-snug">
          {entry.subject}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
          <Users className="w-3 h-3 text-slate-400 shrink-0" />
          <span>{entry.batch_id}</span>
          <span aria-hidden="true">·</span>
          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
          <span>{entry.room_id}</span>
          {roomMeta && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={
                  overCapacity
                    ? 'text-red-600 font-semibold'
                    : 'text-slate-500'
                }
              >
                {typeof batchHeadcount === 'number'
                  ? `${batchHeadcount}/${roomMeta.capacity} cap`
                  : `${roomMeta.capacity} cap`}
              </span>
            </>
          )}
        </div>

        {!sub ? (
          <div className="mt-1.5 text-[11px] text-slate-700 font-medium">
            {facultyName(entry.faculty_id)}
          </div>
        ) : (
          <div className="mt-2 pt-1.5 border-t border-slate-200/80 space-y-1">
            <div className="flex items-center gap-1 text-[11px] font-mono text-slate-500 tabular-nums">
              <Calendar className="w-3 h-3 shrink-0" />
              <span>{sub.date}</span>
            </div>
            {sub.status === 'Unresolved' ? (
              <div className="text-[11px] font-medium text-red-700">
                Unresolved · Needs cover for {facultyName(entry.faculty_id)}
              </div>
            ) : sub.status === 'Rescheduled' && sub.rescheduled_to ? (
              <div className="text-[11px] font-medium text-blue-700">
                Moved to {sub.rescheduled_to.day} {sub.rescheduled_to.start_time}
              </div>
            ) : (
              <div className="text-[11px]">
                <span className="line-through text-slate-400">
                  {facultyName(entry.faculty_id)}
                </span>
                <ArrowRight className="inline w-3 h-3 mx-1 text-slate-400" />
                <span
                  className={`font-semibold ${
                    isViewerCovering
                      ? 'text-blue-700'
                      : isViewerReplaced
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {facultyName(sub.substitute_faculty_id)}
                </span>
                {isViewerCovering && (
                  <div className="text-[10px] font-medium text-blue-700 mt-0.5">
                    Assigned Substitute
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const getRescheduledForCell = (day: DayOfWeek, start: string) =>
    activeSubstitutions.filter(
      (s) =>
        s.status === 'Rescheduled' &&
        s.rescheduled_to?.day === day &&
        s.rescheduled_to?.start_time === start &&
        (batchFilter === 'ALL' || s.batch_id === batchFilter) &&
        (!viewerFacultyId ||
          s.original_faculty_id === viewerFacultyId ||
          s.substitute_faculty_id === viewerFacultyId)
    );

  return (
    <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg overflow-hidden">
      <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Monday – Saturday · ANITS CSD Department · Includes active AI substitution overrides
          </p>
        </div>

        {!viewerFacultyId && (
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            {batches.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBatchFilter(b)}
                className={`px-3 py-1.5 min-h-[38px] sm:min-h-0 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  batchFilter === b
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {b === 'ALL' ? 'All Batches' : b}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Mobile & Portrait Tablet Day-by-Day Agenda */}
      <div className="lg:hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center gap-1.5 overflow-x-auto">
          {DAYS.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => setMobileDay(day)}
              className={`px-3 min-h-[40px] rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mobileDay === day
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
            >
              {day.slice(0, 3)}
            </button>
          ))}
        </div>

        <div className="divide-y divide-slate-200">
          {SLOTS.map((slot) => {
            const cellEntries = visibleEntries.filter(
              (e) => e.day === mobileDay && e.start_time === slot.start
            );
            const rescheduledIntoCell = getRescheduledForCell(
              mobileDay,
              slot.start
            );

            return (
              <div key={`mobile-${mobileDay}-${slot.start}`} className="p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-700 tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{slot.label}</span>
                  </div>
                  <span className="text-[11px] text-slate-400">{mobileDay}</span>
                </div>

                {cellEntries.length === 0 && rescheduledIntoCell.length === 0 ? (
                  <div className="py-2 text-xs text-slate-400">
                    No class scheduled
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {cellEntries.map(renderSessionCard)}
                    {rescheduledIntoCell.map((rs) => (
                      <div
                        key={`mobile-resched-${rs.substitution_id}`}
                        className="p-2.5 rounded-md border bg-blue-50/70 border-blue-200 text-xs"
                      >
                        <div className="font-semibold text-slate-900">
                          {rs.subject} (Rescheduled)
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-600 font-mono tabular-nums">
                          <span>{rs.batch_id}</span>
                          <span aria-hidden="true">·</span>
                          <span>{rs.rescheduled_to?.room_id}</span>
                        </div>
                        <div className="mt-1 text-[11px] font-medium text-blue-700">
                          From {rs.date} {rs.time_slot}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Desktop Weekly Matrix */}
      <div className="hidden lg:block overflow-x-auto">
        <table className="w-full border-collapse text-left min-w-[920px]">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70">
              <th className="py-2.5 px-4 text-xs font-semibold text-slate-600 w-36 border-r border-slate-200">
                Time Slot
              </th>
              {DAYS.map((day) => (
                <th
                  key={day}
                  className="py-2.5 px-3 text-xs font-semibold text-slate-700 border-r border-slate-200 last:border-r-0"
                >
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {SLOTS.map((slot) => (
              <tr key={slot.start} className="align-top">
                <td className="py-3 px-4 border-r border-slate-200 bg-slate-50/40">
                  <div className="flex items-center gap-1.5 text-xs font-mono font-medium text-slate-700 tabular-nums whitespace-nowrap">
                    <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{slot.label}</span>
                  </div>
                </td>
                {DAYS.map((day) => {
                  const cellEntries = visibleEntries.filter(
                    (e) => e.day === day && e.start_time === slot.start
                  );
                  const rescheduledIntoCell = getRescheduledForCell(
                    day,
                    slot.start
                  );

                  return (
                    <td
                      key={`${day}-${slot.start}`}
                      className="p-2 border-r border-slate-200 last:border-r-0 min-w-[140px]"
                    >
                      {cellEntries.length === 0 &&
                      rescheduledIntoCell.length === 0 ? (
                        <div className="py-3 text-center text-xs text-slate-300 select-none">
                          —
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {cellEntries.map(renderSessionCard)}

                          {rescheduledIntoCell.map((rs) => (
                            <div
                              key={`resched-${rs.substitution_id}`}
                              className="p-2.5 rounded-md border bg-blue-50/70 border-blue-200 text-xs"
                            >
                              <div className="font-semibold text-slate-900">
                                {rs.subject} (Rescheduled)
                              </div>
                              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-600 font-mono tabular-nums">
                                <span>{rs.batch_id}</span>
                                <span aria-hidden="true">·</span>
                                <span>{rs.rescheduled_to?.room_id}</span>
                              </div>
                              <div className="mt-1 text-[11px] font-medium text-blue-700">
                                From {rs.date} {rs.time_slot}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
