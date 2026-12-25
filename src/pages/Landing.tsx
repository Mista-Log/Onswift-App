import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Check, ChevronLeft, ChevronRight, Menu, Minus, Plus, X } from 'lucide-react';
import { DashboardPreview } from '@/components/landing/DashboardPreview';
import { AiOpsDemo } from '@/components/landing/AiOpsDemo';
import { SantaHat, Snowflakes } from '@/components/landing/Festive';
import { SnowLedge } from '@/components/landing/SnowLedge';

// ─── Types ───────────────────────────────────────────────────────────────────

interface FaqItem {
  question: string;
  answer: string;
}

interface Testimonial {
  quote: string;
  author: string;
  role: string;
  avatar: string;
}

// ─── Shared helpers ───────────────────────────────────────────────────────────

// Continuous (non-unobserving) in-view tracker — How It Works uses it to pause its auto-slide
// off screen (the element-level scroll reveal is set up in `Landing` below).
function useInViewToggle<T extends HTMLElement>(threshold = 0) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold, rootMargin: '-10% 0px -10% 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return [ref, inView] as const;
}

// ─── Navigation ───────────────────────────────────────────────────────────────

const Navigation = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [atTop, setAtTop] = useState(true);
  const [hidden, setHidden] = useState(false);
  const navigate = useNavigate();

  // Over the top of the lavender hero the nav sits clear. Past it, the nav turns into a
  // frosted pill so it stays readable over any section, and it tucks away while scrolling down
  // (so it never sits on top of what you're reading) and slides back the moment you scroll up.
  useEffect(() => {
    let lastY = window.scrollY;
    const update = () => {
      const y = window.scrollY;
      const hero = document.getElementById('top');
      const clearUntil = hero ? hero.offsetHeight * 0.4 : window.innerHeight * 0.5;
      const overHero = y < clearUntil;
      setAtTop(overHero);
      if (overHero) setHidden(false);
      else if (Math.abs(y - lastY) > 6) setHidden(y > lastY);
      lastY = y;
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const navLinks = [
    { label: 'Features', href: '#features' },
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'Pricing', href: '#pricing' },
    { label: 'Stories', href: '#testimonials' },
    { label: 'FAQ', href: '#faq' },
    { label: 'Blog', href: '/blog' },
  ];

  const ctaColor = 'bg-[#0e0b1f] text-white hover:bg-[#5b3fc4]';

  return (
    <header
      className={`fixed left-0 right-0 top-0 z-50 px-4 pt-4 transition-transform duration-300 ease-out md:px-8 lg:px-12 ${
        hidden && !isOpen ? '-translate-y-[120%]' : 'translate-y-0'
      }`}
    >
      <nav
        className={`mx-auto flex max-w-6xl items-center justify-between rounded-full border px-5 py-3 transition-all duration-300 ${
          atTop
            ? 'border-transparent bg-transparent shadow-none'
            : 'border-black/[0.06] bg-white/75 shadow-[0_8px_30px_rgba(59,31,143,0.10)] backdrop-blur-xl'
        }`}
      >
        <a href="#top" className="flex items-center gap-[9px]" aria-label="OnSwift home">
          <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#7159e8]">
            <img src="/landing/logo-mark.svg" alt="" width={17} height={17} />
            <SantaHat />
          </span>
          <span className="text-[21px] font-bold tracking-[-0.02em] text-[#0e0b1f]">OnSwift</span>
        </a>

        <div className="hidden items-center gap-7 md:flex">
          {navLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="inline-block py-3 text-sm font-medium text-[#3b3655] transition-colors duration-300 hover:text-[#0e0b1f]"
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="hidden items-center gap-[18px] md:flex">
          <Link to="/login" className="py-3 text-sm font-medium text-[#0e0b1f] transition-colors hover:text-[#5b3fc4]">
            Log in
          </Link>
          <button
            className={`min-h-[44px] rounded-full px-[22px] text-[15px] font-semibold transition-all duration-300 ${ctaColor}`}
            onClick={() => navigate('/get-started')}
            type="button"
          >
            Get Started
          </button>
        </div>

        {/* Phones: just the menu toggle; Get Started lives in the dropdown. */}
        <div className="flex items-center md:hidden">
          <button
            className="flex h-12 w-12 items-center justify-center text-[#0e0b1f]"
            onClick={() => setIsOpen((o) => !o)}
            aria-label="Toggle menu"
            type="button"
          >
            {isOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </nav>

      {isOpen && (
        <div
          className="mx-auto mt-2 max-w-6xl rounded-2xl p-5 md:hidden"
          style={{
            background: 'rgba(255,255,255,0.98)',
            border: '1px solid rgba(0,0,0,0.08)',
            backdropFilter: 'blur(20px)',
            boxShadow: '0 10px 40px rgba(0,0,0,0.12)',
          }}
        >
          <div className="flex flex-col gap-3">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="py-2 text-sm font-medium text-gray-600 transition-colors hover:text-black"
                onClick={() => setIsOpen(false)}
              >
                {link.label}
              </a>
            ))}
            <Link
              to="/login"
              className="py-2 text-sm font-medium text-gray-600 transition-colors hover:text-black"
              onClick={() => setIsOpen(false)}
            >
              Log in
            </Link>
            <button
              className="mt-2 rounded-full bg-[#0e0b1f] py-2.5 text-sm font-semibold text-white"
              onClick={() => { navigate('/get-started'); setIsOpen(false); }}
              type="button"
            >
              Get Started
            </button>
          </div>
        </div>
      )}
    </header>
  );
};

// ─── Hero ─────────────────────────────────────────────────────────────────────

// Decorative "teammate" cursor floating over the dashboard. Wide screens only, so it never clips.
const CursorTag = ({ name, color, icon, className }: { name: string; color: string; icon: string; className: string }) => (
  <div aria-hidden="true" className={`pointer-events-none absolute z-20 hidden flex-col items-start xl:flex ${className}`}>
    <img src={icon} alt="" width={18} height={18} />
    <span
      className="rounded-[8px] rounded-bl-[2px] px-[9px] py-1 text-xs font-semibold text-white"
      style={{ background: color }}
    >
      {name}
    </span>
  </div>
);

const HeroSection = () => {
  const navigate = useNavigate();

  return (
    <section
      id="top"
      data-hide-floating-cta
      className="relative flex flex-col items-center overflow-hidden bg-[#f3eeff] pt-32 text-center md:pt-44"
    >
      {/* Lavender hills rising behind the dashboard */}
      <img
        src="/landing/hero-hills.svg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom"
      />

      <div className="relative z-10 mx-auto flex max-w-[920px] flex-col items-center px-6">
        <div className="reveal-item" data-reveal-item data-reveal-delay="0">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#e3dcff] bg-white/75 py-1.5 pl-1.5 pr-3.5">
            <span className="rounded-full bg-[#7159e8] px-[9px] py-[3px] text-[11px] font-bold text-white">NEW</span>
            <span className="text-[13px] font-medium text-[#0e0b1f]">The AI operating system for agencies</span>
          </span>
        </div>

        <h1
          className="reveal-item mt-8 text-[2.75rem] font-medium leading-[1.04] tracking-[-0.04em] text-[#0e0b1f] sm:text-6xl lg:text-[78px]"
          data-reveal-item
          data-reveal-delay="150"
        >
          Run Your Agency{' '}
          <span className="font-tinos italic tracking-[-0.002em] text-[#5b41de]">Without the Chaos.</span>
        </h1>

        <p
          className="reveal-item mt-7 max-w-[600px] text-base leading-[1.65] text-[#4f4970] md:mt-8 md:text-[19px]"
          data-reveal-item
          data-reveal-delay="600"
        >
          Onboard clients, plan projects, manage your team, and deliver on time in one place, with an
          AI ops manager that keeps the work moving.
        </p>

        <div
          className="reveal-item hero-cta-split mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center"
          data-reveal-item
          data-reveal-delay="900"
        >
          <button
            className="group inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#6a50e6] px-[22px] text-[15px] font-semibold text-white shadow-[0_10px_30px_-8px_rgba(106,80,230,0.55)] transition-all hover:bg-[#5b41de]"
            onClick={() => navigate('/get-started')}
            type="button"
          >
            Start Free
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </button>

          <a
            href="#how-it-works"
            className="inline-flex min-h-[48px] items-center rounded-full border border-[#e3dcff] bg-white/75 px-[22px] text-[15px] font-semibold text-[#0e0b1f] transition-colors hover:bg-white"
          >
            See How It Works
          </a>
        </div>

       
      </div>

      {/* Clickable dashboard demo in a glass frame that runs into the next section */}
      <div
        className="reveal-item relative z-10 mx-auto mt-20 w-full max-w-[1108px] px-6 md:mt-24"
        data-reveal-item
        data-reveal-delay="1300"
      >
        <div className="relative">
          <SnowLedge />
          <div className="rounded-t-[24px] border border-b-0 border-white bg-white/50 px-2 pt-2">
            <div className="overflow-hidden rounded-t-2xl bg-white">
              <DashboardPreview />
            </div>
          </div>
          <CursorTag name="Ngozi" color="#7c66f0" icon="/landing/cursor-ngozi.svg" className="left-[-3.2%] top-[19%]" />
          <CursorTag name="Hassan" color="#0fa584" icon="/landing/cursor-hassan.svg" className="left-[97.2%] top-[9.6%]" />
          <CursorTag name="Daniel" color="#6a50e6" icon="/landing/cursor-daniel.svg" className="left-[46.2%] top-[40%]" />
        </div>
      </div>
    </section>
  );
};

// ─── Trusted By ───────────────────────────────────────────────────────────────

