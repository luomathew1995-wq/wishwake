// The river's rules, with no drawing and no browser in them. Paper wishes drift. Gold
// wishes orbit the fire. A graze raises the chain; a hit spends a life and breaks it.
// The spark burst is the risky tool: it gathers every wish in its ring and snuffs the
// firecrackers there, and it spends a cooldown. stepVoyage advances one fixed step.

import { BOAT, CHAIN, LIVES, MULT_CAP, NEAR_PAD, PLAY, POINTS, POOL, WAVE_SECONDS } from './config.js';

export const CRACKER = 0;
export const CROW = 1;
export const KOI = 2;

export const EVENT_CATCH = 1;
export const EVENT_NEAR = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WAVE = 16;
export const EVENT_SPARK = 32;
export const EVENT_GOLD = 64;

export const NEAR_LABEL = 'NEAR MISS';

const CAUSE = [
  'A firecracker struck the hull.',
  'A crow tore through the rigging.',
  'A river koi swallowed the lantern.',
];

export function createWorld(random) {
  const state = blankState();
  return {
    state,
    reset() {
      resetVoyage(state, random);
    },
    step(dt, control, title) {
      return stepVoyage(state, random, dt, control, title);
    },
  };
}

function blankState() {
  const wishes = [];
  const hazards = [];
  const motes = [];
  const popups = [];
  for (let index = 0; index < POOL.wishes; index += 1) wishes.push(freshWish());
  for (let index = 0; index < POOL.hazards; index += 1) hazards.push(freshHazard());
  for (let index = 0; index < POOL.motes; index += 1) motes.push({ alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, kind: 0 });
  for (let index = 0; index < POOL.popups; index += 1) popups.push({ alive: false, x: 0, y: 0, life: 0, max: 1, text: '', color: '#fff' });
  return {
    boat: { x: 0, y: 0, vx: 0, vy: 0, tilt: 0, invuln: 0, sparkLeft: 0, cooldown: 0, wake: 0 },
    wishes,
    hazards,
    motes,
    popups,
    score: 0,
    lives: LIVES,
    wave: 1,
    time: 0,
    waveTime: 0,
    multiplier: 1,
    cause: '',
    over: false,
    flash: 0,
    shake: 0,
    gust: 0,
    gustTime: 0,
    gustClock: 0,
    banner: '',
    bannerTime: 0,
    spawn: { paper: 0, gold: 0, cracker: 0, crow: 0, koi: 0 },
  };
}

function freshWish() {
  return { alive: false, gold: false, x: 0, y: 0, phase: 0, age: 0, r: 13 };
}

function freshHazard() {
  return {
    alive: false,
    kind: CRACKER,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    r: 12,
    age: 0,
    phase: 0,
    grazed: false,
    mode: 'cruise',
    modeTime: 0,
    aimX: 0,
    aimY: 0,
  };
}

export function resetVoyage(state, random) {
  state.score = 0;
  state.lives = LIVES;
  state.wave = 1;
  state.time = 0;
  state.waveTime = 0;
  state.multiplier = 1;
  state.cause = '';
  state.over = false;
  state.flash = 0;
  state.shake = 0;
  state.gust = 0;
  state.gustTime = 0;
  state.gustClock = 2;
  state.banner = '';
  state.bannerTime = 0;
  state.spawn.paper = 0.4;
  state.spawn.gold = 0.4;
  state.spawn.cracker = 0.4;
  state.spawn.crow = 0.4;
  state.spawn.koi = 0.4;
  const boat = state.boat;
  boat.x = (PLAY.left + PLAY.right) / 2;
  boat.y = (PLAY.top + PLAY.bottom) / 2 + 40;
  boat.vx = 0;
  boat.vy = 0;
  boat.tilt = 0;
  boat.invuln = 0;
  boat.sparkLeft = 0;
  boat.cooldown = 0;
  boat.wake = 0;
  for (const wish of state.wishes) wish.alive = false;
  for (const hazard of state.hazards) hazard.alive = false;
  for (const mote of state.motes) mote.alive = false;
  for (const popup of state.popups) popup.alive = false;
  const need = waveTargets(1);
  for (let index = 0; index < need.paper; index += 1) placeWish(state, random, false);
  for (let index = 0; index < need.gold; index += 1) placeWish(state, random, true);
  for (let index = 0; index < need.cracker; index += 1) placeHazard(state, random, CRACKER);
}

