// The rival skip reads the house before every stone. It lays out the
// shots a curler would consider — draw to the button, guard the front,
// freeze onto a stone, hit and roll, peel a guard — plays each one out
// with the real physics on cloned stones, and keeps the line that
// leaves the best position. A human-sized error is then added, wider
// on the hard shots, so the rival is beatable but never careless.

import { SHEET, STONE_R } from "./config.js";
import { simulateDelivery, scoreEnd, distToButton, inHouse, clamp } from "./physics.js";

const HACK = { x: SHEET.hackX, y: SHEET.centerY };

// Value of a finished position for `team`: points on the board dominate,
// then shot stone, then guards that shelter counting stones, then raw
// closeness of everything in the house.
export function evaluatePosition(stones, team, stonesLeft, hammer) {
  const live = stones.filter((s) => !s.out);
  const scored = scoreEnd(live);
  let value = 0;
  if (scored.team === team) value += scored.points * 70;
  else if (scored.team >= 0) value -= scored.points * 70;

  const mine = live.filter((s) => s.team === team);
  const theirs = live.filter((s) => s.team !== team);
  const myBest = Math.min(...mine.map(distToButton), 999);
  const theirBest = Math.min(...theirs.map(distToButton), 999);
  value += clamp((theirBest - myBest) / 6, -26, 26);

  for (const s of mine) {
    if (inHouse(s)) value += Math.max(0, 14 - distToButton(s) / 9);
    if (isGuard(s)) value += guardValue(s, live, team);
  }
  for (const s of theirs) {
    if (inHouse(s)) value -= Math.max(0, 14 - distToButton(s) / 9);
    if (isGuard(s)) value -= guardValue(s, live, 1 - team) * 0.8;
  }
  // Stones in play are options later in the end; a house full of your
  // colour is worth more than a cleared sheet.
  value += mine.length * 1.6 - theirs.length * 0.7;

  // A counting stone sitting open will simply be hit out next stone;
  // one tucked behind a guard is a position. Price both honestly.
  if (scored.team === team && stonesLeft > 0) {
    for (const s of scored.counting) {
      const covered = mine.some((g) => g !== s && isGuard(g)
        && Math.abs(g.y - s.y) < STONE_R * 2.1 && g.x < s.x);
      value += covered ? 20 : -13;
    }
  }
  if (scored.team === 1 - team && stonesLeft > 0) {
    for (const s of scored.counting) {
      const covered = theirs.some((g) => g !== s && isGuard(g)
        && Math.abs(g.y - s.y) < STONE_R * 2.1 && g.x < s.x);
      value += covered ? -16 : 9;   // theirs open: we can hit it out
    }
  }
  // With hammer and stones running out, a blank beats a steal against.
  if (stonesLeft <= 2 && hammer === team && scored.team !== team) value -= 18;
  return value;
}

function isGuard(s) {
  return !s.out && s.x > SHEET.farHogX && s.x < SHEET.teeX - SHEET.rings[0] + STONE_R
    && Math.abs(s.y - SHEET.centerY) < SHEET.rings[0];
}

function guardValue(guard, live, team) {
  // A guard earns its keep when it sits on the line to a counting stone.
  let best = 2.5;
  for (const s of live) {
    if (s.team !== team || !inHouse(s)) continue;
    const dy = Math.abs(guard.y - s.y);
    if (guard.x < s.x && dy < STONE_R * 2.2) best = Math.max(best, 11 - dy / 4);
  }
  return best;
}