// Each wordmark keeps its own weight and letter-spacing, as in the design.
const TRUSTED_BRANDS = [
  { name: 'OVERBOOKED', className: 'font-bold tracking-[0.05em]' },
  { name: 'MATHETES', className: 'font-bold tracking-[0.14em]' },
  { name: 'Kaicension', className: 'font-semibold' },
  { name: 'AGENCYE', className: 'font-medium tracking-[0.08em]' },
];

const TrustedBySection = () => (
  <section className="border-b border-[#f0edfa] bg-white py-10" data-reveal>
    <div className="mx-auto flex max-w-[1104px] flex-col items-center gap-6 px-6 md:flex-row md:justify-between">
      <p className="max-w-[180px] text-center text-sm leading-[1.4] text-[#6b6585] md:text-left">
        Trusted by agencies that refuse to run on chaos
      </p>
      <div className="flex flex-wrap items-center justify-center gap-x-11 gap-y-4">
        {TRUSTED_BRANDS.map((brand) => (
          <span
            key={brand.name}
            data-reveal-item
            className={`whitespace-nowrap text-[19px] text-[#8a84a3] transition-colors hover:text-[#0e0b1f] ${brand.className}`}
          >
            {brand.name}
          </span>
        ))}
      </div>
    </div>
  </section>
);

// ─── Problem Section ──────────────────────────────────────────────────────────

type TuesdayMode = 'without' | 'with';

interface TuesdayCard {
  title: string;
  time?: string;
  text: string;
  icon: 'avatar' | 'alert';
}

// Where each card sits on the desktop stage (from the Figma frame, 900×440). Stacked on smaller screens.
const TUESDAY_SLOTS = [
  'lg:left-[5.9%] lg:top-[16.8%] lg:w-[300px] lg:-rotate-[4deg]',
  'lg:left-[61.6%] lg:top-[16.6%] lg:w-[290px] lg:rotate-[3deg]',
  'lg:left-[29.9%] lg:top-[40.7%] lg:w-[320px] lg:-rotate-1',
  'lg:left-[3.5%] lg:top-[66.1%] lg:w-[300px] lg:rotate-[2.5deg]',
  'lg:left-[62.7%] lg:top-[64.8%] lg:w-[300px] lg:-rotate-[3deg]',
];

// Without: five interruptions scattered across the stage.
const TUESDAY_WITHOUT: TuesdayCard[] = [
  { title: 'Vivian (client)', time: '11:42 PM', text: 'Hi, any update on the homepage??', icon: 'avatar' },
  { title: 'Hassan', time: '7:58 AM', text: 'Where’s the brief for Vivian’s site?', icon: 'avatar' },
  { title: 'Bukky', time: '8:14 AM', text: 'Wait, I thought Ngozi was doing the posts?', icon: 'avatar' },
  { title: 'Payment reminder', text: 'Kaicension invoice is 9 days late', icon: 'alert' },
  { title: 'Ngozi', time: '8:31 AM', text: 'Which folder is the brand guide in?', icon: 'avatar' },
];

// With: the same five moments, already handled, as one calm checklist.
const TUESDAY_WITH: { text: string; auto?: boolean }[] = [
  { text: 'Vivian checks progress in her portal herself' },
  { text: 'The brief is attached to Hassan’s task' },
  { text: 'Bukky owns the posts, due Thursday' },
  { text: 'Invoice reminder went out automatically', auto: true },
  { text: 'Brand guide lives in Docs & Files' },
];

const TUESDAY_CAPTION: Record<TuesdayMode, string> = {
  without: 'Sound familiar? This is what running an agency from your head looks like.',
  with: 'Same Tuesday, zero chasing. The work keeps moving and your phone stays quiet.',
};