export function stepVoyage(state, random, dt, control, title) {
  let events = 0;
  state.time += dt;
  state.flash = Math.max(0, state.flash - dt * 1.4);
  state.shake = Math.max(0, state.shake - dt * 28);
  state.bannerTime = Math.max(0, state.bannerTime - dt);
  fadeMotes(state, dt);
  fadePopups(state, dt);
  if (!title) events |= advanceWave(state, dt);
  sailBoat(state, dt, control, title);
  driftWishes(state, dt, title);
  moveHazards(state, random, dt, title);
  if (!title) {
    events |= burstSpark(state, control);
    events |= collectWishes(state);
    events |= resolveHazards(state);
    blowGust(state, random, dt);
  } else {
    bobTitleBoat(state);
  }
  spawnToTargets(state, random, dt);
  spillWake(state, dt, title);
  return events;
}

function sailBoat(state, dt, control, title) {
  if (title) return;
  const boat = state.boat;
  const ax = clamp(control && control.ax ? control.ax : 0, -1, 1);
  const ay = clamp(control && control.ay ? control.ay : 0, -1, 1);
  boat.vx += ax * BOAT.accel * dt;
  boat.vy += ay * BOAT.accel * dt;
  if (state.gust !== 0 && state.gustTime > 0) boat.vx += state.gust * 220 * dt;
  const drag = Math.max(0, 1 - BOAT.drag * dt);
  boat.vx *= drag;
  boat.vy *= drag;
  const speed = Math.hypot(boat.vx, boat.vy);
  if (speed > BOAT.maxSpeed) {
    boat.vx = (boat.vx / speed) * BOAT.maxSpeed;
    boat.vy = (boat.vy / speed) * BOAT.maxSpeed;
  }
  boat.x = clamp(boat.x + boat.vx * dt, PLAY.left, PLAY.right);
  boat.y = clamp(boat.y + boat.vy * dt, PLAY.top, PLAY.bottom);
  if (boat.x === PLAY.left || boat.x === PLAY.right) boat.vx = 0;
  if (boat.y === PLAY.top || boat.y === PLAY.bottom) boat.vy = 0;
  const bank = clamp(boat.vx / BOAT.maxSpeed, -1, 1) * 0.42;
  boat.tilt += (bank - boat.tilt) * Math.min(1, dt * 8);
  boat.invuln = Math.max(0, boat.invuln - dt);
  boat.sparkLeft = Math.max(0, boat.sparkLeft - dt);
  boat.cooldown = Math.max(0, boat.cooldown - dt);
}

function bobTitleBoat(state) {
  const boat = state.boat;
  const centerX = (PLAY.left + PLAY.right) / 2;
  boat.x = centerX + Math.sin(state.time * 0.55) * 22;
  boat.y = 560 + Math.sin(state.time * 1.15) * 7;
  boat.vx = Math.cos(state.time * 0.55) * 12;
  boat.vy = 0;
  boat.tilt = Math.sin(state.time * 0.55) * 0.12;
}

