// Drawing the rink: pebbled ice, painted house, granite stones with
// team handles, the brush trail sweeping leaves behind, and the
// scoreboard panel that carries end, hammer and score at all times.

import { VIEW, SHEET, STONE_R, TEAMS, COLORS, ENDS_IN_MATCH, STONES_PER_END } from "./config.js";
import { distToButton } from "./physics.js";

let iceCache = null;

function buildIce() {
  const c = document.createElement("canvas");
  c.width = VIEW.w; c.height = VIEW.h;
  const g = c.getContext("2d");

  const bg = g.createLinearGradient(0, 0, 0, VIEW.h);
  bg.addColorStop(0, "#12283f"); bg.addColorStop(1, "#0a1828");
  g.fillStyle = bg; g.fillRect(0, 0, VIEW.w, VIEW.h);

  // Boards around the sheet.
  roundRect(g, SHEET.x - 14, SHEET.y - 14, SHEET.w + 28, SHEET.h + 28, 16);
  g.fillStyle = "#1d3d5c"; g.fill();
  g.strokeStyle = "rgba(150,200,240,.35)"; g.lineWidth = 2; g.stroke();

  // Ice with a soft lengthwise sheen.
  const ice = g.createLinearGradient(SHEET.x, 0, SHEET.x + SHEET.w, 0);
  ice.addColorStop(0, COLORS.iceBottom);
  ice.addColorStop(0.45, COLORS.iceTop);
  ice.addColorStop(1, "#dceef8");
  roundRect(g, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 8);
  g.fillStyle = ice; g.fill();
  g.save();
  roundRect(g, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 8);
  g.clip();

  // Pebble: thousands of frozen droplets catching the light.
  let seed = 1234567;
  const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 5200; i++) {
    const x = SHEET.x + rand() * SHEET.w;
    const y = SHEET.y + rand() * SHEET.h;
    g.fillStyle = rand() > 0.5 ? "rgba(255,255,255,.20)" : "rgba(120,165,200,.16)";
    g.beginPath(); g.arc(x, y, 0.6 + rand() * 1.5, 0, Math.PI * 2); g.fill();
  }
  // Skate and slider scuffs along the running lane.
  g.strokeStyle = "rgba(255,255,255,.10)"; g.lineWidth = 1;
  for (let i = 0; i < 46; i++) {
    const y = SHEET.centerY + (rand() - 0.5) * 300;
    const x = SHEET.x + rand() * SHEET.w * 0.8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40 + rand() * 130, y + (rand() - 0.5) * 7); g.stroke();
  }

  // The club name frozen under the ice, and a worn lane down the sheet.
  g.save();
  g.translate(SHEET.x + 330, SHEET.centerY + 168);
  g.fillStyle = "rgba(47,111,180,.13)";
  g.font = "800 64px 'Segoe UI', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("F R O S T L I N E", 0, 0);
  g.font = "700 22px 'Segoe UI', Arial, sans-serif";
  g.fillStyle = "rgba(47,111,180,.16)";
  g.fillText("C U R L I N G   C L U B   ·   E S T .  1 9 6 2", 0, 38);
  g.restore();
  const lane = g.createLinearGradient(0, SHEET.centerY - 130, 0, SHEET.centerY + 130);
  lane.addColorStop(0, "rgba(255,255,255,0)");
  lane.addColorStop(0.5, "rgba(255,255,255,.16)");
  lane.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = lane;
  g.fillRect(SHEET.x, SHEET.centerY - 130, SHEET.w, 260);

  drawPaintedLines(g);
  drawHouse(g);

  // Frost creeping in from the corners.
  const frost = g.createRadialGradient(SHEET.x, SHEET.y, 40, SHEET.x, SHEET.y, 420);
  frost.addColorStop(0, "rgba(255,255,255,.20)"); frost.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = frost; g.fillRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h);
  g.restore();

  roundRect(g, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 8);
  g.strokeStyle = COLORS.iceEdge; g.lineWidth = 2; g.stroke();
  return c;
}

