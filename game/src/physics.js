// Stone physics: ice drag, the curl a turning stone takes as it slows,
// and stone-on-stone collisions with momentum transfer. Pure logic with
// no DOM, so the AI planner can run the very same simulation the player
// sees, and the tuning can be checked headlessly.

import { SHEET, STONE_R, PHYSICS } from "./config.js";

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0,
    spin: 0,            // -1..1, sign is the turn direction
    angle: Math.random() * Math.PI * 2,  // handle orientation, for drawing
    moving: false, out: false, touched: false, thrown: false,
    trail: [],          // recent positions, drawn as a faint wake
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s, trail: [] }));
}

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.out);
}

// Advance every stone by dt seconds. `sweeping` is true while the brush
// is working the running stone: drag drops and the line straightens,
// which is how a sweeper carries a stone farther and holds it straighter.
// Returns collision events [{a, b, impact}] for sound and shake.
export function stepStones(stones, dt, sweeping, runner) {
  const events = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) {
      if (!s.moving || s.out) continue;
      const sp = speedOf(s);
      if (sp <= 0) { s.moving = false; continue; }
      const swept = sweeping && s === runner;
      const drag = PHYSICS.friction * (swept ? PHYSICS.sweepFriction : 1);
      // Curl grows as the stone slows: a turning stone runs fairly
      // straight at delivery speed, then bends late, which is the whole
      // art of reading a line.
      const shape = Math.min(1.7, Math.max(0.32, 130 / (sp + 55)));
      const lat = s.spin * PHYSICS.curl * shape * (swept ? PHYSICS.sweepCurl : 1);
      const ux = s.vx / sp, uy = s.vy / sp;
      s.vx += -uy * lat * h;
      s.vy += ux * lat * h;
      const ns = Math.max(0, sp - drag * h);
      const scale = sp > 0 ? ns / sp : 0;
      s.vx *= scale; s.vy *= scale;
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * 1.9 * h * Math.min(1, sp / 160);
      s.spin *= Math.exp(-PHYSICS.spinDecay * h);
      if (ns < PHYSICS.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; }
    }
    resolveCollisions(stones, events);
  }
  for (const s of stones) {
    if (s.moving && !s.out) {
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 90) s.trail.shift();
    }
  }
  return events;
}

function resolveCollisions(stones, events) {
  const minD = STONE_R * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minD * minD || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, ny = dy / d;
      // Separate the overlap evenly (equal mass granite).
      const push = (minD - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along >= 0) continue;               // already parting
      const impulse = -(1 + PHYSICS.restitution) * along / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A struck stone picks up a whisper of turn from the glance.
      const glance = (rvx * -ny + rvy * nx) * 0.0016;
      b.spin = clamp(b.spin + glance, -1, 1);
      a.spin = clamp(a.spin - glance * 0.6, -1, 1);
      a.moving = speedOf(a) > PHYSICS.stopSpeed;
      b.moving = speedOf(b) > PHYSICS.stopSpeed;
      a.touched = b.touched = true;
      events.push({ a, b, impact: Math.abs(along) });
    }
  }
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

// A stone is out of play past the back line, over a side line, or (for
// the delivered stone that touched nothing) short of the far hog line.
export function markOutOfPlay(stones, delivered) {
  for (const s of stones) {
    if (s.out || !s.thrown) continue;
    const overSide = s.y < SHEET.y + 4 || s.y > SHEET.y + SHEET.h - 4;
    const pastBack = s.x - STONE_R > SHEET.backX;
    const shortOfHog = s === delivered && !s.touched && s.x + STONE_R < SHEET.farHogX;
    if (overSide || pastBack || shortOfHog) {
      s.out = true; s.moving = false; s.vx = 0; s.vy = 0;
    }
  }
}

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.teeX, s.y - SHEET.centerY);
}

export function inHouse(s) {
  return !s.out && distToButton(s) <= SHEET.rings[0] + STONE_R;
}

// Score an end: the team holding the closest stone counts every one of
// its stones nearer the button than the opponent's best. Returns
// { team, points, counting:Set } — team -1 for a blank end.
export function scoreEnd(stones) {
  const live = stones.filter((s) => inHouse(s));
  if (!live.length) return { team: -1, points: 0, counting: new Set() };
  live.sort((p, q) => distToButton(p) - distToButton(q));
  const best = live[0];
  const oppBest = live.find((s) => s.team !== best.team);
  const limit = oppBest ? distToButton(oppBest) : Infinity;
  const counting = new Set(live.filter((s) => s.team === best.team && distToButton(s) < limit));
  return { team: best.team, points: counting.size, counting };
}

// Run a whole delivery to rest on cloned stones. The AI uses this to
// read a shot before playing it; nothing here touches the live game.
export function simulateDelivery(stones, team, angle, speed, spin) {
  const sim = cloneStones(stones.filter((s) => !s.out));
  const stone = makeStone(team, SHEET.hackX, SHEET.centerY);
  stone.thrown = true; stone.moving = true; stone.spin = spin;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  sim.push(stone);
  let t = 0;
  while (anyMoving(sim) && t < 16) {
    stepStones(sim, 1 / 60, false, stone);
    t += 1 / 60;
  }
  markOutOfPlay(sim, stone);
  return { stones: sim, delivered: stone };
}