const TuesdayCardIcon = ({ icon }: { icon: TuesdayCard['icon'] }) =>
  icon === 'avatar' ? (
    <img src="/landing/avatar-placeholder.svg" alt="" width={38} height={38} className="shrink-0" />
  ) : (
    <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-[#fdecec] text-base font-extrabold text-[#c2262d]">
      !
    </span>
  );

const ProblemSection = () => {
  const [mode, setMode] = useState<TuesdayMode>('without');

  return (
    <section className="bg-[#fbfaff] px-6 pb-10 pt-20 lg:pt-[110px]" data-reveal>
      <div className="mx-auto flex max-w-[900px] flex-col items-center text-center">
        <h2 className="max-w-[820px] text-[2.25rem] font-medium leading-[1.04] tracking-[-0.04em] text-[#0e0b1f] md:text-[52px]">
          You didn’t start an agency to become a{' '}
          <span className="font-tinos italic tracking-[-0.003em] text-[#5b41de]">full-time project manager.</span>
        </h2>
        <p className="mt-[18px] max-w-[560px] text-base leading-[1.55] text-[#5e5878] md:text-lg">
          But somehow your phone became the project tool. Here’s a normal Tuesday, with and without OnSwift.
        </p>

        <div
          role="group"
          aria-label="Compare a Tuesday with and without OnSwift"
          className="mt-[30px] flex gap-1 rounded-full border border-[#e6e1f7] bg-white p-[5px] shadow-[0_8px_20px_-12px_rgba(14,11,31,0.12)]"
        >
          {(['without', 'with'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={`min-h-[39px] rounded-full px-5 text-sm font-semibold transition-colors ${
                mode === m ? 'bg-[#0e0b1f] text-white' : 'text-[#5e5878] hover:text-[#0e0b1f]'
              }`}
            >
              {m === 'without' ? 'Without OnSwift' : 'With OnSwift'}
            </button>
          ))}
        </div>

        <div
          className={`relative mt-7 w-full overflow-hidden rounded-[32px] border p-5 lg:h-[440px] ${
            mode === 'with' ? 'flex items-center justify-center border-[#d9f3ea] lg:p-10' : 'border-[#ece8fb] lg:p-0'
          }`}
          style={{
            backgroundImage:
              mode === 'with'
                ? 'linear-gradient(160deg, #eefaf5 14%, #e7f6f0 86%)'
                : 'linear-gradient(160deg, #f4f1fb 14%, #ece8f6 86%)',
          }}
        >
          {mode === 'without' ? (
            <div key="without" className="flex flex-col items-center gap-3 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500 lg:block">
              <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-[#0e0b1f] px-4 py-2 lg:absolute lg:left-1/2 lg:top-[21px] lg:mb-0 lg:-translate-x-1/2">
                <span className="rounded-full bg-[#e5484d] px-2 py-px text-xs font-semibold text-white">47</span>
                <span className="whitespace-nowrap text-[13px] font-semibold text-white">unread messages before 9 AM</span>
              </div>
              {TUESDAY_WITHOUT.map((card, i) => (
                <div
                  key={card.title}
                  className={`flex w-full max-w-[340px] items-start gap-3 rounded-[18px] bg-white p-3.5 text-left shadow-[0_18px_36px_-18px_rgba(14,11,31,0.3)] lg:absolute lg:max-w-none ${TUESDAY_SLOTS[i]}`}
                >
                  <TuesdayCardIcon icon={card.icon} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-[#0e0b1f]">{card.title}</p>
                      {card.time && <p className="shrink-0 text-[11px] text-[#9a94b3]">{card.time}</p>}
                    </div>
                    <p className="mt-[3px] text-sm text-[#3b3655]">{card.text}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div
              key="with"
              className="w-full max-w-[680px] rounded-[20px] bg-white px-5 pb-2 pt-5 text-left shadow-[0_18px_40px_-20px_rgba(10,110,88,0.35)] motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-500 sm:px-8"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#f0eef6] pb-4">
                <div>
                  <p className="text-sm text-[#8a84a3]">Tuesday · 9:00 AM</p>
                  <p className="text-xl font-bold tracking-[-0.01em] text-[#0e0b1f]">Everything is moving</p>
                </div>
                <span className="rounded-full bg-[#e8fbf5] px-3.5 py-1.5 text-sm font-semibold text-[#0a6e58]">
                  0 messages to answer
                </span>
              </div>
              <ul>
                {TUESDAY_WITH.map((row) => (
                  <li key={row.text} className="flex items-center gap-3.5 border-b border-[#f0eef6] py-3 last:border-b-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1fc79b] text-white">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                    <span className="min-w-0 flex-1 text-[15px] text-[#0e0b1f]">{row.text}</span>
                    {row.auto ? (
                      <span className="shrink-0 text-sm text-[#8a84a3]">Auto</span>
                    ) : (
                      <img src="/landing/avatar-placeholder.svg" alt="" width={32} height={32} className="shrink-0" />
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <p className="mt-[22px] text-base text-[#5e5878]" aria-live="polite">
          {TUESDAY_CAPTION[mode]}
        </p>
      </div>
    </section>
  );
};


// ─── Features Bento ───────────────────────────────────────────────────────────

// Shared card shell: a tinted "stage" holding a small product mock, then the title and copy.
// The mocks are illustrations, so they're hidden from screen readers; the title and copy carry the meaning.
const BentoCard = ({
  title,
  description,
  stageClassName,
  className = '',
  children,
}: {
  title: string;
  description: string;
  stageClassName: string;
  className?: string;
  children: React.ReactNode;
}) => (
  <div className={`flex flex-col rounded-[28px] border border-[#eeeaf8] bg-white p-2.5 ${className}`} data-reveal-item>
    <div aria-hidden="true" className={`flex flex-col overflow-hidden rounded-[20px] px-[22px] py-[22px] lg:pb-0 ${stageClassName}`}>
      {children}
    </div>
    <div className="px-[18px] pb-4 pt-[22px] text-left">
      <h3 className="text-lg font-semibold tracking-[-0.01em] text-[#0e0b1f]">{title}</h3>
      <p className="mt-1.5 text-sm leading-[1.55] text-[#6b6585]">{description}</p>
    </div>
  </div>
);

const StatusChip = ({ tone, children }: { tone: 'good' | 'warn' | 'idle'; children: React.ReactNode }) => {
  const cls = { good: 'bg-[#e8fbf5] text-[#0a6e58]', warn: 'bg-[#f1ecff] text-[#4b33c9]', idle: 'bg-[#f3f1f8] text-[#5e5878]' }[tone];
  return <span className={`inline-block whitespace-nowrap rounded-md px-2 py-[3px] text-[11px] font-semibold ${cls}`}>{children}</span>;
};

const BENTO_TEAM = [
  { name: 'Ngozi Ekejiaku', role: 'Operations Manager', available: true },
  { name: 'Hassan Ibrahim', role: 'Graphic Designer', available: true },
  { name: 'Bukky Caleb', role: 'Social Media Manager', available: false },
];

const BENTO_PROJECTS = [
  { project: 'Overbooked Project', item: 'Brand book', tone: 'good' as const, status: 'Perfect' },
  { project: 'Vivian’s Project', item: 'Website copy', tone: 'warn' as const, status: 'Needs Improvement' },
  { project: 'Funnel Project', item: 'Lead magnet', tone: 'idle' as const, status: 'Not Started' },
];

const FeaturesSection = () => (
  <section id="features" className="bg-[#fbfaff] px-6 pb-20 pt-10 lg:pb-[110px]" data-reveal>
    <div className="mx-auto max-w-[1104px]">
      <div className="mx-auto flex max-w-[900px] flex-col items-center gap-3 text-center">
        <p className="text-[13px] font-semibold tracking-[0.08em] text-[#5b41de]">FEATURES</p>
        <h2 className="text-[2.25rem] font-medium leading-[1.04] tracking-[-0.04em] text-[#0e0b1f] md:text-[54px]">
          Know what’s happening,{' '}
          <span className="font-tinos italic tracking-[-0.003em] text-[#5b41de]">without asking anyone.</span>
        </h2>
        <p className="max-w-[520px] text-base leading-[1.55] text-[#5e5878] md:text-[17px]">
          Built around how agencies actually work, from the first client call to the final sign-off.
        </p>
      </div>

      <div className="mt-[52px] grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Row 1 */}
        <BentoCard
          title="AI Ops Manager"
          description="Turns any project into tasks, assigns them to the right people, and follows up for you."
          stageClassName="gap-2.5 bg-gradient-to-b from-[#e7e1ff] to-[#f7f5ff] to-85% lg:h-[250px]"
        >
          {[
            { icon: '/landing/icon-plus.svg', label: 'Create Project', active: false },
            { icon: '/landing/icon-sparkle.svg', label: 'Convert this project into a task', active: true },
            { icon: '/landing/icon-user-plus.svg', label: 'Assign to Social Media Manager', active: false },
          ].map((a) => (
            <div
              key={a.label}
              className={`flex items-center gap-3 rounded-[14px] bg-white px-4 py-3.5 ${
                a.active ? 'border border-[#d8cfff] shadow-[0_10px_24px_-12px_rgba(106,80,230,0.5)]' : ''
              }`}
            >
              <img src={a.icon} alt="" width={18} height={18} className="shrink-0" />
              <span className={`truncate text-sm ${a.active ? 'text-[#0e0b1f]' : 'text-[#3b3655]'}`}>{a.label}</span>
            </div>
          ))}
        </BentoCard>

        <BentoCard
          title="Know Your Team"
          description="See who’s available, who’s busy, and who’s carrying the agency this month."
          stageClassName="bg-gradient-to-b from-[#e9e4ff] to-[#f7f5ff] to-85% lg:h-[250px]"
        >
          <div className="rounded-2xl bg-white px-4 pb-2 pt-4 shadow-[0_12px_28px_-16px_rgba(60,40,160,0.35)]">
            <div className="flex items-center justify-between pb-2">
              <span className="text-[13px] font-semibold text-[#0e0b1f]">Team</span>
              <StatusChip tone="good">● 2 available</StatusChip>
            </div>
            {BENTO_TEAM.map((m) => (
              <div key={m.name} className="flex items-center gap-2.5 py-2">
                <img src="/landing/avatar-placeholder.svg" alt="" width={32} height={32} className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-[#0e0b1f]">{m.name}</p>
                  <p className="truncate text-xs text-[#8a84a3]">{m.role}</p>
                </div>
                <span className={`text-xs font-semibold ${m.available ? 'text-[#0a6e58]' : 'text-[#8a84a3]'}`}>
                  {m.available ? 'Available' : 'Offline'}
                </span>
              </div>
            ))}
          </div>
        </BentoCard>

        <BentoCard
          title="Daily Task Alerts"
          description="Every morning, everyone knows exactly what needs attention. Nothing slips."
          stageClassName="bg-gradient-to-b from-[#d4f6ec] to-[#f3fcf9] to-85% lg:h-[250px]"
          className="md:col-span-2 lg:col-span-1"
        >
          <div className="rounded-2xl bg-white px-4 pb-2 pt-4 shadow-[0_12px_28px_-16px_rgba(10,110,88,0.35)]">
            <div className="flex items-start justify-between pb-3">
              <span className="text-[13px] font-semibold text-[#0e0b1f]">Today’s focus</span>
              <span className="text-xs text-[#8a84a3]">8:00 AM</span>
            </div>
            <div className="flex gap-1.5 pb-3.5">
              {['M', 'T', 'W', 'T', 'F'].map((d, i) => (
                <span
                  key={i}
                  className={`flex-1 rounded-lg py-1.5 text-center text-xs font-semibold ${
                    i === 2 ? 'bg-[#0e0b1f] text-white' : 'bg-[#f6f4fc] text-[#8a84a3]'
                  }`}
                >
                  {d}
                </span>
              ))}
            </div>
            <div className="flex justify-between gap-2 border-t border-[#f3f1f8] py-2 text-[13px]">
              <span className="truncate text-[#0e0b1f]">Send homepage draft</span>
              <span className="text-[#8a84a3]">Hassan</span>
            </div>
            <div className="flex justify-between gap-2 border-t border-[#f3f1f8] py-2 text-[13px] text-[#b4234a]">
              <span className="truncate font-semibold">Vivian’s review due</span>
              <span>Today</span>
            </div>
          </div>
        </BentoCard>

        {/* Row 2 */}
        <BentoCard
          title="Project Health, at a Glance"
          description="Know which projects are perfect, which need work, and which haven’t started, then get a report in one line."
          stageClassName="gap-2.5 bg-[#f7f6fb] lg:h-[270px]"
          className="md:col-span-2"
        >
          <div className="flex items-center justify-between">
            <div className="flex gap-1.5 text-xs text-[#5e5878]">
              <span className="rounded-lg border border-[#e6e1f7] bg-white px-2.5 py-[5px]">List</span>
              <span className="px-2.5 py-[5px]">Board</span>
              <span className="px-2.5 py-[5px]">Timeline</span>
            </div>
            <img src="/landing/avatar-stack.svg" alt="" width={58} height={24} />
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {BENTO_PROJECTS.map((p) => (
              <div key={p.project} className="flex flex-col items-start gap-1.5 rounded-[14px] bg-white p-3.5">
                <span className="text-xs text-[#8a84a3]">{p.project}</span>
                <span className="text-[15px] font-semibold text-[#0e0b1f]">{p.item}</span>
                <StatusChip tone={p.tone}>{p.status}</StatusChip>
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 rounded-full border border-[#e6e1f7] bg-white py-[7px] pl-5 pr-[7px] shadow-[0_14px_30px_-14px_rgba(60,40,160,0.35)]">
            <span className="truncate text-[15px] text-[#3b3655]">Generate my weekly agency report</span>
            <span className="shrink-0 rounded-full bg-[#6a50e6] px-[18px] py-[9px] text-[13px] font-semibold text-white">Enter</span>
          </div>
        </BentoCard>

        <BentoCard
          title="Client Portals"
          description="Each client gets a premium space for updates, files, and approvals."
          stageClassName="gap-3 bg-[#f7f6fb] lg:h-[270px]"
          className="md:col-span-2 lg:col-span-1"
        >
          <div className="flex items-end gap-2.5">
            <img src="/landing/avatar-placeholder.svg" alt="" width={28} height={28} className="shrink-0" />
            <div className="max-w-[214px] rounded-[14px] rounded-bl-[4px] bg-white px-3 py-2.5 text-left">
              <p className="text-[13px] text-[#0e0b1f]">Love the homepage. Can we see mobile?</p>
              <p className="mt-1 text-[11px] text-[#8a84a3]">Vivian · Client</p>
            </div>
          </div>
          <div className="flex items-end justify-end gap-2.5">
            <p className="rounded-[14px] rounded-br-[4px] bg-[#6a50e6] px-3 py-2.5 text-[13px] text-white">
              Uploading mobile screens now.
            </p>
            <img src="/landing/avatar-placeholder.svg" alt="" width={28} height={28} className="shrink-0" />
          </div>
          <div className="flex justify-between gap-2 rounded-xl border border-dashed border-[#cfc5fa] bg-white px-3 py-2.5 text-[13px]">
            <span className="truncate text-[#5e5878]">Homepage v3.fig</span>
            <span className="font-semibold text-[#0a6e58]">Shared</span>
          </div>
        </BentoCard>
      </div>
    </div>
  </section>
);

// ─── AI Ops Manager ───────────────────────────────────────────────────────────

const AiOpsSection = () => (
  <section className="bg-[#f3eeff] px-6 py-20 lg:py-[120px]" data-reveal>
    <div className="mx-auto max-w-[1104px]">
      <div className="mx-auto flex max-w-[780px] flex-col items-center gap-5 text-center">
        <p className="rounded-full border border-[#e2d9ff] bg-white px-4 py-[7px] text-xs font-semibold tracking-[0.08em] text-[#5b41de]">
          MEET YOUR AI OPS MANAGER
        </p>
        <h2 className="text-[2.25rem] font-medium leading-[1.04] tracking-[-0.04em] text-[#0e0b1f] md:text-[56px]">
          Describe the project.{' '}
          <span className="font-tinos italic tracking-[-0.003em] text-[#5b41de]">OnSwift plans it for you.</span>
        </h2>
      </div>

      <div className="mt-[60px] grid grid-cols-1 gap-3 rounded-[30px] border border-white bg-white/60 p-3 shadow-[0_30px_60px_-30px_rgba(91,65,222,0.35)] lg:grid-cols-[1.1fr_1fr]">
        <AiOpsDemo />
      </div>
    </div>
  </section>
);

// ─── All Features ─────────────────────────────────────────────────────────────

const ALL_FEATURES = [
  { icon: 'project', title: 'Project Manager', text: 'Boards, timelines, and calendars for every client project.' },
  { icon: 'task', title: 'Task Manager', text: 'Clear owners and due dates on every task.' },
  { icon: 'ai', title: 'AI Ops Manager', text: 'Plans, assigns, and follows up for you.', ai: true },
  { icon: 'portal', title: 'Client Portal', text: 'A branded space for each client’s progress and files.' },
  { icon: 'chat', title: 'Chat & Messaging', text: 'Team and client conversations, tied to the work.' },
  { icon: 'deadline', title: 'Deadline Tracker', text: 'Early warnings before anything goes overdue.' },
  { icon: 'docs', title: 'Docs & Spreadsheets', text: 'SOPs, briefs, and sheets next to the work.' },
  { icon: 'forms', title: 'Forms', text: 'Collect briefs and onboarding info automatically.' },
  { icon: 'insights', title: 'Team Insights', text: 'See who’s delivering and where work is stuck.' },
];

const AllFeaturesSection = () => (
  <section className="bg-white px-6 py-20 lg:py-[120px]" data-reveal>
    <div className="mx-auto max-w-[1104px]">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-3">
          <p className="text-[13px] font-semibold tracking-[0.08em] text-[#5b41de]">ALL FEATURES</p>
          <h2 className="max-w-[600px] text-[2.25rem] font-medium leading-[1.04] tracking-[-0.04em] text-[#0e0b1f] md:text-[54px]">
            Every tool your agency needs.{' '}
            <span className="font-tinos italic tracking-[-0.003em] text-[#5b41de]">One place.</span>
          </h2>
        </div>
        <p className="max-w-[420px] text-base leading-[1.6] text-[#5e5878] md:text-[17px]">
          Stop paying for five apps that don’t talk to each other. Everything below lives in one workspace.
        </p>
      </div>

      <ul className="mt-12 grid grid-cols-1 border-l border-t border-[#ece8f6] sm:grid-cols-2 lg:grid-cols-3">
        {ALL_FEATURES.map((f, i) => (
          <li
            key={f.title}
            className={`flex flex-col border-b border-r border-[#ece8f6] px-[30px] py-[34px] lg:min-h-[192px] ${f.ai ? 'bg-[#faf8ff]' : ''}`}
          >
            <div className="flex items-center justify-between">
              <img src={`/landing/feat-${f.icon}.svg`} alt="" width={24} height={24} />
              {f.ai ? (
                <span className="rounded-full bg-[#efebff] px-2 py-0.5 text-[11px] font-bold text-[#6a50e6]">AI</span>
              ) : (
                <span className="text-xs text-[#b4aecb]" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              )}
            </div>
            <h3 className="mt-7 text-[17px] font-semibold text-[#0e0b1f]">{f.title}</h3>
            <p className="mt-1.5 text-sm leading-[1.55] text-[#6b6585]">{f.text}</p>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

// ─── Cancel Five Subscriptions ────────────────────────────────────────────────

// Tool cards in the stack visual. `box` positions each tilted card on the 524×380 stage from sm up.
const STACK_TOOLS = [
  { icon: 'project', name: 'Project tool', note: 'Nobody updates it', tint: 'bg-[#efebff]', tilt: 'rotate-3', box: 'sm:left-[22px] sm:top-[39px] sm:h-[61px] sm:w-[202px]' },
  { icon: 'chat', name: 'Team chat', note: '47 unread', alert: true, tint: 'bg-[#e8fbf5]', tilt: '-rotate-2', box: 'sm:left-[39px] sm:top-[94px] sm:h-[58px] sm:w-[202px]' },
  { icon: 'folders', name: 'Cloud folders', note: 'Where’s that file?', tint: 'bg-[#eef1f8]', tilt: 'rotate-[1.5deg]', box: 'sm:left-[24px] sm:top-[163px] sm:h-[56px] sm:w-[201px]' },
  { icon: 'forms', name: 'Form builder', note: 'Another login', tint: 'bg-[#efebff]', tilt: '-rotate-3', box: 'sm:left-[35px] sm:top-[215px] sm:h-[61px] sm:w-[202px]' },
  { icon: 'docs', name: 'Docs app', note: 'Out of date', tint: 'bg-[#e8fbf5]', tilt: 'rotate-2', box: 'sm:left-[23px] sm:top-[287px] sm:h-[58px] sm:w-[202px]' },
];

const STACK_INCLUDED = ['Projects', 'Team & client chat', 'Files', 'Client forms', 'Docs & SOPs'];

const CancelSubscriptionsSection = () => (
  <section className="bg-[#fbfaff] px-6 py-20 lg:py-[120px]" data-reveal>
    <div className="mx-auto flex max-w-[1104px] flex-col items-center gap-14 lg:flex-row">
      <div className="flex w-full min-w-0 flex-1 flex-col items-start">
        <p className="text-[13px] font-semibold tracking-[0.08em] text-[#5b41de]">STOP PAYING FOR FIVE APPS</p>
        <h2 className="mt-3 max-w-[520px] text-[2.25rem] font-medium leading-[1.04] tracking-[-0.04em] text-[#0e0b1f] md:text-[54px]">
          Cancel five subscriptions.{' '}
          <span className="font-tinos italic tracking-[-0.003em] text-[#5b41de]">Keep one.</span>
        </h2>
        <p className="mt-[18px] max-w-[450px] text-base leading-[1.6] text-[#5e5878] md:text-[17px]">
          Projects in one app. Chats on WhatsApp. Files in Drive. Client forms somewhere else. Your team loses hours every week just looking for things.
        </p>
        <p className="mt-3 max-w-[450px] text-base font-medium leading-[1.6] text-[#0e0b1f] md:text-[17px]">
          OnSwift puts all of it in one place, so nobody asks “where is that file?” again.
        </p>
        <Link
          to="/get-started"
          className="mt-[30px] inline-flex items-center gap-2 rounded-full bg-[#0e0b1f] px-[22px] py-[14px] text-[15px] font-semibold text-white transition-colors hover:bg-[#5b3fc4]"
        >
          Start Free <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div
        className="relative flex w-full max-w-[524px] shrink-0 flex-col items-center gap-3 overflow-hidden rounded-[32px] border border-[#ece8fb] p-6 sm:block sm:h-[380px] sm:w-[524px] sm:p-0"
        style={{ background: 'radial-gradient(328px 158px at 0 50%, #e3dcff, rgba(227,220,255,0)), #f6f4fc' }}
        aria-hidden="true"
      >
        {STACK_TOOLS.map((t) => (
          <div key={t.name} className={`flex items-center justify-center sm:absolute ${t.box}`}>
            <div className={`flex w-[200px] items-center gap-2.5 rounded-[14px] bg-white px-3 py-2.5 shadow-[0_10px_22px_-14px_rgba(14,11,31,0.35)] ${t.tilt}`}>
              <span className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px] ${t.tint}`}>
                <img src={`/landing/stack-${t.icon}.svg`} alt="" width={16} height={16} />
              </span>
              <span className="flex flex-col gap-0.5 whitespace-nowrap">
                <span className="text-[13px] font-semibold text-[#0e0b1f]">{t.name}</span>
                <span className={`text-[11px] ${t.alert ? 'font-semibold text-[#c2262d]' : 'text-[#9a94b3]'}`}>{t.note}</span>
              </span>
            </div>
          </div>
        ))}

        <img
          src="/landing/stack-flow-lines.svg"
          alt=""
          width={80}
          height={290}
          className="absolute left-[231px] top-[44px] hidden sm:block"
        />
        <img
          src="/landing/stack-flow-dots.svg"
          alt=""
          width={80}
          height={290}
          className="absolute left-[231px] top-[44px] hidden sm:block"
        />

        <div className="mt-3 w-[196px] rounded-[20px] bg-white px-4 pb-2.5 pt-4 shadow-[0_30px_60px_-28px_rgba(60,40,160,0.55)] sm:absolute sm:left-[309px] sm:top-[77px] sm:mt-0">
          <div className="flex items-center gap-2.5 border-b border-[#f3f1f8] pb-3">
            <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] bg-[#6a50e6]">
              <img src="/landing/logo-mark-20.svg" alt="" width={20} height={20} />
            </span>
            <span className="flex flex-col whitespace-nowrap">
              <span className="text-[15px] font-bold text-[#0e0b1f]">OnSwift</span>
              <span className="text-[11px] text-[#8a84a3]">1 login · from $0/month</span>
            </span>
          </div>
          {STACK_INCLUDED.map((item) => (
            <div key={item} className="flex items-center justify-between px-1 py-[7px] text-[13px]">
              <span className="text-[#0e0b1f]">{item}</span>
              <Check className="h-3.5 w-3.5 text-[#18c9a3]" strokeWidth={3.5} />
            </div>
          ))}
        </div>
      </div>
    </div>
  </section>
);

// ─── How It Works ─────────────────────────────────────────────────────────────

const HOW_STEPS = [
  { title: 'Onboard the client', text: 'A branded portal, welcome form, and kickoff call, set up for you.' },
  { title: 'Let AI plan the work', text: 'Tasks, owners, and timelines, created and assigned in seconds.' },
  { title: 'Keep the team on track', text: 'Daily check-ins and automatic reminders, so you never chase anyone.' },
  { title: 'Deliver and get approval', text: 'Track progress live and collect client sign-off in one place.' },
];
const HOW_STEP_MS = 6000;

const SceneCheck = ({ done }: { done: boolean }) =>
  done ? (
    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#18c9a3]">
      <Check className="h-3 w-3 text-white" strokeWidth={3.5} />
    </span>
  ) : (
    <img src="/landing/how-circle.svg" alt="" width={20} height={20} className="shrink-0" />
  );

const SceneRows = ({ rows }: { rows: { label: string; done: boolean; meta?: string }[] }) => (
  <div className="mt-2">
    {rows.map((r, i) => (
      <div key={r.label} className={`flex items-center gap-2.5 py-[9px] ${i ? 'border-t border-[#f5f3fb]' : ''}`}>
        <SceneCheck done={r.done} />
        <span className={`min-w-0 flex-1 truncate text-sm ${r.done ? 'text-[#0e0b1f]' : 'text-[#6b6585]'}`}>{r.label}</span>
        {r.meta && <span className="shrink-0 text-xs text-[#8a84a3]">{r.meta}</span>}
      </div>
    ))}
  </div>
);

const SceneProgress = ({ label, value, pct }: { label: string; value: string; pct: number }) => (
  <>
    <div className="flex justify-between pb-2 pt-5 text-xs">
      <span className="text-[#6b6585]">{label}</span>
      <span className="font-semibold text-[#0e0b1f]">{value}</span>
    </div>
    <div className="h-1.5 overflow-hidden rounded-full bg-[#f0edfa]">
      <div className="h-full rounded-full bg-gradient-to-r from-[#7159e8] to-[#9c8bff]" style={{ width: `${pct}%` }} />
    </div>
  </>
);

// One scene per step. Step 01 is the Figma design; 02–04 follow the same layout.
const HOW_SCENES = [
  {
    kicker: 'Client portal',
    title: 'Welcome, Vivian',
    badge: 'Portal created automatically',
    progress: { label: 'Onboarding', value: '3 of 4 done', pct: 67 },
    rows: [
      { label: 'Welcome form', done: true },
      { label: 'Brand assets uploaded', done: true },
      { label: 'Contract signed', done: true },
      { label: 'Kickoff call', done: false },
    ],
    foot: { top: 'THU', big: '11', title: 'Kickoff call', sub: '10:00 AM · Google Meet' },
  },
  {
    kicker: 'AI Ops Manager',
    title: 'Vivian’s website',
    badge: 'Planned in seconds',
    progress: { label: 'Tasks assigned', value: '4 of 4', pct: 100 },
    rows: [
      { label: 'Wireframes', done: true, meta: 'Hassan · Mon' },
      { label: 'Homepage copy', done: true, meta: 'Ngozi · Tue' },
      { label: 'Social launch posts', done: true, meta: 'Bukky · Thu' },
      { label: 'Client review', done: true, meta: 'Vivian · Fri' },
    ],
    foot: { top: 'MON', big: '15', title: 'Work starts', sub: 'Everyone knows their part' },
  },
  {
    kicker: 'Daily check-in',
    title: 'Tuesday, 9:00 AM',
    badge: 'Reminder sent to Bukky',
    progress: { label: 'This week', value: '2 of 4 done', pct: 50 },
    rows: [
      { label: 'Wireframes', done: true, meta: 'Done' },
      { label: 'Homepage copy', done: true, meta: 'Done' },
      { label: 'Social launch posts', done: false, meta: 'Due Thu' },
      { label: 'Client review', done: false, meta: 'Due Fri' },
    ],
    foot: { top: 'TUE', big: '16', title: 'Nobody chased', sub: 'Updates came in on their own' },
  },
  {
    kicker: 'Client portal',
    title: 'Homepage v3',
    badge: 'Approved by Vivian',
    progress: { label: 'Project', value: 'Complete', pct: 100 },
    rows: [
      { label: 'Wireframes', done: true },
      { label: 'Homepage copy', done: true },
      { label: 'Social launch posts', done: true },
      { label: 'Client sign-off', done: true },
    ],
    foot: { top: 'FRI', big: '19', title: 'Delivered', sub: 'Signed off in the portal' },
  },
];

const HowScene = ({ step }: { step: number }) => {
  const s = HOW_SCENES[step];
  return (
    // Phones: tag above the card, date card below it, all in the flow. From sm up they float.
    <div className="relative flex w-full max-w-[400px] flex-col">
      <div className="order-2 rounded-[22px] bg-white p-[22px] shadow-[0_30px_60px_-30px_rgba(60,40,160,0.45)]">
        <div className="flex items-center gap-3">
          <span className="h-11 w-11 shrink-0 rounded-[14px] bg-[#dcd5fa]" />
          <div className="flex flex-col whitespace-nowrap">
            <span className="text-xs text-[#8a84a3]">{s.kicker}</span>
            <span className="text-base font-semibold text-[#0e0b1f]">{s.title}</span>
          </div>
        </div>
        <SceneProgress {...s.progress} />
        <SceneRows rows={s.rows} />
      </div>

      <span className="order-1 mb-3 flex items-center gap-1.5 self-end whitespace-nowrap rounded-full bg-[#0e0b1f] px-3.5 py-2 text-xs font-semibold text-white shadow-[0_12px_24px_-10px_rgba(14,11,31,0.5)] sm:absolute sm:-right-[10px] sm:-top-[30px] sm:mb-0">
        <span className="h-2 w-2 rounded-full bg-[#18e4bb]" />
        {s.badge}
      </span>

      <div className="order-3 mt-3 flex items-center gap-3 self-start rounded-[18px] border border-white bg-white/95 px-3.5 py-3 shadow-[0_20px_40px_-20px_rgba(60,40,160,0.5)] sm:absolute sm:-bottom-9 sm:-left-[30px] sm:mt-0">
        <div className="w-10 overflow-hidden rounded-[10px] border border-[#ece8fb] text-center">
          <div className="bg-[#6a50e6] py-0.5 text-[9px] font-bold text-white">{s.foot.top}</div>
          <div className="py-0.5 text-base font-semibold text-[#0e0b1f]">{s.foot.big}</div>
        </div>
        <div className="flex flex-col whitespace-nowrap">
          <span className="text-[13px] font-bold text-[#0e0b1f]">{s.foot.title}</span>
          <span className="text-xs text-[#8a84a3]">{s.foot.sub}</span>
        </div>
      </div>
    </div>
  );
};

const HowItWorksSection = () => {
  const [active, setActive] = useState(0);
  // Auto-advance: the active step's bar fills over HOW_STEP_MS and moves on when it finishes.
  // Clicking a step jumps there and the cycle carries on from it. The bar (and so the cycle)
  // pauses off screen and while the pointer is over the section (see .how-stage in index.css).
  const [ref, inView] = useInViewToggle<HTMLElement>();
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const next = () => setActive((a) => (a + 1) % HOW_STEPS.length);
  const prev = () => setActive((a) => (a - 1 + HOW_STEPS.length) % HOW_STEPS.length);
  const swipeX = useRef<number | null>(null);

  // The active step's timer. It's drawn in the step list (lg) and in the phone caption; only the
  // visible copy animates (display:none stops animations), so only one ever calls next().
  const timer = (
    <span className="mt-[7px] block h-[3px] overflow-hidden rounded-[3px] bg-[#efebff]">
      <span
        key={active}
        className={`block h-full rounded-[3px] bg-gradient-to-r from-[#7159e8] to-[#18e4bb] ${reduceMotion ? '' : 'how-progress'}`}
        style={reduceMotion ? undefined : { animationDuration: `${HOW_STEP_MS}ms` }}
        onAnimationEnd={next}
      />
    </span>
  );

  return (
    <section ref={ref} id="how-it-works" className="bg-[#fbfaff] px-6 pb-20 pt-16 lg:pb-[110px] lg:pt-[90px]" data-reveal>
      <div className="mx-auto max-w-[1104px]">
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-[13px] font-semibold tracking-[0.08em] text-[#5b41de]">HOW IT WORKS</p>
          <h2 className="text-[2.25rem] font-medium leading-[1.04] tracking-[-0.04em] text-[#0e0b1f] md:text-[56px]">
            From new client{' '}
            <span className="font-tinos italic tracking-[-0.003em] text-[#5b41de]">to happy client.</span>
          </h2>
        </div>

        <div className={`how-stage mt-12 flex flex-col items-center gap-7 lg:flex-row lg:items-stretch ${inView ? '' : 'is-paused'}`}>
          <ol className="hidden w-full flex-1 flex-col justify-center gap-2.5 lg:flex">
            {HOW_STEPS.map((s, i) => {
              const on = i === active;
              return (
                <li key={s.title}>
                  <button
                    type="button"
                    onClick={() => setActive(i)}
                    aria-current={on ? 'step' : undefined}
                    className={`flex w-full items-start gap-[18px] rounded-[22px] border px-6 py-[22px] text-left transition-all duration-300 ${
                      on
                        ? 'border-[#e3dcff] bg-white shadow-[0_24px_48px_-24px_rgba(106,80,230,0.45)]'
                        : 'border-transparent opacity-60 hover:opacity-90'
                    }`}
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${
                        on ? 'bg-[#6a50e6] text-white shadow-[0_0_0_6px_#efebff]' : 'border border-[#d8cfff] bg-[#fbfaff] text-[#6a50e6]'
                      }`}
                    >
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-[5px]">
                      <span className="text-lg font-semibold tracking-[-0.01em] text-[#0e0b1f]">{s.title}</span>
                      <span className="text-[14.5px] leading-[1.55] text-[#5e5878]">{s.text}</span>
                      {on && timer}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="flex w-full max-w-[538px] shrink-0 flex-col gap-4">
          {/* data-reveal-item: the panel reveals as one unit, so cards in the off-screen slides
              aren't caught by the scroll reveal and popping in as they slide into view. */}
          <div
            data-reveal-item
            className="relative w-full touch-pan-y overflow-hidden rounded-[32px] border border-[#e6e0fb] sm:h-[500px]"
            style={{ backgroundImage: 'linear-gradient(145deg, #ece6ff 14%, #f8f6ff 50%, #e6faf4 86%)' }}
            aria-hidden="true"
            onTouchStart={(e) => {
              swipeX.current = e.touches[0].clientX;
            }}
            onTouchEnd={(e) => {
              if (swipeX.current === null) return;
              const dx = e.changedTouches[0].clientX - swipeX.current;
              swipeX.current = null;
              if (Math.abs(dx) > 40) (dx < 0 ? next : prev)();
            }}
          >
            <img src="/landing/how-rings.svg" alt="" width={538} height={500} className="absolute -left-px -top-px max-w-none" />
            {/* All scenes sit side by side; the track slides to the active one. */}
            <div
              className="relative flex h-full items-stretch transition-transform duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none"
              style={{ transform: `translateX(-${active * 100}%)` }}
            >
              {HOW_SCENES.map((scene, i) => (
                <div key={scene.badge} className="flex w-full shrink-0 items-center justify-center px-5 py-10 sm:h-full sm:px-0 sm:py-0">
                  <HowScene step={i} />
                </div>
              ))}
            </div>
          </div>

          {/* Controls. Phones also get the active step's text here, in place of the step list. */}
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1 lg:hidden">
              <p className="text-xs font-semibold tracking-[0.08em] text-[#5b41de]">
                STEP {String(active + 1).padStart(2, '0')} / {String(HOW_STEPS.length).padStart(2, '0')}
              </p>
              <h3 className="mt-1 text-lg font-semibold tracking-[-0.01em] text-[#0e0b1f]">{HOW_STEPS[active].title}</h3>
              <p className="mt-1 text-[14.5px] leading-[1.55] text-[#5e5878]">{HOW_STEPS[active].text}</p>
              {timer}
            </div>
            <p className="hidden self-center text-sm font-semibold text-[#8a84a3] lg:block">
              {String(active + 1).padStart(2, '0')} / {String(HOW_STEPS.length).padStart(2, '0')}
            </p>
            <div className="flex shrink-0 gap-2">
              {[
                { label: 'Previous step', onClick: prev, Icon: ChevronLeft },
                { label: 'Next step', onClick: next, Icon: ChevronRight },
              ].map(({ label, onClick, Icon }) => (
                <button
                  key={label}
                  type="button"
                  onClick={onClick}
                  aria-label={label}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[#e3dcff] bg-white text-[#0e0b1f] shadow-[0_8px_20px_-12px_rgba(106,80,230,0.45)] transition-colors hover:border-[#6a50e6] hover:text-[#6a50e6]"
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
          </div>
        </div>
      </div>
    </section>
  );
};

// ─── Pricing ──────────────────────────────────────────────────────────────────

const PLANS = [
  {
    name: 'Free',
    price: 0,
    who: 'For founders getting organized',
    cta: 'Start for Free',
    features: ['Up to 3 team members', 'Project and task manager', 'Deadline tracker', 'Docs and file organizer', 'Team chat', 'Daily task alerts'],
  },
  {
    name: 'Basic',
    price: 15,
    who: 'For small agencies of 3 to 10',
    cta: 'Start 14 Day Trial',
    featured: true,
    features: [
      'Up to 10 team members',
      'Everything in Free',
      'Client portal for every client',
      'Forms and spreadsheets',
      'Client chat and messaging',
      'Team performance view',
      'Priority support',
    ],
  },
  {
    name: 'Pro',
    price: 45,
    who: 'For agencies of 10 to 50',
    cta: 'Start 14 Day Trial',
    dark: true,
    features: ['Up to 50 team members', 'Everything in Basic', 'AI operations manager', 'Advanced team insights', 'Founder dashboard', 'Dedicated onboarding call'],
  },
];

// Yearly billing takes 20% off the monthly price.
const YEARLY_DISCOUNT = 0.2;
type Billing = 'monthly' | 'yearly';

const PricingSection = () => {
  const [billing, setBilling] = useState<Billing>('monthly');
  const yearly = billing === 'yearly';

  // Below lg the plans are a swipeable row (native scroll + snap); the buttons scroll it and
  // `plan` follows whichever card is centred. From lg up it's a plain three-column grid.
  const [plan, setPlan] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const cardCentre = (el: HTMLElement, track: HTMLElement) => el.offsetLeft - (track.clientWidth - el.clientWidth) / 2;
  const goToPlan = (i: number) => {
    const track = trackRef.current;
    const card = track?.children[i] as HTMLElement | undefined;
    if (!track || !card) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({ left: cardCentre(card, track), behavior: smooth ? 'smooth' : 'auto' });
  };
  const onPlansScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    let nearest = 0;
    Array.from(track.children).forEach((c, i) => {
      const d = Math.abs(cardCentre(c as HTMLElement, track) - track.scrollLeft);
      if (d < Math.abs(cardCentre(track.children[nearest] as HTMLElement, track) - track.scrollLeft)) nearest = i;
    });
    setPlan(nearest);
  };

  return (
  <section id="pricing" className="bg-white px-6 py-20 lg:py-[110px]" data-reveal>
    <div className="mx-auto max-w-[1104px]">
      <div className="flex flex-col items-center gap-3 pb-[30px] text-center">
        <p className="text-[13px] font-semibold tracking-[0.08em] text-[#5b41de]">PRICING</p>
        <h2 className="text-[2.25rem] font-medium leading-[1.04] tracking-[-0.04em] text-[#0e0b1f] md:text-[52px]">
          Start free.{' '}
          <span className="font-tinos italic tracking-[-0.003em] text-[#5b41de]">Pay as you grow.</span>
        </h2>
        <p className="text-base text-[#55506e] md:text-[17px]">Paid plans include a 14 day free trial.</p>
        <div role="group" aria-label="Billing period" className="mt-3 inline-flex items-center rounded-full bg-[#f1eeff] p-1">
          {(['monthly', 'yearly'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBilling(b)}
              aria-pressed={billing === b}
              className={`flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition-all duration-300 ${
                billing === b ? 'bg-white text-[#0e0b1f] shadow-[0_4px_12px_-4px_rgba(60,40,160,0.3)]' : 'text-[#55506e] hover:text-[#0e0b1f]'
              }`}
            >
              {b === 'monthly' ? 'Monthly' : 'Yearly'}
              {b === 'yearly' && (
                <span className="rounded-full bg-[#18e4bb] px-2 py-0.5 text-[10px] font-bold tracking-[0.02em] text-[#07050f]">SAVE 20%</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* data-reveal-item: the row reveals as one unit, so off-screen cards don't pop in later. */}
      <div
        ref={trackRef}
        data-reveal-item
        onScroll={onPlansScroll}
        className="relative -mx-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-8 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:grid lg:snap-none lg:grid-cols-3 lg:gap-[18px] lg:overflow-visible lg:p-0"
      >
        {PLANS.map((p) => (
          <div
            key={p.name}
            className={`flex w-[85%] max-w-[380px] shrink-0 snap-center flex-col rounded-[24px] p-[30px] lg:w-auto lg:max-w-none ${
              p.featured
                ? 'bg-[#6a50e6] shadow-[0_24px_50px_-18px_rgba(106,80,230,0.7)]'
                : 'border border-[#ece8fb] bg-white shadow-[0_12px_32px_-12px_rgba(60,40,160,0.12)]'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className={`text-[15px] font-bold ${p.featured ? 'text-white' : 'text-[#55506e]'}`}>{p.name}</h3>
              {p.featured && (
                <span className="rounded-full bg-[#18e4bb] px-2.5 py-1 text-[11px] font-bold text-[#07050f]">MOST POPULAR</span>
              )}
            </div>
            <p className="flex items-end gap-1 pb-1 pt-3.5">
              <span className={`text-[50px] font-medium leading-none tracking-[-0.04em] ${p.featured ? 'text-white' : 'text-[#0e0b1f]'}`}>
                ${yearly ? Math.round(p.price * 12 * (1 - YEARLY_DISCOUNT)) : p.price}
              </span>
              <span className={`pb-1 text-base ${p.featured ? 'text-[#dcd5ff]' : 'text-[#8a84a3]'}`}>{yearly ? '/year' : '/month'}</span>
            </p>
            {/* Fixed height so the cards don't jump when billing switches. */}
            <p className={`h-5 text-[13px] ${p.featured ? 'text-[#dcd5ff]' : 'text-[#8a84a3]'}`}>
              {yearly && p.price > 0 && (
                <>
                  ${+(p.price * (1 - YEARLY_DISCOUNT)).toFixed(2)}/month, billed yearly{' '}
                  <s className="opacity-70">${p.price * 12}</s>
                </>
              )}
            </p>
            <p className={`text-sm ${p.featured ? 'text-[#e4deff]' : 'text-[#55506e]'}`}>{p.who}</p>
            <Link
              to="/get-started"
              className={`mt-[22px] rounded-full px-[22px] py-[14px] text-center text-[15px] font-semibold transition-colors ${
                p.featured
                  ? 'bg-white text-[#3a22b8] hover:bg-[#f1eeff]'
                  : p.dark
                    ? 'bg-[#0e0b1f] text-white hover:bg-[#5b3fc4]'
                    : 'bg-[#f1eeff] text-[#3a22b8] hover:bg-[#e6e0ff]'
              }`}
            >
              {p.cta}
            </Link>
            <ul className={`flex flex-col gap-[11px] pt-6 text-sm ${p.featured ? 'text-white' : 'text-[#3b3655]'}`}>
              {p.features.map((f) => (
                <li key={f} className="flex items-center gap-2.5">
                  <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                  {f}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* Phone/tablet controls for the plan row. */}
      <div className="flex items-center justify-between lg:hidden">
        <div className="flex gap-2" aria-hidden="true">
          {PLANS.map((p, i) => (
            <span key={p.name} className={`h-2 rounded-full transition-all duration-300 ${i === plan ? 'w-6 bg-[#6a50e6]' : 'w-2 bg-[#dcd5fa]'}`} />
          ))}
        </div>
        <div className="flex gap-2">
          {[
            { label: 'Previous plan', to: plan - 1, Icon: ChevronLeft },
            { label: 'Next plan', to: plan + 1, Icon: ChevronRight },
          ].map(({ label, to, Icon }) => (
            <button
              key={label}
              type="button"
              onClick={() => goToPlan(to)}
              disabled={to < 0 || to >= PLANS.length}
              aria-label={label}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#e3dcff] bg-white text-[#0e0b1f] shadow-[0_8px_20px_-12px_rgba(106,80,230,0.45)] transition-colors hover:border-[#6a50e6] hover:text-[#6a50e6] disabled:cursor-default disabled:opacity-40 disabled:hover:border-[#e3dcff] disabled:hover:text-[#0e0b1f]"
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto mt-[18px] flex max-w-[460px] flex-col gap-4 rounded-[24px] border border-[#ece8fb] bg-[#f7f5ff] px-[30px] py-6 sm:flex-row sm:items-center sm:justify-between lg:max-w-none">
        <div className="flex flex-col gap-1">
          <h3 className="text-lg font-bold text-[#0e0b1f]">Enterprise</h3>
          <p className="text-sm text-[#55506e]">For agencies with 50+ people or custom needs.</p>
        </div>
        <a
          href={`mailto:${CONTACT_EMAIL}?subject=OnSwift%20Enterprise`}
          className="shrink-0 self-start rounded-full border border-[#dcd5fa] bg-white px-[22px] py-[14px] text-[15px] font-semibold text-[#0e0b1f] transition-colors hover:border-[#6a50e6] sm:self-auto"
        >
          Talk to Sales
        </a>
      </div>
    </div>
  </section>
  );
};

// ─── Testimonials ─────────────────────────────────────────────────────────────

const TestimonialsSection = () => {
  const testimonials: Testimonial[] = [
    {
  quote: 'Before this, I was constantly putting out fires. Now I have full visibility into every client and project we crossed 6 figures and I finally feel in control of the agency.',
  author: 'Daniel Araromi',
  role: 'CEO, Overbooked',
  avatar: '/assets/testimony-auth/daniel-araromi.webp',
},
{
  quote: 'Managing capital and client relationships at the same time was overwhelming. This gave us the structure to scale without dropping the ball on either side.',
  author: 'Clinkton Okhai',
  role: 'CEO, Mathetes Capital',
  avatar: '/assets/testimony-auth/clinkton-okhai.webp',
},
{
  quote: 'I used to run everything in my head. Now the whole team knows what to do, when to do it, and nothing slips through the cracks. Game changer for a growing agency.',
  author: 'Caleb Benson',
  role: 'CEO, Aency E',
  avatar: '/assets/testimony-auth/caleb-benson.webp',
},
  ];

  return (
    <section id="testimonials" className="bg-[#fbfaff] px-6 py-20 lg:py-[110px]" data-reveal>
      <div className="mx-auto max-w-[1104px]">
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-[13px] font-semibold tracking-[0.08em] text-[#5b41de]">STORIES</p>
          <h2 className="text-[2.25rem] font-medium leading-[1.04] tracking-[-0.04em] text-[#0e0b1f] md:text-[52px]">
            Founders who got{' '}
            <span className="font-tinos italic tracking-[-0.003em] text-[#5b41de]">their time back.</span>
          </h2>
        </div>

        <div className="mx-auto mt-12 grid max-w-[460px] grid-cols-1 gap-[18px] lg:max-w-none lg:grid-cols-3">
          {testimonials.map((t) => (
            <figure
              key={t.author}
              className="flex flex-col justify-between gap-6 rounded-[24px] border border-[#ece8fb] bg-white p-7 shadow-[0_12px_32px_-12px_rgba(60,40,160,0.12)]"
            >
              <blockquote className="text-[17px] leading-[1.6] text-[#0e0b1f]">&ldquo;{t.quote}&rdquo;</blockquote>
              <figcaption className="flex items-center gap-3 border-t border-[#f0edfa] pt-4">
                <img
                  src={t.avatar}
                  alt={t.author}
                  width={42}
                  height={42}
                  loading="lazy"
                  decoding="async"
                  className="h-[42px] w-[42px] shrink-0 rounded-full object-cover"
                />
                <span className="flex flex-col">
                  <span className="text-[15px] font-bold text-[#0e0b1f]">{t.author}</span>
                  <span className="text-[13px] text-[#8a84a3]">{t.role}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
};

// ─── FAQ ─────────────────────────────────────────────────────────────────────

const FAQSection = () => {
  const [open, setOpen] = useState<number | null>(0);

  const faqs: FaqItem[] = [
    { question: 'Is this just another project management tool?', answer: 'No. Project tools stop at tasks. OnSwift runs the whole service business: your team, your client portal, onboarding forms, approvals, files, chat and analytics, with an AI agent working across all of it.' },
    { question: 'Who is OnSwift for?', answer: 'Service businesses that deliver work for clients: agencies, studios, creators scaling into agencies, coaches and consultants. It works for a team of one and a team of fifty.' },
    { question: 'What does the AI agent actually do?', answer: 'It knows your workspace. Ask it to set up a project, break work into tasks, assign people or summarize where things stand. Anything that changes your data is proposed first and only runs when you approve it.' },
    { question: 'What can my clients see?', answer: 'Only what you invite them to. Each client gets their own portal for the projects they’re part of, where they can follow progress, fill in your forms and message you.' },
    { question: 'Can I bring my current team?', answer: 'Yes. Invite staff and freelancers with a link and they’re in. Everyone sees just the work assigned to them.' },
    { question: 'How long does it take to set up?', answer: 'Most founders are up and running in under 30 minutes. No technical skills needed: if you can use WhatsApp, you can use OnSwift.' },
  ];

  return (
    <section id="faq" className="bg-white px-6 py-20 lg:py-[110px]" data-reveal>
      <div className="mx-auto flex max-w-[1104px] flex-col gap-12 lg:flex-row lg:items-start">
        {/* Left: title and contact card */}
        <div className="flex flex-col lg:w-[420px] lg:shrink-0">
          <p className="text-[13px] font-semibold tracking-[0.08em] text-[#5b41de]">FAQ</p>
          <h2 className="mt-3 text-[2.25rem] font-medium leading-[1.04] tracking-[-0.04em] text-[#0e0b1f] md:text-[46px]">
            Questions,{' '}
            <span className="font-tinos italic tracking-[-0.003em] text-[#5b41de]">answered.</span>
          </h2>
          <div className="mt-7 flex flex-col items-start gap-1.5 rounded-[20px] bg-[#f7f5ff] p-[22px]">
            <h3 className="text-base font-bold text-[#0e0b1f]">Still have a question?</h3>
            <p className="text-sm text-[#55506e]">We reply fast, usually within a few hours.</p>
            <a
              href="#contact"
              className="mt-2.5 rounded-full bg-[#6a50e6] px-5 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-[#5b3fc4]"
            >
              Contact Us
            </a>
          </div>
        </div>

        {/* Right: accordion */}
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          {faqs.map((item, i) => (
            <div key={item.question} data-reveal-item className="rounded-2xl border border-[#ece8fb] bg-[#fbfaff]">
              <button
                className="flex w-full items-center gap-3 px-[22px] py-5 text-left"
                onClick={() => setOpen(open === i ? null : i)}
                type="button"
                aria-expanded={open === i}
                aria-controls={`faq-panel-${i}`}
              >
                <span className="shrink-0 text-base font-semibold text-[#8a84a3]">{String(i + 1).padStart(2, '0')}</span>
                <span className="min-w-0 flex-1 text-base font-semibold text-[#0e0b1f]">{item.question}</span>
                <span className="shrink-0 text-[#0e0b1f]" aria-hidden="true">
                  {open === i ? <Minus size={16} /> : <Plus size={16} />}
                </span>
              </button>
              {open === i && (
                <div id={`faq-panel-${i}`} role="region" className="-mt-2 px-[22px] pb-5">
                  <p className="text-[15px] leading-[1.6] text-[#55506e]">{item.answer}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

// ─── Final CTA ────────────────────────────────────────────────────────────────

const CTA_NOTES = [
  { title: 'Task assigned', text: 'Hassan got Wireframes, due Monday', time: 'now', tint: 'bg-[#efebff] text-[#6a50e6]' },
  { title: 'Client approved', text: 'Vivian signed off Homepage v3', time: '2m', tint: 'bg-[#e8fbf5] text-[#0a6e58]' },
  { title: 'Deadline met', text: 'Overbooked brand book delivered', time: '1h', tint: 'bg-[#e8fbf5] text-[#0a6e58]' },
];

const FinalCTA = () => (
  <section className="bg-[#fbfaff] px-6 pb-20 pt-5 lg:pb-[100px]" data-reveal data-hide-floating-cta>
    <div
      className="relative mx-auto flex max-w-[1104px] flex-col items-center gap-10 overflow-hidden rounded-[36px] px-6 py-14 md:px-16 md:py-[72px] lg:flex-row"
      style={{
        background:
          'radial-gradient(552px 203px at 0 8%, #3e2bb0, rgba(62,43,176,0)), radial-gradient(460px 152px at 16.7% 75%, #7159e8, rgba(113,89,232,0)), #2a1a7a',
      }}
    >
      <img
        src="/landing/cta-grid.svg"
        alt=""
        width={1104}
        height={460}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 max-w-none"
      />

      <div className="relative flex min-w-0 flex-1 flex-col items-start">
        <h2 className="max-w-[480px] text-[2.5rem] font-medium leading-[1.04] tracking-[-0.04em] text-white md:text-[60px]">
          Stop running your agency{' '}
          <span className="font-tinos italic tracking-[-0.003em] text-[#cfc3ff]">from your head.</span>
        </h2>
        <p className="mt-5 max-w-[440px] text-base leading-[1.55] text-[#dcd5ff] md:text-lg">
          Get your projects, team, and clients in one place this week. Free to start, no card needed.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            to="/get-started"
            className="inline-flex items-center gap-2 rounded-full bg-white px-[22px] py-[14px] text-[15px] font-semibold text-[#2a1a7a] transition-colors hover:bg-[#f1eeff]"
          >
            Start Free <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <a
            href={`mailto:${CONTACT_EMAIL}?subject=OnSwift%20Enterprise`}
            className="rounded-full border border-white/35 px-[22px] py-[14px] text-[15px] font-semibold text-white transition-colors hover:bg-white/10"
          >
            Talk to Sales
          </a>
        </div>
      </div>

      <ul className="relative flex w-full max-w-[400px] shrink-0 flex-col gap-3" aria-hidden="true">
        {CTA_NOTES.map((n) => (
          <li
            key={n.title}
            className="flex items-center gap-3 rounded-[18px] bg-white/[0.96] px-4 py-3.5 shadow-[0_20px_40px_-20px_rgba(0,0,0,0.5)]"
          >
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] ${n.tint}`}>
              <Check className="h-4 w-4" strokeWidth={3} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-sm font-bold text-[#0e0b1f]">{n.title}</span>
              <span className="truncate text-[13px] text-[#6b6585]">{n.text}</span>
            </span>
            <span className="shrink-0 text-xs text-[#9a94b3]">{n.time}</span>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

// ─── Footer ───────────────────────────────────────────────────────────────────

// Public contact address shown in the footer's Contact column.
const CONTACT_EMAIL = 'contact.support@onswift.org';

// Only links with a real destination. About Us, Newsletter and the Social column from the
// Figma footer wait for their pages / profile URLs.
const FOOTER_COLUMNS = [
  {
    title: 'PRODUCT',
    links: [
      { label: 'Features', href: '#features' },
      { label: 'How It Works', href: '#how-it-works' },
      { label: 'Pricing', href: '#pricing' },
      { label: 'FAQ', href: '#faq' },
    ],
  },
  {
    title: 'COMPANY',
    links: [
      { label: 'Blog', href: '/blog' },
      { label: 'Contact', href: `mailto:${CONTACT_EMAIL}` },
    ],
  },
];

const footerLink = 'text-sm text-[#5e5878] transition-colors hover:text-[#0e0b1f]';

const Footer = () => (
  <footer id="contact" className="overflow-hidden bg-[#fbfaff] px-6 pb-7" data-reveal data-hide-floating-cta>
    <div className="mx-auto max-w-[1104px]">
      <div className="flex flex-col gap-10 border-t border-[#ece8f6] pb-12 pt-14 md:flex-row md:gap-8">
        <div className="flex flex-col md:w-[420px] md:shrink-0">
          <div className="flex items-center gap-[9px]">
            <span className="flex h-[26px] w-[26px] items-center justify-center rounded-lg bg-[#7159e8]">
              <img src="/landing/logo-mark-16.svg" alt="" width={16} height={16} />
            </span>
            <span className="text-xl font-bold tracking-[-0.02em] text-[#0e0b1f]">OnSwift</span>
          </div>
          <p className="mt-3.5 max-w-[320px] text-[15px] leading-[1.6] text-[#5e5878]">
            The AI operating system for agencies. Run your agency without the chaos.
          </p>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="mt-4 text-sm font-semibold text-[#5b41de] transition-colors hover:text-[#0e0b1f]"
          >
            {CONTACT_EMAIL}
          </a>
        </div>

        {FOOTER_COLUMNS.map((col) => (
          <div key={col.title} className="flex flex-1 flex-col gap-3">
            <p className="text-[13px] font-bold tracking-[0.04em] text-[#0e0b1f]">{col.title}</p>
            {col.links.map((l) =>
              l.href.startsWith('/') ? (
                <Link key={l.label} to={l.href} className={footerLink}>
                  {l.label}
                </Link>
              ) : (
                <a key={l.label} href={l.href} className={footerLink}>
                  {l.label}
                </a>
              ),
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 text-[13px] text-[#8a84a3] sm:flex-row sm:justify-between">
        <p>© {new Date().getFullYear()} OnSwift. All rights reserved.</p>
        <div className="flex gap-5">
          <a href="#" className="transition-colors hover:text-[#0e0b1f]">Terms of Service</a>
          <a href="#" className="transition-colors hover:text-[#0e0b1f]">Privacy Policy</a>
        </div>
      </div>

      {/* Oversized wordmark fading into the page. */}
      <p
        aria-hidden="true"
        className="mt-[30px] select-none bg-gradient-to-b from-[#d9d1ff] to-[#fbfaff] to-85% bg-clip-text text-center text-[26vw] font-semibold leading-[0.8] tracking-[-0.06em] text-transparent lg:text-[300px]"
      >
        OnSwift
      </p>
    </div>
  </footer>
);

// ─── Floating Get Started ─────────────────────────────────────────────────────

// A dark pill pinned to the lower right with a mint arrow badge. It shows once the visitor is past
// the hero, and steps aside whenever a section with its own sign-up button is on screen (the hero,
// the closing CTA and the footer, marked with data-hide-floating-cta).
const FloatingGetStarted = () => {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const blockers = Array.from(document.querySelectorAll<HTMLElement>('[data-hide-floating-cta]'));
    if (!blockers.length || typeof IntersectionObserver === 'undefined') return undefined;
    const onScreen = new Set<Element>(blockers); // until told otherwise, assume they're visible
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target)));
      setShow(onScreen.size === 0);
    });
    blockers.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <Link
      to="/get-started"
      aria-hidden={!show}
      tabIndex={show ? undefined : -1}
      className={`group fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-5 z-40 flex items-center gap-3 rounded-full bg-[#0e0b1f] py-1.5 pl-5 pr-1.5 text-[15px] font-semibold text-white shadow-[0_16px_40px_-12px_rgba(14,11,31,0.55)] transition-all duration-300 hover:bg-[#1d1838] sm:right-6 ${
        show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'
      }`}
    >
      Get Started
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#18e4bb] text-[#0e0b1f] transition-transform duration-300 group-hover:rotate-45">
        <ArrowUpRight className="h-[18px] w-[18px]" strokeWidth={2.5} aria-hidden="true" />
      </span>
    </Link>
  );
};

// ─── Page ─────────────────────────────────────────────────────────────────────

// Pieces inside a [data-reveal] section that animate in on their own, in reading order.
// An element already inside a picked element is skipped, so a card moves as one unit.
const REVEAL_PICK = 'h1, h2, h3, p, li, img, button, blockquote, span[class*="rounded-full"], .grid > *, [data-reveal-item]';
const REVEAL_STAGGER_MS = 120;
const REVEAL_MAX_STAGGER = 6;

function collectRevealItems(): HTMLElement[] {
  const picked: HTMLElement[] = Array.from(document.querySelectorAll<HTMLElement>('#top [data-reveal-item]'));
  document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((section) => {
    section.querySelectorAll<HTMLElement>(REVEAL_PICK).forEach((el) => {
      if (!picked.some((p) => p === el || p.contains(el))) picked.push(el);
    });
  });
  return picked;
}

export default function Landing() {
  // Layout effect: items are hidden before the first paint, so nothing flashes in and back out.
  useLayoutEffect(() => {
    const items = collectRevealItems();
    items.forEach((el) => el.classList.add('reveal-item'));

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      items.forEach((el) => el.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entering = entries
          .filter((e) => e.isIntersecting && !e.target.classList.contains('is-visible'))
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);

        entering.forEach((entry, i) => {
          const el = entry.target as HTMLElement;
          // The hero's slow choreographed delays apply on first load only; later passes use the stagger.
          const fixed = el.dataset.revealDelay;
          delete el.dataset.revealDelay;
          el.style.setProperty(
            '--reveal-delay',
            `${fixed ?? Math.min(i, REVEAL_MAX_STAGGER) * REVEAL_STAGGER_MS}ms`
          );
          el.classList.add('is-visible');
        });

        entries.forEach((entry) => {
          if (entry.isIntersecting) return;
          const el = entry.target as HTMLElement;
          // Left through the top (reader scrolled down past it): next time it comes back from above.
          const exitedAbove = entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 0);
          el.style.setProperty('--reveal-from', exitedAbove ? '-1' : '1');
          el.classList.remove('is-visible');
        });
      },
      // A small inset so items animate once they're properly on screen, not at the very edge.
      { threshold: 0, rootMargin: '-6% 0px -6% 0px' }
    );

    items.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="min-h-screen" style={{ background: '#ffffff' }}>
      <div>
        <Navigation />
        <HeroSection />
        <TrustedBySection />
        <ProblemSection />
        <FeaturesSection />
        <AiOpsSection />
        <AllFeaturesSection />
        <CancelSubscriptionsSection />
        <HowItWorksSection />
        <PricingSection />
        <TestimonialsSection />
        <FAQSection />
        <FinalCTA />
        <Footer />
      </div>
      <FloatingGetStarted />
      <Snowflakes />
    </div>
  );
}