function drawPaintedLines(g) {
  const top = SHEET.y, bottom = SHEET.y + SHEET.h;
  g.strokeStyle = COLORS.line; g.lineWidth = 2;
  line(g, SHEET.x, SHEET.centerY, SHEET.x + SHEET.w, SHEET.centerY);          // centre
  line(g, SHEET.teeX, top, SHEET.teeX, bottom);                               // tee line
  line(g, SHEET.backX, top, SHEET.backX, bottom);                             // back line
  g.strokeStyle = COLORS.hog; g.lineWidth = 7;
  line(g, SHEET.nearHogX, top, SHEET.nearHogX, bottom);                       // hog lines
  line(g, SHEET.farHogX, top, SHEET.farHogX, bottom);
  // Hack: the rubber foothold the delivery starts from.
  g.fillStyle = "#33475e";
  roundRect(g, SHEET.hackX - 26, SHEET.centerY - 22, 12, 44, 4); g.fill();
  g.fillStyle = "rgba(255,255,255,.35)";
  g.fillRect(SHEET.hackX - 24, SHEET.centerY - 20, 3, 40);
}

function drawHouse(g) {
  const [r12, r8, r4, rButton] = SHEET.rings;
  const cx = SHEET.teeX, cy = SHEET.centerY;
  const ring = (r, fill) => {
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fillStyle = fill; g.fill();
    g.strokeStyle = "rgba(30,70,110,.35)"; g.lineWidth = 1.5; g.stroke();
  };
  ring(r12, COLORS.ringBlue);
  ring(r8, COLORS.ringWhite);
  ring(r4, COLORS.ringRed);
  ring(rButton, COLORS.ringWhite);
  g.beginPath(); g.arc(cx, cy, 3.2, 0, Math.PI * 2);
  g.fillStyle = "#22384f"; g.fill();
}

function line(g, x1, y1, x2, y2) {
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// ---------------------------------------------------------------- stones

export function drawStone(g, s, opts = {}) {
  const team = TEAMS[s.team];
  // Soft contact shadow, offset like arena light from the top left.
  g.beginPath();
  g.ellipse(s.x + 4, s.y + 6, STONE_R * 1.02, STONE_R * 0.92, 0, 0, Math.PI * 2);
  g.fillStyle = "rgba(25,55,85,.30)"; g.fill();

  if (opts.counting) {
    const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 280);
    g.beginPath(); g.arc(s.x, s.y, STONE_R + 5, 0, Math.PI * 2);
    g.strokeStyle = team.glow; g.globalAlpha = pulse; g.lineWidth = 3; g.stroke();
    g.globalAlpha = 1;
  }

  // Granite body: radial shading with a polished running band.
  const body = g.createRadialGradient(s.x - 5, s.y - 6, 3, s.x, s.y, STONE_R);
  body.addColorStop(0, "#f2f5f7"); body.addColorStop(0.55, "#c3ccd4");
  body.addColorStop(0.85, "#8d99a6"); body.addColorStop(1, "#6e7b89");
  g.beginPath(); g.arc(s.x, s.y, STONE_R, 0, Math.PI * 2);
  g.fillStyle = body; g.fill();
  g.strokeStyle = "rgba(40,60,80,.55)"; g.lineWidth = 1.2; g.stroke();
  g.beginPath(); g.arc(s.x, s.y, STONE_R * 0.78, 0, Math.PI * 2);
  g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 2; g.stroke();

  // Handle in team colours, turned by the stone's rotation so the
  // player can see the turn working.
  g.save();
  g.translate(s.x, s.y); g.rotate(s.angle);
  g.fillStyle = team.handleDark;
  roundRect(g, -STONE_R * 0.72, -3.4, STONE_R * 1.44, 6.8, 3.4); g.fill();
  g.fillStyle = team.handle;
  roundRect(g, -STONE_R * 0.72, -3.4, STONE_R * 1.44, 4.2, 2.1); g.fill();
  g.beginPath(); g.arc(0, 0, 4.4, 0, Math.PI * 2);
  g.fillStyle = "#e8edf1"; g.fill();
  g.strokeStyle = "rgba(40,60,80,.5)"; g.lineWidth = 1; g.stroke();
  g.restore();
}

