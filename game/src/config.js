// Stadium Strikers — match configuration and team definitions.
// All values are original to this game; the pitch is drawn in render.js
// from these numbers so the markings always match the physics.

export const PITCH = {
  width: 1180,          // playable grass width (canvas is 1280 wide)
  height: 640,          // playable grass height (canvas is 800 tall)
  left: 50,             // grass left edge on canvas
  top: 110,             // grass top edge on canvas
  goalWidth: 150,       // goal mouth opening, in pixels
  goalDepth: 26,        // how deep the net sits behind the line
  lineWidth: 3,
};

export const MATCH = {
  durationSeconds: 120, // a 2-minute match, first to 3 goals also ends it
  winGoals: 3,
  goalCelebrationSeconds: 2.6,
  kickoffPauseSeconds: 1.2,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Crimson Comets',
    short: 'COM',
    kit: '#e23b3b',      // red shirts
    shorts: '#ffffff',
    socks: '#e23b3b',
    attackDir: 1,        // attacks the right-hand goal
    label: 'YOU',
  },
  away: {
    key: 'away',
    name: 'Azure Arrows',
    short: 'ARR',
    kit: '#2b6fe3',      // blue shirts
    shorts: '#101820',
    socks: '#2b6fe3',
    attackDir: -1,       // attacks the left-hand goal
    label: 'CPU',
  },
};

// Starting formation (5-a-side): [x fraction of pitch, y fraction of pitch]
// x is measured from the team's own goal line.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.50 },
  { role: 'DF', x: 0.26, y: 0.22 },
  { role: 'DF', x: 0.26, y: 0.78 },
  { role: 'MF', x: 0.52, y: 0.38 },
  { role: 'FW', x: 0.62, y: 0.62 },
];

export const PLAYER = {
  radius: 13,
  accel: 1500,
  maxSpeed: 265,
  sprintMultiplier: 1.45,
  staminaMax: 100,
  staminaDrainPerSecond: 34,
  staminaRegenPerSecond: 16,
  kickPower: 620,       // shot speed
  passPower: 420,
  trapRadius: 26,       // ball control radius
};

export const BALL = {
  radius: 9,
  friction: 0.985,      // per-frame velocity retention at 60fps
  stopSpeed: 6,
  bounce: 0.62,         // post bounce energy kept
};

export const CROWD = {
  rows: 3,
  dotsPerRow: 96,
};
