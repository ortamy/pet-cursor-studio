'use strict';

/** Pure, DIP-coordinate motion model. No keyboard or mouse-event listeners. */
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const speedOf = (vx, vy) => Math.hypot(vx, vy);
const normalized = (x, y) => {
  const magnitude = Math.hypot(x, y);
  return magnitude > 0.01 ? { x: x / magnitude, y: y / magnitude } : { x: 1, y: 0 };
};

function windowBounds(point, area, size, side = 0) {
  // Prefer a spot to the right; flip only when its footprint no longer fits.
  const gap = 20;
  const canRight = point.x + gap + size <= area.x + area.width;
  const canLeft = point.x - gap - size >= area.x;
  const nextSide = side === -1 && canLeft ? -1 : canRight ? 1 : canLeft ? -1 : (point.x < area.x + area.width * .5 ? 1 : -1);
  const x = nextSide > 0 ? point.x + gap : point.x - gap - size;
  const y = point.y + 15 - size * .66;
  return {
    side: nextSide,
    x: Math.round(clamp(x, area.x, Math.max(area.x, area.x + area.width - size))),
    y: Math.round(clamp(y, area.y, Math.max(area.y, area.y + area.height - size))),
    width: size,
    height: size
  };
}

function advance(previous, { cursor, area, displayId, time, size = 144, reduced = false }) {
  const point = { x: finite(cursor.x), y: finite(cursor.y) };
  const reset = !previous || previous.displayId !== displayId || previous.reduced !== reduced || previous.size !== size;
  const dt = reset ? 16 : clamp(time - previous.time, 8, 100);
  const moved = reset || distance(point, previous.cursor) >= .5;
  const active = reset ? time : moved ? time : previous.lastMove;
  const dx = reset ? 0 : point.x - previous.cursor.x;
  const dy = reset ? 0 : point.y - previous.cursor.y;
  const instantaneousSpeed = speedOf(dx, dy) * 1000 / dt;
  const easing = reset ? 1 : 1 - Math.exp(-dt / 48);
  const vx = reset ? 0 : previous.vx + (dx * 1000 / dt - previous.vx) * easing;
  const vy = reset ? 0 : previous.vy + (dy * 1000 / dt - previous.vy) * easing;
  const direction = speedOf(vx, vy) > 8 ? normalized(vx, vy) : (reset ? { x: 1, y: 0 } : previous.direction);
  const bounds = windowBounds(point, area, size, reset ? 0 : previous.bounds.side);
  // Anchor lag applies to the decorative window only, never to native clicks.
  if (!reset && !reduced && bounds.side === previous.bounds.side) {
    const lerp = (a, b) => Math.abs(a - b) < 1 ? b : Math.round(a + (b - a) * easing);
    bounds.x = clamp(lerp(previous.bounds.x, bounds.x), area.x, Math.max(area.x, area.x + area.width - size));
    bounds.y = clamp(lerp(previous.bounds.y, bounds.y), area.y, Math.max(area.y, area.y + area.height - size));
  }
  const lastShake = (!reduced && instantaneousSpeed > 1700 && !reset && time - previous.lastShake > 800)
    ? time : reset ? -1000 : previous.lastShake;
  const age = time - active;
  const state = reduced ? 'rest' : age >= 1400 ? 'rest' : time - lastShake < 520 ? 'shake' : age >= 150 ? 'idle' : instantaneousSpeed >= 650 || speedOf(vx,vy) >= 650 ? 'run' : 'move';
  return { time, dt, cursor: point, displayId, size, reduced, lastMove: active, lastShake, vx, vy, direction, bounds, state };
}

function equalBounds(a, b) {
  return a && b && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}
module.exports = { advance, windowBounds, equalBounds };
