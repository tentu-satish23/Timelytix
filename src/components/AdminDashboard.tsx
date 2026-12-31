import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  GraduationCap,
  KeyRound,
  LogOut,
  Mail,
  Menu,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldOff,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  DayOfWeek,
  EmailDeliveryResult,
  Faculty,
  LeaveRequest,
  RoomType,
  Substitution,
  SystemStatePayload,
} from '../types';
import { ClassroomBackdrop } from './ClassroomBackdrop';
import { StatusText } from './StatusText';
import { TimetableGrid } from './TimetableGrid';

type AdminTab =
  | 'leaves'
  | 'faculty'
  | 'timetable'
  | 'substitutions'
  | 'logs';

interface AgentSessionReview {
  leaveRequest: LeaveRequest;
  faculty: Faculty;
  recommendations: Substitution[];
  aiMeta: {
    usedGemini: boolean;
    model?: string;
    agentSummary?: string;
    error?: string;
  };
  adminComments: string;
}

interface AdminDashboardProps {
  state: SystemStatePayload;
  authToken: string;
  onStateUpdate: (nextState: SystemStatePayload) => void;
  onSignOut: () => void;
}

export function AdminDashboard({
  state,
  authToken,
  onStateUpdate,
  onSignOut,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('leaves');
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [leaveFilter, setLeaveFilter] = useState<
    'ALL' | 'Pending' | 'Approved' | 'Rejected'
  >('Pending');
  const [facultySearch, setFacultySearch] = useState<string>('');
  const [selectedFacultyDetail, setSelectedFacultyDetail] = useState<string>(
    state.Faculty[0]?.faculty_id ?? ''
  );

  // Issued access key one-time display + email delivery status
  const [issuedKeyBanner, setIssuedKeyBanner] = useState<{
    facultyId: string;
    facultyName: string;
    facultyEmail: string;
    accessKey: string;
    emailDelivery?: EmailDeliveryResult;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<boolean>(false);
  const [accessBusyId, setAccessBusyId] = useState<string | null>(null);

  // Inline faculty email editing
  const [editingEmailId, setEditingEmailId] = useState<string | null>(null);
  const [editingEmailValue, setEditingEmailValue] = useState<string>('');
  const [savingEmail, setSavingEmail] = useState<boolean>(false);
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [editingRoomCapacity, setEditingRoomCapacity] = useState<string>('');
  const [savingRoom, setSavingRoom] = useState<boolean>(false);
  const [showAddRoom, setShowAddRoom] = useState<boolean>(false);
  const [newRoomId, setNewRoomId] = useState<string>('');
  const [newRoomType, setNewRoomType] = useState<RoomType>('Lecture Hall');
  const [newRoomCapacity, setNewRoomCapacity] = useState<string>('65');
  const [newRoomBuilding, setNewRoomBuilding] = useState<string>(
    'CSD Department Block'
  );

  // Reject inline state
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');

  // AI Agent Review state
  const [agentLoadingId, setAgentLoadingId] = useState<string | null>(null);
  const [agentReview, setAgentReview] = useState<AgentSessionReview | null>(
    null
  );
  const [confirming, setConfirming] = useState<boolean>(false);
  const [resetting, setResetting] = useState<boolean>(false);
  const [banner, setBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const pendingLeaves = useMemo(
    () => state.Leave_Requests.filter((l) => l.status === 'Pending'),
    [state.Leave_Requests]
  );

  const filteredLeaves = useMemo(() => {
    if (leaveFilter === 'ALL') return state.Leave_Requests;
    return state.Leave_Requests.filter((l) => l.status === leaveFilter);
  }, [state.Leave_Requests, leaveFilter]);

  const confirmedSubsCount = useMemo(
    () =>
      state.Substitution.filter(
        (s) =>
          s.status === 'Confirmed' ||
          s.status === 'Modified' ||
          s.status === 'Rescheduled'
      ).length,
    [state.Substitution]
  );

  const unresolvedCount = useMemo(
    () => state.Substitution.filter((s) => s.status === 'Unresolved').length,
    [state.Substitution]
  );

  const filteredFaculty = useMemo(() => {
    const q = facultySearch.trim().toLowerCase();
    if (!q) return state.Faculty;
    return state.Faculty.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.faculty_id.toLowerCase().includes(q) ||
        f.expertise.some((e) => e.toLowerCase().includes(q))
    );
  }, [state.Faculty, facultySearch]);

  const facultyName = (id: string | null) => {
    if (!id) return 'Unassigned';
    return state.Faculty.find((f) => f.faculty_id === id)?.name ?? id;
  };

  async function handleIssueAccessKey(facultyId: string) {
    setBanner(null);
    setCopiedKey(false);
    setAccessBusyId(facultyId);
    try {
      const res = await fetch('/api/admin/faculty-access/issue', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ faculty_id: facultyId }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        access_key?: string;
        faculty_id?: string;
        faculty_name?: string;
        faculty_email?: string;
        email_delivery?: EmailDeliveryResult;
        state?: SystemStatePayload;
      };
      if (!res.ok || !data.ok || !data.access_key) {
        setBanner({
          type: 'error',
          text: data.error ?? 'Failed to issue faculty access key.',
        });
        return;
      }
      if (data.state) {
        onStateUpdate(data.state);
      }
      setIssuedKeyBanner({
        facultyId: data.faculty_id ?? facultyId,
        facultyName: data.faculty_name ?? facultyId,
        facultyEmail: data.faculty_email ?? '',
        accessKey: data.access_key,
        emailDelivery: data.email_delivery,
      });
    } catch {
      setBanner({
        type: 'error',
        text: 'Network error issuing faculty access key.',
      });
    } finally {
      setAccessBusyId(null);
    }
  }

  async function handleSaveEmail(facultyId: string) {
    setBanner(null);
    setSavingEmail(true);
    try {
      const res = await fetch('/api/admin/faculty-email', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          faculty_id: facultyId,
          email: editingEmailValue,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        state?: SystemStatePayload;
      };
      if (!res.ok || !data.ok) {
        setBanner({
          type: 'error',
          text: data.error ?? 'Failed to update faculty email.',
        });
        return;
      }
      if (data.state) {
        onStateUpdate(data.state);
      }
      setEditingEmailId(null);
      setBanner({
        type: 'success',
        text: `Updated email address for ${facultyName(facultyId)}.`,
      });
    } catch {
      setBanner({
        type: 'error',
        text: 'Network error updating faculty email.',
      });
    } finally {
      setSavingEmail(false);
    }
  }

  async function handleRevokeAccess(facultyId: string) {
    setBanner(null);
    setAccessBusyId(facultyId);
    try {
      const res = await fetch('/api/admin/faculty-access/revoke', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ faculty_id: facultyId }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        state?: SystemStatePayload;
      };
      if (!res.ok || !data.ok) {
        setBanner({
          type: 'error',
          text: data.error ?? 'Failed to revoke access.',
        });
        return;
      }
      if (data.state) {
        onStateUpdate(data.state);
      }
      if (issuedKeyBanner?.facultyId === facultyId) {
        setIssuedKeyBanner(null);
      }
      setBanner({
        type: 'success',
        text: `Portal access revoked for ${facultyName(facultyId)}.`,
      });
    } catch {
      setBanner({
        type: 'error',
        text: 'Network error revoking faculty access.',
      });
    } finally {
      setAccessBusyId(null);
    }
  }

  async function handleCopyKey(key: string) {
    try {
      await navigator.clipboard.writeText(key);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      setCopiedKey(false);
    }
  }

  async function handleRunAgent(requestId: string) {
    setBanner(null);
    setRejectingId(null);
    setAgentLoadingId(requestId);
    try {
      const res = await fetch('/api/agent/recommend', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ request_id: requestId }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        leaveRequest?: LeaveRequest;
        faculty?: Faculty;
        recommendations?: Substitution[];
        aiMeta?: AgentSessionReview['aiMeta'];
      };

      if (!res.ok || !data.ok || !data.leaveRequest || !data.faculty) {
        setBanner({
          type: 'error',
          text: data.error ?? 'AI Agent failed to generate recommendations.',
        });
        return;
      }

      setAgentReview({
        leaveRequest: data.leaveRequest,
        faculty: data.faculty,
        recommendations: data.recommendations ?? [],
        aiMeta: data.aiMeta ?? { usedGemini: false },
        adminComments: '',
      });
    } catch {
      setBanner({
        type: 'error',
        text: 'Network error communicating with AI Substitution Agent.',
      });
    } finally {
      setAgentLoadingId(null);
    }
  }

  function handleModifySubstitute(
    substitutionId: string,
    newFacultyId: string
  ) {
    if (!agentReview) return;
    setAgentReview({
      ...agentReview,
      recommendations: agentReview.recommendations.map((rec) => {
        if (rec.substitution_id !== substitutionId) return rec;
        const cand = rec.candidates.find((c) => c.faculty_id === newFacultyId);
        return {
          ...rec,
          substitute_faculty_id: newFacultyId,
          status: 'Modified',
          suitability_score: cand ? cand.suitability_score : rec.suitability_score,
          score_breakdown: cand ? cand.breakdown : rec.score_breakdown,
          rescheduled_to: undefined,
        };
      }),
    });
  }

  function handleSelectReschedule(
    substitutionId: string,
    alt: {
      day: DayOfWeek;
      start_time: string;
      end_time: string;
      room_id: string;
      suggested_faculty_id: string;
    }
  ) {
    if (!agentReview) return;
    setAgentReview({
      ...agentReview,
      recommendations: agentReview.recommendations.map((rec) => {
        if (rec.substitution_id !== substitutionId) return rec;
        return {
          ...rec,
          substitute_faculty_id: alt.suggested_faculty_id,
          status: 'Rescheduled',
          rescheduled_to: {
            day: alt.day,
            start_time: alt.start_time,
            end_time: alt.end_time,
            room_id: alt.room_id,
          },
        };
      }),
    });
  }

  async function handleConfirmTimetable() {
    if (!agentReview) return;
    setConfirming(true);
    setBanner(null);

    try {
      const decisions = agentReview.recommendations.map((rec) => ({
        substitution_id: rec.substitution_id,
        timetable_id: rec.timetable_id,
        date: rec.date,
        day: rec.day,
        time_slot: rec.time_slot,
        subject: rec.subject,
        batch_id: rec.batch_id,
        room_id: rec.room_id,
        original_faculty_id: rec.original_faculty_id,
        substitute_faculty_id: rec.substitute_faculty_id,
        status:
          rec.status === 'Recommended'
            ? ('Confirmed' as const)
            : (rec.status as 'Confirmed' | 'Modified' | 'Unresolved' | 'Rescheduled'),
        suitability_score: rec.suitability_score,
        score_breakdown: rec.score_breakdown,
        ai_rationale: rec.ai_rationale,
        rescheduled_to: rec.rescheduled_to,
      }));

      const res = await fetch('/api/agent/confirm', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          request_id: agentReview.leaveRequest.request_id,
          admin_comments: agentReview.adminComments,
          decisions,
        }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        confirmedCount?: number;
        unresolvedCount?: number;
        state?: SystemStatePayload;
      };

      if (!res.ok || !data.ok) {
        setBanner({
          type: 'error',
          text: data.error ?? 'Failed to update timetable.',
        });
        return;
      }

      if (data.state) {
        onStateUpdate(data.state);
      }

      setBanner({
        type: 'success',
        text: `Leave ${agentReview.leaveRequest.request_id} approved. ${data.confirmedCount ?? 0} session(s) updated in timetable and notifications dispatched.`,
      });
      setAgentReview(null);
    } catch {
      setBanner({
        type: 'error',
        text: 'Network error while confirming timetable update.',
      });
    } finally {
      setConfirming(false);
    }
  }

  async function handleRejectLeave(requestId: string) {
    setBanner(null);
    try {
      const res = await fetch('/api/leave/reject', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          request_id: requestId,
          admin_comments: rejectReason,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        state?: SystemStatePayload;
      };
      if (!res.ok || !data.ok) {
        setBanner({
          type: 'error',
          text: data.error ?? 'Failed to reject leave request.',
        });
        return;
      }
      if (data.state) {
        onStateUpdate(data.state);
      }
      setRejectingId(null);
      setRejectReason('');
      setBanner({
        type: 'success',
        text: `Leave request ${requestId} rejected and faculty notified.`,
      });
    } catch {
      setBanner({
        type: 'error',
        text: 'Network error rejecting leave request.',
      });
    }
  }

  async function handleResetDemo() {
    setResetting(true);
    setBanner(null);
    setAgentReview(null);
    try {
      const res = await fetch('/api/demo/reset', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = (await res.json()) as { state?: SystemStatePayload };
      if (data.state) {
        onStateUpdate(data.state);
        setBanner({
          type: 'success',
          text: 'Department demo dataset reset while preserving security keys.',
        });
      }
    } finally {
      setResetting(false);
    }
  }

  async function handleSaveRoomCapacity(roomId: string) {
    const parsed = Number(editingRoomCapacity);
    if (!Number.isInteger(parsed) || parsed < 10 || parsed > 500) {
      setBanner({
        type: 'error',
        text: 'Room capacity must be a whole number between 10 and 500.',
      });
      return;
    }
    setSavingRoom(true);
    try {
      const res = await fetch(
        `/api/admin/rooms/${encodeURIComponent(roomId)}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ capacity: parsed }),
        }
      );
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        state?: SystemStatePayload;
      };
      if (!res.ok || !data.ok || !data.state) {
        setBanner({
          type: 'error',
          text: data.error ?? 'Failed to update room capacity.',
        });
        return;
      }
      onStateUpdate(data.state);
      setEditingRoomId(null);
      setBanner({
        type: 'success',
        text: `Updated seating capacity for ${roomId} to ${parsed} seats.`,
      });
    } catch {
      setBanner({
        type: 'error',
        text: 'Network error updating room capacity.',
      });
    } finally {
      setSavingRoom(false);
    }
  }

  async function handleAddRoom(e: React.FormEvent) {
    e.preventDefault();
    const parsed = Number(newRoomCapacity);
    if (!newRoomId.trim()) {
      setBanner({ type: 'error', text: 'Enter a room or lab name/ID.' });
      return;
    }
    if (!Number.isInteger(parsed) || parsed < 10 || parsed > 500) {
      setBanner({
        type: 'error',
        text: 'Capacity must be a whole number between 10 and 500.',
      });
      return;
    }
    setSavingRoom(true);
    try {
      const res = await fetch('/api/admin/rooms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          room_id: newRoomId.trim(),
          name: newRoomId.trim(),
          type: newRoomType,
          capacity: parsed,
          building: newRoomBuilding.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        state?: SystemStatePayload;
      };
      if (!res.ok || !data.ok || !data.state) {
        setBanner({
          type: 'error',
          text: data.error ?? 'Failed to add room or lab.',
        });
        return;
      }
      onStateUpdate(data.state);
      setShowAddRoom(false);
      setNewRoomId('');
      setNewRoomCapacity('65');
      setBanner({
        type: 'success',
        text: `Added ${newRoomId.trim()} (${newRoomType}, ${parsed} seats).`,
      });
    } catch {
      setBanner({
        type: 'error',
        text: 'Network error adding room or lab.',
      });
    } finally {
      setSavingRoom(false);
    }
  }

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: typeof ClipboardList;
    count?: number;
  }> = [
    {
      id: 'leaves',
      label: 'Leave Queue & Agent',
      icon: ClipboardList,
      count: pendingLeaves.length || undefined,
    },
    { id: 'faculty', label: 'Faculty & Access', icon: Users },
    { id: 'timetable', label: 'Updated Timetable', icon: CalendarDays },
    {
      id: 'substitutions',
      label: 'Substitution Ledger',
      icon: Bot,
      count: unresolvedCount || undefined,
    },
    { id: 'logs', label: 'Activity Logs', icon: Activity },
  ];

  const tabTitles: Record<AdminTab, string> = {
    leaves: 'Leave Queue & AI Substitution Agent',
    faculty: 'Faculty Directory & Access Control',
    timetable: 'Updated Department Timetable',
    substitutions: 'Substitution Ledger & Conflicts',
    logs: 'System Activity Logs',
  };

  const detailFaculty = state.Faculty.find(
    (f) => f.faculty_id === selectedFacultyDetail
  );
  const detailAvailability = useMemo(
    () =>
      state.Faculty_Availability.filter(
        (a) => a.faculty_id === selectedFacultyDetail
      ),
    [state.Faculty_Availability, selectedFacultyDetail]
  );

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
          <div className="text-sm font-semibold text-slate-900">
            Dr. Adhi Narayana
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            Head of Department (CSD)
          </div>
          <div className="mt-2 font-mono text-[11px] text-slate-500">
            ANITS · Encrypted Admin Session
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

      <div className="p-4 border-t border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={resetting}
            onClick={() => {
              setMobileNavOpen(false);
              handleResetDemo();
            }}
            className="min-h-[44px] lg:min-h-0 inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{resetting ? 'Resetting...' : 'Reset Demo'}</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[44px] lg:min-h-0 inline-flex items-center gap-1.5 text-xs text-slate-700 font-medium hover:text-slate-900 whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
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
              <span className="hidden md:inline">Admin Portal</span>
              <span aria-hidden="true" className="hidden md:inline">/</span>
              <span className="font-semibold sm:font-medium text-slate-900 truncate">
                {tabTitles[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('faculty')}
              className="min-h-[40px] sm:min-h-0 h-9 px-3 sm:px-4 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <span className="sm:hidden">Faculty Access</span>
              <span className="hidden sm:inline">Manage Faculty Access</span>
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
                  key={`mobile-admin-tab-${item.id}`}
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

          {/* KPI Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-4 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-4 border-b border-r lg:border-b-0 border-slate-200">
              <div className="text-xs text-slate-500">Total CSD Faculty</div>
              <div className="mt-1 font-mono text-xl sm:text-2xl font-semibold text-slate-900 tabular-nums">
                {state.Faculty.length}
              </div>
            </div>
            <div className="p-4 border-b lg:border-b-0 lg:border-r border-slate-200">
              <div className="text-xs text-slate-500">Pending Leave Requests</div>
              <div className="mt-1 font-mono text-xl sm:text-2xl font-semibold text-amber-700 tabular-nums">
                {pendingLeaves.length}
              </div>
            </div>
            <div className="p-4 border-r border-slate-200">
              <div className="text-xs text-slate-500">Active Substitutions</div>
              <div className="mt-1 font-mono text-xl sm:text-2xl font-semibold text-emerald-700 tabular-nums">
                {confirmedSubsCount}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Unresolved Conflicts</div>
              <div
                className={`mt-1 font-mono text-xl sm:text-2xl font-semibold tabular-nums ${
                  unresolvedCount > 0 ? 'text-red-700' : 'text-slate-900'
                }`}
              >
                {unresolvedCount}
              </div>
            </div>
          </section>

          {issuedKeyBanner && (
            <div className="p-4 rounded-lg bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 text-xs max-w-xl">
                <div className="font-semibold text-blue-900">
                  Access Key Issued for {issuedKeyBanner.facultyName} (
                  {issuedKeyBanner.facultyId})
                </div>
                {issuedKeyBanner.emailDelivery?.sent ? (
                  <p className="text-emerald-800 font-medium">
                    Sent directly to {issuedKeyBanner.emailDelivery.recipient}
                    {issuedKeyBanner.emailDelivery.messageId
                      ? ` (${issuedKeyBanner.emailDelivery.messageId})`
                      : ''}
                    .
                  </p>
                ) : (
                  <p className="text-blue-800">
                    Target Email: <span className="font-mono">{issuedKeyBanner.facultyEmail}</span>
                    {issuedKeyBanner.emailDelivery?.reason
                      ? ` — ${issuedKeyBanner.emailDelivery.reason}`
                      : ''}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <code className="px-3 py-1.5 bg-white border border-blue-300 rounded-md font-mono text-xs font-semibold text-slate-900">
                  {issuedKeyBanner.accessKey}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopyKey(issuedKeyBanner.accessKey)}
                  className="h-8 px-3 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {copiedKey ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Key</span>
                    </>
                  )}
                </button>
                {!issuedKeyBanner.emailDelivery?.sent &&
                  issuedKeyBanner.facultyEmail && (
                    <a
                      href={`mailto:${encodeURIComponent(
                        issuedKeyBanner.facultyEmail
                      )}?subject=${encodeURIComponent(
                        `SmartSched AI Portal Access Key (${issuedKeyBanner.facultyId})`
                      )}&body=${encodeURIComponent(
                        `Dear ${issuedKeyBanner.facultyName},\n\nDr. Adhi Narayana (Head of Department, CSD) has issued your SmartSched AI Faculty Portal access key:\n\nFaculty ID: ${issuedKeyBanner.facultyId}\nAccess Key: ${issuedKeyBanner.accessKey}\n\nSign in under the Faculty Member tab.`
                      )}`}
                      className="h-8 px-3 border border-blue-300 bg-white hover:bg-blue-100 text-blue-800 text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Send via Email App</span>
                    </a>
                  )}
                <button
                  type="button"
                  onClick={() => setIssuedKeyBanner(null)}
                  className="text-xs text-blue-700 hover:underline px-2"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {banner && (
            <div
              className={`px-4 py-3 rounded-md border text-xs flex items-center justify-between gap-4 ${
                banner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <span>{banner.text}</span>
              <button
                type="button"
                onClick={() => setBanner(null)}
                className="text-xs font-medium underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {agentReview && (
            <section className="bg-white border border-blue-300 rounded-lg overflow-hidden">
              <div className="px-6 py-4 bg-blue-50/70 border-b border-blue-200 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-md bg-blue-700 text-white flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      AI Substitution Agent Recommendations —{' '}
                      {agentReview.leaveRequest.request_id}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {agentReview.faculty.name} ({agentReview.faculty.faculty_id}) ·{' '}
                      {agentReview.leaveRequest.start_date}
                      {agentReview.leaveRequest.end_date !==
                      agentReview.leaveRequest.start_date
                        ? ` to ${agentReview.leaveRequest.end_date}`
                        : ''}{' '}
                      · {agentReview.recommendations.length} affected session(s)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAgentReview(null)}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Cancel Review
                </button>
              </div>

              <div className="p-6 space-y-6">
                {agentReview.aiMeta.agentSummary && (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700 space-y-1">
                    <div className="font-semibold text-slate-900">
                      Agent Analysis ({agentReview.aiMeta.model ?? 'SmartSched Engine'})
                    </div>
                    <p>{agentReview.aiMeta.agentSummary}</p>
                  </div>
                )}

                {agentReview.recommendations.length === 0 ? (
                  <div className="p-4 border border-slate-200 rounded-md text-xs text-slate-600">
                    No timetable classes are scheduled for {agentReview.faculty.name}{' '}
                    during this leave window. Confirming will approve the leave
                    directly.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                    {agentReview.recommendations.map((rec) => {
                      const eligibleCandidates = rec.candidates.filter(
                        (c) => c.eligible
                      );
                      const chosenCandidate = rec.candidates.find(
                        (c) => c.faculty_id === rec.substitute_faculty_id
                      );

                      return (
                        <div key={rec.substitution_id} className="p-5 space-y-4">
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div>
                              <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                                <span>{rec.subject}</span>
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <span className="font-mono text-xs text-slate-600 tabular-nums">
                                  {rec.batch_id} · {rec.room_id}
                                </span>
                              </div>
                              <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                                {rec.date} ({rec.day}) · {rec.time_slot} · Original:{' '}
                                {agentReview.faculty.name}
                              </div>
                            </div>

                            <div className="flex items-center gap-4">
                              {rec.suitability_score > 0 && (
                                <div className="text-right">
                                  <div className="text-[11px] text-slate-500">
                                    Suitability Score
                                  </div>
                                  <div className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                                    {rec.suitability_score} / 100
                                  </div>
                                </div>
                              )}
                              <StatusText status={rec.status} />
                            </div>
                          </div>

                          <p className="text-xs text-slate-600 leading-relaxed">
                            {rec.ai_rationale}
                          </p>

                          {eligibleCandidates.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center bg-slate-50 p-3.5 rounded-md border border-slate-200">
                              <div className="md:col-span-5">
                                <label
                                  htmlFor={`sub-select-${rec.substitution_id}`}
                                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                                >
                                  Assigned Substitute (Approve or Modify)
                                </label>
                                <select
                                  id={`sub-select-${rec.substitution_id}`}
                                  value={rec.substitute_faculty_id ?? ''}
                                  onChange={(e) =>
                                    handleModifySubstitute(
                                      rec.substitution_id,
                                      e.target.value
                                    )
                                  }
                                  className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                                >
                                  {eligibleCandidates.map((cand) => (
                                    <option
                                      key={cand.faculty_id}
                                      value={cand.faculty_id}
                                    >
                                      {cand.faculty_name} — Score{' '}
                                      {cand.suitability_score} ({cand.breakdown.domainTier})
                                    </option>
                                  ))}
                                </select>
                              </div>

                              {chosenCandidate && (
                                <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                                  <div>
                                    <div className="text-[11px] text-slate-500">
                                      Domain (40%)
                                    </div>
                                    <div className="font-mono font-semibold text-slate-900 tabular-nums">
                                      {chosenCandidate.breakdown.domainSimilarity}/40
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-[11px] text-slate-500">
                                      Slot Free (30%)
                                    </div>
                                    <div className="font-mono font-semibold text-slate-900 tabular-nums">
                                      {chosenCandidate.breakdown.timeSlotAvailability}/30
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-[11px] text-slate-500">
                                      Workload (20%)
                                    </div>
                                    <div className="font-mono font-semibold text-slate-900 tabular-nums">
                                      {chosenCandidate.breakdown.workloadScore}/20
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-[11px] text-slate-500">
                                      Prior Exp (10%)
                                    </div>
                                    <div className="font-mono font-semibold text-slate-900 tabular-nums">
                                      {chosenCandidate.breakdown.previousExperience}/10
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="p-4 bg-red-50/60 border border-red-200 rounded-md space-y-3">
                              <div className="flex items-start gap-2 text-xs text-red-800">
                                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                                <div>
                                  <span className="font-semibold">
                                    Conflict Alert — No Eligible Substitute Available:
                                  </span>{' '}
                                  No available faculty member satisfies the minimum{' '}
                                  {rec.subject} competency requirement without
                                  violating timetable or workload limits.
                                </div>
                              </div>

                              {rec.suggested_alternatives.length > 0 && (
                                <div className="space-y-2">
                                  <div className="text-[11px] font-semibold text-slate-700">
                                    AI Suggested Alternative Slots (Reschedule):
                                  </div>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    {rec.suggested_alternatives.map((alt, idx) => {
                                      const isSelected =
                                        rec.status === 'Rescheduled' &&
                                        rec.rescheduled_to?.day === alt.day &&
                                        rec.rescheduled_to?.start_time ===
                                          alt.start_time;
                                      return (
                                        <button
                                          key={`${alt.day}-${alt.start_time}-${idx}`}
                                          type="button"
                                          onClick={() =>
                                            handleSelectReschedule(
                                              rec.substitution_id,
                                              alt
                                            )
                                          }
                                          className={`text-left p-2.5 rounded-md border text-xs transition-colors ${
                                            isSelected
                                              ? 'bg-blue-50 border-blue-400 text-blue-900'
                                              : 'bg-white border-slate-200 hover:border-blue-300 text-slate-700'
                                          }`}
                                        >
                                          <div className="font-mono font-semibold tabular-nums">
                                            {alt.day} · {alt.start_time}–{alt.end_time} ·{' '}
                                            {alt.room_id}
                                          </div>
                                          <div className="mt-0.5 text-[11px] text-slate-600">
                                            {alt.reason}
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          <details className="text-xs">
                            <summary className="cursor-pointer font-medium text-slate-600 hover:text-slate-900 select-none">
                              Inspect all {rec.candidates.length} evaluated faculty
                              candidates &amp; constraint checks
                            </summary>
                            <div className="mt-3 overflow-x-auto border border-slate-200 rounded-md">
                              <table className="w-full text-left border-collapse">
                                <thead>
                                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                                    <th className="py-2 px-3 font-semibold">Faculty</th>
                                    <th className="py-2 px-3 font-semibold">Domain Tier</th>
                                    <th className="py-2 px-3 font-semibold text-right">
                                      Score
                                    </th>
                                    <th className="py-2 px-3 font-semibold text-right">
                                      Load
                                    </th>
                                    <th className="py-2 px-3 font-semibold">
                                      Constraint Evaluation
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-xs">
                                  {rec.candidates.map((cand) => (
                                    <tr key={cand.faculty_id}>
                                      <td className="py-2 px-3 font-medium text-slate-900">
                                        {cand.faculty_name}
                                      </td>
                                      <td className="py-2 px-3 text-slate-600">
                                        {cand.breakdown.domainTier} (
                                        {cand.breakdown.rawDomainMatchPct}%)
                                      </td>
                                      <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                                        {cand.eligible
                                          ? `${cand.suitability_score}`
                                          : '—'}
                                      </td>
                                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                                        {cand.breakdown.currentWeeklyHours}/
                                        {cand.breakdown.maxWeeklyHours}
                                      </td>
                                      <td className="py-2 px-3">
                                        {cand.eligible ? (
                                          <span className="text-emerald-700 font-medium">
                                            Eligible · All constraints passed
                                          </span>
                                        ) : (
                                          <span className="text-red-700">
                                            {cand.disqualification_reason}
                                          </span>
                                        )}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </details>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2">
                  <div className="flex-1 min-w-0">
                    <label
                      htmlFor="admin-approval-comments"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Administrator Comments (Optional)
                    </label>
                    <input
                      id="admin-approval-comments"
                      type="text"
                      value={agentReview.adminComments}
                      onChange={(e) =>
                        setAgentReview({
                          ...agentReview,
                          adminComments: e.target.value,
                        })
                      }
                      placeholder="Add optional remarks for faculty & audit log..."
                      className="w-full h-10 sm:h-9 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={confirming}
                    onClick={handleConfirmTimetable}
                    className="w-full sm:w-auto min-h-[44px] sm:min-h-0 h-10 sm:h-9 px-5 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium rounded-md inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {confirming
                        ? 'Updating Timetable...'
                        : 'Confirm & Update Timetable'}
                    </span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'leaves' && (
            <section className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Faculty Leave Applications
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Approve requests to automatically trigger the AI Faculty
                    Substitution Agent
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
                  {(['Pending', 'Approved', 'Rejected', 'ALL'] as const).map(
                    (tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setLeaveFilter(tab)}
                        className={`px-3 py-1.5 min-h-[38px] sm:min-h-0 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          leaveFilter === tab
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tab === 'ALL' ? 'All Requests' : tab}
                      </button>
                    )
                  )}
                </div>
              </div>

              {filteredLeaves.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No leave requests matching the selected filter.
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {filteredLeaves.map((lr) => {
                    const fac = state.Faculty.find(
                      (f) => f.faculty_id === lr.faculty_id
                    );
                    const isRejecting = rejectingId === lr.request_id;
                    const isRunning = agentLoadingId === lr.request_id;
                    const linkedSubs = state.Substitution.filter(
                      (s) => s.request_id === lr.request_id
                    );

                    return (
                      <div key={lr.request_id} className="p-5 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                              <span>{fac?.name ?? lr.faculty_id}</span>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="font-mono text-xs text-slate-500 tabular-nums">
                                {lr.request_id}
                              </span>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="text-xs font-medium text-slate-600">
                                {lr.leave_type}
                              </span>
                            </div>
                            <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                              Leave Window: {lr.start_date}
                              {lr.end_date !== lr.start_date
                                ? ` to ${lr.end_date}`
                                : ''}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <StatusText status={lr.status} />
                            {lr.status === 'Pending' && (
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isRunning}
                                  onClick={() => handleRunAgent(lr.request_id)}
                                  className="min-h-[40px] sm:min-h-0 h-8 px-3.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                                >
                                  <Bot className="w-3.5 h-3.5" />
                                  <span>
                                    {isRunning
                                      ? 'Running AI Agent...'
                                      : 'Approve & Run AI Agent'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectingId(
                                      isRejecting ? null : lr.request_id
                                    );
                                    setRejectReason('');
                                  }}
                                  className="min-h-[40px] sm:min-h-0 h-8 px-3 border border-slate-300 bg-white hover:bg-red-50 hover:text-red-700 hover:border-red-200 text-slate-700 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Reject</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        <p className="text-xs text-slate-600">{lr.reason}</p>

                        {lr.admin_comments && (
                          <div className="text-xs text-slate-700 bg-slate-50 px-3 py-2 rounded-md border border-slate-200">
                            <span className="font-semibold">Admin Decision Note:</span>{' '}
                            {lr.admin_comments}
                          </div>
                        )}

                        {linkedSubs.length > 0 && (
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 pt-1">
                            <span className="font-semibold text-slate-700">
                              Affected Class Coverage:
                            </span>
                            {linkedSubs.map((s) => (
                              <span
                                key={s.substitution_id}
                                className="inline-flex items-center gap-1"
                              >
                                <span>
                                  {s.subject} ({s.batch_id}, {s.time_slot})
                                </span>
                                <ArrowRight className="w-3 h-3 text-slate-400" />
                                <span className="font-medium text-slate-900">
                                  {s.status === 'Rescheduled' && s.rescheduled_to
                                    ? `Rescheduled (${s.rescheduled_to.day} ${s.rescheduled_to.start_time})`
                                    : facultyName(s.substitute_faculty_id)}
                                </span>
                              </span>
                            ))}
                          </div>
                        )}

                        {isRejecting && (
                          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md flex flex-col sm:flex-row sm:items-center gap-3">
                            <input
                              type="text"
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              placeholder="Optional rejection reason for faculty notification..."
                              className="w-full sm:flex-1 min-w-0 h-10 sm:h-9 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600"
                            />
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleRejectLeave(lr.request_id)}
                                className="min-h-[40px] sm:min-h-0 h-9 px-4 bg-red-600 hover:bg-red-700 text-white text-xs font-medium rounded-md whitespace-nowrap"
                              >
                                Confirm Rejection
                              </button>
                              <button
                                type="button"
                                onClick={() => setRejectingId(null)}
                                className="min-h-[40px] sm:min-h-0 h-9 px-3 text-xs text-slate-600 hover:text-slate-900 whitespace-nowrap"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {activeTab === 'faculty' && (
            <div className="space-y-6">
              <section className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      CSD Faculty Roster &amp; Portal Access Control
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Issue or revoke encrypted faculty access keys and inspect
                      weekly workload
                    </p>
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={facultySearch}
                      onChange={(e) => setFacultySearch(e.target.value)}
                      placeholder="Filter by name or expertise..."
                      className="w-full h-10 sm:h-9 pl-8 pr-3 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>

                {/* Mobile Faculty Cards */}
                <div className="md:hidden divide-y divide-slate-200">
                  {filteredFaculty.map((f) => {
                    const load = state.facultyWorkloads[f.faculty_id] ?? 0;
                    const isSelected = selectedFacultyDetail === f.faculty_id;
                    const isBusy = accessBusyId === f.faculty_id;
                    const isEditingEmail = editingEmailId === f.faculty_id;
                    const accessStatus = f.access_status ?? 'Not Provisioned';

                    return (
                      <div
                        key={`m-fac-${f.faculty_id}`}
                        onClick={() => setSelectedFacultyDetail(f.faculty_id)}
                        className={`p-4 space-y-2.5 text-xs ${
                          isSelected ? 'bg-blue-50/50' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-slate-900 text-sm">
                              {f.name}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                              {f.faculty_id} · {load}/{f.maximum_weekly_hours} hrs/wk
                            </div>
                          </div>
                          <StatusText status={accessStatus} />
                        </div>

                        <div onClick={(e) => { if (isEditingEmail) e.stopPropagation(); }}>
                          {isEditingEmail ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <input
                                type="email"
                                value={editingEmailValue}
                                onChange={(e) => setEditingEmailValue(e.target.value)}
                                className="flex-1 min-w-[180px] h-9 px-2.5 text-xs font-mono bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                              />
                              <button
                                type="button"
                                disabled={savingEmail}
                                onClick={() => handleSaveEmail(f.faculty_id)}
                                className="h-9 px-3 bg-blue-700 text-white text-xs rounded"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingEmailId(null)}
                                className="h-9 px-2 text-xs text-slate-500 hover:text-slate-800"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-slate-600">
                              <span className="font-mono break-all">{f.email}</span>
                              <button
                                type="button"
                                aria-label={`Edit email for ${f.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingEmailId(f.faculty_id);
                                  setEditingEmailValue(f.email);
                                }}
                                className="p-1.5 text-slate-400 hover:text-blue-700 shrink-0"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="text-slate-600">
                          {f.expertise.join(' · ')}
                        </div>

                        <div
                          className="pt-1 flex flex-wrap items-center gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleIssueAccessKey(f.faculty_id)}
                            className="min-h-[40px] px-3 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>
                              {accessStatus === 'Active'
                                ? 'Rotate & Email'
                                : 'Issue & Email'}
                            </span>
                          </button>
                          {accessStatus === 'Active' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRevokeAccess(f.faculty_id)}
                              className="min-h-[40px] px-3 border border-slate-300 bg-white hover:bg-red-50 hover:text-red-700 hover:border-red-200 text-slate-700 text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <ShieldOff className="w-3.5 h-3.5" />
                              <span>Revoke</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Tablet & Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                        <th className="py-2.5 px-4 font-semibold">ID</th>
                        <th className="py-2.5 px-4 font-semibold">Faculty &amp; Email</th>
                        <th className="py-2.5 px-4 font-semibold">Domain Expertise</th>
                        <th className="py-2.5 px-4 font-semibold text-right">
                          Weekly Load
                        </th>
                        <th className="py-2.5 px-4 font-semibold">Portal Access</th>
                        <th className="py-2.5 px-4 font-semibold text-right">
                          Access Controls
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {filteredFaculty.map((f) => {
                        const load = state.facultyWorkloads[f.faculty_id] ?? 0;
                        const isSelected = selectedFacultyDetail === f.faculty_id;
                        const isBusy = accessBusyId === f.faculty_id;
                        const isEditingEmail = editingEmailId === f.faculty_id;
                        const accessStatus =
                          f.access_status ?? 'Not Provisioned';

                        return (
                          <tr
                            key={f.faculty_id}
                            onClick={() => setSelectedFacultyDetail(f.faculty_id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-3 px-4 font-mono text-slate-500 tabular-nums">
                              {f.faculty_id}
                            </td>
                            <td
                              className="py-3 px-4"
                              onClick={(e) => {
                                if (isEditingEmail) e.stopPropagation();
                              }}
                            >
                              <div className="font-semibold text-slate-900">
                                {f.name}
                              </div>
                              {isEditingEmail ? (
                                <div className="mt-1 flex items-center gap-1.5">
                                  <input
                                    type="email"
                                    value={editingEmailValue}
                                    onChange={(e) =>
                                      setEditingEmailValue(e.target.value)
                                    }
                                    className="h-7 px-2 text-[11px] font-mono bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                                  />
                                  <button
                                    type="button"
                                    disabled={savingEmail}
                                    onClick={() => handleSaveEmail(f.faculty_id)}
                                    className="h-7 px-2 bg-blue-700 text-white text-[11px] rounded"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingEmailId(null)}
                                    className="h-7 px-1.5 text-[11px] text-slate-500 hover:text-slate-800"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                                  <span className="font-mono">{f.email}</span>
                                  <button
                                    type="button"
                                    aria-label={`Edit email for ${f.name}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setEditingEmailId(f.faculty_id);
                                      setEditingEmailValue(f.email);
                                    }}
                                    className="text-slate-400 hover:text-blue-700"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-slate-600">
                              {f.expertise.join(' · ')}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                              {load} / {f.maximum_weekly_hours} hrs
                            </td>
                            <td className="py-3 px-4">
                              <StatusText status={accessStatus} />
                            </td>
                            <td
                              className="py-3 px-4 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleIssueAccessKey(f.faculty_id)
                                  }
                                  className="h-7 px-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-[11px] font-medium rounded-md inline-flex items-center gap-1 whitespace-nowrap"
                                >
                                  <KeyRound className="w-3 h-3" />
                                  <span>
                                    {accessStatus === 'Active'
                                      ? 'Rotate & Email'
                                      : 'Issue & Email'}
                                  </span>
                                </button>
                                {accessStatus === 'Active' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      handleRevokeAccess(f.faculty_id)
                                    }
                                    className="h-7 px-2.5 border border-slate-300 bg-white hover:bg-red-50 hover:text-red-700 hover:border-red-200 text-slate-700 text-[11px] font-medium rounded-md inline-flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <ShieldOff className="w-3 h-3" />
                                    <span>Revoke</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {detailFaculty && (
                <section className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg overflow-hidden">
                  <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Availability Matrix — {detailFaculty.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {detailFaculty.qualifications} · Prior Subjects:{' '}
                        {detailFaculty.previous_subjects.join(', ')}
                      </p>
                    </div>
                  </div>
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                    {(
                      [
                        'Monday',
                        'Tuesday',
                        'Wednesday',
                        'Thursday',
                        'Friday',
                        'Saturday',
                      ] as const
                    ).map((day) => {
                      const daySlots = detailAvailability.filter(
                        (a) => a.day === day
                      );
                      return (
                        <div
                          key={day}
                          className="border border-slate-200 rounded-md p-3 space-y-2"
                        >
                          <div className="text-xs font-semibold text-slate-900 border-b border-slate-100 pb-1.5">
                            {day}
                          </div>
                          {daySlots.map((slot) => (
                            <div
                              key={`${day}-${slot.start_time}`}
                              className="flex items-center justify-between text-[11px]"
                            >
                              <span className="font-mono text-slate-600 tabular-nums">
                                {slot.start_time}
                              </span>
                              <span
                                className={`font-medium ${
                                  slot.availability_status === 'Available'
                                    ? 'text-emerald-700'
                                    : 'text-slate-400'
                                }`}
                              >
                                {slot.availability_status}
                              </span>
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}

          {activeTab === 'timetable' && (
            <div className="space-y-6">
              {/* Compact Room & Lab Capacity Overview & Editor */}
              <section className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm sm:text-base font-semibold text-slate-900 flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-blue-700" />
                      <span>Room &amp; Lab Capacities</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Batch enrollments: CSD-1 ({state.batchSizes['CSD-1'] ?? 64}) ·
                      CSD-2 ({state.batchSizes['CSD-2'] ?? 62}) · CSD-3 (
                      {state.batchSizes['CSD-3'] ?? 60})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddRoom((v) => !v)}
                    className="min-h-[38px] px-3 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 self-start sm:self-auto"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{showAddRoom ? 'Close' : 'Add Room / Lab'}</span>
                  </button>
                </div>

                {showAddRoom && (
                  <form
                    onSubmit={handleAddRoom}
                    className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
                  >
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Room / Lab ID
                      </label>
                      <input
                        type="text"
                        value={newRoomId}
                        onChange={(e) => setNewRoomId(e.target.value)}
                        placeholder="e.g. LH-303 or Cloud Lab"
                        className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Type
                      </label>
                      <select
                        value={newRoomType}
                        onChange={(e) =>
                          setNewRoomType(e.target.value as RoomType)
                        }
                        className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md"
                      >
                        <option value="Lecture Hall">Lecture Hall</option>
                        <option value="Lab">Lab</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Seating Capacity
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={500}
                        value={newRoomCapacity}
                        onChange={(e) => setNewRoomCapacity(e.target.value)}
                        className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Location / Wing
                      </label>
                      <input
                        type="text"
                        value={newRoomBuilding}
                        onChange={(e) => setNewRoomBuilding(e.target.value)}
                        className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingRoom}
                      className="h-9 px-3 rounded-md bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium"
                    >
                      {savingRoom ? 'Saving...' : 'Save Room'}
                    </button>
                  </form>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {state.Rooms.map((room) => {
                    const sessionsInRoom = state.Timetable.filter(
                      (t) => t.room_id === room.room_id
                    );
                    const maxAssignedBatch = sessionsInRoom.reduce(
                      (max, t) =>
                        Math.max(max, state.batchSizes[t.batch_id] ?? 0),
                      0
                    );
                    const isOverCap =
                      maxAssignedBatch > 0 && maxAssignedBatch > room.capacity;
                    const isEditing = editingRoomId === room.room_id;

                    return (
                      <div
                        key={room.room_id}
                        className={`rounded-lg border p-3 text-xs space-y-2 ${
                          isOverCap
                            ? 'bg-red-50/70 border-red-200'
                            : 'bg-slate-50/70 border-slate-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-slate-900">
                              {room.room_id}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {room.type}
                            </div>
                          </div>
                          {!isEditing && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRoomId(room.room_id);
                                setEditingRoomCapacity(String(room.capacity));
                              }}
                              aria-label={`Edit ${room.room_id} capacity`}
                              className="p-1 rounded text-slate-400 hover:text-blue-700 hover:bg-white"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={10}
                              max={500}
                              value={editingRoomCapacity}
                              onChange={(e) =>
                                setEditingRoomCapacity(e.target.value)
                              }
                              className="w-20 h-8 px-2 text-xs font-mono bg-white border border-slate-300 rounded"
                            />
                            <button
                              type="button"
                              disabled={savingRoom}
                              onClick={() =>
                                handleSaveRoomCapacity(room.room_id)
                              }
                              className="h-8 px-2.5 rounded bg-blue-700 text-white text-[11px] font-medium"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingRoomId(null)}
                              className="h-8 px-2 rounded border border-slate-200 bg-white text-slate-600 text-[11px]"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-slate-200/80 tabular-nums">
                            <span className="font-mono font-semibold text-slate-900">
                              {room.capacity} seats
                            </span>
                            <span
                              className={`text-[11px] ${
                                isOverCap
                                  ? 'text-red-700 font-semibold'
                                  : 'text-slate-500'
                              }`}
                            >
                              {sessionsInRoom.length} hrs/wk
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              <TimetableGrid
                timetable={state.Timetable}
                substitutions={state.Substitution}
                faculty={state.Faculty}
                rooms={state.Rooms}
                batchSizes={state.batchSizes}
                title="Updated Department Timetable (CSD-1, CSD-2, CSD-3)"
              />
            </div>
          )}

          {activeTab === 'substitutions' && (
            <section className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 sm:px-5 py-4 border-b border-slate-200">
                <h2 className="text-base font-semibold text-slate-900">
                  Substitution Ledger &amp; Conflict Alerts
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Complete record of AI-assigned substitutes, modified covers, and
                  rescheduled classes
                </p>
              </div>
              {state.Substitution.length === 0 ? (
                <div className="p-6 text-xs text-slate-500">
                  No substitution records recorded yet.
                </div>
              ) : (
                <>
                  <div className="md:hidden divide-y divide-slate-100">
                    {state.Substitution.map((sub) => (
                      <div key={`m-sub-${sub.substitution_id}`} className="p-4 space-y-1.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-slate-900">{sub.subject}</div>
                            <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                              {sub.batch_id} · {sub.room_id}
                            </div>
                          </div>
                          <StatusText status={sub.status} />
                        </div>
                        <div className="font-mono text-slate-600 tabular-nums">
                          {sub.date} ({sub.day}) · {sub.time_slot}
                        </div>
                        <div className="text-slate-600">
                          {facultyName(sub.original_faculty_id)}{' '}
                          <ArrowRight className="inline w-3 h-3 mx-1 text-slate-400" />
                          <span className="font-medium text-slate-900">
                            {sub.status === 'Rescheduled' && sub.rescheduled_to
                              ? `Rescheduled → ${sub.rescheduled_to.day} ${sub.rescheduled_to.start_time} (${sub.rescheduled_to.room_id})`
                              : facultyName(sub.substitute_faculty_id)}
                          </span>
                          {sub.suitability_score > 0 && (
                            <span className="ml-2 font-mono font-semibold text-blue-700 tabular-nums">
                              ({sub.suitability_score}/100)
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                          <th className="py-2.5 px-4 font-semibold">Date &amp; Slot</th>
                          <th className="py-2.5 px-4 font-semibold">Subject &amp; Batch</th>
                          <th className="py-2.5 px-4 font-semibold">Original Faculty</th>
                          <th className="py-2.5 px-4 font-semibold">Substitute Faculty</th>
                          <th className="py-2.5 px-4 font-semibold text-right">
                            Score
                          </th>
                          <th className="py-2.5 px-4 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {state.Substitution.map((sub) => (
                          <tr key={sub.substitution_id} className="hover:bg-slate-50">
                            <td className="py-3 px-4 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                              {sub.date} ({sub.day}) · {sub.time_slot}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-900">
                                {sub.subject}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                                {sub.batch_id} · {sub.room_id}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-slate-600">
                              {facultyName(sub.original_faculty_id)}
                            </td>
                            <td className="py-3 px-4 font-medium text-slate-900">
                              {sub.status === 'Rescheduled' && sub.rescheduled_to
                                ? `Rescheduled → ${sub.rescheduled_to.day} ${sub.rescheduled_to.start_time} (${sub.rescheduled_to.room_id})`
                                : facultyName(sub.substitute_faculty_id)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-blue-700">
                              {sub.suitability_score > 0
                                ? `${sub.suitability_score}/100`
                                : '—'}
                            </td>
                            <td className="py-3 px-4">
                              <StatusText status={sub.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          )}

          {activeTab === 'logs' && (
            <section className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 sm:px-5 py-4 border-b border-slate-200">
                <h2 className="text-base font-semibold text-slate-900">
                  System Activity Logs
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Chronological audit trail of security access events, leave
                  submissions, AI substitution decisions, and timetable updates
                </p>
              </div>
              <div className="md:hidden divide-y divide-slate-100">
                {state.Activity_Logs.map((log) => (
                  <div key={`m-log-${log.log_id}`} className="p-4 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-800">
                        {log.action}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-slate-600">{log.description}</p>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">Timestamp</th>
                      <th className="py-2.5 px-4 font-semibold">Action</th>
                      <th className="py-2.5 px-4 font-semibold">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {state.Activity_Logs.map((log) => (
                      <tr key={log.log_id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-slate-800 whitespace-nowrap">
                          {log.action}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {log.description}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