function drawTrail(g, s) {
  if (s.trail.length < 2) return;
  g.beginPath();
  g.moveTo(s.trail[0].x, s.trail[0].y);
  for (const p of s.trail) g.lineTo(p.x, p.y);
  g.strokeStyle = "rgba(90,150,195,.28)";
  g.lineWidth = STONE_R * 1.5; g.lineCap = "round"; g.lineJoin = "round";
  g.stroke();
}

// The brush itself plus the polished streaks it leaves on the ice.
export function drawBrush(g, brush) {
  for (const streak of brush.streaks) {
    g.save();
    g.globalAlpha = Math.max(0, streak.life) * 0.5;
    g.translate(streak.x, streak.y); g.rotate(streak.angle);
    const grad = g.createLinearGradient(-26, 0, 26, 0);
    grad.addColorStop(0, "rgba(70,140,190,0)");
    grad.addColorStop(0.5, "rgba(70,140,190,.85)");
    grad.addColorStop(1, "rgba(70,140,190,0)");
    g.fillStyle = grad;
    g.fillRect(-26, -7, 52, 14);
    g.restore();
  }
  if (!brush.active) return;
  const { x, y, angle } = brush;
  g.save();
  g.translate(x, y); g.rotate(angle);
  g.strokeStyle = "#7a4a21"; g.lineWidth = 4; g.lineCap = "round";
  line(g, 0, 0, -64, -34);                                    // shaft
  g.fillStyle = "#2456a8";                                    // brush head
  roundRect(g, -24, -8, 48, 16, 6); g.fill();
  g.fillStyle = "#57c7e8";
  roundRect(g, -24, -8, 48, 6, 3); g.fill();
  g.restore();
}

// ------------------------------------------------------------- aim guide

// A dotted read of the line: the first stretch of the delivery, bent
// the way the chosen turn will bend it, with a ghost stone at the
// weight the player has charged so far.
export function drawAimGuide(g, aim) {
  const { x, y, angle, spin, ghost } = aim;
  g.save();
  g.setLineDash([2, 9]);
  g.strokeStyle = "rgba(23,74,117,.75)"; g.lineWidth = 3.4; g.lineCap = "round";
  g.beginPath();
  let px = x, py = y, a = angle;
  g.moveTo(px, py);
  for (let i = 0; i < 34; i++) {
    a += spin * 0.0016 * (1 + i / 16);
    px += Math.cos(a) * 13; py += Math.sin(a) * 13;
    g.lineTo(px, py);
  }
  g.stroke();
  g.setLineDash([]);
  // Broom target where the skip would stand.
  g.beginPath(); g.arc(px, py, 9, 0, Math.PI * 2);
  g.strokeStyle = "rgba(198,48,49,.8)"; g.lineWidth = 2.4; g.stroke();
  line(g, px - 13, py, px + 13, py);
  if (ghost) {
    g.globalAlpha = 0.4;
    drawStone(g, ghost);
    g.globalAlpha = 1;
  }
  g.restore();
}

// ------------------------------------------------------------ scoreboard

