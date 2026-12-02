// Tuning and colours for Wishwake. The river is a fixed 1280×720 stage; the renderer
// scales that stage to the window, so none of these numbers depend on the screen size.

export const FIELD = { width: 1280, height: 720, horizon: 196, dock: 56 };

export const PLAY = { left: 82, right: 1198, top: 224, bottom: 688 };

export const STEP = 1 / 60;

export const LIVES = 3;

export const BOAT = {
  radius: 16,
  accel: 1680,
  maxSpeed: 340,
  drag: 4.4,
  sparkRadius: 126,
  sparkTime: 0.34,
  sparkCooldown: 2.65,
  invuln: 1.55,
};

export const WAVE_SECONDS = 22;

export const MULT_CAP = 4;

/** The chain multiplier is drawn once it is large enough to matter. */
export const MULT_SHOW = 1.5;

export const NEAR_PAD = 36;

export const POINTS = { paper: 25, gold: 100, near: 20, wave: 150 };

export const CHAIN = { paper: 0.02, gold: 0.05, near: 0.045 };

export const POOL = { wishes: 48, hazards: 28, motes: 140, popups: 18 };

export const INK = {
  skyTop: '#070c1c',
  skyMid: '#14284a',
  skyHorizon: '#1a5568',
  waterTop: '#1c8490',
  waterMid: '#0e4c62',
  waterDeep: '#071c2e',
  wave: 'rgba(214, 240, 232, 0.24)',
  gold: '#e6c36a',
  cream: '#f6edd6',
  creamDim: '#d9cba6',
  panel: 'rgba(6, 12, 24, 0.98)',
  danger: '#ff4d36',
  ember: '#ffd2a4',
  teal: '#7fd0c4',
  wood: '#6b4630',
  woodDark: '#3a2418',
  woodLine: '#2a1a10',
  plaque: '#d24a34',
  hull: '#241810',
  hullEdge: '#6a4a30',
  crow: '#14080c',
  koi: '#e23b32',
  koiBelly: '#ffb089',
  over: '#e7a090',
};

export const FONT_SANS = 'Inter, "Liberation Sans", sans-serif';

export const FONT_SERIF = '"Liberation Serif", "DejaVu Serif", Georgia, serif';

export const BEST_KEY = 'wishwake.best';
