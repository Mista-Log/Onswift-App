/**
 * Landing page, "Meet your AI Ops Manager": a looping motion demo that shows the three steps
 * listed beside it, in sync with them.
 *   1. Plan      – a prompt types out, a cursor clicks Run, the task list builds itself.
 *   2. Assign    – each task is handed to a team member.
 *   3. Follow up – reminders and updates arrive as notifications.
 *
 * One clock drives it all: `elapsed` (ms into the active scene) advances on requestAnimationFrame
 * while the demo is on screen and not under the pointer, and every visual is derived from it. With
 * reduced motion there is no clock: each scene shows its finished state and the steps switch on click.
 */
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BellRing, Check, MousePointer2, Rocket } from 'lucide-react';

const AI_STEPS = [
  { title: 'Breaks projects into tasks', text: 'Describe the work in plain English. Get a full plan in seconds.' },
  { title: 'Assigns by skill and capacity', text: 'The right person gets the right task, without you playing traffic cop.' },
  { title: 'Follows up automatically', text: 'Reminders go out before deadlines slip, so you never chase anyone again.' },
];

const SCENE_MS = [8200, 7000, 7000];
const DONE = Number.POSITIVE_INFINITY; // "elapsed" for a scene shown in its finished state

const PROMPT = 'Plan Vivian’s website project for next week';
const TYPE_START = 600;
const TYPE_MS_PER_CHAR = 45;
const TYPE_END = TYPE_START + PROMPT.length * TYPE_MS_PER_CHAR;
// Plan scene timeline (ms)
const CURSOR_IN = TYPE_END - 200; // cursor appears near the bottom of the card
const CURSOR_ON_RUN = TYPE_END + 100; // then glides to Run
const CLICK = CURSOR_ON_RUN + 800;
const CLICK_END = CLICK + 250;
const ROWS_START = CLICK + 1100;
const CURSOR_OUT = ROWS_START + 400;

const TASKS = [
  { task: 'Wireframes', who: 'Hassan', day: 'Mon' },
  { task: 'Homepage copy', who: 'Ngozi', day: 'Tue' },
  { task: 'Social launch posts', who: 'Bukky', day: 'Thu' },
  { task: 'Client review', who: 'Vivian', day: 'Fri' },
];
const ASSIGN_AT = [900, 1900, 2900, 3900];
const ASSIGN_DONE = 4400;

const NOTES = [
  { at: 900, toYou: false, title: 'Reminder sent to Bukky', text: 'Social launch posts are due tomorrow' },
  { at: 2300, toYou: true, title: 'Ngozi finished Homepage copy', text: 'Ready for your review' },
  { at: 3700, toYou: false, title: 'Nudge sent to Hassan', text: 'Wireframes are a day behind plan' },
];
const NOTES_DONE = 4900;

const appear = (on: boolean) =>
  `transition-all duration-500 ease-out ${on ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`;

function useInView<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: '-10% 0px -10% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, inView] as const;
}

const Avatar = ({ size = 22 }: { size?: number }) => (
  <img src="/landing/avatar-placeholder.svg" alt="" width={size} height={size} className="shrink-0" style={{ width: size, height: size }} />
);

// ── Scene 1: describe → click Run → plan ──────────────────────────────────────

