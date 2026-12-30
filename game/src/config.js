// Frostline Curling — sheet geometry and tuning constants.
// The whole sheet is seen from above on a 1280x720 canvas: hack on the
// left, house on the right, scoreboard panel down the right edge.
// World units are canvas pixels; speeds are pixels per second.

export const VIEW = { w: 1280, h: 720 };

export const SHEET = {
  x: 24, y: 64, w: 932, h: 592,          // ice rectangle
  centerY: 360,                           // centre line
  hackX: 112,                             // delivery hack
  nearHogX: 302,                          // hog line the stone must cross
  farHogX: 686,                           // far hog line (free-guard zone ends)
  teeX: 812,                              // centre of the house (the button)
  backX: 920,                             // back line: past it, stone is out
  rings: [96, 64, 32, 13],                // 12ft, 8ft, 4ft, button radii
};

export const STONE_R = 15;
export const STONES_PER_END = 8;          // per team, alternating
export const ENDS_IN_MATCH = 4;

export const PHYSICS = {
  friction: 60,          // px/s^2 of ice drag on a plain slide
  curl: 15.5,            // lateral px/s^2 at full turn, before speed shaping
  restitution: 0.93,     // stone-on-stone bounciness
  stopSpeed: 4.5,        // below this a stone is at rest
  sweepFriction: 0.48,   // sweeping multiplies drag by this
  sweepCurl: 0.5,        // ...and straightens the line by this
  spinDecay: 0.12,       // turn bleeds off slowly as the stone runs
};

export const THROW = {
  minSpeed: 175,         // a soft guard
  maxSpeed: 545,         // a firm take-out
  maxAim: 0.16,          // radians either side of straight down the sheet
  chargeSeconds: 1.55,   // hold time from softest to hardest weight
};

export const TEAMS = [
  { id: 0, name: "You",    short: "YOU", handle: "#d63a2f", handleDark: "#9c241b", glow: "rgba(255,92,72,.85)" },
  { id: 1, name: "Rival",  short: "RIV", handle: "#f2b705", handleDark: "#b98700", glow: "rgba(255,205,64,.9)" },
];

export const COLORS = {
  iceTop: "#eaf4fb", iceBottom: "#cfe4f2", iceEdge: "#9fc3dd",
  line: "rgba(38,84,124,.55)", hog: "rgba(198,48,49,.75)",
  ringBlue: "#2f6fb4", ringRed: "#c63031", ringWhite: "#f4f9fc",
  panel: "#10233a", panelEdge: "rgba(140,190,230,.35)",
  ink: "#eaf3fb", inkDim: "#9db8cf", accent: "#57c7e8",
};
