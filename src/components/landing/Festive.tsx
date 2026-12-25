import { useEffect, useRef, useState, type CSSProperties } from 'react';

// Seasonal touches for the landing page. They render nothing outside the festive season.
// The animations live in index.css under "Landing: festive snowflakes".

// Festive season: 1 December through 6 January (Christmas and New Year), every year, in the visitor's local time.
export const isFestiveSeason = (date: Date = new Date()) => {
  const month = date.getMonth(); // 0 = January, 11 = December
  return month === 11 || (month === 0 && date.getDate() <= 6);
};

/**
 * A Santa hat sized to the 28px logo badge: the white brim overhangs the badge by ~3px a side and
 * sits just over its top edge, with the tip flopping to the right. Drops in with a bounce on load.
 * Place it inside the badge, which must be `relative`.
 */
export function SantaHat() {
  if (!isFestiveSeason()) return null;
  return (
    <svg
      aria-hidden="true"
      className="festive-hat pointer-events-none absolute -left-[4px] -top-[23px] h-[31px] w-[40px]"
      viewBox="0 0 36 28"
    >
      {/* hat body, tip flopping right */}
      <path
        d="M4 21 C6 11 13 4 22 3.4 C27 3 31 5.2 32.6 9.6 C30.2 8.2 27.6 8.8 26.6 11.4 C25.9 14.4 26.8 17.8 28 21 Z"
        fill="#d62839"
      />
      {/* soft highlight on the left of the body */}
      <path d="M9.5 21 C11.5 13 15.5 7.6 21 5.4 C17 9.4 15 14.6 14.8 21 Z" fill="#ef5363" opacity="0.55" />
      {/* fur brim, the same width as the badge */}
      <rect x="1" y="18.6" width="30" height="7.4" rx="3.7" fill="#ffffff" stroke="#e4def5" strokeWidth="0.8" />
      {/* pompom */}
      <circle cx="32.6" cy="10" r="3.3" fill="#ffffff" stroke="#e4def5" strokeWidth="0.8" />
    </svg>
  );
}

// The snow ledge on the dashboard mock registers here, so page snowflakes that reach it land in its pile.
// Returns true when the flake at that viewport point landed (the flake then restarts at the top).
type LedgeCatcher = (clientX: number, clientY: number) => boolean;
let ledgeCatcher: LedgeCatcher | null = null;
export const setLedgeCatcher = (catcher: LedgeCatcher | null) => {
  ledgeCatcher = catcher;
};

const FLAKE_COUNT = 18;

type Flake = {
  left: number; // fraction of screen width
  size: number; // px
  opacity: number;
  fallDuration: number; // s to cross the screen
  swayPeriod: number; // s
  sway: number; // px either side
  phase: number; // radians, so flakes don't sway in step
  spinDuration: number; // s, negative spins the other way
};

const makeFlakes = (): Flake[] =>
  Array.from({ length: FLAKE_COUNT }, () => ({
    left: Math.random(),
    size: 10 + Math.random() * 16,
    opacity: 0.45 + Math.random() * 0.4,
    fallDuration: 14 + Math.random() * 14,
    swayPeriod: 6 + Math.random() * 6,
    sway: 12 + Math.random() * 24,
    phase: Math.random() * Math.PI * 2,
    spinDuration: (8 + Math.random() * 10) * (Math.random() < 0.5 ? -1 : 1),
  }));

/**
 * Six-armed crystal snowflakes drifting, swaying and slowly spinning down the page; ones that reach
 * the snow ledge land on it. Fixed over the page, never takes clicks, hidden from screen readers
 * and reduced-motion users. The fall is driven from script so a flake knows where it is.
 */
export function Snowflakes() {
  const [flakes] = useState(makeFlakes);
  const nodes = useRef<(HTMLSpanElement | null)[]>([]);
  const inSeason = isFestiveSeason();

  useEffect(() => {
    if (!inSeason) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;

    const ys = flakes.map(() => Math.random() * window.innerHeight);
    const lefts = flakes.map((f) => f.left);
    let last = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      flakes.forEach((f, i) => {
        const el = nodes.current[i];
        if (!el) return;
        ys[i] += ((vh + 80) / f.fallDuration) * dt;
        const x = lefts[i] * vw + Math.sin((now / 1000 / f.swayPeriod) * Math.PI * 2 + f.phase) * f.sway;
        const landed = ledgeCatcher?.(x + f.size / 2, ys[i] + f.size / 2) ?? false;
        if (landed || ys[i] > vh + 40) {
          ys[i] = -40 - Math.random() * 60;
          lefts[i] = Math.random();
        }
        el.style.transform = `translate3d(${x}px, ${ys[i]}px, 0)`;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inSeason, flakes]);

  if (!inSeason) return null;

  return (
    <div aria-hidden="true" className="festive-snowflakes pointer-events-none fixed inset-0 z-[45] overflow-hidden">
      {flakes.map((f, i) => (
        <span
          key={i}
          ref={(el) => {
            nodes.current[i] = el;
          }}
          className="festive-snowflake"
          style={{ opacity: f.opacity, transform: 'translate3d(-100px, -100px, 0)' }}
        >
          <SnowflakeCrystal size={f.size} spinDuration={f.spinDuration} />
        </span>
      ))}
    </div>
  );
}

const ARM_ANGLES = [0, 60, 120, 180, 240, 300];

function SnowflakeCrystal({ size, spinDuration }: { size: number; spinDuration: number }) {
  const style: CSSProperties = {
    animationDuration: `${Math.abs(spinDuration)}s`,
    animationDirection: spinDuration < 0 ? 'reverse' : 'normal',
  };
  return (
    <svg
      className="festive-snowflake__crystal"
      style={style}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#8f7ef0"
      strokeWidth={1.4}
      strokeLinecap="round"
    >
      {ARM_ANGLES.map((angle) => (
        <g key={angle} transform={`rotate(${angle} 12 12)`}>
          <path d="M12 12 V2" />
          <path d="M12 5.5 L9.6 3.4 M12 5.5 L14.4 3.4" />
          <path d="M12 8.5 L10.3 7 M12 8.5 L13.7 7" />
        </g>
      ))}
      <circle cx="12" cy="12" r="1.2" fill="#8f7ef0" stroke="none" />
    </svg>
  );
}