const PlanScene = ({ e }: { e: number }) => {
  const sceneRef = useRef<HTMLDivElement>(null);
  const runRef = useRef<HTMLSpanElement>(null);
  const [spots, setSpots] = useState({ start: { x: 0, y: 0 }, run: { x: 0, y: 0 } });

  // Where the cursor starts and where Run actually is, measured so it lands right at any width.
  useLayoutEffect(() => {
    const measure = () => {
      const scene = sceneRef.current?.getBoundingClientRect();
      const run = runRef.current?.getBoundingClientRect();
      if (!scene || !run) return;
      setSpots({
        start: { x: scene.width * 0.72, y: scene.height * 0.92 },
        run: { x: run.left - scene.left + run.width / 2, y: run.top - scene.top + run.height / 2 },
      });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const typed = PROMPT.slice(0, Math.max(0, Math.min(PROMPT.length, Math.floor((e - TYPE_START) / TYPE_MS_PER_CHAR))));
  const clicked = e >= CLICK;
  const clicking = e >= CLICK && e < CLICK_END;
  const caretOn = !clicked && (e < TYPE_END || Math.floor(e / 450) % 2 === 0);
  const planning = e >= CLICK && e < ROWS_START;
  const cursorShown = e >= CURSOR_IN && e < CURSOR_OUT;
  const cursor = e >= CURSOR_ON_RUN ? spots.run : spots.start;

  return (
    <div ref={sceneRef} className="relative h-full">
      <div className="flex items-center gap-3 rounded-2xl border border-[#d8cfff] bg-[#fbfaff] px-4 py-3.5 shadow-[0_0_0_4px_rgba(113,89,232,0.12)]">
        <img src="/landing/icon-sparkle.svg" alt="" width={18} height={18} className="shrink-0" />
        <p className="min-w-0 flex-1 truncate text-[15px] text-[#0e0b1f]">
          {typed || <span className="text-[#a9a2c4]">Describe a project…</span>}
          <span className={`ml-px inline-block h-[1.05em] w-[1.5px] translate-y-[3px] bg-[#6a50e6] ${caretOn ? 'opacity-100' : 'opacity-0'}`} />
        </p>
        <span
          ref={runRef}
          className={`relative shrink-0 rounded-[10px] bg-[#6a50e6] px-2.5 py-1.5 text-xs font-semibold text-white transition-all duration-150 ${
            clicking ? 'scale-90' : 'scale-100'
          } ${clicked ? 'shadow-[0_0_0_4px_rgba(106,80,230,0.25)]' : ''}`}
        >
          {clicking && <span className="absolute inset-0 animate-ping rounded-[10px] bg-[#6a50e6]/50" />}
          Run
        </span>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <p className="text-xs font-semibold tracking-[0.08em] text-[#8a84a3]">VIVIAN’S WEBSITE · NEXT WEEK</p>
        {planning && <span className="h-1 flex-1 animate-pulse rounded-full bg-gradient-to-r from-[#e6e0ff] via-[#b9a8ff] to-[#e6e0ff]" />}
      </div>
      <ul className="mt-3 flex flex-col gap-2.5">
        {TASKS.map((t, i) => (
          <li
            key={t.task}
            className={`flex items-center gap-3 rounded-[14px] border border-[#efebfa] bg-white px-3.5 py-3 ${appear(e >= ROWS_START + i * 280)}`}
          >
            <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-[#efeaff]">
              <img src="/landing/icon-sparkle.svg" alt="" width={12} height={12} />
            </span>
            <span className="min-w-0 flex-1 truncate text-sm text-[#0e0b1f]">{t.task}</span>
            <span className="shrink-0 text-[13px] text-[#8a84a3]">{t.day}</span>
          </li>
        ))}
      </ul>

      {/* Scripted cursor (same look as the hero dashboard's): its tip sits on the target point. */}
      <div
        className="pointer-events-none absolute left-0 top-0 z-10"
        style={{
          transform: `translate(${cursor.x - 4}px, ${cursor.y - 4}px)`,
          opacity: cursorShown ? 1 : 0,
          transition: 'transform 750ms cubic-bezier(0.4, 0, 0.2, 1), opacity 300ms ease',
        }}
      >
        {clicking && <span className="absolute -left-3 -top-3 h-6 w-6 animate-ping rounded-full bg-[#6a50e6]/45" />}
        <MousePointer2
          className="h-[22px] w-[22px] drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]"
          style={{ transform: clicking ? 'scale(0.85)' : 'scale(1)', transformOrigin: 'top left', transition: 'transform 120ms ease' }}
          fill="#0e0b1f"
          stroke="#fff"
          strokeWidth={1.5}
        />
      </div>
    </div>
  );
};

// ── Scene 2: assign by skill and capacity ─────────────────────────────────────

const AssignScene = ({ e }: { e: number }) => (
  <div className="h-full">
    <p className="text-xs font-semibold tracking-[0.08em] text-[#8a84a3]">MATCHING SKILLS AND CAPACITY</p>
    <ul className="mt-3 flex flex-col gap-2.5">
      {TASKS.map((t, i) => {
        const assigned = e >= ASSIGN_AT[i];
        const matching = !assigned && e >= ASSIGN_AT[i] - 600;
        return (
          <li
            key={t.task}
            className={`flex items-center gap-3 rounded-[14px] border px-3.5 py-3 transition-colors duration-300 ${
              matching ? 'border-[#cfc5fa] bg-[#f8f6ff]' : 'border-[#efebfa] bg-white'
            }`}
          >
            <span
              className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full transition-colors duration-300 ${
                assigned ? 'bg-[#1fc79b]' : 'border-[1.5px] border-dashed border-[#cfc5fa]'
              }`}
            >
              {assigned && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm text-[#0e0b1f]">{t.task}</span>
            {assigned ? (
              <span className="flex shrink-0 items-center gap-2 text-[13px] text-[#6b6585] duration-300 animate-in fade-in-0 zoom-in-95">
                <Avatar />
                {t.who} · {t.day}
              </span>
            ) : (
              <span
                className={`shrink-0 rounded-full border border-dashed px-2.5 py-0.5 text-xs ${
                  matching ? 'animate-pulse border-[#6a50e6] text-[#5b41de]' : 'border-[#d8cfff] text-[#8a84a3]'
                }`}
              >
                {matching ? 'Matching…' : 'Unassigned'}
              </span>
            )}
          </li>
        );
      })}
    </ul>
    <p className={`mt-4 flex items-center gap-2 text-[13px] font-medium text-[#0a6e58] ${appear(e >= ASSIGN_DONE)}`}>
      <Check className="h-4 w-4" strokeWidth={3} />
      Workload balanced, nobody over capacity
    </p>
  </div>
);

// ── Scene 3: follow up automatically ──────────────────────────────────────────

const FollowUpScene = ({ e }: { e: number }) => {
  // The bell rings each time a notification goes out.
  const sinceNote = Math.min(...NOTES.map((n) => (e >= n.at ? e - n.at : DONE)));
  const ring = sinceNote < 700 ? Math.sin(sinceNote / 45) * 14 * (1 - sinceNote / 700) : 0;
  return (
    <div className="h-full">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#efeaff] text-[#6a50e6]">
          <BellRing className="h-[18px] w-[18px]" style={{ transform: `rotate(${ring}deg)`, transformOrigin: '50% 10%' }} />
        </span>
        <div className="flex flex-col">
          <span className="text-sm font-semibold text-[#0e0b1f]">Follow-ups</span>
          <span className="text-xs text-[#8a84a3]">Vivian’s website · this week</span>
        </div>
      </div>
      <ul className="mt-4 flex flex-col gap-2.5">
        {NOTES.map((n) => (
          <li
            key={n.title}
            className={`flex items-center gap-3 rounded-[16px] border border-[#efebfa] bg-white px-3.5 py-3 shadow-[0_12px_24px_-18px_rgba(60,40,160,0.5)] ${appear(e >= n.at)}`}
          >
            <Avatar size={30} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-semibold text-[#0e0b1f]">{n.title}</span>
              <span className="truncate text-[13px] text-[#6b6585]">{n.text}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <span className="text-[11px] text-[#9a94b3]">now</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  n.toYou ? 'bg-[#efeaff] text-[#5b41de]' : 'bg-[#e7f8f2] text-[#0a6e58]'
                }`}
              >
                {n.toYou ? 'To you' : 'Sent'}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

// ── Status chip in the card header ────────────────────────────────────────────

const chipFor = (scene: number, e: number): { text: string; done: boolean } => {
  if (scene === 0) {
    if (e < CLICK) return { text: 'Listening…', done: false };
    return e < ROWS_START ? { text: 'Planning…', done: false } : { text: 'Plan ready', done: true };
  }
  if (scene === 1) return e < ASSIGN_DONE ? { text: 'Assigning…', done: false } : { text: '4 tasks assigned', done: true };
  return e < NOTES_DONE ? { text: 'Following up…', done: false } : { text: 'All caught up', done: true };
};

const SCENES = [PlanScene, AssignScene, FollowUpScene];

// ── The demo: animated card (left) + synced steps (right) ─────────────────────

export function AiOpsDemo() {
  const [ref, inView] = useInView<HTMLDivElement>();
  const [hovered, setHovered] = useState(false);
  const [reduce] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [state, setState] = useState({ active: 0, prev: -1, elapsed: 0 });
  const running = inView && !hovered && !reduce;

  useEffect(() => {
    if (!running) return undefined;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100); // a backgrounded tab doesn't skip a whole scene
      last = now;
      setState((s) => {
        const elapsed = s.elapsed + dt;
        return elapsed >= SCENE_MS[s.active]
          ? { active: (s.active + 1) % SCENE_MS.length, prev: s.active, elapsed: 0 }
          : { ...s, elapsed };
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  const { active, prev, elapsed } = state;
  // The active scene plays; the one sliding away stays finished; the rest wait at their start.
  const sceneElapsed = (i: number) => (reduce ? DONE : i === active ? elapsed : i === prev ? DONE : 0);
  const chip = chipFor(active, sceneElapsed(active));
  const goTo = (i: number) => setState((s) => ({ active: i, prev: s.active === i ? -1 : s.active, elapsed: 0 }));
  // Hover pauses the loop, for real pointers only (a tap on a phone would leave it paused).
  const hoverProps = {
    onPointerEnter: (ev: ReactPointerEvent) => {
      if (ev.pointerType === 'mouse') setHovered(true);
    },
    onPointerLeave: () => setHovered(false),
  };

  return (
    <>
      {/* data-reveal-item: reveals as one unit, so the off-screen scenes aren't caught by the scroll reveal. */}
      <div
        ref={ref}
        data-reveal-item
        {...hoverProps}
        className="overflow-hidden rounded-[22px] bg-white p-5 shadow-[0_1px_2px_rgba(14,11,31,0.06)] md:p-8"
        aria-hidden="true"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#efeaff]">
              <img src="/landing/icon-sparkle.svg" alt="" width={18} height={18} />
            </span>
            <span className="text-sm font-semibold text-[#0e0b1f]">AI Ops Manager</span>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors duration-300 ${
              chip.done ? 'bg-[#e7f8f2] text-[#0a6e58]' : 'bg-[#efeaff] text-[#5b41de]'
            }`}
          >
            {chip.text}
          </span>
        </div>

        <div className="mt-5 h-[318px] overflow-hidden">
          <div
            className="flex h-full transition-transform duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none"
            style={{ transform: `translateX(-${active * 100}%)` }}
          >
            {SCENES.map((Scene, i) => (
              <div key={AI_STEPS[i].title} className="h-full w-full shrink-0 px-px">
                <Scene e={sceneElapsed(i)} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* What it does, over an oversized rocket watermark cropped by the corner. */}
      <div className="relative flex flex-col justify-center overflow-hidden rounded-[22px]" {...hoverProps}>
        <Rocket
          aria-hidden="true"
          strokeWidth={0.75}
          className="pointer-events-none absolute -bottom-16 -right-14 h-[300px] w-[300px] text-[#6a50e6] opacity-[0.04] md:h-[360px] md:w-[360px]"
        />
        <ol className="relative flex flex-col justify-center gap-3 px-2 py-4 md:px-4 lg:py-6">
          {AI_STEPS.map((s, i) => {
            const on = i === active;
            return (
              <li key={s.title}>
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  aria-current={on ? 'step' : undefined}
                  className={`relative flex w-full gap-4 rounded-2xl p-3 text-left transition-opacity duration-300 md:p-4 ${
                    on ? 'opacity-100' : 'opacity-60 hover:opacity-90'
                  }`}
                >
                  {i < AI_STEPS.length - 1 && (
                    <span className="absolute -bottom-[18px] left-[31px] top-[60px] w-px bg-[#ddd4ff] md:left-[35px] md:top-[64px]" aria-hidden="true" />
                  )}
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold transition-colors duration-300 ${
                      on ? 'bg-[#6a50e6] text-white shadow-[0_0_0_5px_#efebff]' : 'border border-[#e2d9ff] bg-white text-[#5b41de]'
                    }`}
                  >
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="text-[19px] font-semibold text-[#0e0b1f]">{s.title}</span>
                    <span className="text-[15px] leading-[1.55] text-[#5e5878]">{s.text}</span>
                    {on && !reduce && (
                      <span className="mt-1 block h-[3px] overflow-hidden rounded-[3px] bg-[#efebff]" aria-hidden="true">
                        <span
                          className="block h-full rounded-[3px] bg-gradient-to-r from-[#7159e8] to-[#18e4bb]"
                          style={{ width: `${Math.min(100, (elapsed / SCENE_MS[i]) * 100)}%` }}
                        />
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}
