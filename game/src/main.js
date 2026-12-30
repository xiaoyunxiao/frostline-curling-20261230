// Frostline Curling — match flow and input.
// Four ends against the rival skip, eight stones a side each end,
// alternating deliveries, hammer to the team that did not score.
// Aim with the mouse, hold to set the weight, release to throw, then
// sweep the running stone to carry it farther and hold its line.

import { VIEW, SHEET, STONE_R, STONES_PER_END, ENDS_IN_MATCH, THROW, TEAMS } from "./config.js";
import {
  makeStone, stepStones, anyMoving, markOutOfPlay, scoreEnd,
  simulateDelivery, speedOf, clamp,
} from "./physics.js";
import { planAiShot, SHOT_NAMES } from "./ai.js";
import { drawScene } from "./render.js";
import { unlockAudio, toggleMute, setSlideLevel, clack, releaseThump, chime, uiClick } from "./audio.js";
import { stageShot } from "./shots.js";

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");

const game = {
  phase: "title",            // title | aim | charging | aiThink | sliding | endSummary | matchEnd
  stones: [], counting: new Set(),
  end: 1, hammer: 1, turnTeam: 0, stoneNumber: 1,
  stonesLeft: [STONES_PER_END, STONES_PER_END],
  total: [0, 0], endScores: [null, null, null, null],
  aimAngle: 0, power: 0, spin: 0.8,
  runner: null, sweeping: false,
  brush: { active: false, x: 0, y: 0, angle: 0, streaks: [] },
  aimGuide: null, overlay: null, shake: 0,
  message: "", chargeDir: 1, aiTimer: 0, aiPlan: null, settleTimer: 0,
  showTitle() {
    this.phase = "title";
    this.overlay = {
      kicker: "A GAME OF STONES, ICE AND NERVE", title: "Frostline Curling", tall: true,
      lines: [
        "Four ends against the rival skip. Eight stones a side,",
        "alternating throws. Closest stone to the button scores —",
        "one point for every stone nearer than the rival's best.",
        "",
        "Mouse aims · hold click or Space for weight · release throws",
        "Q / E sets the turn — the stone curls as it slows",
        "Hold mouse or S to sweep: farther, and straighter",
        "Hammer (last stone) passes to the team that did not score",
      ],
      button: "Take the ice",
    };
  },
};

const pointer = { x: SHEET.teeX, y: SHEET.centerY, down: false };
const keys = new Set();
let lastTime = performance.now();

function resetMatch() {
  game.total = [0, 0];
  game.endScores = [null, null, null, null];
  game.end = 1;
  game.hammer = 1;                       // rival holds it first; you throw first
  startEnd();
}

function startEnd() {
  game.stones = [];
  game.counting = new Set();
  game.stonesLeft = [STONES_PER_END, STONES_PER_END];
  game.stoneNumber = 1;
  game.turnTeam = 1 - game.hammer;       // without hammer throws first
  game.overlay = null;
  game.power = 0;
  beginTurn();
}

function beginTurn() {
  game.runner = null;
  game.sweeping = false;
  game.brush.active = false;
  game.power = 0;
  refreshCounting();
  const left = game.stonesLeft[game.turnTeam];
  if (game.turnTeam === 0) {
    game.phase = "aim";
    game.message = left === 1
      ? "Your last stone. Make it count."
      : `Your stone (${left} left). Aim, hold for weight, release.`;
  } else {
    game.phase = "aiThink";
    game.aiTimer = 0.9 + Math.random() * 0.7;
    game.aiPlan = planAiShot(game.stones, 1, left, game.hammer);
    game.message = `Rival skip is reading the house…`;
  }
  updateAimGuide();
}

function refreshCounting() {
  game.counting = scoreEnd(game.stones).counting;
}

function isGuardStone(s) {
  return !s.out && s.x > SHEET.farHogX && s.x < SHEET.teeX - SHEET.rings[0] + STONE_R
    && Math.abs(s.y - SHEET.centerY) < SHEET.rings[0];
}

