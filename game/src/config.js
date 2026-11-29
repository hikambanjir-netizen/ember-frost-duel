// Ember & Frost — Twin Flame Duel: every tuning number and colour in one place.
// The arena is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 612 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

export const FIGHTER = {
  width: 62,
  height: 128,
  walkSpeed: 310,
  jumpVelocity: -820,
  gravity: 2300,
  maxHealth: 100,
  maxMeter: 100,
  specialCost: 25,
};

export const ROUND = {
  timeSeconds: 60,
  winsToTakeMatch: 2,
  introSeconds: 1.4,
  roundEndSeconds: 2.4,
  koSlowmoSeconds: 0.9,
};

/** One move's tuning: how long it lasts, when it can hit, how far it reaches, what it does. */
export const MOVES = {
  jab: { duration: 0.24, startup: 0.07, range: 92, damage: 6, knockback: 170, hitstop: 0.05, meter: 8 },
  heavy: { duration: 0.46, startup: 0.17, range: 112, damage: 13, knockback: 430, hitstop: 0.1, meter: 12 },
  special: { duration: 0.52, startup: 0.22, range: 0, damage: 10, knockback: 260, hitstop: 0.07, meter: 0, cost: 25 },
};

export const PROJECTILE = {
  width: 34,
  height: 26,
  speed: 620,
  damage: 10,
  lifeSeconds: 1.6,
};

export const PALETTE = {
  skyTop: '#1a1033',
  skyMid: '#4a1e4d',
  skyLow: '#c94b2e',
  horizon: '#ff9a3d',
  mountainFar: '#2c1840',
  mountainNear: '#1e102e',
  arenaStone: '#3a3348',
  arenaStoneDark: '#2b2438',
  arenaTrim: '#6b5a8a',
  floorLine: '#8a76b8',
  ember: '#ff6a2a',
  emberHot: '#ffd23d',
  frost: '#3ec6ff',
  frostCold: '#b8f1ff',
  text: '#f5efe6',
  muted: '#c9b8d8',
  panel: 'rgba(16, 10, 30, 0.78)',
  panelEdge: '#8a76b8',
  healthFull: '#ffd23d',
  healthLow: '#ff3b30',
  meter: '#7ef0ff',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_DISPLAY = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'ember-frost-duel.best';