function driftWishes(state, dt, title) {
  const boat = state.boat;
  for (const wish of state.wishes) {
    if (!wish.alive) continue;
    wish.age += dt;
    wish.phase += dt;
    if (wish.gold) orbitGold(wish, state.hazards, dt);
    else {
      wish.x += Math.sin(wish.phase * 0.65) * 18 * dt;
      wish.y += Math.cos(wish.phase * 0.5) * 16 * dt;
    }
    const pad = 36;
    const lost = wish.x < PLAY.left - pad || wish.x > PLAY.right + pad || wish.y < PLAY.top - pad || wish.y > PLAY.bottom + pad;
    if (lost || wish.age > 36) {
      wish.alive = false;
      continue;
    }
    if (!title && Math.hypot(wish.x - boat.x, wish.y - boat.y) < 8) {
      // Sitting inside the hull is the collector's job, not the drift's.
    }
  }
}

function orbitGold(wish, hazards, dt) {
  let hazard = null;
  let best = 1e9;
  for (const item of hazards) {
    if (!item.alive || item.kind !== CRACKER) continue;
    const distance = Math.hypot(item.x - wish.x, item.y - wish.y);
    if (distance < best) {
      best = distance;
      hazard = item;
    }
  }
  if (!hazard) {
    wish.x += Math.sin(wish.phase * 0.8) * 20 * dt;
    wish.y += 16 * dt;
    return;
  }
  const dx = hazard.x - wish.x;
  const dy = hazard.y - wish.y;
  const distance = Math.hypot(dx, dy) || 1;
  const orbit = 58;
  const pull = (distance - orbit) * 1.7;
  const nx = dx / distance;
  const ny = dy / distance;
  wish.x += nx * pull * dt + -ny * 34 * dt;
  wish.y += ny * pull * dt + nx * 34 * dt;
}

function moveHazards(state, random, dt, title) {
  const boat = state.boat;
  for (const hazard of state.hazards) {
    if (!hazard.alive) continue;
    hazard.age += dt;
    hazard.phase += dt;
    if (hazard.kind === CRACKER) moveCracker(hazard, boat, state.wave, dt, title);
    else if (hazard.kind === CROW) moveCrow(hazard, dt);
    else moveKoi(hazard, boat, dt, title);
    const gone = hazard.age > (hazard.kind === KOI ? 16 : 13)
      || hazard.x < PLAY.left - 80
      || hazard.x > PLAY.right + 80
      || hazard.y < PLAY.top - 80
      || hazard.y > PLAY.bottom + 80;
    if (gone) hazard.alive = false;
  }
}

function moveCracker(hazard, boat, wave, dt, title) {
  const cap = 62 + Math.min(wave, 10) * 15;
  if (!title && wave >= 2) {
    const dx = boat.x - hazard.x;
    const dy = boat.y - hazard.y;
    const distance = Math.hypot(dx, dy) || 1;
    const pull = (4 + wave * 3) * dt;
    hazard.vx += (dx / distance) * pull;
    hazard.vy += (dy / distance) * pull;
  }
  hazard.vx += Math.sin(hazard.phase * 2.2) * 8 * dt;
  hazard.vy += Math.cos(hazard.phase * 1.7) * 8 * dt;
  const speed = Math.hypot(hazard.vx, hazard.vy);
  if (speed > cap) {
    hazard.vx = (hazard.vx / speed) * cap;
    hazard.vy = (hazard.vy / speed) * cap;
  }
  hazard.x += hazard.vx * dt;
  hazard.y += hazard.vy * dt;
}

function moveCrow(hazard, dt) {
  hazard.x += hazard.vx * dt;
  hazard.vy = Math.cos(hazard.age * 2.6 + hazard.phase) * 70;
  hazard.y = hazard.aimY + Math.sin(hazard.age * 2.6 + hazard.phase) * 26;
}