// Candidate deliveries: aim point, weight and turn. The aim point is
// where the stone should finish (draws) or make contact (hits); the
// line is bent back against the curl so the stone bends onto it.
function candidates(stones, team, stonesLeft, hammer) {
  const live = stones.filter((s) => !s.out);
  const mine = live.filter((s) => s.team === team);
  const theirs = live.filter((s) => s.team !== team);
  const scored = scoreEnd(live);
  const list = [];
  const add = (kind, tx, ty, speed, spin) => list.push({ kind, tx, ty, speed, spin });

  // Draws: button, and either side of it to hide behind cover.
  for (const spin of [-0.85, 0.85]) {
    add("draw", SHEET.teeX, SHEET.centerY, 290, spin);
    add("draw", SHEET.teeX + 26, SHEET.centerY - 34, 296, spin);
    add("draw", SHEET.teeX + 26, SHEET.centerY + 34, 296, spin);
    add("draw", SHEET.teeX - 52, SHEET.centerY, 282, spin);   // top of the house
  }
  // Guards on the centre line and corner guards, once something counts.
  if (scored.team === team || stonesLeft <= 5) {
    for (const spin of [-0.8, 0.8]) {
      add("guard", SHEET.teeX - 168, SHEET.centerY, 262, spin);
      add("guard", SHEET.teeX - 140, SHEET.centerY - 58, 268, spin);
      add("guard", SHEET.teeX - 140, SHEET.centerY + 58, 268, spin);
    }
  }
  // Hits: take out their best stones, peel their guards, freeze on ours.
  // Free-guard zone: among the first four stones of the end, a guard
  // may not be removed, so the rival does not waste a stone trying.
  const thrownSoFar = stones.filter((s) => s.thrown).length;
  const hittable = thrownSoFar < 4 ? theirs.filter((s) => !isGuard(s)) : theirs;
  const targets = [...hittable].sort((a, b) => distToButton(a) - distToButton(b)).slice(0, 3);
  for (const t of targets) {
    for (const spin of [-0.55, 0.55]) {
      add("takeout", t.x, t.y, 408, spin);
      add("hit-roll", t.x, t.y + (t.y < SHEET.centerY ? -16 : 16), 382, spin);
      add("takeout", t.x, t.y, 372, spin);   // soft hit: shooter stays counting
    }
  }
  for (const g of (thrownSoFar < 4 ? [] : theirs.filter(isGuard)).slice(0, 2)) {
    add("peel", g.x, g.y, 432, g.y < SHEET.centerY ? -0.5 : 0.5);
  }
  for (const s of mine.filter(inHouse).slice(0, 2)) {
    add("freeze", s.x - STONE_R * 2 - 2, s.y, 284, s.y < SHEET.centerY ? 0.8 : -0.8);
  }
  // Draw in behind our own guard and sit covered.
  for (const g of mine.filter(isGuard).slice(0, 2)) {
    add("draw", g.x + 128, g.y, 292, g.y < SHEET.centerY ? -0.85 : 0.85);
    add("draw", SHEET.teeX + 18, g.y, 294, g.y < SHEET.centerY ? -0.85 : 0.85);
  }
  // Late with hammer and nothing counting: a soft draw to win it.
  if (stonesLeft === 1 && hammer === team) {
    add("draw", SHEET.teeX, SHEET.centerY, 288, -0.8);
    add("draw", SHEET.teeX, SHEET.centerY, 288, 0.8);
  }
  return list;
}

// Convert an intended finish point into a delivery line: aim wide of
// the target by the curl the chosen turn will take, then let physics
// in the simulation judge whether the guess was honest.
function lineFor(c) {
  // Measured on this ice: a full-turn stone bends about 41px at draw
  // weight and near 58px at take-out weight, scaled by the turn used.
  const curlOffset = c.spin * (14 + c.speed * 0.105);
  const aimY = c.ty - curlOffset;
  const angle = Math.atan2(aimY - HACK.y, c.tx - HACK.x);
  return { angle, speed: c.speed, spin: c.spin };
}

export function planAiShot(stones, team, stonesLeft, hammer, rng = Math.random) {
  let best = null;
  for (const c of candidates(stones, team, stonesLeft, hammer)) {
    const line = lineFor(c);
    // Price the shot by its expected finish, not its perfect finish:
    // a take-out that only works struck dead-centre is worth less
    // than a draw that scores from a range of weights.
    let value = 0;
    const tries = [[0, 1, 0.5], [0.006, 1.025, 0.25], [-0.006, 0.975, 0.25]];
    for (const [dAngle, speedScale, weight] of tries) {
      const result = simulateDelivery(
        stones, team, line.angle + dAngle, line.speed * speedScale, line.spin);
      let v = evaluatePosition(result.stones, team, stonesLeft - 1, hammer);
      if (result.delivered.out) v -= 30;
      value += v * weight;
    }
    // Skip's strategy: build the end early — guards and draws first,
    // hitting only when the other side sits two or the end runs late.
    // A house that fills up rewards a plan; a hitting contest does not.
    const scored = scoreEnd(stones.filter((s) => !s.out));
    const thrownSoFar = stones.filter((s) => s.thrown).length;
    const hitting = c.kind === "takeout" || c.kind === "hit-roll" || c.kind === "peel";
    if (thrownSoFar < 7 && hitting && !(scored.team === 1 - team && scored.points >= 2)) value -= 62;
    if (thrownSoFar < 7 && (c.kind === "guard" || c.kind === "draw")) value += 16;
    if (c.kind === "takeout" && scored.team === 1 - team) value += 6;
    if (c.kind === "guard" && scored.team === team && stonesLeft > 2) value += 14;
    if (!best || value > best.value) best = { ...line, kind: c.kind, value };
  }
  // Execution error: line and weight wander a little, more on hits.
  const hard = best.kind === "takeout" || best.kind === "peel" ? 1.5 : 1;
  const gauss = () => (rng() + rng() + rng() - 1.5) / 1.5;
  best.angle += gauss() * 0.0038 * hard;
  best.speed *= 1 + gauss() * 0.016 * hard;
  best.spin = clamp(best.spin + gauss() * 0.12, -1, 1);
  return best;
}

export const SHOT_NAMES = {
  draw: "draws to the house",
  guard: "puts up a guard",
  takeout: "plays the take-out",
  "hit-roll": "hits and rolls",
  peel: "peels the guard",
  freeze: "freezes onto the stone",
};
