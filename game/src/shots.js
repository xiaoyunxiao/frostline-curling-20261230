// Staged scenes for the entry screenshots (?shot=match|aim|end|title).
// Each one is the real game state rendered by the real renderer —
// stones placed mid-end, a brush trail on the ice, the scoreboard
// carrying end, hammer and score — frozen so a headless browser can
// photograph it. Normal play never takes this path.

import { SHEET } from "./config.js";
import { makeStone, scoreEnd } from "./physics.js";

function placed(team, x, y, angle) {
  const s = makeStone(team, x, y);
  s.thrown = true; s.angle = angle;
  return s;
}

function brushTrail(x, y, angle) {
  const streaks = [];
  for (let i = 0; i < 15; i++) {
    streaks.push({
      x: x - i * 17, y: y + Math.sin(i * 1.7) * 7,
      angle, life: 1 - i / 17,
    });
  }
  return { active: true, x, y, angle, streaks };
}

export function stageShot(game, name) {
  const tee = SHEET.teeX, cy = SHEET.centerY;
  game.total = [3, 2];
  game.endScores = [[2, 0], [0, 2], [1, 0], null];
  game.end = 4;
  game.hammer = 0;

  if (name === "title") {
    game.stones = [
      placed(0, tee - 18, cy - 26, 0.7), placed(1, tee + 34, cy + 18, 2.4),
      placed(0, tee - 150, cy + 6, 1.2),
    ];
    game.counting = scoreEnd(game.stones).counting;
    game.stonesLeft = [8, 8];
    game.message = "Four ends against the rival skip. Closest stone scores.";
    game.showTitle();
    return;
  }

  if (name === "aim") {
    game.stones = [
      placed(1, tee - 8, cy + 14, 2.1), placed(0, tee + 42, cy - 30, 0.4),
      placed(1, tee - 158, cy - 8, 1.5), placed(0, tee - 66, cy + 52, 2.9),
      placed(1, tee + 58, cy + 44, 0.9),
    ];
    game.counting = scoreEnd(game.stones).counting;
    game.stonesLeft = [3, 2];
    game.turnTeam = 0; game.stoneNumber = 11;
    game.phase = "charging";
    game.power = 0.46; game.spin = 0.8;
    game.message = "Your stone. Draw around the guard and sit on the button.";
    game.aimGuide = {
      x: SHEET.hackX, y: cy, angle: -0.055, spin: 0.8,
      ghost: placed(0, tee - 4, cy - 2, 0.8),
    };
    game.brush = { active: false, x: 0, y: 0, angle: 0, streaks: [] };
    return;
  }

  if (name === "end") {
    game.stones = [
      placed(0, tee - 12, cy - 10, 0.6), placed(0, tee + 30, cy + 24, 2.2),
      placed(1, tee + 52, cy - 34, 1.1), placed(0, tee - 58, cy + 40, 2.8),
      placed(1, tee - 120, cy - 52, 0.2),
    ];
    game.counting = scoreEnd(game.stones).counting;
    game.stonesLeft = [0, 0];
    game.total = [5, 2];
    game.endScores = [[2, 0], [0, 2], [1, 0], [2, 0]];
    game.stoneNumber = 16;
    game.phase = "endSummary";
    game.message = "End 4 scored. You take two with the hammer.";
    game.overlay = {
      kicker: "END 4 COMPLETE", title: "You score 2",
      lines: ["Two red stones sat closer than the rival's best.",
              "Score: You 5 — 2 Rival after 4 ends.",
              "The hammer passes to the Rival."],
      button: "Next end",
    };
    game.brush = brushTrail(tee - 190, cy + 30, 0.06);
    return;
  }

  // match: the cover — a live end, both colours in the house, a guard
  // up front, the brush working a running stone, scoreboard full.
  const runner = placed(0, tee - 252, cy + 34, 1.9);
  runner.moving = true;
  runner.trail = Array.from({ length: 26 }, (_, i) => ({
    x: runner.x - i * 15, y: runner.y - Math.sin(i / 5) * 9 - i * 0.55,
  }));
  game.stones = [
    placed(1, tee - 14, cy - 20, 2.3), placed(0, tee + 26, cy + 30, 0.5),
    placed(0, tee - 48, cy + 44, 2.7), placed(1, tee + 56, cy - 42, 1.0),
    placed(1, tee - 164, cy - 6, 1.6), placed(0, tee - 96, cy - 58, 0.1),
    runner,
  ];
  game.counting = scoreEnd(game.stones).counting;
  game.stonesLeft = [2, 2];
  game.turnTeam = 0; game.stoneNumber = 13;
  game.phase = "sliding";
  game.power = 0.44; game.spin = 0.8;
  game.message = "Sweeping! Hold the line — this draw is curling onto the button.";
  game.brush = brushTrail(runner.x + 34, runner.y - 6, 0.1);
}