function throwStone(team, angle, speed, spin) {
  // Snapshot for the free-guard zone: among the first four stones of
  // an end, an opponent guard may not be removed from play.
  game.preThrow = game.stones.map((s) => ({ s, x: s.x, y: s.y, guard: isGuardStone(s) }));
  game.throwIndex = game.stones.filter((s) => s.thrown).length;
  const stone = makeStone(team, SHEET.hackX, SHEET.centerY);
  stone.thrown = true;
  stone.moving = true;
  stone.spin = spin;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  game.stones.push(stone);
  game.stonesLeft[team]--;
  game.runner = stone;
  game.phase = "sliding";
  game.aimGuide = null;
  game.settleTimer = 0;
  releaseThump();
}

function powerToSpeed(power) {
  return THROW.minSpeed + (THROW.maxSpeed - THROW.minSpeed) * Math.pow(power, 1.35);
}

function updateAimGuide() {
  if (game.phase !== "aim" && game.phase !== "charging") { game.aimGuide = null; return; }
  let ghost = null;
  if (game.power > 0.02) {
    const sim = simulateDelivery(game.stones, 0, game.aimAngle, powerToSpeed(game.power), game.spin);
    ghost = sim.delivered.out ? null : sim.delivered;
  }
  game.aimGuide = {
    x: SHEET.hackX, y: SHEET.centerY,
    angle: game.aimAngle, spin: game.spin, ghost,
  };
}

function finishDelivery() {
  markOutOfPlay(game.stones, game.runner);
  if (game.throwIndex < 4 && game.preThrow) {
    const removed = game.preThrow.find((p) =>
      p.guard && p.s.team !== game.runner.team && p.s.out);
    if (removed) {
      removed.s.x = removed.x; removed.s.y = removed.y;
      removed.s.out = false; removed.s.vx = 0; removed.s.vy = 0;
      game.runner.out = true;
      game.message = "Free-guard zone: that guard cannot be removed yet — stone taken off.";
    }
  }
  refreshCounting();
  const scored = scoreEnd(game.stones);
  const thrown = STONES_PER_END * 2 - game.stonesLeft[0] - game.stonesLeft[1];
  if (thrown >= STONES_PER_END * 2) { finishEnd(scored); return; }
  game.stoneNumber = thrown + 1;
  game.turnTeam = 1 - game.turnTeam;
  if (scored.team >= 0) {
    game.message = `${TEAMS[scored.team].name} ${scored.team === 0 ? "sit" : "sits"} ${scored.points} — `;
  }
  beginTurn();
  if (scored.team >= 0 && game.turnTeam === 0) {
    game.message = scored.team === 0
      ? `You sit ${scored.points}. Protect them or add another.`
      : `Rival sits ${scored.points}. Draw in or take them out.`;
  }
}

function finishEnd(scored) {
  const row = [0, 0];
  if (scored.team >= 0) {
    row[scored.team] = scored.points;
    game.total[scored.team] += scored.points;
    game.hammer = 1 - scored.team;       // scorer gives up the hammer
  }
  game.endScores[game.end - 1] = row;
  const last = game.end >= ENDS_IN_MATCH;
  const tied = game.total[0] === game.total[1];
  chime(scored.team === 0);

  if (last && !tied) {
    game.phase = "matchEnd";
    const won = game.total[0] > game.total[1];
    game.message = won ? "Match won. The club trophy is yours." : "Match lost. The rival keeps the trophy.";
    game.overlay = {
      kicker: "MATCH COMPLETE",
      title: won ? "You win the match" : "Rival wins the match",
      lines: [
        `Final score: You ${game.total[0]} — ${game.total[1]} Rival`,
        won ? "Shot-making under pressure, end after end."
            : "The rival read the ice a touch better today.",
        "Press R or the button for a rematch.",
      ],
      button: "Rematch",
    };
    return;
  }
  if (last && tied) ENDS_EXTRA();
  game.phase = "endSummary";
  game.message = scored.team < 0
    ? "Blank end — hammer stays where it is."
    : `${TEAMS[scored.team].name} score${scored.team === 0 ? "" : "s"} ${scored.points}.`;
  game.overlay = {
    kicker: `END ${game.end} COMPLETE`,
    title: scored.team < 0 ? "Blank end" : `${TEAMS[scored.team].name} score ${scored.points}`,
    lines: [
      scored.team < 0 ? "Nothing in the house. No score, hammer unchanged."
        : `${scored.points} stone${scored.points > 1 ? "s" : ""} closer than the other side's best.`,
      `Score: You ${game.total[0]} — ${game.total[1]} Rival`,
      `${TEAMS[game.hammer].name} hold${game.hammer === 0 ? "" : "s"} the hammer next end.`,
    ],
    button: "Next end",
  };
}

