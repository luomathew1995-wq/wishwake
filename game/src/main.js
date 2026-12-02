// Boot, screens and the fixed-step loop. Input is sampled, the voyage advances in
// 1/60 s steps, then one frame is painted. ?shot=title|play|wave|over&seed=N stages a
// still of the real rules for a screenshot and sets window.__shotReady.

import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CATCH, EVENT_GOLD, EVENT_HIT, EVENT_NEAR, EVENT_OVER, EVENT_SPARK, EVENT_WAVE } from './world.js';
import { createInput } from './input.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const IDLE = { ax: 0, ay: 0, spark: false };

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam >>> 0 : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // A private window keeps the best score for this visit only.
  }
}

function publish(screen) {
  const boat = world.state.boat;
  window.__wishwake = {
    screen,
    score: world.state.score,
    lives: world.state.lives,
    wave: world.state.wave,
    over: world.state.over,
    cause: world.state.cause,
    multiplier: world.state.multiplier,
    x: boat.x,
    y: boat.y,
    cooldown: boat.cooldown,
  };
}

function announce(message) {
  status.textContent = message;
}

function bootWishwake() {
  if (shotName) {
    playShot(shotName);
    return;
  }
  playVoyage();
}

function playShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    publish(scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function playVoyage() {
  world.reset();
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let skipSpark = false;

  function startVoyage() {
    world.reset();
    accumulator = 0;
    skipSpark = true;
    screen = SCREEN_PLAY;
    audio.resume();
    announce(`Sailing. ${LIVES} lanterns left.`);
  }

  function wreck() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    audio.over();
    announce(`Game over. ${world.state.cause} Score ${world.state.score}. Wave ${world.state.wave}.`);
  }

  function helm(frameInput) {
    let ax = frameInput.move.x;
    let ay = frameInput.move.y;
    if (!frameInput.move.any && frameInput.pointer.inside) {
      const dx = frameInput.pointer.x - world.state.boat.x;
      const dy = frameInput.pointer.y - world.state.boat.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 14) {
        ax = dx / distance;
        ay = dy / distance;
      }
    }
    return { ax, ay, spark: skipSpark ? false : frameInput.burst };
  }

  function react(events) {
    if (events & EVENT_SPARK) audio.spark();
    if (events & EVENT_GOLD) audio.gold();
    else if (events & EVENT_CATCH) audio.paper();
    if (events & EVENT_NEAR) audio.near();
    if (events & EVENT_WAVE) audio.wave();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_OVER) wreck();
    else if (events & EVENT_HIT) {
      announce(world.state.lives === 1 ? 'Hull hit. 1 lantern left.' : `Hull hit. ${world.state.lives} lanterns left.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const frameInput = input.take();
    if (frameInput.confirm && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startVoyage();
    else if (frameInput.pause && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (frameInput.pause && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Sailing.');
    }

    accumulator += Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        const control = screen === SCREEN_TITLE ? IDLE : helm(frameInput);
        const events = world.step(STEP, control, screen === SCREEN_TITLE);
        skipSpark = false;
        react(events);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
    publish(screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Wishwake. Press Space or click to sail.');
  publish(screen);
  requestAnimationFrame(frame);
}

bootWishwake();
