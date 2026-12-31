import {
  ArrowRight,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Cpu,
  GraduationCap,
  Layers,
  Menu,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { HeroSSAI3DScene } from './HeroSSAI3DScene';

interface LandingPageProps {
  onGetStarted: (role?: 'faculty' | 'admin') => void;
  onOpenStudentPortal: () => void;
}

interface PreviewSlot {
  period: string;
  time: string;
  subject: string;
  faculty: string;
  room: string;
  state: 'normal' | 'reassigned' | 'lab';
  note?: string;
}

interface PreviewBatchData {
  id: 'CSD-1' | 'CSD-2' | 'CSD-3';
  label: string;
  eventTitle: string;
  conflictSummary: string;
  aiCandidate: string;
  aiScore: string;
  slots: PreviewSlot[];
}

const PREVIEW_BATCHES: PreviewBatchData[] = [
  {
    id: 'CSD-1',
    label: 'CSD-1 · Live Timetable',
    eventTitle: 'Period 3 Auto-Adapted',
    conflictSummary: '0 double-bookings detected across 6 sections',
    aiCandidate: 'Dr. Kavitha · 94 pts',
    aiScore: 'Domain match + lowest weekly load',
    slots: [
      {
        period: 'P1',
        time: '08:40 – 09:30',
        subject: 'Machine Learning',
        faculty: 'Dr. Renuka',
        room: 'LH-301',
        state: 'normal',
      },
      {
        period: 'P2',
        time: '09:30 – 10:20',
        subject: 'Data Engineering',
        faculty: 'Mr. Praveen',
        room: 'LH-301',
        state: 'normal',
      },
      {
        period: 'P3',
        time: '10:30 – 11:20',
        subject: 'Operating Systems',
        faculty: 'Dr. Kavitha (Sub)',
        room: 'LH-301',
        state: 'reassigned',
        note: 'Substituted for Prof. S. Rao',
      },
      {
        period: 'P4–P5',
        time: '11:20 – 13:00',
        subject: 'Deep Learning Lab',
        faculty: 'Dr. Lakshmi + Lab Team',
        room: 'CSD Lab-2',
        state: 'lab',
      },
    ],
  },
  {
    id: 'CSD-2',
    label: 'CSD-2 · Leave Simulation',
    eventTitle: 'Medical Leave Handled',
    conflictSummary: 'Verified 0 back-to-back fatigue violations',
    aiCandidate: 'Ms. Swathi · 91 pts',
    aiScore: 'Subject familiarity + adjacent room free',
    slots: [
      {
        period: 'P1',
        time: '08:40 – 09:30',
        subject: 'Database Systems',
        faculty: 'Ms. Swathi (Sub)',
        room: 'LH-302',
        state: 'reassigned',
        note: 'Auto-assigned 4s after leave approval',
      },
      {
        period: 'P2',
        time: '09:30 – 10:20',
        subject: 'Computer Networks',
        faculty: 'Mr. Kiran',
        room: 'LH-302',
        state: 'normal',
      },
      {
        period: 'P3',
        time: '10:30 – 11:20',
        subject: 'Statistical Inference',
        faculty: 'Dr. Anitha',
        room: 'LH-302',
        state: 'normal',
      },
      {
        period: 'P4',
        time: '11:20 – 12:10',
        subject: 'Cloud Architecture',
        faculty: 'Mr. Ramesh',
        room: 'LH-302',
        state: 'normal',
      },
    ],
  },
  {
    id: 'CSD-3',
    label: 'CSD-3 · Lab Sync',
    eventTitle: 'Room Capacity Verified',
    conflictSummary: 'All lab sections balanced at 100% seat fit',
    aiCandidate: 'Dr. Suresh · 96 pts',
    aiScore: 'Zero afternoon overlap + exact lab track',
    slots: [
      {
        period: 'P1–P2',
        time: '08:40 – 10:20',
        subject: 'Big Data Analytics Lab',
        faculty: 'Dr. Suresh (Lead)',
        room: 'Data Lab-1',
        state: 'lab',
      },
      {
        period: 'P3',
        time: '10:30 – 11:20',
        subject: 'Software Engineering',
        faculty: 'Mrs. Deepthi',
        room: 'LH-304',
        state: 'normal',
      },
      {
        period: 'P4',
        time: '11:20 – 12:10',
        subject: 'Natural Language Processing',
        faculty: 'Dr. Renuka (Sub)',
        room: 'LH-304',
        state: 'reassigned',
        note: 'Conflict-free cross-batch placement',
      },
      {
        period: 'P5',
        time: '12:10 – 13:00',
        subject: 'Discrete Structures',
        faculty: 'Mr. Vivek',
        room: 'LH-304',
        state: 'normal',
      },
    ],
  },
];

function RevealBlock({
  children,
  className = '',
  delayMs = 0,
}: {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.14, rootMargin: '0px 0px -40px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`transition-all duration-700 ease-out will-change-transform ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
      } ${className}`}
    >
      {children}
    </div>
  );
}

function TiltFeatureCard({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const y = (e.clientY - rect.top) / Math.max(rect.height, 1);
    const rotateX = (0.5 - y) * 7;
    const rotateY = (x - 0.5) * 9;
    card.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-4px)`;
  }

  function handlePointerLeave() {
    const card = cardRef.current;
    if (!card) return;
    card.style.transform =
      'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)';
  }

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`transition-transform duration-300 ease-out will-change-transform ${className}`}
    >
      {children}
    </div>
  );
}