// A tied match goes to an extra end rather than ending level.
function ENDS_EXTRA() { game.endScores.push(null); }

function advanceOverlay() {
  uiClick();
  if (helpShown) { game.overlay = null; helpShown = false; return; }
  if (game.phase === "title") { resetMatch(); return; }
  if (game.phase === "matchEnd") { resetMatch(); return; }
  if (game.phase === "endSummary") {
    game.end++;
    startEnd();
  }
}

// ----------------------------------------------------------------- input

function toCanvas(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * VIEW.w / rect.width,
    y: (evt.clientY - rect.top) * VIEW.h / rect.height,
  };
}

canvas.addEventListener("pointermove", (evt) => {
  const p = toCanvas(evt);
  pointer.x = p.x; pointer.y = p.y;
  if (game.phase === "aim" || game.phase === "charging") {
    const raw = Math.atan2(p.y - SHEET.centerY, Math.max(60, p.x - SHEET.hackX));
    game.aimAngle = clamp(raw, -THROW.maxAim, THROW.maxAim);
    updateAimGuide();
  }
});

canvas.addEventListener("pointerdown", (evt) => {
  unlockAudio();
  const p = toCanvas(evt);
  pointer.x = p.x; pointer.y = p.y; pointer.down = true;
  if (game.overlay?.buttonRect) {
    const r = game.overlay.buttonRect;
    if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
      advanceOverlay();
      return;
    }
  }
  if (game.phase === "aim") startCharge();
});

window.addEventListener("pointerup", () => {
  pointer.down = false;
  if (game.phase === "charging") releaseThrow();
});

function startCharge() {
  game.phase = "charging";
  game.power = 0;
  game.chargeDir = 1;
  game.message = "Weight building… release to throw.";
}

function releaseThrow() {
  const speed = powerToSpeed(Math.max(0.04, game.power));
  throwStone(0, game.aimAngle, speed, game.spin);
  game.message = "Stone away — sweep to carry it!";
}

window.addEventListener("keydown", (evt) => {
  unlockAudio();
  const k = evt.key.toLowerCase();
  if ([" ", "arrowleft", "arrowright", "arrowup", "arrowdown"].includes(k)) evt.preventDefault();
  if (evt.repeat) return;
  keys.add(k);
  if (k === "m") { game.message = toggleMute() ? "Sound off." : "Sound on."; }
  if (k === "r" && game.phase !== "sliding") resetMatch();
  if (k === "h") toggleHelp();
  if (k === "enter" && game.overlay) advanceOverlay();
  if (k === "q") setSpin(game.spin - 0.2);
  if (k === "e") setSpin(game.spin + 0.2);
  if (k === "arrowleft") nudgeAim(-0.0022);
  if (k === "arrowright") nudgeAim(0.0022);
  if (k === " " && game.phase === "aim") startCharge();
  if (k === " " && game.overlay) advanceOverlay();
});
window.addEventListener("keyup", (evt) => {
  const k = evt.key.toLowerCase();
  keys.delete(k);
  if (k === " " && game.phase === "charging") releaseThrow();
});

function setSpin(v) {
  game.spin = clamp(Math.round(v * 5) / 5, -1, 1);
  updateAimGuide();
}

function nudgeAim(d) {
  if (game.phase !== "aim" && game.phase !== "charging") return;
  game.aimAngle = clamp(game.aimAngle + d, -THROW.maxAim, THROW.maxAim);
  updateAimGuide();
}

let helpShown = false;
function toggleHelp() {
  if (helpShown) { game.overlay = null; helpShown = false; return; }
  helpShown = true;
  game.overlay = {
    kicker: "HOW TO PLAY", title: "Reading the ice", tall: true,
    lines: [
      "Aim: mouse (or ← →). The dotted line bends with your turn.",
      "Weight: hold click / Space, release to throw. The ghost stone",
      "shows where that weight finishes on a clean line.",
      "Turn: Q / E. A turning stone curls late as it slows —",
      "aim wide of the target and let it bend in.",
      "Sweep: hold mouse or S beside the running stone.",
      "Sweeping carries it farther and holds it straighter.",
      "Guards shelter counting stones; take-outs remove them.",
      "Closest stone scores; hammer is the last stone of the end.",
    ],
    button: "Back to the ice",
  };
}