function moveKoi(hazard, boat, dt, title) {
  if (title) {
    hazard.mode = 'cruise';
    return;
  }
  hazard.modeTime -= dt;
  if (hazard.mode === 'cruise') {
    const dx = hazard.aimX - hazard.x;
    const dy = hazard.aimY - hazard.y;
    const distance = Math.hypot(dx, dy) || 1;
    hazard.vx = (dx / distance) * 78;
    hazard.vy = (dy / distance) * 78;
    hazard.x += hazard.vx * dt;
    hazard.y += hazard.vy * dt;
    if (distance < 16 || hazard.modeTime <= 0) {
      hazard.mode = 'telegraph';
      hazard.modeTime = 0.62;
      hazard.aimX = boat.x;
      hazard.aimY = boat.y;
      hazard.vx = 0;
      hazard.vy = 0;
    }
  } else if (hazard.mode === 'telegraph') {
    hazard.aimX += (boat.x - hazard.aimX) * Math.min(1, dt * 1.2);
    hazard.aimY += (boat.y - hazard.aimY) * Math.min(1, dt * 1.2);
    hazard.vx = 0;
    hazard.vy = 0;
    if (hazard.modeTime <= 0) {
      hazard.mode = 'lunge';
      hazard.modeTime = 0.38;
    }
  } else {
    const dx = hazard.aimX - hazard.x;
    const dy = hazard.aimY - hazard.y;
    const distance = Math.hypot(dx, dy) || 1;
    hazard.vx = (dx / distance) * 460;
    hazard.vy = (dy / distance) * 460;
    hazard.x += hazard.vx * dt;
    hazard.y += hazard.vy * dt;
    if (hazard.modeTime <= 0 || distance < 10) {
      hazard.mode = 'cruise';
      hazard.modeTime = 1.7 + (hazard.phase % 1);
      hazard.aimX = PLAY.left + 40 + ((hazard.phase * 97) % (PLAY.right - PLAY.left - 80));
      hazard.aimY = PLAY.top + 30 + ((hazard.age * 53) % (PLAY.bottom - PLAY.top - 60));
    }
  }
}

function burstSpark(state, control) {
  const boat = state.boat;
  if (!control || !control.spark || boat.cooldown > 0 || boat.sparkLeft > 0) return 0;
  boat.sparkLeft = BOAT.sparkTime;
  boat.cooldown = BOAT.sparkCooldown;
  emitRing(state, boat.x, boat.y, 14, 0);
  let events = EVENT_SPARK;
  for (const wish of state.wishes) {
    if (!wish.alive) continue;
    if (Math.hypot(wish.x - boat.x, wish.y - boat.y) <= BOAT.sparkRadius) events |= grantWish(state, wish);
  }
  for (const hazard of state.hazards) {
    if (!hazard.alive) continue;
    const distance = Math.hypot(hazard.x - boat.x, hazard.y - boat.y);
    if (distance > BOAT.sparkRadius + hazard.r) continue;
    if (hazard.kind === CRACKER) {
      hazard.alive = false;
      emitRing(state, hazard.x, hazard.y, 8, 1);
    } else {
      shoveHazard(state, hazard);
      if (hazard.kind === KOI) {
        hazard.mode = 'cruise';
        hazard.modeTime = 1.4;
      }
    }
  }
  return events;
}

function shoveHazard(state, hazard) {
  const boat = state.boat;
  const dx = hazard.x - boat.x;
  const dy = hazard.y - boat.y;
  const distance = Math.hypot(dx, dy) || 1;
  const reach = BOAT.sparkRadius + hazard.r + 10;
  hazard.x = clamp(boat.x + (dx / distance) * reach, PLAY.left, PLAY.right);
  hazard.y = clamp(boat.y + (dy / distance) * reach, PLAY.top, PLAY.bottom);
  hazard.vx = (dx / distance) * 120;
  hazard.vy = (dy / distance) * 40;
  hazard.grazed = false;
}

function collectWishes(state) {
  let events = 0;
  const boat = state.boat;
  for (const wish of state.wishes) {
    if (!wish.alive) continue;
    const reach = BOAT.radius + wish.r + 4;
    if (Math.hypot(wish.x - boat.x, wish.y - boat.y) <= reach) events |= grantWish(state, wish);
  }
  return events;
}

