// The game's rules and state, with no drawing and no browser in it: the salvage drone,
// the drifting asteroids, the cores it collects, the bolts it fires, the waves that keep
// coming, and the score, combo, lives and shields. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react (and play sounds) without
// the world knowing about screens or sound. Nothing here touches the DOM.

import { ASTEROID, COMBO_MAX, COMBO_WINDOW, CORE, EXTRA_LIFE_AT, FIELD, LIVES, MAX_LIVES, SHIP, WAVE } from './config.js';
import { pickRange } from './random.js';

export const KIND_ROCK = 0;
export const KIND_BIG = 1;

export const EVENT_COIN = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_SHOOT = 8;
export const EVENT_BREAK = 16;
export const EVENT_SHIELD = 32;
export const EVENT_WAVE = 64;
export const EVENT_EXTRA_LIFE = 128;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function circleHit(ax, ay, ar, bx, by, br) {
  const r = ar + br;
  return dist2(ax, ay, bx, by) < r * r;
}

export function createWorld(random) {
  const ship = {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    invulnerable: 0,
    shield: false,
    fireTimer: 0,
    thrusting: false,
  };
  const state = {
    ship,
    asteroids: [],
    cores: [],
    bolts: [],
    particles: [],
    score: 0,
    lives: LIVES,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    elapsed: 0,
    /** Asteroids of this wave still to spawn. */
    toSpawn: 0,
    spawnTimer: 0,
    coreTimer: 0,
    /** Pause between waves; 0 while a wave is running. */
    betweenWaves: 0,
    /** Best combo this run, shown on the game-over panel. */
    bestCombo: 0,
    /** Rocks destroyed this run, shown on the game-over panel. */
    rocksBroken: 0,
    nextExtraLife: 0,
  };

  function waveSize(wave) {
    return ASTEROID.perWave + ASTEROID.perWaveGrowth * (wave - 1);
  }

  function spawnInterval() {
    return Math.max(ASTEROID.minInterval, ASTEROID.spawnInterval * ASTEROID.spawnScale ** (state.wave - 1));
  }

  function rockSpeed() {
    return ASTEROID.speed + ASTEROID.speedPerWave * (state.wave - 1) + random() * ASTEROID.speedJitter;
  }

  function edgeSpawn(radius) {
    // Pick a random edge, then a point just outside it, drifting inward.
    const edge = Math.floor(random() * 4);
    const margin = radius + 8;
    if (edge === 0) return { x: pickRange(random, 0, FIELD.width), y: -margin, vx: pickRange(random, -40, 40) };
    if (edge === 1) return { x: pickRange(random, 0, FIELD.width), y: FIELD.height + margin, vx: pickRange(random, -40, 40) };
    if (edge === 2) return { x: -margin, y: pickRange(random, 0, FIELD.height), vy: pickRange(random, -40, 40) };
    return { x: FIELD.width + margin, y: pickRange(random, 0, FIELD.height), vy: pickRange(random, -40, 40) };
  }

  function addAsteroid(kind, x, y, vx, vy) {
    const big = kind === KIND_BIG;
    const radius = big ? ASTEROID.bigRadius : ASTEROID.smallRadius;
    const speed = Math.hypot(vx, vy) || 1;
    const craters = [];
    const count = big ? 4 : 2;
    for (let i = 0; i < count; i += 1) {
      craters.push({ dx: pickRange(random, -0.45, 0.45) * radius, dy: pickRange(random, -0.45, 0.45) * radius, r: radius * pickRange(random, 0.12, 0.22) });
    }
    state.asteroids.push({
      kind,
      x,
      y,
      vx: (vx / speed) * rockSpeed(),
      vy: (vy / speed) * rockSpeed(),
      radius,
      hp: big ? 2 : 1,
      rot: random() * Math.PI * 2,
      vr: pickRange(random, -1.4, 1.4),
      craters,
      vertices: big ? 9 : 7,
      wobble: Array.from({ length: big ? 9 : 7 }, () => pickRange(random, 0.82, 1.12)),
    });
  }

  function spawnAsteroid() {
    const big = random() < 0.3;
    const from = edgeSpawn(big ? ASTEROID.bigRadius : ASTEROID.smallRadius);
    const tx = pickRange(random, FIELD.width * 0.25, FIELD.width * 0.75);
    const ty = pickRange(random, FIELD.height * 0.25, FIELD.height * 0.75);
    const dx = tx - from.x;
    const dy = ty - from.y;
    const len = Math.hypot(dx, dy) || 1;
    addAsteroid(big ? KIND_BIG : KIND_ROCK, from.x, from.y, dx / len, dy / len);
  }

  function spawnCore(x, y) {
    state.cores.push({
      x: x ?? pickRange(random, 60, FIELD.width - 60),
      y: y ?? pickRange(random, 90, FIELD.height - 60),
      radius: CORE.radius,
      age: 0,
      pulse: random() * Math.PI * 2,
    });
  }

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const v = pickRange(random, speed * 0.3, speed);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: pickRange(random, 0.3, 0.7),
        maxLife: 0.7,
        size: pickRange(random, 2, 4.5),
        colour,
      });
    }
  }

  function reset() {
    ship.x = FIELD.width / 2;
    ship.y = FIELD.height / 2;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.invulnerable = 0;
    ship.shield = false;
    ship.fireTimer = 0;
    ship.thrusting = false;
    state.asteroids.length = 0;
    state.cores.length = 0;
    state.bolts.length = 0;
    state.particles.length = 0;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.elapsed = 0;
    state.toSpawn = waveSize(1);
    state.spawnTimer = 0.6;
    state.coreTimer = 1.2;
    state.betweenWaves = 0;
    state.bestCombo = 0;
    state.rocksBroken = 0;
    state.nextExtraLife = 0;
    for (let i = 0; i < 3; i += 1) spawnCore();
  }

  function startWave(wave) {
    state.wave = wave;
    state.toSpawn = waveSize(wave);
    state.spawnTimer = 0.8;
    state.betweenWaves = 0;
  }

  function breakAsteroid(index, events) {
    const rock = state.asteroids[index];
    state.asteroids.splice(index, 1);
    state.rocksBroken += 1;
    state.score += rock.kind === KIND_BIG ? ASTEROID.bigDestroyPoints : ASTEROID.destroyPoints;
    burst(rock.x, rock.y, '#9aa3b2', rock.kind === KIND_BIG ? 16 : 10, 170);
    if (rock.kind === KIND_BIG) {
      // A big rock splits into two small ones flying apart.
      for (let i = 0; i < 2; i += 1) {
        const angle = random() * Math.PI * 2;
        addAsteroid(KIND_ROCK, rock.x, rock.y, Math.cos(angle), Math.sin(angle));
      }
    } else if (random() < ASTEROID.shieldDrop) {
      state.cores.push({ x: rock.x, y: rock.y, radius: CORE.radius, age: 0, pulse: 0, shield: true });
    }
    return events | EVENT_BREAK;
  }

  function loseLife(events) {
    if (ship.shield) {
      ship.shield = false;
      ship.invulnerable = SHIP.invulnerable;
      burst(ship.x, ship.y, '#8dff9e', 14, 200);
      return events | EVENT_SHIELD;
    }
    state.lives -= 1;
    state.combo = 0;
    state.comboTimer = 0;
    ship.invulnerable = SHIP.invulnerable;
    burst(ship.x, ship.y, '#7fe7ff', 22, 240);
    events |= EVENT_HIT;
    if (state.lives === 0) events |= EVENT_OVER;
    return events;
  }

  /**
   * One fixed step. `steer` is the movement vector (each component -1, 0 or 1),
   * `aim` the point the bolts fly toward, `firing` whether the trigger is held.
   * With `harmless` set (the title screen's backdrop) rocks drift and cores shine but
   * nothing touches the ship and nothing scores.
   */
  function step(dt, steer, aim, firing, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    // The ship: thrust toward the steering vector, drag, and stay in the arena.
    const len = Math.hypot(steer.x, steer.y) || 1;
    const nx = steer.x / len;
    const ny = steer.y / len;
    ship.thrusting = steer.x !== 0 || steer.y !== 0;
    ship.vx += nx * SHIP.accel * dt;
    ship.vy += ny * SHIP.accel * dt;
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x = Math.min(FIELD.width - SHIP.radius, Math.max(SHIP.radius, ship.x + ship.vx * dt));
    ship.y = Math.min(FIELD.height - SHIP.radius, Math.max(SHIP.radius, ship.y + ship.vy * dt));
    if (ship.x <= SHIP.radius || ship.x >= FIELD.width - SHIP.radius) ship.vx = 0;
    if (ship.y <= SHIP.radius || ship.y >= FIELD.height - SHIP.radius) ship.vy = 0;

    // The nose follows the aim point when one is given, else the direction of travel.
    if (aim !== null) {
      const dx = aim.x - ship.x;
      const dy = aim.y - ship.y;
      if (Math.hypot(dx, dy) > 4) ship.angle = Math.atan2(dy, dx);
    } else if (speed > 40) {
      ship.angle = Math.atan2(ship.vy, ship.vx);
    }

    // Firing: a bolt from the nose toward the aim, on a short cooldown.
    ship.fireTimer -= dt;
    if (firing && ship.fireTimer <= 0 && !harmless) {
      ship.fireTimer = SHIP.fireCooldown;
      const nose = SHIP.radius + 6;
      state.bolts.push({
        x: ship.x + Math.cos(ship.angle) * nose,
        y: ship.y + Math.sin(ship.angle) * nose,
        vx: Math.cos(ship.angle) * SHIP.boltSpeed,
        vy: Math.sin(ship.angle) * SHIP.boltSpeed,
        life: 0.9,
      });
      events |= EVENT_SHOOT;
    }

    // Waves: spawn the wave's rocks, then rest between waves. On the title screen
    // (harmless) a few rocks still drift by as ambience, without scoring.
    if (harmless) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.asteroids.length < 6) {
        spawnAsteroid();
        state.spawnTimer += 2.4;
      }
    } else if (!harmless) {
      if (state.betweenWaves > 0) {
        state.betweenWaves -= dt;
        if (state.betweenWaves <= 0) startWave(state.wave + 1);
      } else {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0 && state.toSpawn > 0) {
          spawnAsteroid();
          state.toSpawn -= 1;
          state.spawnTimer += spawnInterval();
        }
        if (state.toSpawn === 0 && state.asteroids.length === 0) {
          state.score += WAVE.clearBonus;
          state.betweenWaves = WAVE.clearPause;
          events |= EVENT_WAVE;
        }
      }
      state.coreTimer -= dt;
      if (state.coreTimer <= 0 && state.cores.filter((c) => !c.shield).length < CORE.maxOnField) {
        spawnCore();
        state.coreTimer += CORE.interval;
      }
    }

    // Cores: age out, and the ship scoops them up.
    for (let i = state.cores.length - 1; i >= 0; i -= 1) {
      const core = state.cores[i];
      core.age += dt;
      core.pulse += dt * 4;
      if (core.age > CORE.lifetime) {
        state.cores.splice(i, 1);
        continue;
      }
      if (harmless) continue;
      if (circleHit(ship.x, ship.y, SHIP.radius + 6, core.x, core.y, core.radius)) {
        state.cores.splice(i, 1);
        if (core.shield) {
          ship.shield = true;
          events |= EVENT_SHIELD;
          burst(core.x, core.y, '#8dff9e', 12, 150);
        } else {
          state.combo = Math.min(COMBO_MAX, state.combo + 1);
          state.comboTimer = COMBO_WINDOW;
          if (state.combo > state.bestCombo) state.bestCombo = state.combo;
          state.score += CORE.points * state.combo;
          events |= EVENT_COIN;
          burst(core.x, core.y, '#ffd94d', 10, 140);
        }
      }
    }

    // Bolts: fly, fade, and break rocks.
    for (let i = state.bolts.length - 1; i >= 0; i -= 1) {
      const bolt = state.bolts[i];
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.life -= dt;
      if (bolt.life <= 0 || bolt.x < -20 || bolt.x > FIELD.width + 20 || bolt.y < -20 || bolt.y > FIELD.height + 20) {
        state.bolts.splice(i, 1);
        continue;
      }
      for (let j = state.asteroids.length - 1; j >= 0; j -= 1) {
        const rock = state.asteroids[j];
        if (circleHit(bolt.x, bolt.y, 4, rock.x, rock.y, rock.radius)) {
          state.bolts.splice(i, 1);
          rock.hp -= 1;
          burst(bolt.x, bolt.y, '#aef3ff', 6, 120);
          if (rock.hp <= 0) events = breakAsteroid(j, events);
          break;
        }
      }
    }

    // Asteroids: drift, spin, wrap around the edges, and hit the ship.
    for (let i = state.asteroids.length - 1; i >= 0; i -= 1) {
      const rock = state.asteroids[i];
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.vr * dt;
      const m = rock.radius + 24;
      if (rock.x < -m) rock.x = FIELD.width + m;
      else if (rock.x > FIELD.width + m) rock.x = -m;
      if (rock.y < -m) rock.y = FIELD.height + m;
      else if (rock.y > FIELD.height + m) rock.y = -m;
      if (harmless || ship.invulnerable > 0) continue;
      if (circleHit(ship.x, ship.y, SHIP.radius - 2, rock.x, rock.y, rock.radius - 2)) {
        events = breakAsteroid(i, events);
        events = loseLife(events);
        if (events & EVENT_OVER) break;
      }
    }

    // Particles fade.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    // Extra lives at the score marks, once each.
    if (!harmless && state.nextExtraLife < EXTRA_LIFE_AT.length && state.score >= EXTRA_LIFE_AT[state.nextExtraLife]) {
      state.nextExtraLife += 1;
      if (state.lives < MAX_LIVES) {
        state.lives += 1;
        events |= EVENT_EXTRA_LIFE;
      }
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