export function drawPanel(g, game) {
  const x = 972, w = 284;
  roundRect(g, x, SHEET.y - 14, w, SHEET.h + 28, 16);
  g.fillStyle = COLORS.panel; g.fill();
  g.strokeStyle = COLORS.panelEdge; g.lineWidth = 2; g.stroke();

  g.textAlign = "left"; g.textBaseline = "alphabetic";
  g.fillStyle = COLORS.accent;
  g.font = "700 25px 'Segoe UI', Arial, sans-serif";
  g.fillText("FROSTLINE", x + 20, SHEET.y + 26);
  g.fillStyle = COLORS.inkDim;
  g.font = "600 13px 'Segoe UI', Arial, sans-serif";
  g.fillText("C U R L I N G   C L U B", x + 20, SHEET.y + 46);

  // End and hammer, always on screen.
  const endLabel = game.phase === "matchEnd" ? "FINAL"
    : game.end > ENDS_IN_MATCH ? "EXTRA END" : `END ${game.end} / ${ENDS_IN_MATCH}`;
  g.fillStyle = COLORS.ink;
  g.font = "800 30px 'Segoe UI', Arial, sans-serif";
  g.fillText(endLabel, x + 20, SHEET.y + 92);
  drawHammer(g, x + w - 52, SHEET.y + 66, TEAMS[game.hammer].handle);
  g.fillStyle = COLORS.inkDim;
  g.font = "600 12px 'Segoe UI', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText(`${TEAMS[game.hammer].short} HAMMER`, x + w - 52, SHEET.y + 104);
  g.textAlign = "left";

  // Big totals.
  for (let t = 0; t < 2; t++) {
    const y = SHEET.y + 138 + t * 62;
    g.fillStyle = TEAMS[t].handle;
    roundRect(g, x + 20, y - 30, 12, 44, 5); g.fill();
    g.fillStyle = COLORS.ink;
    g.font = "700 21px 'Segoe UI', Arial, sans-serif";
    g.fillText(TEAMS[t].name, x + 44, y);
    g.font = "800 44px 'Segoe UI', Arial, sans-serif";
    g.textAlign = "right";
    g.fillText(String(game.total[t]), x + w - 22, y + 6);
    g.textAlign = "left";
    drawStonesLeft(g, game, t, x + 44, y + 24);
  }

  // Per-end score strip, in the sport's own style.
  const stripY = SHEET.y + 282;
  g.fillStyle = COLORS.inkDim;
  g.font = "600 12px 'Segoe UI', Arial, sans-serif";
  g.fillText("END", x + 20, stripY);
  for (let e = 0; e < ENDS_IN_MATCH; e++) {
    g.textAlign = "center";
    g.fillText(String(e + 1), x + 86 + e * 44, stripY);
  }
  g.textAlign = "left";
  for (let t = 0; t < 2; t++) {
    const y = stripY + 24 + t * 26;
    g.fillStyle = TEAMS[t].handle;
    g.font = "700 14px 'Segoe UI', Arial, sans-serif";
    g.fillText(TEAMS[t].short, x + 20, y);
    g.textAlign = "center";
    for (let e = 0; e < ENDS_IN_MATCH; e++) {
      const cell = game.endScores[e];
      const isNow = e === game.end - 1 && game.phase !== "matchEnd";
      if (isNow) {
        g.fillStyle = "rgba(87,199,232,.18)";
        roundRect(g, x + 86 + e * 44 - 17, y - 17, 34, 23, 5); g.fill();
      }
      g.fillStyle = COLORS.ink;
      g.font = "700 16px 'Segoe UI', Arial, sans-serif";
      g.fillText(cell ? String(cell[t]) : "·", x + 86 + e * 44, y);
    }
    g.textAlign = "left";
  }

  // Whose stone, and what the house is saying.
  const msgY = stripY + 92;
  g.fillStyle = "rgba(87,199,232,.12)";
  roundRect(g, x + 16, msgY - 26, w - 32, 80, 10); g.fill();
  g.fillStyle = COLORS.ink;
  g.font = "600 16.5px 'Segoe UI', Arial, sans-serif";
  wrapText(g, game.message, x + 30, msgY, w - 60, 22, 3);

  drawWeightMeter(g, game, x + 20, msgY + 76, w - 40);
  drawTurnDial(g, game, x + 20, msgY + 122);

  g.fillStyle = COLORS.inkDim;
  g.font = "500 12.5px 'Segoe UI', Arial, sans-serif";
  const help = game.phase === "aim" || game.phase === "charging"
    ? "Mouse aims · hold for weight · Q/E turn"
    : "Sweep: hold mouse or S · H help · M mute";
  g.fillText(help, x + 20, VIEW.h - 64);
}