function grantWish(state, wish) {
  if (!wish.alive) return;
  const base = wish.gold ? POINTS.gold : POINTS.paper;
  const gained = Math.max(1, Math.round(base * state.multiplier));
  state.score += gained;
  state.multiplier = Math.min(MULT_CAP, state.multiplier + (wish.gold ? CHAIN.gold : CHAIN.paper));
  wish.alive = false;
  openPopup(state, `+${gained}`, wish.x, wish.y - 8, wish.gold ? '#ffe29a' : '#f6edd6');
  emitRing(state, wish.x, wish.y, wish.gold ? 10 : 6, 0);
  return wish.gold ? EVENT_GOLD | EVENT_CATCH : EVENT_CATCH;
}

function resolveHazards(state) {
  const boat = state.boat;
  if (boat.sparkLeft > 0 || boat.invuln > 0) return 0;
  let events = 0;
  for (const hazard of state.hazards) {
    if (!hazard.alive) continue;
    const distance = Math.hypot(hazard.x - boat.x, hazard.y - boat.y);
    const hit = BOAT.radius + hazard.r - 1;
    if (distance <= hit) {
      events |= strikeBoat(state, hazard);
      break;
    }
    if (!hazard.grazed && distance <= hit + NEAR_PAD) {
      hazard.grazed = true;
      const gained = Math.max(1, Math.round(POINTS.near * state.multiplier));
      state.score += gained;
      state.multiplier = Math.min(MULT_CAP, state.multiplier + CHAIN.near);
      if (!popupAlive(state, NEAR_LABEL)) {
        const labelX = boat.x > 980 ? boat.x - 92 : boat.x + 92;
        openPopup(state, NEAR_LABEL, labelX, boat.y - 6, '#9ee8dc');
      }
      events |= EVENT_NEAR;
    }
  }
  return events;
}

function strikeBoat(state, hazard) {
  state.lives -= 1;
  state.multiplier = 1;
  state.cause = CAUSE[hazard.kind] || CAUSE[0];
  hazard.alive = false;
  emitRing(state, state.boat.x, state.boat.y, 12, 1);
  if (state.lives <= 0) {
    state.over = true;
    state.shake = 0;
    state.flash = 0.16;
    state.boat.vx = 0;
    state.boat.vy = 0;
    return EVENT_HIT | EVENT_OVER;
  }
  state.boat.invuln = BOAT.invuln;
  state.flash = 0.32;
  state.shake = 9;
  openPopup(state, 'HULL HIT', state.boat.x, state.boat.y - 28, '#ff8d7a');
  return EVENT_HIT;
}

function advanceWave(state, dt) {
  if (state.over) return 0;
  state.waveTime += dt;
  if (state.waveTime < WAVE_SECONDS) return 0;
  state.wave += 1;
  state.waveTime = 0;
  const bonus = Math.max(1, Math.round(POINTS.wave * state.wave * state.multiplier));
  state.score += bonus;
  state.banner = `WAVE ${state.wave}`;
  state.bannerTime = 1.45;
  openPopup(state, `+${bonus}`, state.boat.x, state.boat.y - 48, '#e6c36a');
  return EVENT_WAVE;
}

function blowGust(state, random, dt) {
  if (state.wave < 4 || state.over) {
    state.gustTime = Math.max(0, state.gustTime - dt);
    if (state.gustTime === 0) state.gust = 0;
    return;
  }
  if (state.gustTime > 0) {
    state.gustTime -= dt;
    if (state.gustTime <= 0) state.gust = 0;
    return;
  }
  state.gustClock += dt;
  if (state.gustClock < 8) return;
  state.gustClock = 0;
  state.gust = random() < 0.5 ? -1 : 1;
  state.gustTime = 1.15;
  openPopup(state, 'GUST', state.boat.x, state.boat.y - 42, '#f6edd6');
}

