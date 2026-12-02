// Screenshot scenes. Each one is the real voyage, stepped from a fresh river and steered
// by a small helm, so a seed always lands on the same frame of the same rules.

import { BOAT, NEAR_PAD, PLAY, STEP } from './config.js';
import { EVENT_OVER, NEAR_LABEL } from './world.js';

const IDLE = { ax: 0, ay: 0, spark: false };
const DIRS = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.7, 0.7],
  [-0.7, 0.7],
  [0.7, -0.7],
  [-0.7, -0.7],
];

export function stageShot(name, world) {
  world.reset();
  if (name === 'play') return runHelm(world, 'safe', 18, () => false);
  if (name === 'wave') return runHelm(world, 'graze', 100, waveFrame);
  if (name === 'over') return runHelm(world, 'over', 150, (state) => state.over);
  for (let index = 0; index < 5 / STEP; index += 1) world.step(STEP, IDLE, true);
  return { screen: 'title', best: 0 };
}

function runHelm(world, style, limitSeconds, done) {
  const steps = Math.floor(limitSeconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const reckless = style === 'over' && world.state.wave >= 5;
    const events = world.step(STEP, chooseHelm(world.state, reckless ? 'reckless' : style === 'over' ? 'safe' : style), false);
    if (done(world.state) || (events & EVENT_OVER) !== 0) break;
  }
  if (style === 'over' && !world.state.over) ramHull(world);
  const over = world.state.over;
  return { screen: over ? 'over' : 'play', best: over ? world.state.score : 0 };
}

function waveFrame(state) {
  if (state.over || state.wave < 3 || state.multiplier < 2.05) return false;
  for (const popup of state.popups) {
    if (popup.alive && popup.text === NEAR_LABEL && popup.life > 0.35) return true;
  }
  return false;
}

export function chooseHelm(state, style) {
  if (style !== 'reckless') {
    const reflex = flee(state, style === 'graze' ? 16 : 50);
    if (reflex) return reflex;
  }
  const boat = state.boat;
  const horizon = style === 'reckless' ? 0.14 : style === 'graze' ? 0.36 : 0.5;
  let bestScore = -1e9;
  let best = DIRS[0];
  for (let index = 0; index < DIRS.length; index += 1) {
    const dir = DIRS[index];
    const px = boat.x + dir[0] * BOAT.maxSpeed * horizon;
    const py = boat.y + dir[1] * BOAT.maxSpeed * horizon;
    let score = wishPull(state, px, py, style);
    score += hazardScore(state, px, py, horizon, style);
    if (px < PLAY.left + 24 || px > PLAY.right - 24 || py < PLAY.top + 24 || py > PLAY.bottom - 24) score -= 280;
    if (score > bestScore) {
      bestScore = score;
      best = dir;
    }
  }
  return { ax: best[0], ay: best[1], spark: style === 'safe' && sparkWorth(state) };
}

function wishPull(state, px, py, style) {
  let score = 0;
  for (const wish of state.wishes) {
    if (!wish.alive) continue;
    const distance = Math.hypot(wish.x - px, wish.y - py);
    const value = wish.gold ? 200 : 60;
    score += value / (distance + 26);
  }
  return style === 'reckless' ? score * 0.25 : score;
}

function hazardScore(state, px, py, horizon, style) {
  let score = 0;
  for (const hazard of state.hazards) {
    if (!hazard.alive) continue;
    const hx = hazard.x + hazard.vx * horizon;
    const hy = hazard.y + hazard.vy * horizon;
    const distance = Math.hypot(hx - px, hy - py);
    const hit = BOAT.radius + hazard.r + 6;
    if (style === 'reckless') score -= distance * 0.05;
    else if (style === 'graze') {
      if (distance < hit) score -= 1100;
      else if (distance < hit + NEAR_PAD) score += 90;
    } else if (distance < hit + 28) score -= 860;
  }
  return score;
}

function sparkWorth(state) {
  const boat = state.boat;
  if (boat.cooldown > 0 || boat.sparkLeft > 0) return false;
  let wishes = 0;
  let threat = false;
  for (const wish of state.wishes) {
    if (wish.alive && wish.gold && Math.hypot(wish.x - boat.x, wish.y - boat.y) < BOAT.sparkRadius) wishes += 1;
  }
  for (const hazard of state.hazards) {
    if (hazard.alive && Math.hypot(hazard.x - boat.x, hazard.y - boat.y) < 78) threat = true;
  }
  return wishes > 0 && threat;
}

function flee(state, pad) {
  const boat = state.boat;
  let dx = 0;
  let dy = 0;
  for (const hazard of state.hazards) {
    if (!hazard.alive) continue;
    const gap = Math.hypot(hazard.x - boat.x, hazard.y - boat.y) || 1;
    const reach = BOAT.radius + hazard.r + pad;
    if (gap >= reach) continue;
    dx += ((boat.x - hazard.x) / gap) * (reach - gap);
    dy += ((boat.y - hazard.y) / gap) * (reach - gap);
  }
  const length = Math.hypot(dx, dy);
  if (length < 0.001) return null;
  return { ax: dx / length, ay: dy / length, spark: false };
}

function ramHull(world) {
  let hazard = null;
  for (const item of world.state.hazards) {
    if (item.alive) {
      hazard = item;
      break;
    }
  }
  if (!hazard) return;
  const boat = world.state.boat;
  boat.x = hazard.x;
  boat.y = hazard.y;
  boat.invuln = 0;
  boat.sparkLeft = 0;
  world.step(STEP, IDLE, false);
}