function drawStonesLeft(g, game, team, x, y) {
  const left = game.stonesLeft[team];
  for (let i = 0; i < STONES_PER_END; i++) {
    g.beginPath(); g.arc(x + i * 17, y, 6.4, 0, Math.PI * 2);
    if (i < left) {
      g.fillStyle = TEAMS[team].handle; g.fill();
      g.strokeStyle = "rgba(255,255,255,.65)"; g.lineWidth = 1.4; g.stroke();
    } else {
      g.strokeStyle = "rgba(157,184,207,.4)"; g.lineWidth = 1.4; g.stroke();
    }
  }
}

function drawHammer(g, x, y, color) {
  g.save();
  g.translate(x, y); g.rotate(-0.6);
  g.fillStyle = "#8a5a2b";
  roundRect(g, -3, -2, 6, 30, 3); g.fill();
  g.fillStyle = color;
  roundRect(g, -15, -14, 30, 13, 4); g.fill();
  g.fillStyle = "rgba(255,255,255,.35)";
  roundRect(g, -15, -14, 30, 5, 2); g.fill();
  g.restore();
}

function drawWeightMeter(g, game, x, y, w) {
  g.fillStyle = COLORS.inkDim;
  g.font = "600 12px 'Segoe UI', Arial, sans-serif";
  g.fillText("WEIGHT", x, y - 8);
  const zones = [[0, 0.30, "#3d7ea6", "GUARD"], [0.30, 0.62, "#2e9e6b", "DRAW"], [0.62, 1, "#c6503a", "HIT"]];
  for (const [a, b, color, label] of zones) {
    g.fillStyle = color; g.globalAlpha = 0.55;
    roundRect(g, x + a * w, y, (b - a) * w - 3, 16, 4); g.fill();
    g.globalAlpha = 1;
    g.fillStyle = "rgba(255,255,255,.85)";
    g.font = "700 10.5px 'Segoe UI', Arial, sans-serif";
    g.textAlign = "center";
    g.fillText(label, x + ((a + b) / 2) * w, y + 12);
    g.textAlign = "left";
  }
  if (game.power > 0 || game.phase === "charging") {
    const px = x + game.power * w;
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.moveTo(px, y - 4); g.lineTo(px - 6, y - 13); g.lineTo(px + 6, y - 13);
    g.closePath(); g.fill();
    g.fillRect(px - 1.5, y, 3, 16);
  }
}

function drawTurnDial(g, game, x, y) {
  g.fillStyle = COLORS.inkDim;
  g.font = "600 12px 'Segoe UI', Arial, sans-serif";
  g.fillText("TURN  (Q / E)", x, y - 8);
  const cx = x + 34, cy = y + 22;
  g.beginPath(); g.arc(cx, cy, 21, 0, Math.PI * 2);
  g.strokeStyle = "rgba(157,184,207,.5)"; g.lineWidth = 2; g.stroke();
  const a = -Math.PI / 2 + game.spin * 2.2;
  g.beginPath();
  g.arc(cx, cy, 21, -Math.PI / 2, a, game.spin < 0);
  g.strokeStyle = COLORS.accent; g.lineWidth = 4; g.stroke();
  g.beginPath(); g.arc(cx + Math.cos(a) * 21, cy + Math.sin(a) * 21, 4.5, 0, Math.PI * 2);
  g.fillStyle = "#fff"; g.fill();
  g.fillStyle = COLORS.ink;
  g.font = "600 15px 'Segoe UI', Arial, sans-serif";
  const label = Math.abs(game.spin) < 0.12 ? "straight"
    : `${game.spin > 0 ? "in-turn" : "out-turn"} ${Math.round(Math.abs(game.spin) * 100)}%`;
  g.fillText(label, x + 70, cy + 5);
  g.fillStyle = COLORS.inkDim;
  g.font = "500 12.5px 'Segoe UI', Arial, sans-serif";
  g.fillText(game.spin === 0 ? "no curl" : `curls ${game.spin > 0 ? "down" : "up"} the sheet`, x + 70, cy + 23);
}