function spawnToTargets(state, random, dt) {
  const need = waveTargets(state.wave);
  state.spawn.paper -= dt;
  state.spawn.gold -= dt;
  state.spawn.cracker -= dt;
  state.spawn.crow -= dt;
  state.spawn.koi -= dt;
  if (state.spawn.paper <= 0 && countWishes(state, false) < need.paper) {
    placeWish(state, random, false);
    state.spawn.paper = 0.22;
  }
  if (state.spawn.gold <= 0 && countWishes(state, true) < need.gold) {
    placeWish(state, random, true);
    state.spawn.gold = 0.45;
  }
  if (state.spawn.cracker <= 0 && countHazards(state, CRACKER) < need.cracker) {
    placeHazard(state, random, CRACKER);
    state.spawn.cracker = 0.38;
  }
  if (state.spawn.crow <= 0 && countHazards(state, CROW) < need.crow) {
    placeHazard(state, random, CROW);
    state.spawn.crow = 1.1;
  }
  if (state.spawn.koi <= 0 && countHazards(state, KOI) < need.koi) {
    placeHazard(state, random, KOI);
    state.spawn.koi = 2.4;
  }
}

function waveTargets(wave) {
  return {
    paper: Math.min(22, 15 + wave),
    gold: Math.min(6, 3 + Math.floor((wave - 1) / 2)),
    cracker: Math.min(11, 4 + Math.floor(wave * 0.85)),
    crow: wave < 2 ? 0 : Math.min(4, Math.floor(wave / 2)),
    koi: wave < 4 ? 0 : wave < 8 ? 1 : 2,
  };
}

function placeWish(state, random, gold) {
  const wish = take(state.wishes);
  if (!wish) return;
  wish.alive = true;
  wish.gold = gold;
  wish.r = gold ? 15 : 12;
  wish.age = random() * 4;
  wish.phase = random() * Math.PI * 2;
  const spot = scatter(state, random, gold ? 70 : 48);
  wish.x = spot.x;
  wish.y = spot.y;
  if (gold) {
    const cracker = nearestKind(state, wish.x, wish.y, CRACKER);
    if (cracker) {
      const angle = random() * Math.PI * 2;
      wish.x = clamp(cracker.x + Math.cos(angle) * 58, PLAY.left + 8, PLAY.right - 8);
      wish.y = clamp(cracker.y + Math.sin(angle) * 58, PLAY.top + 8, PLAY.bottom - 8);
    }
  }
}

function placeHazard(state, random, kind) {
  const hazard = take(state.hazards);
  if (!hazard) return;
  hazard.alive = true;
  hazard.kind = kind;
  hazard.age = 0;
  hazard.phase = random() * Math.PI * 2;
  hazard.grazed = false;
  hazard.mode = 'cruise';
  hazard.modeTime = 1.3 + random() * 1.4;
  if (kind === CRACKER) {
    const spot = scatter(state, random, 90);
    hazard.x = spot.x;
    hazard.y = spot.y;
    const angle = random() * Math.PI * 2;
    const speed = 40 + random() * 36;
    hazard.vx = Math.cos(angle) * speed;
    hazard.vy = Math.sin(angle) * speed;
    hazard.r = 12;
    hazard.aimX = spot.x;
    hazard.aimY = spot.y;
  } else if (kind === CROW) {
    const fromLeft = random() < 0.5;
    hazard.y = PLAY.top + 20 + random() * (PLAY.bottom - PLAY.top - 40);
    hazard.x = fromLeft ? PLAY.left - 20 : PLAY.right + 20;
    const speed = 150 + Math.min(state.wave, 10) * 18;
    hazard.vx = fromLeft ? speed : -speed;
    hazard.vy = 0;
    hazard.r = 15;
    hazard.aimX = hazard.x;
    hazard.aimY = hazard.y;
  } else {
    hazard.x = PLAY.left + random() * (PLAY.right - PLAY.left);
    hazard.y = PLAY.bottom - 30 - random() * 80;
    hazard.vx = 0;
    hazard.vy = 0;
    hazard.r = 20;
    hazard.aimX = PLAY.left + random() * (PLAY.right - PLAY.left);
    hazard.aimY = PLAY.top + random() * (PLAY.bottom - PLAY.top);
    if (Math.hypot(hazard.x - state.boat.x, hazard.y - state.boat.y) < 120) hazard.x = PLAY.left + 30;
  }
}

