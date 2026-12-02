// Paints one frame of the night river. The stage is always 1280×720; the canvas element
// is letterboxed over the window. Drawing reads the voyage and never changes it.

import { FIELD, FONT_SANS, FONT_SERIF, INK, LIVES, MULT_SHOW, PLAY } from './config.js';
import { CRACKER, CROW, KOI } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const STRINGS = [
  [78, 86, 3],
  [168, 118, 4],
  [268, 62, 2],
  [390, 100, 3],
  [900, 92, 3],
  [1010, 128, 4],
  [1148, 74, 2],
  [1236, 108, 3],
];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const stars = makeStars(90);
  let ratio = 1;

  function fit() {
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(FIELD.width * ratio);
    canvas.height = Math.round(FIELD.height * ratio);
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.style.width = `${Math.round(FIELD.width * scale)}px`;
    canvas.style.height = `${Math.round(FIELD.height * scale)}px`;
  }

  fit();
  window.addEventListener('resize', fit);

  function draw(state, screen, best) {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const shake = state.shake;
    if (shake > 0) {
      ctx.translate(Math.sin(state.time * 74) * shake, Math.cos(state.time * 63) * shake * 0.6);
    }
    drawSky(ctx, state, stars);
    drawMoon(ctx);
    drawStrings(ctx, state);
    drawWater(ctx, state);
    drawReflections(ctx, state);
    drawGust(ctx, state);
    drawDocks(ctx, state);
    drawWishes(ctx, state);
    drawHazards(ctx, state);
    drawMotes(ctx, state);
    drawBoat(ctx, state, screen);
    drawPopups(ctx, state);
    if (shake > 0) ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawHud(ctx, state, screen);
    drawBanner(ctx, state);
    if (screen === SCREEN_TITLE) drawTitleCard(ctx, state);
    else if (screen === SCREEN_PAUSED) drawPause(ctx);
    else if (screen === SCREEN_OVER) drawGameOver(ctx, state, best);
    drawFlash(ctx, state);
  }

  return { draw, fit };
}

export function padScore(value) {
  const number = Math.max(0, Math.min(999999, Math.floor(value || 0)));
  return String(number).padStart(6, '0');
}

function makeStars(count) {
  const stars = [];
  let seed = 0x51a7;
  for (let index = 0; index < count; index += 1) {
    seed = (seed * 16807 + 11) % 2147483647;
    const x = (seed % 1200) + 40;
    seed = (seed * 16807 + 11) % 2147483647;
    const y = (seed % (FIELD.horizon - 16)) + 6;
    seed = (seed * 16807 + 11) % 2147483647;
    stars.push({ x, y, size: seed % 7 === 0 ? 1.8 : 1, phase: (seed % 100) / 10 });
  }
  return stars;
}

function drawSky(ctx, state, stars) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.horizon + 30);
  sky.addColorStop(0, INK.skyTop);
  sky.addColorStop(0.62, INK.skyMid);
  sky.addColorStop(1, INK.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.horizon + 8);
  for (const star of stars) {
    const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(state.time * 1.7 + star.phase));
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = '#f7f1dd';
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawMoon(ctx) {
  ctx.fillStyle = '#f4ecd4';
  ctx.beginPath();
  ctx.arc(1044, 50, 18, 0.55 * Math.PI, 1.7 * Math.PI, false);
  ctx.arc(1056, 46, 14, 1.45 * Math.PI, 0.75 * Math.PI, true);
  ctx.closePath();
  ctx.fill();
}

function drawStrings(ctx, state) {
  ctx.strokeStyle = 'rgba(232, 205, 140, 0.45)';
  ctx.lineWidth = 1;
  for (let index = 0; index < STRINGS.length; index += 1) {
    const strand = STRINGS[index];
    const sway = Math.sin(state.time * 0.8 + index) * 4;
    ctx.beginPath();
    ctx.moveTo(strand[0], 0);
    ctx.lineTo(strand[0] + sway, strand[1]);
    ctx.stroke();
    for (let bulb = 0; bulb < strand[2]; bulb += 1) {
      const y = 16 + bulb * ((strand[1] - 10) / strand[2]);
      const x = strand[0] + sway * (y / strand[1]);
      glow(ctx, x, y, 7, 'rgba(255, 206, 110, 0.85)', 'rgba(255, 180, 60, 0)');
      ctx.fillStyle = '#ffd78a';
      ctx.fillRect(x - 2.2, y - 2.6, 4.4, 5.2);
    }
  }
}

