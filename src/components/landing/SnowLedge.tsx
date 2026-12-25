import { useEffect, useRef, useState } from 'react';
import { isFestiveSeason, setLedgeCatcher } from './Festive';

/*
 * Festive snow piled on the top edge of the landing page's dashboard mock.
 *
 * The pile is a row of column heights along the frame's top edge. Snow keeps falling onto it
 * (its own fine dust plus the page snowflakes that reach it), steep steps slide downhill, and
 * whatever reaches either end spills off and falls.
 *
 * Playing with it:
 * - A mouse moving through the snow plows it sideways; enough plowed snow pops out as a snowball
 *   that grows as it rolls over the pile.
 * - A tap or click on the snow rolls a snowball from the snow there (this is how phones play).
 * - Grab a snowball (mouse) and drop it on another to stack them. Two or three balls make a
 *   snowman that wears a Santa hat and watches the cursor. A fourth ball is too many: the stack
 *   scatters. A tap or click on a ball hops it onto the nearest snowman or ball instead.
 * - A fast snowball knocks a snowman over.
 * - On first view a demo cursor shows the move once, unless the visitor gets there first.
 *
 * Only the thin strip above the frame takes the pointer, so the dashboard demo below keeps
 * working. Festive season only; skipped for reduced motion; hidden from screen readers.
 */

// Geometry, in CSS px.
const COL = 4; // width of one snow column
const DRAW_ABOVE = 150; // canvas space above the frame's top edge (tall enough for a 3-ball snowman)
const HIT_ABOVE = 72; // the play strip above the edge; kept short so it never covers the hero buttons
const HIT_BELOW = 6; // how far the play strip reaches down into the frame's glass rim
const BELOW = 170; // canvas space below the edge, for snow falling off the ends
const SIDE = 24; // canvas overhang past each side of the frame (the page's px-6 gutter)
const INSET = 14; // keep the pile off the frame's rounded top corners

// Pile behaviour.
export const MAX_H = 26; // deepest the pile gets; above this it slides toward the ends
export const EDGE_H = 5; // the most the two end columns hold before snow spills off
export const MAX_SLOPE = 2.4; // steepest step between neighbouring columns
const START_H = 9;
const REACH = 10; // how far above the surface the cursor still plows
const SCOOP = 0.55; // share of a column the cursor scoops as it passes
const SPILL_CHUNK = 24; // spilled snow (px²) gathered before a falling clump is shown

// Snowballs and snowmen.
const BALL_MIN_AREA = 170;
export const BALL_MAX_R = 22;
export const MAX_STACK = 3; // a fourth ball on a snowman scatters it
const MAX_BALLS = 12;
const GRAVITY = 1400;
const KNOCK_SPEED = 150; // a ball this fast topples a snowman it hits
const HOP_TIME = 0.55; // s for a tapped ball to hop onto a snowman

// Snowfall onto the ledge.
const DUST_PER_SEC_PER_1000PX = 28;
const DUST_AREA = 2.2;
const FLAKE_AREA = 16;

// The one-time demo cursor.
const DEMO_DELAY = 2.6; // s after the ledge is first on screen
const DEMO_COLOR = '#6a50e6';

// The Santa hat, the same shapes as SantaHat in Festive.tsx (viewBox 36×28, brim centre 16,22.3).
const HAT_BODY = 'M4 21 C6 11 13 4 22 3.4 C27 3 31 5.2 32.6 9.6 C30.2 8.2 27.6 8.8 26.6 11.4 C25.9 14.4 26.8 17.8 28 21 Z';
const HAT_SHINE = 'M9.5 21 C11.5 13 15.5 7.6 21 5.4 C17 9.4 15 14.6 14.8 21 Z';

export const ballRadius = (area: number) => Math.min(BALL_MAX_R, Math.sqrt(Math.max(0, area) / Math.PI));

/** Launch velocity that carries a ball from one point to another in `time` seconds under gravity. */
export function launchVelocity(dx: number, dy: number, time: number, gravity = GRAVITY) {
  return { vx: dx / time, vy: (dy - 0.5 * gravity * time * time) / time };
}

/**
 * One settling step: steep steps slide downhill, snow deeper than MAX_H slides toward the nearer
 * end, and the end columns spill anything over EDGE_H. Returns the snow (px²) that spilled off
 * each end; everything else stays in the pile.
 */