function scatter(state, random, clearance) {
  const boat = state.boat;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const x = PLAY.left + 16 + random() * (PLAY.right - PLAY.left - 32);
    const y = PLAY.top + 12 + random() * (PLAY.bottom - PLAY.top - 24);
    if (Math.hypot(x - boat.x, y - boat.y) >= clearance) return { x, y };
  }
  return { x: PLAY.left + 24, y: PLAY.top + 24 };
}

function nearestKind(state, x, y, kind) {
  let best = null;
  let distance = 1e9;
  for (const hazard of state.hazards) {
    if (!hazard.alive || hazard.kind !== kind) continue;
    const gap = Math.hypot(hazard.x - x, hazard.y - y);
    if (gap < distance) {
      distance = gap;
      best = hazard;
    }
  }
  return best;
}

function countWishes(state, gold) {
  let count = 0;
  for (const wish of state.wishes) if (wish.alive && wish.gold === gold) count += 1;
  return count;
}

function countHazards(state, kind) {
  let count = 0;
  for (const hazard of state.hazards) if (hazard.alive && hazard.kind === kind) count += 1;
  return count;
}

function take(pool) {
  for (const item of pool) if (!item.alive) return item;
  return null;
}

function openPopup(state, text, x, y, color) {
  const popup = take(state.popups);
  if (!popup) return;
  popup.alive = true;
  popup.text = text;
  popup.x = x;
  popup.y = y;
  popup.life = text === NEAR_LABEL ? 0.95 : 0.7;
  popup.max = popup.life;
  popup.color = color;
}

function popupAlive(state, text) {
  for (const popup of state.popups) if (popup.alive && popup.text === text) return true;
  return false;
}

function fadePopups(state, dt) {
  for (const popup of state.popups) {
    if (!popup.alive) continue;
    popup.life -= dt;
    popup.y -= 26 * dt;
    if (popup.life <= 0) popup.alive = false;
  }
}

function emitRing(state, x, y, count, kind) {
  for (let index = 0; index < count; index += 1) {
    const mote = take(state.motes);
    if (!mote) return;
    const angle = (Math.PI * 2 * index) / count;
    const speed = 40 + (index % 5) * 18;
    mote.alive = true;
    mote.x = x;
    mote.y = y;
    mote.vx = Math.cos(angle) * speed;
    mote.vy = Math.sin(angle) * speed;
    mote.life = 0.45;
    mote.max = 0.45;
    mote.kind = kind;
  }
}

function spillWake(state, dt, title) {
  const boat = state.boat;
  const speed = Math.hypot(boat.vx, boat.vy);
  if (speed < 28) return;
  boat.wake -= dt;
  if (boat.wake > 0) return;
  boat.wake = title ? 0.12 : 0.05;
  const mote = take(state.motes);
  if (!mote) return;
  mote.alive = true;
  mote.x = boat.x - (boat.vx / speed) * 16;
  mote.y = boat.y - (boat.vy / speed) * 10 + 6;
  mote.vx = -boat.vx * 0.15;
  mote.vy = 8;
  mote.life = 0.55;
  mote.max = 0.55;
  mote.kind = 2;
}

function fadeMotes(state, dt) {
  for (const mote of state.motes) {
    if (!mote.alive) continue;
    mote.life -= dt;
    mote.x += mote.vx * dt;
    mote.y += mote.vy * dt;
    mote.vx *= Math.max(0, 1 - 2.2 * dt);
    mote.vy *= Math.max(0, 1 - 2.2 * dt);
    if (mote.life <= 0) mote.alive = false;
  }
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
