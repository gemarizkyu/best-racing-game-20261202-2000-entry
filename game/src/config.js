// Sunset Grand Prix — configuration: the circuit, the cars, the race rules.
// Every number here is the game's own tuning, written for this entry.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// The circuit's centreline, as control points in world pixels (y grows downward).
// A long start straight, a fast right sweeper, a tight hairpin, then an S-curve
// section that brings the cars back onto the straight. Catmull-Rom smoothing
// in track.js turns these into the drivable racing line.
export const TRACK_POINTS = [
  [525, 2025],
  [1500, 2025],
  [2550, 2025],
  [3225, 1950],
  [3525, 1650],
  [3450, 1125],
  [3075, 825],
  [2475, 720],
  [2025, 780],
  [1770, 1050],
  [1875, 1425],
  [1575, 1725],
  [1200, 1575],
  [975, 1275],
  [750, 1500],
  [600, 1800],
];

export const TRACK_HALF_WIDTH = 58;
export const TOTAL_LAPS = 4;
export const CAR_COUNT = 6;

// Player top speed in world pixels per second; the speedometer shows km/h.
export const PLAYER_TOP_SPEED = 560;
export const PLAYER_ACCEL = 460;
export const PLAYER_BRAKE = 900;
export const PLAYER_REVERSE_TOP = 160;
export const GRASS_TOP_SPEED = 200;
export const STEER_RATE = 2.9;

export const CAR_LENGTH = 36;
export const CAR_WIDTH = 19;

// The six drivers on the grid. The player is always the sunset-orange #7.
export const DRIVERS = [
  { name: 'YOU', color: '#ff7a1a', dark: '#c24e00', number: 7, skill: 1.0 },
  { name: 'MARA', color: '#2fa8ff', dark: '#0d6cb5', number: 12, skill: 0.97 },
  { name: 'KAI', color: '#ffd23e', dark: '#b89100', number: 23, skill: 0.94 },
  { name: 'LUNA', color: '#ff4d6d', dark: '#b31234', number: 44, skill: 0.98 },
  { name: 'REX', color: '#37d67a', dark: '#128a45', number: 8, skill: 0.92 },
  { name: 'IVY', color: '#b678ff', dark: '#6d28c9', number: 31, skill: 0.95 },
];

// Fixed seeds keep every staged screenshot identical from run to run.
export const SHOT_SEED = 20261202;
export const RACE_SEED = 90210;

// Scenery the renderer scatters deterministically around the circuit.
export const SCENERY_SEED = 777;
