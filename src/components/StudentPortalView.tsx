import { ArrowLeft, Calendar, Clock, MapPin, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { DayOfWeek, RoomInfo, TimetableEntry } from '../types';

interface PublicTimetableEntry extends TimetableEntry {
  faculty_name: string;
}

interface PublicSubstitutionItem {
  substitution_id: string;
  timetable_id: string;
  subject: string;
  batch_id: string;
  room_id: string;
  date: string;
  day: DayOfWeek;
  time_slot: string;
  status: string;
  original_faculty_name: string;
  substitute_faculty_name: string | null;
  rescheduled_to?: {
    day: DayOfWeek;
    start_time: string;
    end_time: string;
    room_id: string;
  };
}

interface StudentPortalPayload {
  batches: string[];
  timetable: PublicTimetableEntry[];
  substitutions: PublicSubstitutionItem[];
  rooms?: RoomInfo[];
  batchSizes?: Record<string, number>;
}

interface StudentPortalViewProps {
  onBack: () => void;
  onOpenLogin: (role: 'faculty' | 'admin') => void;
}

const DAYS: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const SLOTS = [
  { start: '09:00', end: '10:00' },
  { start: '10:00', end: '11:00' },
  { start: '11:15', end: '12:15' },
  { start: '13:15', end: '14:15' },
  { start: '14:15', end: '15:15' },
];

export function StudentPortalView({
  onBack,
  onOpenLogin,
}: StudentPortalViewProps) {
  const [data, setData] = useState<StudentPortalPayload | null>(null);
  const [selectedBatch, setSelectedBatch] = useState<string>('CSD-2');
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>('Monday');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setLoading(true);
        const res = await fetch('/api/public/student-timetable');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = (await res.json()) as StudentPortalPayload;
        if (!active) return;
        setData(payload);
        if (
          payload.batches.length > 0 &&
          !payload.batches.includes(selectedBatch)
        ) {
          setSelectedBatch(payload.batches[0]);
        }
      } catch {
        if (active) setError('Unable to load student batch timetable.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const batchEntries =
    data?.timetable.filter((t) => t.batch_id === selectedBatch) ?? [];
  const batchSubstitutions =
    data?.substitutions.filter((s) => s.batch_id === selectedBatch) ?? [];

  const getActiveSub = (entry: PublicTimetableEntry) =>
    batchSubstitutions.find((s) => s.timetable_id === entry.timetable_id);

  const getRoomCapacityLabel = (roomId: string) => {
    const rm = data?.rooms?.find((r) => r.room_id === roomId);
    return rm ? `${rm.room_id} · ${rm.capacity} seats` : roomId;
  };

  const activeBatchHeadcount = data?.batchSizes?.[selectedBatch];

  return (
    <div className="min-h-screen bg-[#060b1a] text-slate-100 flex flex-col">
      <header className="border-b border-white/10 bg-[#070d20]/95 px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-3 py-1.5 rounded-lg border border-white/15 text-xs font-medium text-slate-200 hover:bg-white/10 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <div className="h-9 rounded-lg bg-[#f8f8fb] px-1.5 py-0.5 overflow-hidden shrink-0">
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-12-31_at_1.16.38_PM_b9e42363.jpeg"
                alt="TimelyTix"
                className="h-full w-auto object-contain"
              />
            </div>
            <span className="font-display text-sm sm:text-base font-semibold tracking-tight text-slate-200">
              Student Portal
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenLogin('faculty')}
          className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
        >
          Faculty / Admin Login
        </button>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-white tracking-tight">
              Live Batch Timetable &amp; Schedule Updates
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Select your CSD batch to inspect weekly classes, room &amp; lab
              capacities, and AI-assigned substitute faculty
              {typeof activeBatchHeadcount === 'number'
                ? ` (${selectedBatch}: ${activeBatchHeadcount} students)`
                : '.'}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-white/5 border border-white/10 self-start">
            {(data?.batches ?? ['CSD-1', 'CSD-2', 'CSD-3']).map((batch) => (
              <button
                key={batch}
                type="button"
                onClick={() => setSelectedBatch(batch)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedBatch === batch
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {batch}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-8 text-sm text-slate-400">
            Loading batch schedule...
          </div>
        ) : error ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-200">
            {error}
          </div>
        ) : (
          <>
            {batchSubstitutions.length > 0 && (
              <section className="rounded-xl border border-blue-500/30 bg-blue-950/35 p-4 space-y-2.5">
                <div className="text-xs font-semibold text-blue-300">
                  Active Schedule Updates ({selectedBatch})
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {batchSubstitutions.map((sub) => (
                    <div
                      key={sub.substitution_id}
                      className="rounded-lg border border-white/10 bg-[#091128] p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white">
                          {sub.subject}
                        </span>
                        <span className="text-blue-300 font-mono tabular-nums">
                          {sub.day} · {sub.time_slot}
                        </span>
                      </div>
                      <div className="text-slate-300">
                        {sub.substitute_faculty_name
                          ? `Substitute Faculty: ${sub.substitute_faculty_name} (covering ${sub.original_faculty_name})`
                          : sub.rescheduled_to
                            ? `Rescheduled to ${sub.rescheduled_to.day} ${sub.rescheduled_to.start_time}–${sub.rescheduled_to.end_time} (${sub.rescheduled_to.room_id})`
                            : `Updated schedule in ${sub.room_id}`}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Mobile/Tablet Day Selector */}
            <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-1">
              {DAYS.map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium shrink-0 transition-colors whitespace-nowrap ${
                    selectedDay === day
                      ? 'bg-violet-600 text-white'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>

            {/* Mobile/Tablet Day Agenda */}
            <div className="lg:hidden space-y-3">
              {SLOTS.map((slot) => {
                const entry = batchEntries.find(
                  (e) => e.day === selectedDay && e.start_time === slot.start
                );
                const sub = entry ? getActiveSub(entry) : undefined;
                return (
                  <div
                    key={`${selectedDay}-${slot.start}`}
                    className="rounded-xl border border-white/10 bg-[#0a122b] p-4 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-blue-400" />
                        {slot.start} – {slot.end}
                      </span>
                      {entry && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-violet-400" />
                          {getRoomCapacityLabel(entry.room_id)}
                        </span>
                      )}
                    </div>
                    {entry ? (
                      <>
                        <div className="text-sm font-semibold text-white">
                          {entry.subject}
                        </div>
                        <div className="text-xs text-slate-300 inline-flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {sub?.substitute_faculty_name
                              ? `${sub.substitute_faculty_name} (Substitute)`
                              : entry.faculty_name}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-500">
                        No scheduled class
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop Timetable Matrix */}
            <div className="hidden lg:block rounded-xl border border-white/10 bg-[#0a122b] overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.03] text-xs text-slate-300">
                    <th className="py-3 px-4 font-semibold w-36">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-blue-400" />
                        Time Slot
                      </span>
                    </th>
                    {DAYS.map((day) => (
                      <th key={day} className="py-3 px-3 font-semibold">
                        {day}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-xs">
                  {SLOTS.map((slot) => (
                    <tr key={slot.start}>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-300 whitespace-nowrap align-top">
                        {slot.start} – {slot.end}
                      </td>
                      {DAYS.map((day) => {
                        const entry = batchEntries.find(
                          (e) => e.day === day && e.start_time === slot.start
                        );
                        const sub = entry ? getActiveSub(entry) : undefined;
                        if (!entry) {
                          return (
                            <td
                              key={`${day}-${slot.start}`}
                              className="py-3.5 px-3 text-slate-600 align-top"
                            >
                              —
                            </td>
                          );
                        }
                        return (
                          <td
                            key={`${day}-${slot.start}`}
                            className="py-3 px-3 align-top"
                          >
                            <div
                              className={`rounded-lg p-2.5 border ${
                                sub
                                  ? 'border-blue-400/50 bg-blue-950/50'
                                  : 'border-white/10 bg-white/[0.03]'
                              }`}
                            >
                              <div className="font-semibold text-white">
                                {entry.subject}
                              </div>
                              <div className="text-[11px] text-slate-300 mt-1">
                                {sub?.substitute_faculty_name
                                  ? `${sub.substitute_faculty_name} (Sub)`
                                  : entry.faculty_name}
                              </div>
                              <div className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                                {getRoomCapacityLabel(entry.room_id)}
                              </div>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