export function settle(h: Float32Array): { left: number; right: number } {
  const n = h.length;
  let left = 0;
  let right = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n - 1; i++) {
      const d = h[i] - h[i + 1];
      const ad = Math.abs(d);
      if (ad <= MAX_SLOPE) continue;
      const m = (ad - MAX_SLOPE) * 0.25;
      if (d > 0) {
        h[i] -= m;
        h[i + 1] += m;
      } else {
        h[i] += m;
        h[i + 1] -= m;
      }
    }
  }
  const mid = n / 2;
  for (let i = 0; i < n; i++) {
    if (h[i] <= MAX_H) continue;
    const extra = h[i] - MAX_H;
    h[i] = MAX_H;
    const j = i < mid ? i - 1 : i + 1;
    if (j < 0) left += extra * COL;
    else if (j >= n) right += extra * COL;
    else h[j] += extra;
  }
  if (h[0] > EDGE_H) {
    left += (h[0] - EDGE_H) * COL;
    h[0] = EDGE_H;
  }
  if (h[n - 1] > EDGE_H) {
    right += (h[n - 1] - EDGE_H) * COL;
    h[n - 1] = EDGE_H;
  }
  return { left, right };
}

type Ball = {
  x: number;
  y: number;
  r: number;
  area: number;
  vx: number;
  vy: number;
  angle: number;
  born: number;
  below: Ball | null; // the ball it is stacked on
  air: boolean; // thrown, dropped or scattered, on its way down
  held: boolean; // in the visitor's grip
  falling: boolean; // went off an end of the ledge
  noStackUntil: number; // scattered balls don't re-stack straight away
  blinkSeed: number;
};
type Bit = { x: number; y: number; vx: number; vy: number; r: number; life: number; max: number };
type Dust = { x: number; y: number; vy: number; phase: number };

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function SnowLedge() {
  const [enabled] = useState(
    () => isFestiveSeason() && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hitRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled) return undefined;
    const canvas = canvasRef.current;
    const hit = hitRef.current;
    const ctx = canvas?.getContext('2d');
    const frameEl = canvas?.parentElement;
    if (!canvas || !hit || !ctx || !frameEl) return undefined;

    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const ch = DRAW_ABOVE + BELOW;
    const edgeY = DRAW_ABOVE; // the frame's top edge, in canvas coordinates
    const stripTop = edgeY - HIT_ABOVE;
    let cw = 0;
    let left0 = SIDE + INSET; // canvas x where the pile starts
    let w = 0; // pile width
    let n = 0; // number of columns
    let h = new Float32Array(0);
    let rect = canvas.getBoundingClientRect();
    let visible = true;
    let clock = 0; // s of simulated (on-screen) time

    const balls: Ball[] = [];
    const bits: Bit[] = [];
    const dust: Dust[] = [];
    let dustDebt = 0;
    let spillLeft = 0;
    let spillRight = 0;

    const pointer = {
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      inside: false,
      isMouse: true,
      vx: 0,
      vy: 0,
      idle: 0,
      downX: 0,
      downY: 0,
      downT: 0,
    };
    let held: Ball | null = null;
    let carry = 0; // snow being plowed in front of the cursor, px²
    let carryDir = 0;
    const gaze = { x: 0, y: 0, known: false }; // where snowmen look, anywhere on the page
    const demo = { state: 'waiting' as 'waiting' | 'running' | 'done', t: 0, startX: 0, tapped: false, alpha: 0 };

    // ── Pile helpers ──
    const colOf = (x: number) => clamp(Math.floor((x - left0) / COL), 0, n - 1);
    const heightAt = (x: number) => {
      const f = (x - left0) / COL - 0.5;
      const i = Math.floor(f);
      const t = f - i;
      const a = h[clamp(i, 0, n - 1)];
      const b = h[clamp(i + 1, 0, n - 1)];
      return a + (b - a) * t;
    };
    const surfaceY = (x: number) => edgeY - heightAt(x);
    const onLedge = (x: number) => x >= left0 && x <= left0 + w;
    const deposit = (x: number, area: number) => {
      const c = colOf(x);
      const weights = [0.1, 0.2, 0.4, 0.2, 0.1];
      weights.forEach((wt, k) => {
        const j = clamp(c + k - 2, 0, n - 1);
        h[j] += (area * wt) / COL;
      });
    };

    // ── Particles ──
    const puff = (x: number, y: number, count: number, spread: number) => {
      for (let i = 0; i < count; i++) {
        const max = 0.4 + Math.random() * 0.4;
        bits.push({
          x,
          y,
          vx: (Math.random() - 0.5) * spread,
          vy: -Math.random() * spread * 0.8,
          r: 1 + Math.random() * 1.4,
          life: max,
          max,
        });
      }
    };
    const clump = (x: number, y: number, area: number, dir: number) => {
      bits.push({ x, y, vx: dir * (30 + Math.random() * 40), vy: -20, r: clamp(Math.sqrt(area / Math.PI), 2, 6), life: 2, max: 2 });
    };

    // ── Stacks ──
    const above = (b: Ball) => balls.find((o) => o.below === b) ?? null;
    const topOf = (b: Ball) => {
      let t = b;
      for (let next = above(t); next; next = above(t)) t = next;
      return t;
    };
    const bottomOf = (b: Ball) => {
      let t = b;
      while (t.below) t = t.below;
      return t;
    };
    const stackOf = (b: Ball) => {
      const out: Ball[] = [];
      for (let t: Ball | null = bottomOf(b); t; t = above(t)) out.push(t);
      return out;
    };
    const onGround = (b: Ball) => !b.below && !b.air && !b.held && !b.falling;
    const launch = (stack: Ball[], dirX: number | null) => {
      stack.forEach((b) => {
        b.below = null;
        b.held = false;
        b.air = true;
        b.vx = dirX === null ? (Math.random() - 0.5) * 520 : dirX * (120 + Math.random() * 140) + (Math.random() - 0.5) * 60;
        b.vy = -(220 + Math.random() * 260);
        b.noStackUntil = clock + 0.8;
      });
      const head = stack[stack.length - 1];
      puff(head.x, head.y, 14, 180);
    };

    // ── Snowballs ──
    const addBall = (x: number, area: number, vx: number) => {
      const maxArea = Math.PI * BALL_MAX_R * BALL_MAX_R;
      if (area > maxArea) {
        deposit(x, area - maxArea);
        area = maxArea;
      }
      const r = ballRadius(area);
      balls.push({
        x,
        y: surfaceY(x) - r,
        r,
        area,
        vx,
        vy: 0,
        angle: 0,
        born: clock,
        below: null,
        air: false,
        held: false,
        falling: false,
        noStackUntil: 0,
        blinkSeed: Math.random() * 10,
      });
      const live = balls.filter((b) => !b.falling);
      if (live.length > MAX_BALLS) {
        // Too many: the oldest loose ball (never part of a snowman) crumbles back into the pile.
        const loose = live.filter((b) => onGround(b) && !above(b));
        if (loose.length) {
          const oldest = loose.reduce((a, b) => (a.born < b.born ? a : b));
          deposit(oldest.x, oldest.area);
          puff(oldest.x, oldest.y, 8, 90);
          balls.splice(balls.indexOf(oldest), 1);
        }
      }
    };
    const dropCarry = () => {
      if (carry > 0) deposit(clamp(pointer.x + carryDir * 8, left0, left0 + w), carry);
      carry = 0;
      carryDir = 0;
    };
    const tapBall = (x: number) => {
      if (!onLedge(x)) return;
      let area = 0;
      const c = colOf(x);
      for (let k = -5; k <= 5; k++) {
        const j = c + k;
        if (j < 0 || j >= n) continue;
        const take = h[j] * 0.6;
        h[j] -= take;
        area += take * COL;
      }
      const dir = Math.random() < 0.5 ? -1 : 1;
      puff(x, surfaceY(x), 6, 80);
      // A tap always makes a ball, topping up a thin patch so it isn't a crumb.
      addBall(x, Math.max(area, BALL_MIN_AREA), dir * (160 + Math.random() * 120));
    };
    // A tapped ball hops onto the nearest other snowman or ball (the tap-only way to build).
    const hop = (b: Ball) => {
      const own = new Set(stackOf(b));
      const tops = balls.filter((o) => !own.has(o) && !o.air && !o.held && !o.falling && !above(o));
      b.below = null;
      b.held = false;
      b.air = true;
      b.noStackUntil = 0;
      if (!tops.length) {
        b.vx = 0;
        b.vy = -260;
        return;
      }
      const target = tops.reduce((a, o) => (Math.abs(o.x - b.x) < Math.abs(a.x - b.x) ? o : a));
      const v = launchVelocity(target.x - b.x, target.y - target.r - b.r * 0.6 - b.y, HOP_TIME);
      b.vx = v.vx;
      b.vy = v.vy;
    };
    const ballAt = (x: number, y: number) => {
      const hits = balls.filter((b) => !b.falling && Math.hypot(b.x - x, b.y - y) < b.r + 4);
      return hits.length ? hits.reduce((a, b) => (b.y < a.y ? b : a)) : null;
    };

    // ── Sizing ──
    const resize = () => {
      const frameW = frameEl.clientWidth;
      const newN = Math.max(8, Math.floor((frameW - 2 * INSET) / COL));
      const next = new Float32Array(newN);
      for (let i = 0; i < newN; i++) {
        if (n) {
          next[i] = h[Math.min(n - 1, Math.floor((i * n) / newN))];
        } else {
          const taper = Math.min(1, Math.min(i, newN - 1 - i) / 6);
          const wave = START_H + 2.5 * Math.sin(i * 0.15) + 1.5 * Math.sin(i * 0.047 + 1);
          next[i] = EDGE_H + (wave - EDGE_H) * taper;
        }
      }
      const oldLeft = left0;
      h = next;
      n = newN;
      w = n * COL;
      left0 = SIDE + (frameW - w) / 2;
      balls.forEach((b) => (b.x = clamp(b.x - oldLeft + left0, left0, left0 + w)));
      cw = frameW + 2 * SIDE;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      canvas.style.width = `${cw}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // ── Pointer (only the strip above the frame; a held ball is tracked anywhere) ──
    const local = (clientX: number, clientY: number) => ({ x: clientX - rect.left, y: clientY - rect.top });
    const endDemo = () => {
      if (demo.state === 'running') {
        dropCarry();
        pointer.inside = false;
      }
      demo.state = 'done';
    };
    const onMove = (e: PointerEvent) => {
      rect = canvas.getBoundingClientRect();
      endDemo();
      const p = local(e.clientX, e.clientY);
      if (!pointer.inside) {
        pointer.prevX = p.x;
        pointer.prevY = p.y;
      }
      pointer.x = p.x;
      pointer.y = p.y;
      pointer.inside = true;
      pointer.isMouse = e.pointerType !== 'touch';
      if (!held) hit.style.cursor = carry > 0 ? 'grabbing' : 'grab';
    };
    const onLeave = () => {
      if (held) return; // still dragging (pointer capture)
      dropCarry();
      pointer.inside = false;
      pointer.vx = 0;
    };
    const onDown = (e: PointerEvent) => {
      rect = canvas.getBoundingClientRect();
      endDemo();
      pointer.downX = e.clientX;
      pointer.downY = e.clientY;
      pointer.downT = performance.now();
      if (e.pointerType === 'touch') return; // phones: taps only
      const p = local(e.clientX, e.clientY);
      const target = ballAt(p.x, p.y);
      if (!target) return;
      e.preventDefault();
      dropCarry();
      held = topOf(target); // grabbing a snowman lifts its top ball
      held.below = null;
      held.held = true;
      held.air = false;
      hit.setPointerCapture?.(e.pointerId);
      hit.style.cursor = 'grabbing';
    };
    const onUp = (e: PointerEvent) => {
      const quick = performance.now() - pointer.downT < 350;
      const still = Math.hypot(e.clientX - pointer.downX, e.clientY - pointer.downY) < 12;
      if (held) {
        const b = held;
        held = null;
        hit.releasePointerCapture?.(e.pointerId);
        hit.style.cursor = 'grab';
        if (quick && still) {
          hop(b);
        } else {
          b.held = false;
          b.air = true;
          b.vx = clamp(pointer.vx * 0.4, -500, 500);
          b.vy = clamp(pointer.vy * 0.4, -500, 500);
          b.noStackUntil = 0;
        }
        return;
      }
      if (!quick || !still) return;
      const p = local(e.clientX, e.clientY);
      const target = ballAt(p.x, p.y);
      if (target) hop(topOf(target));
      else tapBall(p.x);
    };
    const onGaze = (e: PointerEvent) => {
      gaze.x = e.clientX;
      gaze.y = e.clientY;
      gaze.known = true;
    };
    hit.addEventListener('pointermove', onMove);
    hit.addEventListener('pointerleave', onLeave);
    hit.addEventListener('pointerdown', onDown);
    hit.addEventListener('pointerup', onUp);
    window.addEventListener('pointermove', onGaze, { passive: true });

    // ── Page snowflakes land here ──
    setLedgeCatcher((clientX, clientY) => {
      if (!visible || !n) return false;
      const { x, y } = local(clientX, clientY);
      if (!onLedge(x)) return false;
      const s = surfaceY(x);
      if (y < s - 2 || y > edgeY + 6) return false;
      deposit(x, FLAKE_AREA);
      puff(x, s, 4, 50);
      return true;
    });

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(frameEl);
    if (!ro) window.addEventListener('resize', resize);
    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
          })
        : null;
    io?.observe(canvas);

    // ── Simulation ──
    const trackPointer = (dt: number) => {
      if (dt <= 0) return;
      pointer.vx = pointer.vx * 0.6 + ((pointer.x - pointer.prevX) / dt) * 0.4;
      pointer.vy = pointer.vy * 0.6 + ((pointer.y - pointer.prevY) / dt) * 0.4;
    };

    const plow = (dt: number) => {
      const dx = pointer.x - pointer.prevX;
      trackPointer(dt);
      if (!pointer.inside || !pointer.isMouse || held) {
        pointer.prevX = pointer.x;
        pointer.prevY = pointer.y;
        return;
      }
      const dir = Math.sign(dx);
      if (dir !== 0 && carryDir !== 0 && dir !== carryDir) dropCarry();
      if (dir !== 0) {
        const a = Math.min(pointer.prevX, pointer.x);
        const b = Math.max(pointer.prevX, pointer.x);
        for (let x = a; x <= b; x += COL) {
          if (!onLedge(x)) continue;
          const j = colOf(x);
          if (pointer.y < edgeY - h[j] - REACH) continue; // cursor is above the snow
          const take = h[j] * SCOOP;
          h[j] -= take;
          carry += take * COL;
          carryDir = dir;
        }
        pointer.idle = 0;
      } else {
        pointer.idle += dt;
        if (pointer.idle > 0.25) dropCarry();
      }
      pointer.prevX = pointer.x;
      pointer.prevY = pointer.y;

      if (carry > 0 && !onLedge(pointer.x + carryDir * 8)) {
        // Plowed off the end: it falls.
        clump(pointer.x + carryDir * 8, edgeY - 6, carry, carryDir);
        carry = 0;
      } else if (carry >= BALL_MIN_AREA && Math.abs(pointer.vx) > 40) {
        const r = ballRadius(carry);
        addBall(clamp(pointer.x + carryDir * (r + 3), left0, left0 + w), carry, clamp(pointer.vx, -600, 600));
        carry = 0;
      }
    };

    // Try to land a falling ball on a snowman or ball below it.
    const tryStack = (b: Ball) => {
      if (b.vy <= 0 || clock < b.noStackUntil) return false;
      const own = new Set(stackOf(b));
      const target = balls.find(
        (o) =>
          !own.has(o) &&
          !o.air &&
          !o.held &&
          !o.falling &&
          !above(o) &&
          Math.abs(b.x - o.x) < o.r * 0.85 + b.r * 0.3 &&
          b.y < o.y &&
          b.y + b.r >= o.y - o.r * 0.6
      );
      if (!target) return false;
      b.below = target;
      b.air = false;
      b.vx = 0;
      b.vy = 0;
      const stack = stackOf(target);
      if (stack.length > MAX_STACK) launch(stack, null); // too tall: it scatters
      else puff(b.x, b.y + b.r, 5, 60);
      return true;
    };

    const stepBalls = (dt: number) => {
      for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i];
        if (b.held) {
          b.x += (clamp(pointer.x, b.r, cw - b.r) - b.x) * Math.min(1, dt * 25);
          b.y += (clamp(pointer.y, b.r, edgeY - b.r) - b.y) * Math.min(1, dt * 25);
          continue;
        }
        if (b.falling) {
          b.vy += GRAVITY * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.angle += (b.vx * dt) / b.r;
          if (b.y > edgeY + BELOW - 40) {
            puff(b.x, b.y, 6 + Math.round(b.r / 2), 140);
            if (held === b) held = null;
            balls.splice(i, 1);
            balls.forEach((o) => {
              if (o.below === b) {
                o.below = null;
                o.air = true;
              }
            });
          }
          continue;
        }
        if (b.below) {
          // Stacked: sits on the ball below, a little sunk in.
          b.x += (b.below.x - b.x) * Math.min(1, dt * 20);
          b.y = b.below.y - b.below.r - b.r * 0.78;
          b.vx = 0;
          continue;
        }
        if (b.air) {
          b.vy += GRAVITY * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.angle += (b.vx * dt) / b.r;
          if (!onLedge(b.x) && b.y + b.r > edgeY) {
            b.air = false;
            b.falling = true;
            continue;
          }
          if (tryStack(b)) continue;
          if (onLedge(b.x) && b.vy > 0 && b.y >= surfaceY(b.x) - b.r + 2) {
            b.air = false;
            b.vy = 0;
            b.vx *= 0.4;
            b.y = surfaceY(b.x) - b.r + 2;
            puff(b.x, b.y + b.r, 4, 60);
          }
          continue;
        }

        // On the ledge.
        const isBase = !!above(b);
        if (!isBase) {
          // The cursor shoves a loose ball it runs into.
          if (pointer.inside && pointer.isMouse && !held && Math.abs(pointer.vx) > 20) {
            const dx = b.x - pointer.x;
            if (Math.hypot(dx, b.y - pointer.y) < b.r + 6 && Math.sign(dx) === Math.sign(pointer.vx)) {
              b.vx = clamp(pointer.vx * 1.05, -650, 650);
            }
          }
          const slope = (heightAt(b.x + 3) - heightAt(b.x - 3)) / 6; // > 0: uphill to the right
          b.vx -= slope * 260 * dt;
          b.vx *= Math.exp(-1.4 * dt);
          if (Math.abs(b.vx) < 2) b.vx = 0;
        } else {
          b.vx = 0; // a snowman's base stays put
        }
        const dist = Math.abs(b.vx * dt);
        b.x += b.vx * dt;
        b.angle += (b.vx * dt) / b.r;
        if (!onLedge(b.x)) {
          b.falling = true;
          b.vy = -20;
          continue;
        }
        if (b.r < BALL_MAX_R && dist > 0) {
          // Rolling picks up the snow underneath.
          const j = colOf(b.x);
          const gain = Math.min(h[j] * COL * 0.9, h[j] * dist * 0.45);
          h[j] -= gain / COL;
          b.area += gain;
          b.r = ballRadius(b.area);
        }
        const target = surfaceY(b.x) - b.r + 2; // sits a little into the snow
        b.y += (target - b.y) * Math.min(1, dt * 18);
      }

      // Balls along the ledge bump into each other; a fast one knocks a snowman over.
      const ground = balls.filter(onGround).sort((a, b) => a.x - b.x);
      for (let i = 0; i < ground.length - 1; i++) {
        const a = ground[i];
        const b = ground[i + 1];
        const overlap = a.r + b.r - (b.x - a.x);
        if (overlap <= 0) continue;
        const aBase = !!above(a);
        const bBase = !!above(b);
        if (aBase || bBase) {
          if (aBase && bBase) {
            a.x -= overlap / 2;
            b.x += overlap / 2;
            continue;
          }
          const base = aBase ? a : b;
          const other = aBase ? b : a;
          const speed = Math.abs(other.vx);
          const towards = Math.sign(base.x - other.x) === Math.sign(other.vx);
          if (towards && speed > KNOCK_SPEED) {
            launch(stackOf(base), Math.sign(other.vx));
            other.vx *= 0.3;
          } else {
            other.x += (other === a ? -1 : 1) * overlap;
            other.vx *= -0.4;
          }
          continue;
        }
        a.x -= overlap / 2;
        b.x += overlap / 2;
        if (a.vx > b.vx) {
          const m1 = a.area;
          const m2 = b.area;
          const v1 = ((m1 - m2) * a.vx + 2 * m2 * b.vx) / (m1 + m2);
          const v2 = ((m2 - m1) * b.vx + 2 * m1 * a.vx) / (m1 + m2);
          a.vx = v1 * 0.8;
          b.vx = v2 * 0.8;
        }
      }
    };

    const stepSnowfall = (dt: number) => {
      dustDebt += DUST_PER_SEC_PER_1000PX * (w / 1000) * dt;
      while (dustDebt >= 1) {
        dustDebt -= 1;
        dust.push({ x: left0 + Math.random() * w, y: stripTop, vy: 22 + Math.random() * 22, phase: Math.random() * 6.28 });
      }
      for (let i = dust.length - 1; i >= 0; i--) {
        const d = dust[i];
        d.y += d.vy * dt;
        d.x += Math.sin(d.phase + clock * 1.5) * 0.25;
        if (d.y >= surfaceY(d.x)) {
          deposit(d.x, DUST_AREA);
          dust.splice(i, 1);
        }
      }
    };

    const stepBits = (dt: number) => {
      for (let i = bits.length - 1; i >= 0; i--) {
        const p = bits[i];
        p.vy += GRAVITY * 0.6 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0 || p.y > ch) bits.splice(i, 1);
      }
    };

    const stepPile = () => {
      const spilled = settle(h);
      spillLeft += spilled.left;
      spillRight += spilled.right;
      if (spillLeft > SPILL_CHUNK) {
        clump(left0 - 2, edgeY - EDGE_H, spillLeft, -1);
        spillLeft = 0;
      }
      if (spillRight > SPILL_CHUNK) {
        clump(left0 + w + 2, edgeY - EDGE_H, spillRight, 1);
        spillRight = 0;
      }
    };

    // The demo cursor: glides in, plows a snowball (or taps one out on phones), glides away.
    const stepDemo = (dt: number) => {
      if (demo.state === 'waiting') {
        if (clock >= DEMO_DELAY) {
          demo.state = 'running';
          demo.t = 0;
          demo.startX = left0 + w * 0.72;
          pointer.x = pointer.prevX = demo.startX + 60;
          pointer.y = pointer.prevY = stripTop + 8;
        }
        return;
      }
      if (demo.state !== 'running') return;
      demo.t += dt;
      const t = demo.t;
      const sweep = Math.min(220, w * 0.4);
      pointer.isMouse = true;
      if (t < 0.7) {
        // Glide down to the snow.
        const k = t / 0.7;
        const e = k * k * (3 - 2 * k);
        pointer.inside = false;
        pointer.x = demo.startX + 60 * (1 - e);
        pointer.y = stripTop + 8 + (surfaceY(pointer.x) - 2 - stripTop - 8) * e;
        pointer.prevX = pointer.x;
        demo.alpha = Math.min(1, t / 0.3);
      } else if (t < 2.2) {
        const k = (t - 0.7) / 1.5;
        if (coarse) {
          pointer.inside = false;
          if (!demo.tapped && k > 0.2) {
            demo.tapped = true;
            tapBall(pointer.x);
          }
        } else {
          // Plow to the left through the snow.
          pointer.inside = true;
          pointer.x = demo.startX - sweep * k;
          pointer.y = surfaceY(pointer.x) - 2;
        }
      } else if (t < 3) {
        pointer.inside = false;
        dropCarry();
        pointer.y -= 90 * dt;
        demo.alpha = Math.max(0, 1 - (t - 2.2) / 0.8);
      } else {
        demo.state = 'done';
        pointer.inside = false;
      }
    };

    // ── Drawing ──
    const tracePileTop = () => {
      ctx.moveTo(left0, edgeY - h[0]);
      for (let i = 0; i < n - 1; i++) {
        const x1 = left0 + i * COL + COL / 2;
        ctx.quadraticCurveTo(x1, edgeY - h[i], x1 + COL / 2, edgeY - (h[i] + h[i + 1]) / 2);
      }
      ctx.lineTo(left0 + w, edgeY - h[n - 1]);
    };

    const snowGradient = (top: number, bottom: number) => {
      const g = ctx.createLinearGradient(0, top, 0, bottom);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#eeebfb');
      return g;
    };

    const roundRect = (x: number, y: number, rw: number, rh: number, r: number) => {
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + rw, y, x + rw, y + rh, r);
      ctx.arcTo(x + rw, y + rh, x, y + rh, r);
      ctx.arcTo(x, y + rh, x, y, r);
      ctx.arcTo(x, y, x + rw, y, r);
      ctx.closePath();
    };

    const drawBall = (b: Ball, shadow: boolean) => {
      if (shadow) {
        ctx.fillStyle = 'rgba(91, 63, 196, 0.10)';
        ctx.beginPath();
        ctx.ellipse(b.x, b.y + b.r - 1, b.r * 0.9, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const g = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.4, b.r * 0.1, b.x, b.y, b.r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.7, '#f4f2fd');
      g.addColorStop(1, '#dcd6f5');
      ctx.fillStyle = g;
      ctx.strokeStyle = 'rgba(130, 115, 230, 0.32)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (b.below || above(b)) return; // snowman bodies get buttons instead of speckles
      // Speckles turn with the ball so you can see it roll.
      ctx.fillStyle = 'rgba(143, 126, 240, 0.35)';
      for (let k = 0; k < 3; k++) {
        const a = b.angle + k * 2.1;
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(a) * b.r * 0.55, b.y + Math.sin(a) * b.r * 0.55, Math.max(0.8, b.r * 0.07), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // Which way a snowman's head looks: toward the cursor, wherever it is on the page.
    const lookOf = (head: Ball) => {
      if (!gaze.known) return { ux: 0.4, uy: 0, near: false, side: 1 };
      const g = local(gaze.x, gaze.y);
      const dx = g.x - head.x;
      const dy = g.y - head.y;
      const len = Math.hypot(dx, dy) || 1;
      return { ux: dx / len, uy: dy / len, near: len < 110, side: dx < 0 ? -1 : 1 };
    };

    const drawArms = (body: Ball, head: Ball) => {
      const look = lookOf(head);
      ctx.strokeStyle = '#7a5230';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.4, body.r * 0.11);
      [-1, 1].forEach((side) => {
        // The arm on the cursor's side waves when the cursor comes close.
        const lift = look.near && side === look.side ? 0.5 + Math.sin(clock * 12) * 0.35 : 0;
        // Canvas y points down, so "up" is toward -π/2: the right arm lifts by decreasing its
        // angle, the left arm (pointing the other way) by increasing it.
        const angle = side < 0 ? Math.PI + 0.45 + lift : -0.45 - lift;
        const sx = body.x + side * body.r * 0.75;
        const sy = body.y - body.r * 0.25;
        const len = body.r * 1.15;
        const ex = sx + Math.cos(angle) * len;
        const ey = sy + Math.sin(angle) * len;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        // A little twig near the hand.
        const tx = sx + Math.cos(angle) * len * 0.7;
        const ty = sy + Math.sin(angle) * len * 0.7;
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + Math.cos(angle - side * 0.8) * len * 0.3, ty + Math.sin(angle - side * 0.8) * len * 0.3);
        ctx.stroke();
      });
    };

    const drawHat = (head: Ball, ux: number) => {
      const s = (head.r * 1.9) / 30;
      ctx.save();
      ctx.translate(head.x, head.y - head.r * 0.72);
      ctx.rotate(-0.14 + ux * 0.06);
      ctx.scale(s, s);
      ctx.translate(-16, -22.3);
      ctx.fillStyle = '#d62839';
      ctx.fill(new Path2D(HAT_BODY));
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#ef5363';
      ctx.fill(new Path2D(HAT_SHINE));
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#e4def5';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      roundRect(1, 18.6, 30, 7.4, 3.7);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(32.6, 10, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const drawFace = (stack: Ball[]) => {
      const head = stack[stack.length - 1];
      const look = lookOf(head);
      const r = head.r;
      const coal = '#2b2540';
      // Eyes follow the cursor, with the odd blink.
      const blinking = (clock + head.blinkSeed) % 4 < 0.13;
      const eyeR = Math.max(1.1, r * 0.11);
      ctx.fillStyle = coal;
      ctx.strokeStyle = coal;
      [-1, 1].forEach((side) => {
        const ex = head.x + side * r * 0.32 + look.ux * r * 0.1;
        const ey = head.y - r * 0.2 + look.uy * r * 0.08;
        if (blinking) {
          ctx.lineWidth = Math.max(1, eyeR * 0.6);
          ctx.beginPath();
          ctx.moveTo(ex - eyeR, ey);
          ctx.lineTo(ex + eyeR, ey);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      // Carrot nose points the way it's looking.
      const nx = head.x + look.ux * r * 0.12;
      const ny = head.y + r * 0.05 + look.uy * r * 0.06;
      const dir = look.ux < 0 ? -1 : 1;
      ctx.fillStyle = '#f28c28';
      ctx.beginPath();
      ctx.moveTo(nx, ny - r * 0.1);
      ctx.lineTo(nx + dir * r * 0.62, ny + look.uy * r * 0.15);
      ctx.lineTo(nx, ny + r * 0.1);
      ctx.closePath();
      ctx.fill();
      // A smile of coal dots, curving up at the ends.
      ctx.fillStyle = coal;
      for (let k = -2; k <= 2; k++) {
        const sx = head.x + k * r * 0.14 + look.ux * r * 0.06;
        const sy = head.y + r * 0.42 - (2 - Math.abs(k)) * -r * 0.03 - Math.abs(k) * r * 0.05;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0.6, r * 0.05), 0, Math.PI * 2);
        ctx.fill();
      }
      // Coal buttons down the body.
      stack.slice(0, -1).forEach((b) => {
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.arc(b.x, b.y + k * b.r * 0.38, Math.max(0.8, b.r * 0.08), 0, Math.PI * 2);
          ctx.fill();
        }
      });
      drawHat(head, look.ux);
    };

    const drawDemoCursor = () => {
      if (demo.state !== 'running' || demo.alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha = demo.alpha;
      ctx.translate(pointer.x, pointer.y);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 13);
      ctx.lineTo(3.5, 10);
      ctx.lineTo(6, 15.5);
      ctx.lineTo(8, 14.6);
      ctx.lineTo(5.6, 9.3);
      ctx.lineTo(10, 9.3);
      ctx.closePath();
      ctx.fillStyle = DEMO_COLOR;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.fill();
      ctx.stroke();
      const label = coarse ? 'Tap the snow' : 'Push the snow';
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      const tw = ctx.measureText(label).width;
      ctx.beginPath();
      roundRect(12, -20, tw + 14, 18, 9);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 19, -11);
      ctx.restore();
    };

    const draw = () => {
      ctx.clearRect(0, 0, cw, ch);

      ctx.fillStyle = 'rgba(143, 126, 240, 0.55)';
      for (const d of dust) {
        ctx.beginPath();
        ctx.arc(d.x, d.y, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // The pile: white with a lilac shadow and outline so it reads on the white frame.
      ctx.save();
      ctx.beginPath();
      tracePileTop();
      ctx.lineTo(left0 + w, edgeY + 2);
      ctx.lineTo(left0, edgeY + 2);
      ctx.closePath();
      ctx.shadowColor = 'rgba(91, 63, 196, 0.16)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = snowGradient(edgeY - MAX_H, edgeY);
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      tracePileTop();
      ctx.strokeStyle = 'rgba(130, 115, 230, 0.30)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // The mound being plowed in front of the cursor.
      if (carry > 0) {
        const r = ballRadius(carry) * 1.15;
        const cx = clamp(pointer.x + carryDir * r * 0.8, left0, left0 + w);
        const base = surfaceY(cx) + 2;
        ctx.beginPath();
        ctx.ellipse(cx, base, r * 1.3, r * 0.9, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fillStyle = snowGradient(base - r, base);
        ctx.fill();
        ctx.strokeStyle = 'rgba(130, 115, 230, 0.30)';
        ctx.stroke();
      }

      // Snowmen: arms behind the body, then the balls bottom-up, then faces and hats.
      const snowmen = balls.filter((b) => onGround(b) && above(b)).map(stackOf);
      snowmen.forEach((stack) => drawArms(stack[stack.length - 2], stack[stack.length - 1]));
      [...balls].sort((a, b) => b.y - a.y).forEach((b) => drawBall(b, !b.below));
      snowmen.forEach(drawFace);

      for (const p of bits) {
        ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = 'rgba(130, 115, 230, 0.4)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      drawDemoCursor();
    };

    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      clock += dt;
      rect = canvas.getBoundingClientRect();
      stepDemo(dt);
      plow(dt);
      stepSnowfall(dt);
      stepBalls(dt);
      stepPile();
      stepBits(dt);
      draw();
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      setLedgeCatcher(null);
      ro?.disconnect();
      io?.disconnect();
      if (!ro) window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onGaze);
      hit.removeEventListener('pointermove', onMove);
      hit.removeEventListener('pointerleave', onLeave);
      hit.removeEventListener('pointerdown', onDown);
      hit.removeEventListener('pointerup', onUp);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute z-20"
        style={{ left: -SIDE, top: -DRAW_ABOVE, height: DRAW_ABOVE + BELOW, width: `calc(100% + ${2 * SIDE}px)` }}
      />
      {/* The play strip: just above the frame's top edge, so the dashboard demo stays clickable. */}
      <div
        ref={hitRef}
        aria-hidden="true"
        className="absolute left-0 right-0 z-20 cursor-grab"
        style={{ top: -HIT_ABOVE, height: HIT_ABOVE + HIT_BELOW, touchAction: 'pan-y' }}
      />
    </>
  );
}
