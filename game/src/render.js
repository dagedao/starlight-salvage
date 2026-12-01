// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// arena is scaled to fit the window and centred, the margin filled with the backdrop
// colour. A parallax starfield and soft nebulae sit behind the game; the HUD keeps the
// score at the top left, the wave at the top centre and the lives in the top right corner.
// Text that holds a number is rebuilt only when the number changes, so a frame allocates
// nothing.
import { FIELD, FONT, LIVES, MAX_LIVES, PALETTE, SHIP } from './config.js';
import { KIND_BIG } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const LIFE_SIZE = 22;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function formatScore(score) {
  return score.toLocaleString('en-US');
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const comboLabel = cachedLabel('COMBO x');

  // The starfield is fixed for the life of the page: three layers of stars, each with a
  // depth that sets its size, brightness and twinkle speed.
  const stars = [];
  const starRandom = createRandom(20261201);
  for (let layer = 0; layer < 3; layer += 1) {
    const count = 70 - layer * 18;
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: starRandom() * FIELD.width,
        y: starRandom() * FIELD.height,
        r: 0.8 + layer * 0.7 + starRandom() * 0.8,
        twinkle: starRandom() * Math.PI * 2,
        speed: 0.4 + layer * 0.5,
        dim: layer === 0,
      });
    }
  }
  const nebulae = [
    { x: 260, y: 150, r: 260, colour: PALETTE.nebulaA },
    { x: 1020, y: 540, r: 300, colour: PALETTE.nebulaB },
    { x: 980, y: 120, r: 200, colour: PALETTE.nebulaC },
    { x: 180, y: 600, r: 220, colour: PALETTE.nebulaB },
  ];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    view.ratio = ratio;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawBackdrop(time) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.spaceTop);
    gradient.addColorStop(1, PALETTE.spaceBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of nebulae) {
      const glow = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      glow.addColorStop(0, nebula.colour);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      context.fillStyle = glow;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(time * star.speed + star.twinkle);
      context.globalAlpha = twinkle * (star.dim ? 0.5 : 1);
      context.fillStyle = star.dim ? PALETTE.starDim : PALETTE.star;
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawShip(state, time) {
    const ship = state.ship;
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0) return;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    if (ship.thrusting) {
      const flicker = 10 + Math.sin(time * 40) * 4;
      context.fillStyle = PALETTE.flame;
      context.beginPath();
      context.moveTo(-SHIP.radius * 0.7, 5);
      context.lineTo(-SHIP.radius * 0.7 - flicker, 0);
      context.lineTo(-SHIP.radius * 0.7, -5);
      context.closePath();
      context.fill();
    }
    // Swept hull with a claw nose: the salvage drone.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(SHIP.radius + 4, 0);
    context.lineTo(-SHIP.radius * 0.55, -SHIP.radius * 0.75);
    context.lineTo(-SHIP.radius * 0.3, 0);
    context.lineTo(-SHIP.radius * 0.55, SHIP.radius * 0.75);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shipDark;
    context.beginPath();
    context.arc(2, 0, 5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#eafcff';
    context.beginPath();
    context.arc(4, 0, 2.4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    if (ship.shield) {
      context.strokeStyle = PALETTE.shield;
      context.lineWidth = 2;
      context.globalAlpha = 0.7 + 0.3 * Math.sin(time * 5);
      context.beginPath();
      context.arc(ship.x, ship.y, SHIP.radius + 9, 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = 1;
    }
  }

  function drawAsteroid(rock) {
    context.save();
    context.translate(rock.x, rock.y);
    context.rotate(rock.rot);
    context.fillStyle = rock.kind === KIND_BIG ? PALETTE.asteroid : PALETTE.asteroidDark;
    context.beginPath();
    for (let i = 0; i < rock.vertices; i += 1) {
      const angle = (i / rock.vertices) * Math.PI * 2;
      const r = rock.radius * rock.wobble[i];
      if (i === 0) context.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
      else context.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    context.closePath();
    context.fill();
    context.strokeStyle = 'rgba(20, 26, 40, 0.7)';
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = PALETTE.crater;
    for (const crater of rock.craters) {
      context.beginPath();
      context.arc(crater.dx, crater.dy, crater.r, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawField(state, time) {
    drawBackdrop(time);
    for (const core of state.cores) {
      const pulse = 1 + 0.18 * Math.sin(core.pulse);
      const fade = core.age > 11 ? Math.max(0, (14 - core.age) / 3) : 1;
      context.globalAlpha = fade;
      const glow = context.createRadialGradient(core.x, core.y, 0, core.x, core.y, core.radius * 3);
      glow.addColorStop(0, core.shield ? 'rgba(141, 255, 158, 0.4)' : PALETTE.coreGlow);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      context.fillStyle = glow;
      context.fillRect(core.x - core.radius * 3, core.y - core.radius * 3, core.radius * 6, core.radius * 6);
      context.fillStyle = core.shield ? PALETTE.shield : PALETTE.core;
      context.beginPath();
      context.arc(core.x, core.y, core.radius * pulse, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255, 255, 255, 0.85)';
      context.beginPath();
      context.arc(core.x - core.radius * 0.3, core.y - core.radius * 0.3, core.radius * 0.28, 0, Math.PI * 2);
      context.fill();
      if (core.shield) {
        context.strokeStyle = PALETTE.shield;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(core.x, core.y, core.radius + 5, 0, Math.PI * 2);
        context.stroke();
      }
      context.globalAlpha = 1;
    }
    for (const rock of state.asteroids) drawAsteroid(rock);
    context.strokeStyle = PALETTE.bolt;
    context.lineWidth = 3;
    context.lineCap = 'round';
    for (const bolt of state.bolts) {
      context.globalAlpha = Math.min(1, bolt.life * 3);
      context.beginPath();
      context.moveTo(bolt.x - bolt.vx * 0.02, bolt.y - bolt.vy * 0.02);
      context.lineTo(bolt.x, bolt.y);
      context.stroke();
    }
    context.globalAlpha = 1;
    for (const p of state.particles) {
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.colour;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    drawShip(state, time);
  }

  function drawLifeIcon(x, y, size) {
    context.save();
    context.translate(x, y);
    context.rotate(-Math.PI / 2);
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(size * 0.7, 0);
    context.lineTo(-size * 0.45, -size * 0.55);
    context.lineTo(-size * 0.2, 0);
    context.lineTo(-size * 0.45, size * 0.55);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(scoreLabel(formatScore(state.score)), 24, 18, 30, PALETTE.text, 'left');
    text(waveLabel(state.wave), FIELD.width / 2, 18, 30, PALETTE.text, 'center');
    if (state.combo > 1) {
      text(comboLabel(state.combo), 24, 54, 20, PALETTE.core, 'left');
    }
    // Lives counted in the top right corner, as little ships.
    const gap = 10;
    const totalWidth = MAX_LIVES * (LIFE_SIZE + gap) - gap;
    const firstX = FIELD.width - 24 - totalWidth;
    for (let life = 0; life < MAX_LIVES; life += 1) {
      const x = firstX + life * (LIFE_SIZE + gap) + LIFE_SIZE / 2;
      if (life < state.lives) drawLifeIcon(x, 32, LIFE_SIZE);
      else {
        context.globalAlpha = 0.25;
        drawLifeIcon(x, 32, LIFE_SIZE);
        context.globalAlpha = 1;
      }
    }
    if (state.ship.shield) {
      text('SHIELD', FIELD.width - 24, 56, 18, PALETTE.shield, 'right');
    }
    if (state.betweenWaves > 0) {
      context.textBaseline = 'alphabetic';
      text(`WAVE ${state.wave} CLEAR  +${100}`, FIELD.width / 2, 120, 34, PALETTE.core, 'center');
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 48, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.core, 'center');
  }

  const TITLE_LINES = [
    'Pilot your salvage drone through the asteroid field.',
    'Collect glowing cores to build a combo. Blast rocks for points.',
    'Move with WASD or arrows. Aim with the mouse, fire with Space or click.',
    'A shield cell saves you from one hit. Clear each wave to advance.',
    '',
  ];
  const PAUSED_LINES = ['The rocks will wait for you.'];
  const OVER_LINES = ['', '', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state, time);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(formatScore(best));
      drawPanel('STARLIGHT SALVAGE', TITLE_LINES, 'Press Space or click to launch');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(formatScore(state.score));
      OVER_LINES[1] = bestLabel(formatScore(best));
      OVER_LINES[2] = `Rocks blasted ${state.rocksBroken}   Best combo x${state.bestCombo}`;
      OVER_LINES[3] = `Waves cleared ${Math.max(0, state.wave - 1)}`;
      drawPanel('GAME OVER', OVER_LINES, 'Press Space or click to fly again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Map a pointer position in window (CSS) pixels into playfield coordinates. */
    toField(clientX, clientY) {
      return {
        x: (clientX * view.ratio - view.x) / view.scale,
        y: (clientY * view.ratio - view.y) / view.scale,
      };
    },
  };
}
