// Every tuning number and colour in one place. The arena is a fixed 1280x720 logical
// field; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 16,
  accel: 1500,
  maxSpeed: 340,
  drag: 2.6,
  invulnerable: 2.0,
  fireCooldown: 0.22,
  boltSpeed: 620,
};

export const LIVES = 3;
export const MAX_LIVES = 5;

/** An extra life is earned each time the score crosses one of these marks. */
export const EXTRA_LIFE_AT = [5000, 15000, 30000];

export const ASTEROID = {
  smallRadius: 16,
  bigRadius: 30,
  speed: 70,
  speedPerWave: 9,
  speedJitter: 55,
  /** Asteroids spawned per wave, before the wave bonus. */
  perWave: 6,
  perWaveGrowth: 3,
  spawnInterval: 0.85,
  spawnScale: 0.9,
  minInterval: 0.32,
  destroyPoints: 25,
  bigDestroyPoints: 40,
  /** Chance a destroyed asteroid drops a shield cell. */
  shieldDrop: 0.1,
};

export const CORE = {
  radius: 11,
  points: 10,
  interval: 1.4,
  maxOnField: 6,
  /** Seconds a core stays on the field before it fades out. */
  lifetime: 14,
};

/** Seconds between one core pickup and the next before the combo resets. */
export const COMBO_WINDOW = 4;
export const COMBO_MAX = 5;

export const WAVE = {
  /** Pause, in seconds, between a cleared wave and the next one's first rock. */
  clearPause: 2.2,
  clearBonus: 100,
  max: 99,
};

export const PALETTE = {
  backdrop: '#070a16',
  spaceTop: '#0b1026',
  spaceBottom: '#05070f',
  nebulaA: 'rgba(88, 60, 160, 0.20)',
  nebulaB: 'rgba(24, 120, 140, 0.16)',
  nebulaC: 'rgba(180, 70, 110, 0.13)',
  star: '#dfe6ff',
  starDim: '#8b93b8',
  ship: '#7fe7ff',
  shipDark: '#2b7ea6',
  flame: '#ffb347',
  bolt: '#aef3ff',
  asteroid: '#9aa3b2',
  asteroidDark: '#5c6472',
  crater: '#6b7280',
  core: '#ffd94d',
  coreGlow: 'rgba(255, 217, 77, 0.35)',
  shield: '#8dff9e',
  panel: '#131a2e',
  panelEdge: '#2c3a5e',
  text: '#eef1f5',
  muted: '#93a0bd',
  danger: '#ff6b6b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-salvage.best';