export function wrapText(g, text, x, y, maxW, lineH, maxLines) {
  const words = String(text).split(" ");
  let lineText = "", lines = 0;
  for (const word of words) {
    const trial = lineText ? `${lineText} ${word}` : word;
    if (g.measureText(trial).width > maxW && lineText) {
      g.fillText(lineText, x, y + lines * lineH);
      lines++; lineText = word;
      if (lines >= maxLines) return;
    } else lineText = trial;
  }
  if (lineText && lines < maxLines) g.fillText(lineText, x, y + lines * lineH);
}

// ---------------------------------------------------------------- scenes

export function drawScene(g, game) {
  if (!iceCache) iceCache = buildIce();
  g.save();
  if (game.shake > 0.2) {
    g.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  g.drawImage(iceCache, 0, 0);

  // Header strip over the sheet.
  g.fillStyle = "rgba(234,243,251,.92)";
  g.font = "800 21px 'Segoe UI', Arial, sans-serif";
  g.textAlign = "left";
  g.fillText("FROSTLINE CURLING", SHEET.x + 2, 40);
  g.fillStyle = "rgba(157,184,207,.95)";
  g.font = "600 14px 'Segoe UI', Arial, sans-serif";
  const turn = game.phase === "matchEnd" ? "match complete"
    : `${TEAMS[game.turnTeam].name} to throw · stone ${game.stoneNumber} of ${STONES_PER_END * 2}`;
  g.fillText(`${game.end > ENDS_IN_MATCH ? "Extra end" : `End ${game.end} of ${ENDS_IN_MATCH}`} · ${TEAMS[game.hammer].name} hold the hammer · ${turn}`,
    SHEET.x + 252, 40);

  for (const s of game.stones) if (!s.out) drawTrail(g, s);
  if (game.aimGuide) drawAimGuide(g, game.aimGuide);
  const counting = game.counting || new Set();
  const sorted = [...game.stones].filter((s) => !s.out)
    .sort((a, b) => distToButton(b) - distToButton(a));
  for (const s of sorted) drawStone(g, s, { counting: counting.has(s) });
  drawBrush(g, game.brush);
  g.restore();

  drawPanel(g, game);
  if (game.overlay) drawOverlay(g, game);
}

function drawOverlay(g, game) {
  const o = game.overlay;
  g.fillStyle = "rgba(6,16,28,.62)";
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 620, h = o.tall ? 470 : 330;
  const x = (VIEW.w - w) / 2 - 90, y = (VIEW.h - h) / 2;
  roundRect(g, x, y, w, h, 20);
  const grad = g.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, "#17334f"); grad.addColorStop(1, "#0e2238");
  g.fillStyle = grad; g.fill();
  g.strokeStyle = "rgba(140,200,240,.5)"; g.lineWidth = 2; g.stroke();

  g.textAlign = "center";
  g.fillStyle = COLORS.accent;
  g.font = "700 15px 'Segoe UI', Arial, sans-serif";
  g.fillText(o.kicker || "", x + w / 2, y + 48);
  g.fillStyle = COLORS.ink;
  g.font = "800 44px 'Segoe UI', Arial, sans-serif";
  g.fillText(o.title, x + w / 2, y + 100);
  g.font = "500 17px 'Segoe UI', Arial, sans-serif";
  g.fillStyle = "#c9dcee";
  o.lines.forEach((text, i) => g.fillText(text, x + w / 2, y + 142 + i * 27));

  if (o.button) {
    const bw = 280, bh = 54, bx = x + (w - bw) / 2, by = y + h - 84;
    roundRect(g, bx, by, bw, bh, 27);
    g.fillStyle = "#d63a2f"; g.fill();
    g.fillStyle = "rgba(255,255,255,.25)";
    roundRect(g, bx, by, bw, bh / 2, 27); g.fill();
    g.fillStyle = "#fff";
    g.font = "800 20px 'Segoe UI', Arial, sans-serif";
    g.fillText(o.button, x + w / 2, by + 35);
    o.buttonRect = { x: bx, y: by, w: bw, h: bh };
  }
  g.textAlign = "left";
}
