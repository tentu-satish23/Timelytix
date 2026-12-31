import {
  Bell,
  CalendarDays,
  CalendarPlus,
  Check,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  User,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  Faculty,
  LeaveType,
  SystemStatePayload,
} from '../types';
import { ClassroomBackdrop } from './ClassroomBackdrop';
import { StatusText } from './StatusText';
import { TimetableGrid } from './TimetableGrid';

type FacultyTab =
  | 'overview'
  | 'timetable'
  | 'apply'
  | 'history'
  | 'notifications';

interface AffectedPreviewItem {
  date: string;
  day: string;
  timetable_id: string;
  subject: string;
  batch_id: string;
  room_id: string;
  start_time: string;
  end_time: string;
}

interface FacultyDashboardProps {
  faculty: Faculty;
  state: SystemStatePayload;
  authToken: string;
  onStateUpdate: (nextState: SystemStatePayload) => void;
  onSignOut: () => void;
}

export function FacultyDashboard({
  faculty,
  state,
  authToken,
  onStateUpdate,
  onSignOut,
}: FacultyDashboardProps) {
  const [activeTab, setActiveTab] = useState<FacultyTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [startDate, setStartDate] = useState<string>('2027-01-08');
  const [endDate, setEndDate] = useState<string>('2027-01-08');
  const [leaveType, setLeaveType] = useState<LeaveType>('Casual Leave');
  const [reason, setReason] = useState<string>('');
  const [previewClasses, setPreviewClasses] = useState<AffectedPreviewItem[]>([]);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const myLeaves = useMemo(
    () =>
      state.Leave_Requests.filter((r) => r.faculty_id === faculty.faculty_id),
    [state.Leave_Requests, faculty.faculty_id]
  );

  const myNotifications = useMemo(
    () =>
      state.Notifications.filter((n) => n.recipient_id === faculty.faculty_id),
    [state.Notifications, faculty.faculty_id]
  );

  const unreadCount = useMemo(
    () => myNotifications.filter((n) => !n.read_status).length,
    [myNotifications]
  );

  const myCoveredClasses = useMemo(
    () =>
      state.Substitution.filter(
        (s) => s.original_faculty_id === faculty.faculty_id
      ),
    [state.Substitution, faculty.faculty_id]
  );

  const mySubstituteDuties = useMemo(
    () =>
      state.Substitution.filter(
        (s) =>
          s.substitute_faculty_id === faculty.faculty_id &&
          (s.status === 'Confirmed' || s.status === 'Modified')
      ),
    [state.Substitution, faculty.faculty_id]
  );

  const currentHours = state.facultyWorkloads[faculty.faculty_id] ?? 0;

  const facultyName = (id: string | null) => {
    if (!id) return 'Unassigned';
    return state.Faculty.find((f) => f.faculty_id === id)?.name ?? id;
  };

  useEffect(() => {
    if (!startDate || !endDate || endDate < startDate) {
      setPreviewClasses([]);
      return;
    }
    let active = true;
    setPreviewLoading(true);
    fetch('/api/leave/preview', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        faculty_id: faculty.faculty_id,
        start_date: startDate,
        end_date: endDate,
      }),
    })
      .then((res) => res.json())
      .then((data: { affected?: AffectedPreviewItem[] }) => {
        if (active) {
          setPreviewClasses(data.affected ?? []);
        }
      })
      .catch(() => {
        if (active) setPreviewClasses([]);
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });

    return () => {
      active = false;
    };
  }, [faculty.faculty_id, startDate, endDate, authToken]);

  async function handleSubmitLeave(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/leave/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          faculty_id: faculty.faculty_id,
          start_date: startDate,
          end_date: endDate,
          leave_type: leaveType,
          reason,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        request?: { request_id: string };
        state?: SystemStatePayload;
      };
      if (!res.ok || !data.ok) {
        setFeedback({
          type: 'error',
          text: data.error ?? 'Failed to submit leave request.',
        });
      } else {
        if (data.state) {
          onStateUpdate(data.state);
        }
        setReason('');
        setFeedback({
          type: 'success',
          text: `Leave request ${data.request?.request_id} submitted to Admin for review.`,
        });
        setActiveTab('history');
      }
    } catch {
      setFeedback({
        type: 'error',
        text: 'Network error while submitting leave request.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkRead(notificationId?: string) {
    const res = await fetch('/api/notifications/read', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(
        notificationId
          ? { notification_id: notificationId }
          : { recipient_id: faculty.faculty_id }
      ),
    });
    const data = (await res.json()) as { state?: SystemStatePayload };
    if (data.state) {
      onStateUpdate(data.state);
    }
  }

  const navItems: Array<{
    id: FacultyTab;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'overview', label: 'Profile & Overview', icon: LayoutDashboard },
    { id: 'timetable', label: 'Weekly Timetable', icon: CalendarDays },
    { id: 'apply', label: 'Apply for Leave', icon: CalendarPlus },
    {
      id: 'history',
      label: 'Leave & Substitutes',
      icon: FileText,
      count: myLeaves.filter((l) => l.status === 'Pending').length || undefined,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      count: unreadCount || undefined,
    },
  ];

  const tabTitles: Record<FacultyTab, string> = {
    overview: 'Profile & Overview',
    timetable: 'Weekly Timetable',
    apply: 'Apply for Leave',
    history: 'Leave History & Substitutes',
    notifications: 'Notifications',
  };

  const renderSidebarContent = (showClose: boolean) => (
    <>
      <div>
        <div className="h-14 px-5 border-b border-slate-200 flex items-center justify-between gap-2.5">
          <div className="h-10 rounded-lg bg-[#f8f8fb] px-1.5 py-0.5 overflow-hidden shrink-0">
            <img
              src="/assets/aistudio/WhatsApp_Image_2026-12-31_at_1.16.38_PM_b9e42363.jpeg"
              alt="TimelyTix"
              className="h-full w-auto object-contain"
            />
          </div>
          {showClose && (
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden w-11 h-11 -mr-2 flex items-center justify-center text-slate-500 hover:text-slate-900"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="px-4 py-4 border-b border-slate-100">
          <div className="text-sm font-semibold text-slate-900 truncate">
            {faculty.name}
          </div>
          <div className="text-xs text-slate-500 truncate mt-0.5">
            {faculty.designation} · CSD
          </div>
          <div className="mt-2 font-mono text-[11px] text-slate-500 tabular-nums">
            {faculty.faculty_id} · {currentHours}/{faculty.maximum_weekly_hours} hrs/wk
          </div>
        </div>

        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 min-h-[44px] lg:min-h-0 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-blue-700' : 'text-slate-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className="font-mono text-[11px] text-blue-700 font-semibold tabular-nums">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-200 space-y-2">
        <div className="text-[11px] text-slate-500">
          Authenticated via Admin Access Key
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full min-h-[44px] lg:min-h-0 h-9 px-3 border border-slate-200 bg-slate-50 hover:bg-slate-100 rounded-md inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-700 whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="relative z-10 hidden lg:flex w-64 bg-white border-r border-slate-200 flex-col justify-between shrink-0">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile & Tablet Slide-over Drawer */}
      {mobileNavOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white border-r border-slate-200 flex flex-col justify-between shadow-xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 relative bg-slate-50">
        <ClassroomBackdrop variant="subtle" />

        <header className="sticky top-0 z-30 h-14 bg-white/92 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sm:gap-8 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-11 h-11 -ml-2 flex items-center justify-center rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap truncate">
              <span className="hidden sm:inline">ANITS · CSD</span>
              <span aria-hidden="true" className="hidden sm:inline">/</span>
              <span className="hidden md:inline">Faculty Portal</span>
              <span aria-hidden="true" className="hidden md:inline">/</span>
              <span className="font-semibold sm:font-medium text-slate-900 truncate">
                {tabTitles[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('apply')}
              className="min-h-[40px] sm:min-h-0 h-9 px-3 sm:px-4 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5 sm:gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <CalendarPlus className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Apply Leave</span>
              <span className="hidden sm:inline">Apply for Leave</span>
            </button>
          </div>
        </header>

        <main className="relative z-10 flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-5 sm:space-y-6">
          {/* Mobile & Tablet Quick Navigation Strip */}
          <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={`mobile-tab-${item.id}`}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`min-h-[42px] px-3.5 rounded-md border text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'bg-blue-700 border-blue-700 text-white shadow-xs'
                      : 'bg-white/95 border-slate-200 text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isActive ? 'text-blue-100' : 'text-blue-700 font-semibold'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {feedback && (
            <div
              className={`px-4 py-3 rounded-md border text-xs flex items-center justify-between gap-4 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-xs font-medium underline shrink-0 min-h-[36px] px-2"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-6">
              <section className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg p-5 sm:p-6">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-12 h-12 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                      <User className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <h1 className="font-display text-xl font-bold text-slate-900">
                        {faculty.name}
                      </h1>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{faculty.designation}</span>
                        <span aria-hidden="true">·</span>
                        <span>{faculty.department}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {faculty.faculty_id}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center gap-2 text-xs text-slate-600 break-all">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{faculty.email}</span>
                      </div>
                    </div>
                  </div>

                  <div className="w-full md:w-auto grid grid-cols-3 gap-4 sm:gap-6 border-t md:border-t-0 md:border-l border-slate-200 pt-4 md:pt-0 md:pl-6">
                    <div>
                      <div className="text-xs text-slate-500">Weekly Load</div>
                      <div className="mt-1 font-mono text-base sm:text-lg font-semibold text-slate-900 tabular-nums">
                        {currentHours}/{faculty.maximum_weekly_hours}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          hrs
                        </span>
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Leave Requests</div>
                      <div className="mt-1 font-mono text-base sm:text-lg font-semibold text-slate-900 tabular-nums">
                        {myLeaves.length}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Cover Duties</div>
                      <div className="mt-1 font-mono text-base sm:text-lg font-semibold text-blue-700 tabular-nums">
                        {mySubstituteDuties.length}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                  <div>
                    <div className="font-semibold text-slate-700">
                      Qualifications
                    </div>
                    <div className="mt-1 text-slate-600">
                      {faculty.qualifications}
                    </div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-700">
                      Subject Expertise &amp; Domain Keywords
                    </div>
                    <div className="mt-1 text-slate-600">
                      {faculty.expertise.join(' · ')}
                    </div>
                  </div>
                </div>
              </section>

              <section className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Assigned Substitution Duties
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Classes assigned to you by SmartSched AI to cover colleagues on leave
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('timetable')}
                    className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap min-h-[36px]"
                  >
                    View Full Timetable
                  </button>
                </div>

                {mySubstituteDuties.length === 0 ? (
                  <div className="p-6 text-xs text-slate-500">
                    You have no active substitute teaching assignments at this time.
                  </div>
                ) : (
                  <>
                    <div className="md:hidden divide-y divide-slate-100">
                      {mySubstituteDuties.map((duty) => (
                        <div key={`m-duty-${duty.substitution_id}`} className="p-4 space-y-1.5 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-slate-900">{duty.subject}</span>
                            <StatusText status={duty.status} />
                          </div>
                          <div className="font-mono text-slate-600 tabular-nums">
                            {duty.date} ({duty.day}) · {duty.time_slot}
                          </div>
                          <div className="text-slate-600">
                            <span className="font-mono">{duty.batch_id} · {duty.room_id}</span>
                            <span aria-hidden="true"> · </span>
                            Covering {facultyName(duty.original_faculty_id)}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                            <th className="py-2.5 px-4 font-semibold">Date &amp; Slot</th>
                            <th className="py-2.5 px-4 font-semibold">Subject</th>
                            <th className="py-2.5 px-4 font-semibold">Batch &amp; Room</th>
                            <th className="py-2.5 px-4 font-semibold">Covering For</th>
                            <th className="py-2.5 px-4 font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {mySubstituteDuties.map((duty) => (
                            <tr key={duty.substitution_id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-4 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                                {duty.date} ({duty.day}) · {duty.time_slot}
                              </td>
                              <td className="py-3 px-4 font-semibold text-slate-900">
                                {duty.subject}
                              </td>
                              <td className="py-3 px-4 font-mono text-slate-600 tabular-nums">
                                {duty.batch_id} · {duty.room_id}
                              </td>
                              <td className="py-3 px-4 text-slate-700">
                                {facultyName(duty.original_faculty_id)}
                              </td>
                              <td className="py-3 px-4">
                                <StatusText status={duty.status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>

              <section className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-semibold text-slate-900">
                    Recent Leave Requests &amp; Substitute Coverage
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap min-h-[36px]"
                  >
                    View All History
                  </button>
                </div>
                {myLeaves.length === 0 ? (
                  <div className="p-6 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-3">
                    <span>No leave requests submitted yet.</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('apply')}
                      className="text-blue-700 font-medium hover:underline min-h-[36px]"
                    >
                      Submit Leave Application
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="md:hidden divide-y divide-slate-100">
                      {myLeaves.slice(0, 4).map((lr) => {
                        const subs = myCoveredClasses.filter(
                          (s) => s.request_id === lr.request_id
                        );
                        return (
                          <div key={`m-lr-${lr.request_id}`} className="p-4 space-y-1.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                {lr.request_id} · {lr.leave_type}
                              </span>
                              <StatusText status={lr.status} />
                            </div>
                            <div className="font-mono text-slate-600 tabular-nums">
                              {lr.start_date}
                              {lr.end_date !== lr.start_date ? ` → ${lr.end_date}` : ''}
                            </div>
                            <div className="text-slate-600">
                              {subs.length === 0
                                ? lr.status === 'Pending'
                                  ? 'Awaiting Admin approval'
                                  : 'No classes affected'
                                : subs
                                    .map(
                                      (s) =>
                                        `${s.subject} (${s.batch_id}): ${
                                          s.status === 'Rescheduled' && s.rescheduled_to
                                            ? `Rescheduled ${s.rescheduled_to.day} ${s.rescheduled_to.start_time}`
                                            : facultyName(s.substitute_faculty_id)
                                        }`
                                    )
                                    .join(' · ')}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                            <th className="py-2.5 px-4 font-semibold">Request ID</th>
                            <th className="py-2.5 px-4 font-semibold">Dates</th>
                            <th className="py-2.5 px-4 font-semibold">Type</th>
                            <th className="py-2.5 px-4 font-semibold">Status</th>
                            <th className="py-2.5 px-4 font-semibold">Assigned Substitute(s)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {myLeaves.slice(0, 4).map((lr) => {
                            const subs = myCoveredClasses.filter(
                              (s) => s.request_id === lr.request_id
                            );
                            return (
                              <tr key={lr.request_id} className="hover:bg-slate-50/70">
                                <td className="py-3 px-4 font-mono text-slate-700 tabular-nums">
                                  {lr.request_id}
                                </td>
                                <td className="py-3 px-4 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                                  {lr.start_date}
                                  {lr.end_date !== lr.start_date
                                    ? ` → ${lr.end_date}`
                                    : ''}
                                </td>
                                <td className="py-3 px-4 text-slate-700">
                                  {lr.leave_type}
                                </td>
                                <td className="py-3 px-4">
                                  <StatusText status={lr.status} />
                                </td>
                                <td className="py-3 px-4 text-slate-600">
                                  {subs.length === 0
                                    ? lr.status === 'Pending'
                                      ? 'Awaiting Admin approval'
                                      : 'No classes affected'
                                    : subs
                                        .map(
                                          (s) =>
                                            `${s.subject} (${s.batch_id}): ${
                                              s.status === 'Rescheduled' && s.rescheduled_to
                                                ? `Rescheduled ${s.rescheduled_to.day} ${s.rescheduled_to.start_time}`
                                                : facultyName(s.substitute_faculty_id)
                                            }`
                                        )
                                        .join(' · ')}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>
            </div>
          )}

          {activeTab === 'timetable' && (
            <TimetableGrid
              timetable={state.Timetable}
              substitutions={state.Substitution}
              faculty={state.Faculty}
              rooms={state.Rooms}
              batchSizes={state.batchSizes}
              viewerFacultyId={faculty.faculty_id}
              title={`Weekly Timetable — ${faculty.name}`}
            />
          )}

          {activeTab === 'apply' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleSubmitLeave}
                className="lg:col-span-7 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg p-4 sm:p-6 space-y-5"
              >
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    Submit Leave Application
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Processed by leave_request_processor() and routed to the CSD
                    Administrator for AI substitute matching.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="leave-start"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Start Date
                    </label>
                    <input
                      id="leave-start"
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => {
                        setStartDate(e.target.value);
                        if (e.target.value > endDate) {
                          setEndDate(e.target.value);
                        }
                      }}
                      className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="leave-end"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      End Date
                    </label>
                    <input
                      id="leave-end"
                      type="date"
                      required
                      min={startDate}
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="leave-type"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Leave Type
                  </label>
                  <select
                    id="leave-type"
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="Casual Leave">Casual Leave</option>
                    <option value="Sick Leave">Sick Leave</option>
                    <option value="Emergency Leave">Emergency Leave</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="leave-reason"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Reason for Leave
                  </label>
                  <textarea
                    id="leave-reason"
                    rows={4}
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Provide academic or personal reason for leave..."
                    className="w-full p-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('overview')}
                    className="min-h-[44px] sm:min-h-0 h-10 sm:h-9 px-4 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-md transition-colors whitespace-nowrap"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[44px] sm:min-h-0 h-10 sm:h-9 px-5 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium rounded-md transition-colors whitespace-nowrap"
                  >
                    {submitting ? 'Submitting...' : 'Submit Leave Request'}
                  </button>
                </div>
              </form>

              <div className="lg:col-span-5 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 sm:px-5 py-4 border-b border-slate-200">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Affected Classes Preview
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Sessions scheduled during the selected leave window
                  </p>
                </div>
                <div className="p-5">
                  {previewLoading ? (
                    <div className="text-xs text-slate-500">
                      Checking timetable schedule...
                    </div>
                  ) : previewClasses.length === 0 ? (
                    <div className="text-xs text-slate-500">
                      No classes scheduled for {faculty.name} on the selected
                      date(s).
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {previewClasses.map((item) => (
                        <div
                          key={`${item.date}-${item.timetable_id}`}
                          className="py-3 first:pt-0 last:pb-0 text-xs"
                        >
                          <div className="font-semibold text-slate-900">
                            {item.subject}
                          </div>
                          <div className="mt-1 font-mono text-slate-600 tabular-nums">
                            {item.date} ({item.day}) · {item.start_time}–
                            {item.end_time}
                          </div>
                          <div className="mt-0.5 text-slate-500">
                            Batch {item.batch_id} · Room {item.room_id}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-6">
              <section className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Leave Request History
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Track approval status, admin remarks, and assigned substitutes
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('apply')}
                    className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap min-h-[36px]"
                  >
                    + New Request
                  </button>
                </div>

                {myLeaves.length === 0 ? (
                  <div className="p-6 text-xs text-slate-500">
                    No leave applications found for {faculty.name}.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {myLeaves.map((lr) => {
                      const subs = myCoveredClasses.filter(
                        (s) => s.request_id === lr.request_id
                      );
                      return (
                        <div key={lr.request_id} className="p-5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex flex-wrap items-center gap-3 text-xs">
                              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                {lr.request_id}
                              </span>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="font-medium text-slate-700">
                                {lr.leave_type}
                              </span>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="font-mono text-slate-600 tabular-nums">
                                {lr.start_date}
                                {lr.end_date !== lr.start_date
                                  ? ` to ${lr.end_date}`
                                  : ''}
                              </span>
                            </div>
                            <StatusText status={lr.status} />
                          </div>

                          <p className="text-xs text-slate-600">{lr.reason}</p>

                          {lr.admin_comments && (
                            <div className="text-xs text-slate-700 bg-slate-50 px-3 py-2 rounded-md border border-slate-200">
                              <span className="font-semibold">Admin Remarks:</span>{' '}
                              {lr.admin_comments}
                            </div>
                          )}

                          {subs.length > 0 && (
                            <div className="pt-2">
                              <div className="text-[11px] font-semibold text-slate-500 mb-2">
                                Substitute Assignments
                              </div>
                              <div className="overflow-x-auto border border-slate-200 rounded-md">
                                <table className="w-full min-w-[540px] text-left border-collapse">
                                  <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                                      <th className="py-2 px-3 font-semibold">Subject</th>
                                      <th className="py-2 px-3 font-semibold">Date &amp; Time</th>
                                      <th className="py-2 px-3 font-semibold">Batch &amp; Room</th>
                                      <th className="py-2 px-3 font-semibold">Substitute Faculty</th>
                                      <th className="py-2 px-3 font-semibold">Status</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 text-xs">
                                    {subs.map((s) => (
                                      <tr key={s.substitution_id}>
                                        <td className="py-2 px-3 font-medium text-slate-900">
                                          {s.subject}
                                        </td>
                                        <td className="py-2 px-3 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                                          {s.date} · {s.time_slot}
                                        </td>
                                        <td className="py-2 px-3 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                                          {s.batch_id} · {s.room_id}
                                        </td>
                                        <td className="py-2 px-3 font-medium text-slate-900">
                                          {s.status === 'Rescheduled' && s.rescheduled_to
                                            ? `Rescheduled: ${s.rescheduled_to.day} ${s.rescheduled_to.start_time}`
                                            : facultyName(s.substitute_faculty_id)}
                                        </td>
                                        <td className="py-2 px-3">
                                          <StatusText status={s.status} />
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === 'notifications' && (
            <section className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Notifications
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Leave approval decisions and assigned substitution alerts
                  </p>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead()}
                    className="min-h-[40px] sm:min-h-0 h-8 px-3 border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Mark All Read</span>
                  </button>
                )}
              </div>

              {myNotifications.length === 0 ? (
                <div className="p-6 text-xs text-slate-500">
                  No notifications for {faculty.name}.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {myNotifications.map((n) => (
                    <div
                      key={n.notification_id}
                      className={`px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 ${
                        n.read_status ? 'bg-white/80' : 'bg-blue-50/40'
                      }`}
                    >
                      <div className="space-y-1 text-xs">
                        <p
                          className={`${
                            n.read_status
                              ? 'text-slate-600'
                              : 'font-medium text-slate-900'
                          }`}
                        >
                          {n.message}
                        </p>
                        <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                          {new Date(n.timestamp).toLocaleString()}
                        </div>
                      </div>
                      {!n.read_status && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(n.notification_id)}
                          className="self-start text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 min-h-[36px]"
                        >
                          Mark Read
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