export function LandingPage({
  onGetStarted,
  onOpenStudentPortal,
}: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeBatchId, setActiveBatchId] = useState<'CSD-1' | 'CSD-2' | 'CSD-3'>(
    'CSD-1'
  );

  const activePreview =
    PREVIEW_BATCHES.find((b) => b.id === activeBatchId) ?? PREVIEW_BATCHES[0];

  const navLinks = [
    { href: '#about', label: 'About' },
    { href: '#features', label: 'Features' },
    { href: '#how-it-works', label: 'How It Works' },
    { href: '#preview', label: 'Preview' },
    { href: '#portals', label: 'Portals' },
  ];

  return (
    <div className="min-h-screen bg-[#040814] text-slate-100 selection:bg-blue-500/30 selection:text-white overflow-x-hidden">
      {/* Top 3-Zone Navigation (no backdrop-blur over WebGL hero) */}
      <header className="sticky top-0 z-40 h-16 bg-[#050a18]/95 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          {/* Left Zone: TimelyTix App Logo */}
          <a
            href="#top"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus:outline-none"
          >
            <div className="h-10 rounded-lg bg-[#f8f8fb] px-2 py-0.5 border border-slate-300/30 shadow-xs overflow-hidden shrink-0">
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-12-31_at_1.16.38_PM_b9e42363.jpeg"
                alt="TimelyTix — Smart Schedule AI"
                className="h-full w-auto object-contain"
              />
            </div>
          </a>

          {/* Center Zone: 5 Navigation Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-7 lg:gap-8"
          >
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Right Zone: Primary CTA + Mobile Toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onGetStarted('faculty')}
              className="min-h-[40px] px-4 sm:px-5 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-sm font-medium shadow-lg shadow-blue-950/50 transition-all whitespace-nowrap flex items-center gap-1.5"
            >
              <span>Get Started</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation' : 'Open navigation'}
              className="md:hidden w-10 h-10 rounded-lg border border-slate-700/80 bg-slate-900/90 text-slate-200 flex items-center justify-center"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#060c1f] border-b border-slate-800 px-4 py-3 flex flex-col gap-1">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] flex items-center px-3 rounded-lg text-sm font-medium text-slate-200 hover:bg-slate-800/70"
              >
                {link.label}
              </a>
            ))}
          </div>
        )}
      </header>

      {/* HERO SECTION: Giant 3D Metallic Silver SSAI Letters + Photorealistic Classroom */}
      <section
        id="top"
        className="relative min-h-[88vh] lg:min-h-[92vh] flex items-center overflow-hidden bg-[#040814]"
      >
        {/* Photorealistic University Classroom Backdrop */}
        <img
          src="/assets/aistudio/Modern_Classroom_with_Schedulix_AI_2132d509.png"
          alt="Modern university classroom with smart boards, desks, and projector"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-35"
        />

        {/* Dark Navy + Electric Blue & Violet Atmospheric Lighting Overlays */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#040814]/95 via-[#070f28]/78 to-[#0b0724]/82"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#040814]/70 via-transparent to-[#040814]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-1/4 w-[520px] h-[520px] rounded-full bg-blue-600/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-12 w-[420px] h-[420px] rounded-full bg-violet-600/20 blur-3xl"
        />

        {/* Clean Two-Zone Structured Hero Layout (Zero Overlap Between Text & 3D SSAI) */}
        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Column: Clean Uninterrupted Typography */}
            <div className="lg:col-span-6 order-2 lg:order-1">
              <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.22em] text-sky-300">
                Welcome to Timelytix
              </p>

              <h1 className="mt-4 font-display font-bold tracking-tight text-white">
                <span className="block text-5xl sm:text-6xl lg:text-[4rem] leading-none text-white">
                  SSAI
                </span>
                <span className="block mt-2 text-2xl sm:text-3xl lg:text-[2.35rem] leading-[1.12] bg-gradient-to-r from-slate-100 via-sky-200 to-violet-300 bg-clip-text text-transparent">
                  Smart Schedule AI
                </span>
              </h1>

              <p className="mt-5 text-base sm:text-lg font-medium text-sky-100">
                “Scheduling That Thinks. Timetables That Adapt.”
              </p>

              <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed max-w-lg">
                An intelligent academic scheduling platform that transforms
                university timetable management.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <a
                  href="#about"
                  className="min-h-[46px] px-6 rounded-xl border border-slate-400/40 bg-[#091229]/90 hover:bg-slate-800 text-slate-100 text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap"
                >
                  <span>Explore Platform</span>
                  <ChevronRight className="w-4 h-4 text-sky-300" />
                </a>

                <button
                  type="button"
                  onClick={() => onGetStarted('faculty')}
                  className="min-h-[46px] px-6 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-sm font-semibold shadow-lg shadow-blue-900/50 transition-all flex items-center gap-2 whitespace-nowrap"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Right Column: Dedicated 3D SSAI Emblem Stage */}
            <div className="lg:col-span-6 order-1 lg:order-2">
              <div className="relative w-full h-[270px] sm:h-[360px] lg:h-[520px]">
                <HeroSSAI3DScene />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1: ABOUT SSAI */}
      <section
        id="about"
        className="relative py-20 sm:py-24 border-t border-slate-800/70 bg-[#050a18]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <RevealBlock className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">
                About SSAI
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight text-balance">
                Academic timetabling engineered to adapt in real time.
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                Traditional campus spreadsheets fracture the moment a faculty
                member takes leave or a lab section shifts rooms. Timelytix
                unifies department schedules, domain-verified substitute scoring,
                and classroom capacity constraints into one coherent system built
                for higher education.
              </p>
            </div>

            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-4 pt-2 lg:pt-0">
              <div className="rounded-xl bg-[#091229] border border-slate-700/60 p-5 flex items-baseline justify-between gap-4">
                <div>
                  <div className="font-display text-2xl font-bold text-white tabular-nums">
                    0 Conflicts
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    Enforced faculty &amp; room slot checks
                  </div>
                </div>
                <span className="text-xs font-mono text-sky-400 shrink-0">
                  Verified
                </span>
              </div>

              <div className="rounded-xl bg-[#091229] border border-slate-700/60 p-5 flex items-baseline justify-between gap-4">
                <div>
                  <div className="font-display text-2xl font-bold text-white tabular-nums">
                    4-Factor AI
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    Domain, free slot, weekly load &amp; continuity
                  </div>
                </div>
                <span className="text-xs font-mono text-violet-400 shrink-0">
                  Scoring
                </span>
              </div>

              <div className="rounded-xl bg-[#091229] border border-slate-700/60 p-5 flex items-baseline justify-between gap-4">
                <div>
                  <div className="font-display text-2xl font-bold text-white tabular-nums">
                    3 Portals
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    Synchronized views for Admin, Faculty &amp; Students
                  </div>
                </div>
                <span className="text-xs font-mono text-sky-300 shrink-0">
                  Live Sync
                </span>
              </div>
            </div>
          </RevealBlock>
        </div>
      </section>

      {/* SECTION 2: FEATURES (Asymmetric Bento + 3D Hover Tilt) */}
      <section
        id="features"
        className="relative py-20 sm:py-24 border-t border-slate-800/70 bg-[#040814]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <RevealBlock className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-400">
              Platform Capabilities
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-4xl font-bold text-white tracking-tight text-balance">
              Built for precision scheduling across every department.
            </h2>
          </RevealBlock>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Feature 1 (Wide) */}
            <RevealBlock delayMs={40} className="lg:col-span-2">
              <TiltFeatureCard className="h-full rounded-2xl bg-gradient-to-br from-[#0b1530] via-[#091128] to-[#110c2a] border border-slate-700/70 hover:border-sky-400/50 p-7 shadow-xl">
                <div className="w-11 h-11 rounded-xl bg-blue-500/15 border border-blue-400/30 flex items-center justify-center text-sky-300">
                  <BrainCircuit className="w-5 h-5" />
                </div>
                <h3 className="mt-5 font-display text-xl font-semibold text-white">
                  AI Timetable Generation
                </h3>
                <p className="mt-2.5 text-sm text-slate-300 leading-relaxed max-w-2xl">
                  Construct balanced multi-section weekly schedules combining
                  core lectures, lab blocks, and electives while keeping
                  daily faculty teaching loads evenly distributed.
                </p>
              </TiltFeatureCard>
            </RevealBlock>

            {/* Feature 2 */}
            <RevealBlock delayMs={110}>
              <TiltFeatureCard className="h-full rounded-2xl bg-[#091128] border border-slate-700/70 hover:border-violet-400/50 p-7 shadow-xl">
                <div className="w-11 h-11 rounded-xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-300">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="mt-5 font-display text-xl font-semibold text-white">
                  Conflict Detection
                </h3>
                <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                  Continuously guards against overlapping instructor hours,
                  split lab sessions, and double-booked lecture halls before
                  changes reach students.
                </p>
              </TiltFeatureCard>
            </RevealBlock>

            {/* Feature 3 */}
            <RevealBlock delayMs={180}>
              <TiltFeatureCard className="h-full rounded-2xl bg-[#091128] border border-slate-700/70 hover:border-sky-400/50 p-7 shadow-xl">
                <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300">
                  <CalendarClock className="w-5 h-5" />
                </div>
                <h3 className="mt-5 font-display text-xl font-semibold text-white">
                  Automatic Rescheduling
                </h3>
                <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                  When a faculty member requests leave, SSAI ranks available
                  peers by subject expertise and weekly hours to propose an
                  instant conflict-free substitute.
                </p>
              </TiltFeatureCard>
            </RevealBlock>

            {/* Feature 4 (Wide) */}
            <RevealBlock delayMs={240} className="lg:col-span-2">
              <TiltFeatureCard className="h-full rounded-2xl bg-gradient-to-br from-[#091128] via-[#0b1330] to-[#130f2e] border border-slate-700/70 hover:border-violet-400/50 p-7 shadow-xl">
                <div className="w-11 h-11 rounded-xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-300">
                  <Users className="w-5 h-5" />
                </div>
                <h3 className="mt-5 font-display text-xl font-semibold text-white">
                  Faculty &amp; Classroom Management
                </h3>
                <p className="mt-2.5 text-sm text-slate-300 leading-relaxed max-w-2xl">
                  Manage department faculty rosters, subject specializations,
                  Google and access-key sign-in credentials, and batch-level
                  room allocations from a single Admin command console.
                </p>
              </TiltFeatureCard>
            </RevealBlock>
          </div>
        </div>
      </section>

      {/* SECTION 3: HOW IT WORKS (4 Animated Steps with 3D Connecting Lines) */}
      <section
        id="how-it-works"
        className="relative py-20 sm:py-24 border-t border-slate-800/70 bg-[#050a18] overflow-hidden"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <RevealBlock className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">
              How It Works
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-4xl font-bold text-white tracking-tight text-balance">
              Four synchronized stages from event to campus update.
            </h2>
          </RevealBlock>

          <div className="relative mt-14">
            {/* Desktop Horizontal 3D Glowing Connecting Line */}
            <div
              aria-hidden="true"
              className="hidden lg:block absolute top-10 left-[12%] right-[12%] h-[2px] bg-gradient-to-r from-sky-500 via-indigo-400 to-violet-500 opacity-70 shadow-[0_0_18px_rgba(96,165,250,0.85)]"
            />
            {/* Mobile Vertical Connecting Line */}
            <div
              aria-hidden="true"
              className="lg:hidden absolute top-10 bottom-10 left-8 w-[2px] bg-gradient-to-b from-sky-500 via-indigo-400 to-violet-500 opacity-60"
            />

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 relative z-10">
              {[
                {
                  step: '01',
                  title: 'Submit Schedule Event',
                  desc: 'Faculty submit a leave window or coordinator updates a batch slot directly in the portal.',
                  icon: Layers,
                },
                {
                  step: '02',
                  title: 'Scan Slot Graph',
                  desc: 'SSAI evaluates all affected periods, room assignments, and active class sections simultaneously.',
                  icon: Cpu,
                },
                {
                  step: '03',
                  title: 'Rank Best Substitutes',
                  desc: 'Candidate faculty are scored on subject domain, free periods, fatigue balance, and weekly quota.',
                  icon: Sparkles,
                },
                {
                  step: '04',
                  title: 'Publish Live Updates',
                  desc: 'Approved changes sync across Admin, Faculty, and Student timetable portals without manual edits.',
                  icon: CheckCircle2,
                },
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <RevealBlock key={item.step} delayMs={idx * 100}>
                    <div className="pl-16 lg:pl-0 relative">
                      {/* 3D Node */}
                      <div className="absolute left-2 lg:static lg:mb-6 w-12 h-12 lg:w-20 lg:h-20 rounded-2xl bg-gradient-to-br from-slate-200/20 via-blue-600/30 to-violet-600/35 border border-sky-300/40 shadow-[0_12px_32px_-6px_rgba(59,130,246,0.55)] flex items-center justify-center">
                        <Icon className="w-5 h-5 lg:w-7 lg:h-7 text-sky-200" />
                      </div>
                      <div className="text-xs font-mono font-semibold text-sky-400 tabular-nums">
                        STEP {item.step}
                      </div>
                      <h3 className="mt-1.5 font-display text-lg font-semibold text-white">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </RevealBlock>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: PLATFORM PREVIEW (Floating Timetable & AI Dashboard Mockup) */}
      <section
        id="preview"
        className="relative py-20 sm:py-24 border-t border-slate-800/70 bg-[#040814]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <RevealBlock className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-400">
                Platform Preview
              </p>
              <h2 className="mt-2 font-display text-2xl sm:text-4xl font-bold text-white tracking-tight text-balance">
                Interactive timetable clarity with live AI substitution context.
              </h2>
            </div>

            {/* Interactive Batch Switcher */}
            <div className="flex flex-wrap gap-2">
              {PREVIEW_BATCHES.map((batch) => (
                <button
                  key={batch.id}
                  type="button"
                  onClick={() => setActiveBatchId(batch.id)}
                  className={`min-h-[40px] px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    activeBatchId === batch.id
                      ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-md'
                      : 'bg-[#091229] text-slate-300 border border-slate-700/80 hover:border-sky-400/50 hover:text-white'
                  }`}
                >
                  {batch.label}
                </button>
              ))}
            </div>
          </RevealBlock>

          {/* Floating Metallic Frame */}
          <RevealBlock delayMs={100} className="mt-10">
            <div className="rounded-2xl p-[1px] bg-gradient-to-br from-slate-300/40 via-blue-500/45 to-violet-500/45 shadow-[0_32px_90px_-18px_rgba(37,99,235,0.4)]">
              <div className="rounded-2xl bg-[#070e22] p-5 sm:p-8">
                {/* Summary Strip inside Floating Mockup */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-6 border-b border-slate-800">
                  <div className="rounded-xl bg-[#0b1533] border border-slate-700/60 p-4">
                    <div className="text-xs text-slate-400">Active Section</div>
                    <div className="mt-1 font-display text-lg font-bold text-white">
                      {activePreview.id} · {activePreview.eventTitle}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0b1533] border border-slate-700/60 p-4">
                    <div className="text-xs text-slate-400">
                      Conflict Guard
                    </div>
                    <div className="mt-1 text-sm font-medium text-emerald-300">
                      {activePreview.conflictSummary}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0b1533] border border-violet-500/35 p-4">
                    <div className="text-xs text-violet-300">
                      Top AI Recommendation
                    </div>
                    <div className="mt-1 font-semibold text-sm text-white">
                      {activePreview.aiCandidate}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {activePreview.aiScore}
                    </div>
                  </div>
                </div>

                {/* Live Schedule Rows */}
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {activePreview.slots.map((slot) => (
                    <div
                      key={`${activePreview.id}-${slot.period}`}
                      className={`rounded-xl p-4 border transition-colors ${
                        slot.state === 'reassigned'
                          ? 'bg-violet-950/35 border-violet-400/50'
                          : slot.state === 'lab'
                            ? 'bg-blue-950/35 border-sky-400/40'
                            : 'bg-[#0b142d] border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-mono text-slate-400 tabular-nums">
                        <span className="text-sky-300 font-semibold">
                          {slot.period}
                        </span>
                        <span>{slot.time}</span>
                      </div>
                      <div className="mt-2.5 font-display text-base font-semibold text-white">
                        {slot.subject}
                      </div>
                      <div className="mt-1 text-xs text-slate-300">
                        {slot.faculty}
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                        <span>{slot.room}</span>
                        {slot.note ? (
                          <span className="text-violet-300 font-medium">
                            Adapted
                          </span>
                        ) : (
                          <span>On Track</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </RevealBlock>
        </div>
      </section>

      {/* SECTION 5: THREE LOGIN PORTALS (Admin, Faculty, Student) */}
      <section
        id="portals"
        className="relative py-20 sm:py-24 border-t border-slate-800/70 bg-[#050a18]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <RevealBlock className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">
              Access Portals
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-4xl font-bold text-white tracking-tight text-balance">
              Dedicated experiences for every campus role.
            </h2>
          </RevealBlock>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Admin Portal */}
            <RevealBlock delayMs={50}>
              <div className="h-full rounded-2xl bg-[#091229] border border-slate-700/70 hover:border-violet-400/60 p-7 flex flex-col justify-between transition-colors">
                <div>
                  <div className="w-12 h-12 rounded-xl bg-violet-500/15 border border-violet-400/35 flex items-center justify-center text-violet-300">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <h3 className="mt-5 font-display text-xl font-semibold text-white">
                    Admin Portal
                  </h3>
                  <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                    Encrypted HOD command center to issue faculty access keys,
                    approve leave requests, and orchestrate department-wide
                    timetables.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onGetStarted('admin')}
                  className="mt-7 min-h-[44px] w-full px-4 rounded-xl bg-slate-800 hover:bg-violet-600 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <span>Enter Admin Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </RevealBlock>

            {/* Faculty Portal */}
            <RevealBlock delayMs={120}>
              <div className="h-full rounded-2xl bg-gradient-to-b from-[#0d193d] to-[#091229] border border-sky-400/45 p-7 flex flex-col justify-between shadow-xl shadow-blue-950/50">
                <div>
                  <div className="w-12 h-12 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
                    <UserCheck className="w-6 h-6" />
                  </div>
                  <h3 className="mt-5 font-display text-xl font-semibold text-white">
                    Faculty Portal
                  </h3>
                  <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                    Sign in with Google or your department access key to manage
                    weekly classes, request leave, and review AI substitution
                    assignments.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onGetStarted('faculty')}
                  className="mt-7 min-h-[44px] w-full px-4 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-sm font-semibold transition-all flex items-center justify-center gap-2"
                >
                  <span>Enter Faculty Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </RevealBlock>

            {/* Student Portal */}
            <RevealBlock delayMs={190}>
              <div className="h-full rounded-2xl bg-[#091229] border border-slate-700/70 hover:border-sky-400/60 p-7 flex flex-col justify-between transition-colors">
                <div>
                  <div className="w-12 h-12 rounded-xl bg-blue-500/15 border border-blue-400/35 flex items-center justify-center text-sky-300">
                    <GraduationCap className="w-6 h-6" />
                  </div>
                  <h3 className="mt-5 font-display text-xl font-semibold text-white">
                    Student Portal
                  </h3>
                  <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                    Browse real-time section schedules across CSD-1, CSD-2, and
                    CSD-3 with instant visibility into substituted lectures and
                    labs.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenStudentPortal}
                  className="mt-7 min-h-[44px] w-full px-4 rounded-xl bg-slate-800 hover:bg-blue-600 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <span>Open Student Timetable</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </RevealBlock>
          </div>
        </div>
      </section>

      {/* SECTION 6: FINAL CTA */}
      <section className="relative py-20 sm:py-28 border-t border-slate-800/70 bg-[#040814] overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 mx-auto w-[680px] h-[260px] rounded-full bg-gradient-to-r from-blue-600/20 via-indigo-500/20 to-violet-600/20 blur-3xl"
        />
        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <RevealBlock>
            <h2 className="font-display text-3xl sm:text-5xl font-bold text-white tracking-tight text-balance">
              Build a Smarter Campus with SSAI.
            </h2>
            <p className="mt-4 text-sm sm:text-base text-slate-300 max-w-xl mx-auto leading-relaxed">
              Launch intelligent timetable management for your academic
              department with synchronized Admin, Faculty, and Student portals.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => onGetStarted('faculty')}
                className="min-h-[48px] px-7 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-sm font-semibold shadow-xl shadow-blue-950/60 transition-all flex items-center gap-2"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenStudentPortal}
                className="min-h-[48px] px-7 rounded-xl border border-slate-600/70 bg-[#091229] hover:border-sky-400/60 text-slate-100 text-sm font-medium transition-colors"
              >
                View Student Timetable
              </button>
            </div>
          </RevealBlock>
        </div>
      </section>

      {/* QUIET FOOTER */}
      <footer className="border-t border-slate-800/80 bg-[#03060f] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center gap-2.5">
            <div className="h-7 rounded-md bg-[#f8f8fb] px-1.5 py-0.5 overflow-hidden shrink-0">
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-12-31_at_1.16.38_PM_b9e42363.jpeg"
                alt="TimelyTix"
                className="h-full w-auto object-contain"
              />
            </div>
            <span>·</span>
            <span>SSAI – Smart Schedule AI</span>
          </div>
          <div>
            ANITS · Department of Computer Science &amp; Data Science (CSD)
          </div>
        </div>
      </footer>
    </div>
  );
}
