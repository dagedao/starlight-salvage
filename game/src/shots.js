// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot,
// so the frame is what a short game really looks like and the same seed always gives the
// same frame. The play and wave pilots dodge rocks, chase cores and shoot the nearest
// rock; the end pilot only chases cores, as a hurried player does, so it is caught out
// once the rocks speed up.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const WAVE_SECONDS = 55;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
/** How far ahead, in seconds, the careful pilot checks each way it could move. */
const HORIZON = 0.6;
/** Inside this distance a rock steers the pilot away. */
const DANGER = 130;
/** The pilot fires when a rock is inside this range. */
const FIRE_RANGE = 430;

const DIRECTIONS = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
  { x: 1, y: 1 },
  { x: -1, y: 1 },
  { x: 1, y: -1 },
  { x: -1, y: -1 },
];

/** The nearest rock to the ship, or null when the field is empty. */
function nearestRock(state) {
  let best = null;
  let bestDist = Infinity;
  for (const rock of state.asteroids) {
    const dx = rock.x - state.ship.x;
    const dy = rock.y - state.ship.y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = rock;
    }
  }
  return best;
}

/** The nearest core to the ship, or null when none is on the field. */
function nearestCore(state) {
  let best = null;
  let bestDist = Infinity;
  for (const core of state.cores) {
    if (core.shield) continue;
    const dx = core.x - state.ship.x;
    const dy = core.y - state.ship.y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = core;
    }
  }
  return best;
}

/** How soon moving in `direction` runs the ship into a rock; Infinity when it never does. */
function timeToHit(state, direction) {
  const ship = state.ship;
  for (let t = SAMPLE; t <= HORIZON; t += SAMPLE) {
    const x = Math.min(FIELD.width - 16, Math.max(16, ship.x + direction.x * 340 * t));
    const y = Math.min(FIELD.height - 16, Math.max(16, ship.y + direction.y * 340 * t));
    for (const rock of state.asteroids) {
      const rx = rock.x + rock.vx * t;
      const ry = rock.y + rock.vy * t;
      const dx = rx - x;
      const dy = ry - y;
      const r = rock.radius + 26;
      if (dx * dx + dy * dy < r * r) return t;
    }
  }
  return Infinity;
}

/** The careful pilot: dodge first, chase the nearest core second, shoot the nearest rock. */
function carefulPilot(state) {
  const ship = state.ship;
  const core = nearestCore(state);
  const target = core === null ? { x: FIELD.width / 2, y: FIELD.height / 2 } : core;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const wanted = { x: dx > 24 ? 1 : dx < -24 ? -1 : 0, y: dy > 24 ? 1 : dy < -24 ? -1 : 0 };
  let best = wanted;
  let bestTime = timeToHit(state, wanted);
  for (const direction of DIRECTIONS) {
    const time = timeToHit(state, direction);
    if (time > bestTime) {
      bestTime = time;
      best = direction;
    }
  }
  const rock = nearestRock(state);
  const firing = rock !== null && Math.hypot(rock.x - ship.x, rock.y - ship.y) < FIRE_RANGE;
  const aim = rock === null ? null : { x: rock.x, y: rock.y };
  return { steer: best, aim, firing };
}

/** The reckless pilot: chase cores and never look at the rocks. */
function recklessPilot(state) {
  const ship = state.ship;
  const core = nearestCore(state);
  if (core === null) return { steer: { x: 0, y: 0 }, aim: null, firing: false };
  const dx = core.x - ship.x;
  const dy = core.y - ship.y;
  return { steer: { x: dx > 24 ? 1 : dx < -24 ? -1 : 0, y: dy > 24 ? 1 : dy < -24 ? -1 : 0 }, aim: null, firing: false };
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { x: 0, y: 0 }, null, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      const pilot = recklessPilot(world.state);
      if (world.step(STEP, pilot.steer, pilot.aim, pilot.firing, false) & EVENT_OVER) break;
    }
    const over = world.state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  const limit = name === 'wave' ? WAVE_SECONDS : PLAY_SECONDS;
  const pilotFn = carefulPilot;
  let waveFourStep = -1;
  for (let index = 0; index < limit / STEP; index += 1) {
    const pilot = pilotFn(world.state);
    if (world.step(STEP, pilot.steer, pilot.aim, pilot.firing, false) & EVENT_OVER) break;
    if (name === 'wave' && world.state.wave >= 4) {
      if (waveFourStep === -1) waveFourStep = index;
      // Take the frame mid-wave, once the field has filled up: at least five rocks
      // on screen, or ten seconds into the wave, whichever comes first.
      if (world.state.asteroids.length >= 5 || index - waveFourStep > 10 / STEP) break;
    }
  }
  // If the timer ran out during the pause between waves, keep playing until a wave is
  // running with rocks on the field, so the frame is never an empty arena.
  for (let extra = 0; extra < 8 / STEP; extra += 1) {
    if (world.state.betweenWaves === 0 && world.state.asteroids.length >= 3) break;
    const pilot = pilotFn(world.state);
    if (world.step(STEP, pilot.steer, pilot.aim, pilot.firing, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