// ------------------------------------------------------------------ loop

function update(dt) {
  game.shake = Math.max(0, game.shake - dt * 26);
  for (const streak of game.brush.streaks) streak.life -= dt * 0.55;
  game.brush.streaks = game.brush.streaks.filter((s) => s.life > 0);

  if (game.phase === "charging") {
    game.power += game.chargeDir * dt / THROW.chargeSeconds;
    if (game.power >= 1) { game.power = 1; game.chargeDir = -1; }
    if (game.power <= 0) { game.power = 0; game.chargeDir = 1; }
    updateAimGuide();
  }

  if (game.phase === "aiThink") {
    game.aiTimer -= dt;
    if (game.aiTimer <= 0 && game.aiPlan) {
      const plan = game.aiPlan;
      game.spin = plan.spin;
      throwStone(1, plan.angle, plan.speed, plan.spin);
      game.message = `Rival ${SHOT_NAMES[plan.kind] || "throws"}.`;
    }
  }

  if (game.phase === "sliding") {
    const runner = game.runner;
    const wantSweep = (pointer.down || keys.has("s")) && runner && !runner.out;
    const nearStone = runner && Math.hypot(pointer.x - runner.x, pointer.y - runner.y) < 170;
    // The rival's sweepers work their own draws and guards, judging the
    // weight the way a player would: brush on while it looks light.
    const projectedStop = runner
      ? runner.x + (speedOf(runner) ** 2) / (2 * 60) : 0;
    const aiSweeps = runner && runner.team === 1 && game.aiPlan
      && ["draw", "guard", "freeze"].includes(game.aiPlan.kind)
      && runner.x > SHEET.nearHogX && runner.x < SHEET.farHogX + 40
      && speedOf(runner) > 60 && projectedStop < SHEET.teeX - 46;
    game.sweeping = Boolean(
      (wantSweep && (nearStone || keys.has("s")) && speedOf(runner) > 26) || aiSweeps);
    if (game.sweeping && runner) {
      const a = Math.atan2(runner.vy, runner.vx);
      game.brush.active = true;
      game.brush.x = runner.x + Math.cos(a) * (STONE_R + 16);
      game.brush.y = runner.y + Math.sin(a) * (STONE_R + 16) + Math.sin(performance.now() / 38) * 7;
      game.brush.angle = a;
      game.brush.streaks.push({
        x: game.brush.x, y: game.brush.y, angle: a, life: 1,
      });
      if (game.brush.streaks.length > 42) game.brush.streaks.shift();
    } else {
      game.brush.active = false;
    }

    // The last slow metres play a touch faster so an end keeps moving.
    const pace = runner && speedOf(runner) < 150 ? 1.4 : 1;
    const events = stepStones(game.stones, dt * pace, game.sweeping, runner);
    for (const e of events) {
      if (e.impact > 18) clack(e.impact);
      if (e.impact > 190) game.shake = Math.min(7, e.impact / 55);
    }
    setSlideLevel(runner && !runner.out ? speedOf(runner) : 0, game.sweeping);
    refreshCounting();

    if (!anyMoving(game.stones)) {
      game.settleTimer += dt;
      if (game.settleTimer > 0.55) {
        setSlideLevel(0, false);
        game.sweeping = false;
        game.brush.active = false;
        finishDelivery();
      }
    } else {
      game.settleTimer = 0;
    }
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!shotMode) update(dt);
  drawScene(ctx, game);
  requestAnimationFrame(frame);
}

// Screenshot staging (?shot=match|aim|end|title) freezes a real scene.
const shotMode = new URLSearchParams(location.search).get("shot");
if (shotMode) {
  stageShot(game, shotMode);
} else {
  game.stones = [];
  game.message = "Welcome to Frostline Curling Club.";
  game.showTitle();
  // A few stones resting in the house behind the title card.
  const tee = SHEET.teeX, cy = SHEET.centerY;
  for (const [team, x, y] of [[0, tee - 16, cy - 24], [1, tee + 30, cy + 20], [0, tee - 140, cy + 4]]) {
    const s = makeStone(team, x, y);
    s.thrown = true;
    game.stones.push(s);
  }
  refreshCounting();
}
window.FrostlineCurling = game;   // handle for headless play-testing
requestAnimationFrame(frame);