function drawWater(ctx, state) {
  const water = ctx.createLinearGradient(0, FIELD.horizon, 0, FIELD.height);
  water.addColorStop(0, '#237f8c');
  water.addColorStop(0.18, INK.waterTop);
  water.addColorStop(0.55, INK.waterMid);
  water.addColorStop(1, INK.waterDeep);
  ctx.fillStyle = water;
  ctx.fillRect(0, FIELD.horizon, FIELD.width, FIELD.height - FIELD.horizon);
  ctx.strokeStyle = 'rgba(186, 230, 214, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, FIELD.horizon + 0.5);
  ctx.lineTo(FIELD.width, FIELD.horizon + 0.5);
  ctx.stroke();
  for (let line = 0; line < 15; line += 1) {
    const base = FIELD.horizon + 22 + line * 34;
    ctx.beginPath();
    ctx.moveTo(FIELD.dock, base);
    for (let x = FIELD.dock; x <= FIELD.width - FIELD.dock; x += 18) {
      const y = base + Math.sin(x * 0.02 + state.time * 1.15 + line * 0.7) * 2.4;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(214, 240, 232, ${0.2 - line * 0.01})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawReflections(ctx, state) {
  for (const wish of state.wishes) {
    if (!wish.alive) continue;
    ctx.save();
    ctx.translate(wish.x, wish.y + 22);
    ctx.scale(1, 0.38);
    ctx.globalAlpha = wish.gold ? 0.28 : 0.18;
    glow(ctx, 0, 0, wish.gold ? 22 : 16, 'rgba(255, 196, 90, 0.9)', 'rgba(255, 180, 60, 0)');
    ctx.restore();
  }
}

function drawGust(ctx, state) {
  if (state.gust === 0 || state.gustTime <= 0) return;
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.strokeStyle = '#d5efe8';
  ctx.lineWidth = 1.5;
  const dir = state.gust;
  for (let index = 0; index < 7; index += 1) {
    const y = PLAY.top + 20 + index * 62;
    const shift = ((state.time * 220 * dir) + index * 90) % (FIELD.width);
    ctx.beginPath();
    ctx.moveTo(shift, y);
    ctx.lineTo(shift - dir * 46, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDocks(ctx) {
  drawDock(ctx, 0);
  drawDock(ctx, FIELD.width - FIELD.dock);
}

function drawDock(ctx, x) {
  ctx.fillStyle = INK.woodDark;
  ctx.fillRect(x, FIELD.horizon - 16, FIELD.dock, FIELD.height - FIELD.horizon + 16);
  ctx.fillStyle = INK.wood;
  const posts = 4;
  for (let index = 0; index < posts; index += 1) {
    const px = x + 6 + index * 12;
    ctx.fillRect(px, FIELD.horizon - 10, 8, FIELD.height - FIELD.horizon + 10);
  }
  ctx.strokeStyle = INK.woodLine;
  ctx.lineWidth = 1;
  for (let y = FIELD.horizon + 8; y < FIELD.height; y += 28) {
    ctx.beginPath();
    ctx.moveTo(x + 2, y);
    ctx.lineTo(x + FIELD.dock - 2, y);
    ctx.stroke();
  }
  for (let y = FIELD.horizon + 36; y < FIELD.height - 20; y += 78) {
    ctx.fillStyle = INK.plaque;
    ctx.fillRect(x + 14, y, FIELD.dock - 28, 16);
    ctx.fillStyle = '#ffd7a4';
    ctx.fillRect(x + 18, y + 6, FIELD.dock - 36, 3);
  }
}

function drawWishes(ctx, state) {
  for (const wish of state.wishes) {
    if (!wish.alive) continue;
    drawLantern(ctx, wish.x, wish.y, wish.gold ? 15 : 12, wish.gold, 1);
  }
}

function drawLantern(ctx, x, y, radius, gold, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  glow(ctx, x, y, radius * 2.8, gold ? 'rgba(255, 214, 120, 0.95)' : 'rgba(255, 196, 80, 0.8)', 'rgba(255, 170, 40, 0)');
  roundRect(ctx, x - radius, y - radius * 0.82, radius * 2, radius * 1.65, 3);
  ctx.fillStyle = gold ? '#ffe7a8' : '#ffc85a';
  ctx.fill();
  ctx.lineWidth = gold ? 2 : 1.25;
  ctx.strokeStyle = gold ? '#e6c36a' : '#c47a22';
  ctx.stroke();
  ctx.fillStyle = '#5a3418';
  ctx.fillRect(x - radius * 0.55, y - radius * 1.02, radius * 1.1, radius * 0.28);
  ctx.fillStyle = gold ? '#fff6d2' : '#ffe0a0';
  ctx.fillRect(x - radius * 0.28, y - radius * 0.2, radius * 0.22, radius * 0.7);
  if (gold) {
    ctx.strokeStyle = 'rgba(255, 244, 210, 0.95)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.85, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHazards(ctx, state) {
  for (const hazard of state.hazards) {
    if (!hazard.alive) continue;
    if (hazard.kind === CRACKER) drawCracker(ctx, hazard);
    else if (hazard.kind === CROW) drawCrow(ctx, hazard, state.time);
    else drawKoi(ctx, hazard, state.time);
  }
}

function drawCracker(ctx, hazard) {
  const angle = Math.atan2(hazard.vy, hazard.vx);
  const speed = Math.hypot(hazard.vx, hazard.vy) || 1;
  glow(ctx, hazard.x, hazard.y, 28, 'rgba(255, 78, 42, 0.95)', 'rgba(255, 40, 16, 0)');
  ctx.strokeStyle = 'rgba(255, 120, 70, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hazard.x, hazard.y);
  ctx.lineTo(hazard.x - (hazard.vx / speed) * 16, hazard.y - (hazard.vy / speed) * 16);
  ctx.stroke();
  ctx.save();
  ctx.translate(hazard.x, hazard.y);
  ctx.rotate(angle);
  ctx.fillStyle = INK.danger;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.quadraticCurveTo(0, 8, -12, 0);
  ctx.quadraticCurveTo(0, -8, 16, 0);
  ctx.fill();
  ctx.fillStyle = INK.ember;
  ctx.beginPath();
  ctx.arc(3, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrow(ctx, hazard, time) {
  const facing = hazard.vx >= 0 ? 1 : -1;
  const flap = Math.sin(time * 14 + hazard.phase);
  glow(ctx, hazard.x, hazard.y, 22, 'rgba(40, 8, 12, 0.55)', 'rgba(20, 4, 8, 0)');
  ctx.save();
  ctx.translate(hazard.x, hazard.y);
  ctx.scale(facing * 1.2, 1.2);
  ctx.fillStyle = INK.crow;
  ctx.beginPath();
  ctx.ellipse(-2, 2, 16, 5.5, -0.5 + flap * 0.35, 0, Math.PI * 2);
  ctx.ellipse(4, 2, 15, 5, 0.45 - flap * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(8, 0, 11, 4.2, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a120e';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(22, 2);
  ctx.lineTo(16, 4);
  ctx.fill();
  ctx.fillStyle = '#ff4a3a';
  ctx.beginPath();
  ctx.arc(12, -1, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawKoi(ctx, hazard, time) {
  const facing = hazard.vx === 0 && hazard.mode !== 'lunge' ? 1 : hazard.vx >= 0 || hazard.aimX >= hazard.x ? 1 : -1;
  const pulse = hazard.mode === 'telegraph' ? 1 + Math.sin(time * 22) * 0.08 : 1;
  ctx.save();
  ctx.translate(hazard.x, hazard.y);
  ctx.scale(facing * pulse, pulse);
  if (hazard.mode === 'telegraph') {
    ctx.strokeStyle = 'rgba(255, 90, 70, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  glow(ctx, 0, 0, 34, 'rgba(226, 59, 50, 0.7)', 'rgba(226, 59, 50, 0)');
  ctx.fillStyle = INK.koi;
  ctx.beginPath();
  ctx.ellipse(0, 0, 28, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9e241e';
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.lineTo(-38, -10);
  ctx.lineTo(-38, 10);
  ctx.fill();
  ctx.fillStyle = INK.koiBelly;
  ctx.beginPath();
  ctx.ellipse(2, 2, 10, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6ea';
  ctx.beginPath();
  ctx.arc(12, -2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a0c0c';
  ctx.beginPath();
  ctx.arc(12.6, -2, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMotes(ctx, state) {
  for (const mote of state.motes) {
    if (!mote.alive) continue;
    const alpha = Math.max(0, mote.life / mote.max);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = mote.kind === 1 ? '#ff6a42' : mote.kind === 2 ? 'rgba(210, 236, 226, 0.8)' : '#ffd78a';
    ctx.beginPath();
    ctx.arc(mote.x, mote.y, mote.kind === 2 ? 2.2 : 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawBoat(ctx, state, screen) {
  const boat = state.boat;
  const hidden = boat.invuln > 0 && Math.floor(state.time * 16) % 2 === 0 && screen === SCREEN_PLAY;
  ctx.save();
  ctx.translate(boat.x, boat.y);
  ctx.rotate(boat.tilt);
  ctx.globalAlpha = hidden ? 0.35 : 1;
  ctx.fillStyle = 'rgba(4, 16, 24, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK.hull;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.quadraticCurveTo(8, 11, -18, 7);
  ctx.lineTo(-18, -7);
  ctx.quadraticCurveTo(8, -11, 20, 0);
  ctx.fill();
  ctx.strokeStyle = INK.hullEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#3a2a1e';
  ctx.fillRect(-8, -4, 10, 8);
  ctx.restore();
  const ready = boat.cooldown <= 0 && boat.sparkLeft <= 0 && screen === SCREEN_PLAY;
  drawLantern(ctx, boat.x, boat.y - 16, ready ? 8 : 7, true, hidden ? 0.4 : 1);
  if (boat.sparkLeft > 0) {
    const grow = 1 - boat.sparkLeft / 0.34;
    ctx.strokeStyle = 'rgba(255, 220, 140, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(boat.x, boat.y, 18 + grow * 110, 0, Math.PI * 2);
    ctx.stroke();
  } else if (screen === SCREEN_PLAY && boat.cooldown > 0) {
    const portion = 1 - boat.cooldown / 2.65;
    ctx.strokeStyle = 'rgba(230, 195, 106, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(boat.x, boat.y, 24, -Math.PI / 2, -Math.PI / 2 + portion * Math.PI * 2);
    ctx.stroke();
  }
  const speed = Math.hypot(boat.vx, boat.vy);
  if (speed > 30) {
    ctx.strokeStyle = 'rgba(214, 240, 232, 0.45)';
    ctx.lineWidth = 1.25;
    const nx = boat.vx / speed;
    const ny = boat.vy / speed;
    ctx.beginPath();
    ctx.moveTo(boat.x - nx * 16 - ny * 6, boat.y - ny * 10 + nx * 6);
    ctx.quadraticCurveTo(boat.x - nx * 28, boat.y - ny * 16, boat.x - nx * 40 - ny * 4, boat.y - ny * 8 + nx * 8);
    ctx.stroke();
  }
}

function drawPopups(ctx, state) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const popup of state.popups) {
    if (!popup.alive) continue;
    ctx.globalAlpha = Math.max(0, Math.min(1, popup.life / popup.max));
    ctx.font = popup.text === 'NEAR MISS' ? `700 18px ${FONT_SANS}` : `700 14px ${FONT_SANS}`;
    ctx.fillStyle = popup.color;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 6;
    ctx.fillText(popup.text, popup.x, popup.y);
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, state) {
  panel(ctx, 18, 16, 196, 72, INK.gold);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK.creamDim;
  ctx.font = `600 13px ${FONT_SANS}`;
  ctx.fillText('LIVES', 32, 52);
  for (let index = 0; index < LIVES; index += 1) {
    const on = index < state.lives;
    if (on) drawLantern(ctx, 108 + index * 30, 52, 8, false, 1);
    else {
      ctx.strokeStyle = 'rgba(232, 205, 140, 0.35)';
      ctx.strokeRect(100 + index * 30, 44, 16, 16);
    }
  }

  const scoreWidth = 300;
  const scoreX = (FIELD.width - scoreWidth) / 2;
  panel(ctx, scoreX, 14, scoreWidth, 76, INK.gold);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.creamDim;
  ctx.font = `600 13px ${FONT_SANS}`;
  ctx.fillText('SCORE', FIELD.width / 2, 34);
  ctx.fillStyle = INK.cream;
  ctx.font = `700 34px ${FONT_SANS}`;
  ctx.fillText(padScore(state.score), FIELD.width / 2, 66);
  if (state.multiplier >= MULT_SHOW) {
    ctx.font = `700 16px ${FONT_SANS}`;
    ctx.fillStyle = INK.teal;
    ctx.fillText(`x${state.multiplier.toFixed(2)}`, FIELD.width / 2, 108);
  }

  panel(ctx, FIELD.width - 18 - 158, 16, 158, 72, INK.gold);
  ctx.fillStyle = INK.cream;
  ctx.font = `700 22px ${FONT_SANS}`;
  ctx.fillText(`WAVE ${state.wave}`, FIELD.width - 18 - 79, 52);
}

function drawBanner(ctx, state) {
  if (state.bannerTime <= 0 || !state.banner) return;
  ctx.globalAlpha = Math.min(1, state.bannerTime);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 42px ${FONT_SERIF}`;
  ctx.fillStyle = INK.cream;
  ctx.fillText(state.banner, FIELD.width / 2, FIELD.horizon + 70);
  ctx.globalAlpha = 1;
}

function drawTitleCard(ctx, state) {
  const x = 250;
  const y = 150;
  const w = 780;
  const h = 286;
  ctx.save();
  ctx.shadowColor = 'rgba(230, 195, 106, 0.28)';
  ctx.shadowBlur = 22;
  panel(ctx, x, y, w, h, INK.gold);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK.cream;
  ctx.font = `700 58px ${FONT_SERIF}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
  ctx.fillText('WISHWAKE', FIELD.width / 2, y + 58);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.font = `600 18px ${FONT_SERIF}`;
  ctx.fillText('Steer the lantern boat. Catch paper wishes. Dodge fire and crows.', FIELD.width / 2, y + 118);
  ctx.fillText('Gold lanterns pay more — they drift near the danger.', FIELD.width / 2, y + 150);
  ctx.fillText('WASD or arrows to sail. Space for a spark burst. Mouse to start.', FIELD.width / 2, y + 182);
  const pulse = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(state.time * 3));
  ctx.globalAlpha = pulse;
  ctx.fillStyle = INK.gold;
  ctx.font = `700 16px ${FONT_SANS}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
  ctx.fillText('PRESS SPACE OR CLICK TO SAIL', FIELD.width / 2, y + 236);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.globalAlpha = 1;
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(4, 8, 16, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, 440, 280, 400, 140, INK.gold);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK.cream;
  ctx.font = `700 40px ${FONT_SERIF}`;
  ctx.fillText('PAUSED', FIELD.width / 2, 330);
  ctx.fillStyle = INK.gold;
  ctx.font = `700 15px ${FONT_SANS}`;
  ctx.fillText('PRESS ESC TO SAIL', FIELD.width / 2, 378);
}

function drawGameOver(ctx, state, best) {
  const x = 300;
  const y = 168;
  const w = 680;
  const h = 320;
  panel(ctx, x, y, w, h, INK.over);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK.cream;
  ctx.font = `700 48px ${FONT_SERIF}`;
  ctx.fillText('GAME OVER', FIELD.width / 2, y + 52);
  ctx.fillStyle = INK.creamDim;
  ctx.font = `600 16px ${FONT_SANS}`;
  ctx.fillText('FINAL SCORE', FIELD.width / 2, y + 100);
  ctx.fillStyle = INK.cream;
  ctx.font = `700 64px ${FONT_SANS}`;
  ctx.fillText(padScore(state.score), FIELD.width / 2, y + 158);
  ctx.fillStyle = '#e07060';
  ctx.font = `600 18px ${FONT_SERIF}`;
  ctx.fillText(state.cause || 'The lantern went out.', FIELD.width / 2, y + 214);
  ctx.fillStyle = INK.cream;
  ctx.font = `600 18px ${FONT_SERIF}`;
  ctx.fillText(`Reached WAVE ${state.wave}    BEST ${padScore(Math.max(best || 0, state.score))}`, FIELD.width / 2, y + 252);
  ctx.fillStyle = INK.gold;
  ctx.font = `700 16px ${FONT_SANS}`;
  ctx.fillText('PRESS SPACE TO RESTART', FIELD.width / 2, y + 292);
}

function drawFlash(ctx, state) {
  if (state.flash <= 0) return;
  ctx.fillStyle = `rgba(255, 64, 48, ${state.flash * 0.45})`;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

function panel(ctx, x, y, w, h, stroke) {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = INK.panel;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glow(ctx, x, y, radius, inner, outer) {
  const paint = ctx.createRadialGradient(x, y, 1, x, y, radius);
  paint.addColorStop(0, inner);
  paint.addColorStop(1, outer);
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}
