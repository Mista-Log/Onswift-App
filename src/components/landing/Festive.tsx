import { useState, type CSSProperties } from 'react';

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

const FLAKE_COUNT = 18;

type Flake = {
  left: number; // % of screen width
  size: number; // px
  opacity: number;
  fallDuration: number; // s
  fallDelay: number; // s, negative so flakes are already mid-fall on page load
  swayDuration: number; // s
  sway: number; // px either side
  spinDuration: number; // s, negative spins the other way
};

const makeFlakes = (): Flake[] =>
  Array.from({ length: FLAKE_COUNT }, () => {
    const fallDuration = 14 + Math.random() * 14;
    return {
      left: Math.random() * 100,
      size: 10 + Math.random() * 16,
      opacity: 0.45 + Math.random() * 0.4,
      fallDuration,
      fallDelay: -Math.random() * fallDuration,
      swayDuration: 3 + Math.random() * 3,
      sway: 12 + Math.random() * 24,
      spinDuration: (8 + Math.random() * 10) * (Math.random() < 0.5 ? -1 : 1),
    };
  });

/**
 * Six-armed crystal snowflakes drifting, swaying and slowly spinning down the page.
 * Fixed over the page, never takes clicks, hidden from screen readers and reduced-motion users.
 */
export function Snowflakes() {
  const [flakes] = useState(makeFlakes);
  if (!isFestiveSeason()) return null;

  return (
    <div aria-hidden="true" className="festive-snowflakes pointer-events-none fixed inset-0 z-[45] overflow-hidden">
      {flakes.map((f, i) => (
        <span
          key={i}
          className="festive-snowflake"
          style={
            {
              left: `${f.left}%`,
              opacity: f.opacity,
              '--fall-duration': `${f.fallDuration}s`,
              '--fall-delay': `${f.fallDelay}s`,
              '--sway-duration': `${f.swayDuration}s`,
              '--sway': `${f.sway}px`,
              '--spin-duration': `${Math.abs(f.spinDuration)}s`,
            } as CSSProperties
          }
        >
          <span className="festive-snowflake__sway">
            <SnowflakeCrystal size={f.size} reverse={f.spinDuration < 0} />
          </span>
        </span>
      ))}
    </div>
  );
}

const ARM_ANGLES = [0, 60, 120, 180, 240, 300];

function SnowflakeCrystal({ size, reverse }: { size: number; reverse: boolean }) {
  return (
    <svg
      className="festive-snowflake__crystal"
      style={reverse ? { animationDirection: 'reverse' } : undefined}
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
