// main.js — Tideglass Cartographer: game loop and rules.
// Walk the flooded glasshouses, chart the map with chalk, detour for keys,
// open brass gates, dodge patrol crabs, and reach the EXIT before the tide.
import { createRunState, buildLevel, gateAt, saveBestTime, LEVELS } from './world.js';
import { findTilePath, tileAt } from './maze-generator.js';
import { drawMazeScene, canvasToTile } from './render-maze.js';
import {
  drawTopHud, drawSidePanel, drawMessage, drawTitleScreen, drawHelpOverlay,
  drawLevelClear, drawGameOver, drawVictory, drawPaused,
} from './render-hud.js';
import { attachInput, readMoveVector, dashHeld } from './input.js';
import { ensureAudio, setMuted, sfx } from './audio.js';
import { stageShotScene } from './shots.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seedBase = Number(params.get('seed')) || (20261212 + Math.floor(Math.random() * 100000));
const state = createRunState(seedBase);

function showMessage(text, seconds) {
  state.level.message = { text, until: state.clock + (seconds || 2.4) };
}

function burstParticles(x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = (0.4 + Math.random() * 0.6) * (speed || 2.2);
    state.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 0.8,
      life: 0.7, maxLife: 0.7, color, size: 2 + Math.random() * 3.4,
    });
  }
}

function floatText(x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 1.25, maxLife: 1.25 });
}

// The map fills as you go: tiles near the cartographer become charted (1),
// the tile underfoot becomes chalk-marked trail (2).
function markExploredAround(level, cx, cy, radius) {
  const { maze } = level;
  const r = Math.ceil(radius);
  for (let y = Math.floor(cy) - r; y <= Math.floor(cy) + r; y++) {
    for (let x = Math.floor(cx) - r; x <= Math.floor(cx) + r; x++) {
      if (x < 0 || y < 0 || x >= maze.width || y >= maze.height) continue;
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (dx * dx + dy * dy <= radius * radius) {
        const idx = y * maze.width + x;
        if (level.explored[idx] === 0) level.explored[idx] = 1;
      }
    }
  }
}

function beginLevel(index) {
  state.levelIndex = index;
  state.level = buildLevel(index, state.seedBase);
  state.particles.length = 0;
  state.floaters.length = 0;
  markExploredAround(state.level, state.level.player.x, state.level.player.y, 2.8);
  state.level.explored[state.level.start[1] * state.level.maze.width + state.level.start[0]] = 2;
}

function startRun() {
  state.score = 0;
  state.hearts = 3;
  state.totalSteps = 0;
  state.totalGems = 0;
  state.totalTime = 0;
  beginLevel(0);
  state.screen = 'playing';
  showMessage('Chart the maze — find the KEY, then the EXIT ★', 3.2);
}

function isSolid(level, x, y) {
  return tileAt(level.maze, x, y) === 1 || gateAt(level, x, y) !== null;
}

function circleHitsWall(level, cx, cy, radius) {
  for (let ty = Math.floor(cy - radius); ty <= Math.floor(cy + radius); ty++) {
    for (let tx = Math.floor(cx - radius); tx <= Math.floor(cx + radius); tx++) {
      if (!isSolid(level, tx, ty)) continue;
      const nearX = Math.max(tx, Math.min(cx, tx + 1));
      const nearY = Math.max(ty, Math.min(cy, ty + 1));
      const dx = cx - nearX, dy = cy - nearY;
      if (dx * dx + dy * dy < radius * radius) return true;
    }
  }
  return false;
}

// Axis-separated movement so the cartographer slides along glass walls.
function movePlayer(level, dx, dy) {
  const p = level.player;
  const radius = 0.31;
  if (dx !== 0 && !circleHitsWall(level, p.x + dx, p.y, radius)) p.x += dx;
  if (dy !== 0 && !circleHitsWall(level, p.x, p.y + dy, radius)) p.y += dy;
}

function collectAt(level, tx, ty, quiet) {
  for (const gem of level.gems) {
    if (!gem.taken && gem.x === tx && gem.y === ty) {
      gem.taken = true; level.gemsGot++; state.totalGems++;
      if (!quiet) { state.score += 100; sfx.gem(); burstParticles(tx + 0.5, ty + 0.5, '#37e6ff', 14); floatText(tx + 0.5, ty, '+100 ◆', '#37e6ff'); }
    }
  }
  for (const key of level.keys) {
    if (!key.taken && key.x === tx && key.y === ty) {
      key.taken = true; level.keysHeld++;
      if (!quiet) { sfx.key(); burstParticles(tx + 0.5, ty + 0.5, '#ffd740', 18); floatText(tx + 0.5, ty, 'KEY! 🔑', '#ffd740'); showMessage('Key found! Take it to the brass GATE'); }
    }
  }
  for (const shell of level.flareShells) {
    if (!shell.taken && shell.x === tx && shell.y === ty) {
      shell.taken = true; level.flares++;
      if (!quiet) { sfx.flare(); floatText(tx + 0.5, ty, '+1 FLARE ✦', '#ffab6b'); }
    }
  }
}

// Instant corridor walk used by screenshot staging: real tiles, real pickups.
function simulateWalkPath(path) {
  const level = state.level;
  for (const [tx, ty] of path) {
    const gate = gateAt(level, tx, ty);
    if (gate) {
      if (level.keysHeld > 0) { level.keysHeld--; gate.open = true; gate.openAnim = 1; }
      else break;
    }
    level.player.x = tx + 0.5;
    level.player.y = ty + 0.5;
    level.steps++; state.totalSteps++;
    markExploredAround(level, level.player.x, level.player.y, 2.8);
    level.explored[ty * level.maze.width + tx] = 2;
    collectAt(level, tx, ty, true);
  }
  level.player.tileX = Math.floor(level.player.x);
  level.player.tileY = Math.floor(level.player.y);
}

function fireFlare(free) {
  const level = state.level;
  if (!free) {
    if (level.flares <= 0) { showMessage('No flares left — find a flare shell ✦'); sfx.locked(); return; }
    level.flares--;
    sfx.flare();
  }
  level.flareUntil = level.elapsed + 4.5;
  markExploredAround(level, level.player.x, level.player.y, 6.5);
  markExploredAround(level, level.exit[0] + 0.5, level.exit[1] + 0.5, 2.2);
  burstParticles(level.player.x, level.player.y, '#ffab6b', 26, 3.4);
  if (!free) showMessage('Flare lit — follow the arrow to the EXIT');
}

function bringCrabNearPlayer() {
  const level = state.level;
  if (!level.crabs.length) return;
  const px = Math.floor(level.player.x), py = Math.floor(level.player.y);
  for (let radius = 3; radius < 9; radius++) {
    for (let y = py - radius; y <= py + radius; y++) {
      for (let x = px - radius; x <= px + radius; x++) {
        if (Math.max(Math.abs(x - px), Math.abs(y - py)) !== radius) continue;
        if (tileAt(level.maze, x, y) === 0 && !gateAt(level, x, y)) {
          level.crabs[0].x = x + 0.5; level.crabs[0].y = y + 0.5;
          level.crabs[0].path = [];
          return;
        }
      }
    }
  }
}

function clearLevel() {
  const level = state.level;
  const tideBonus = Math.floor(level.timeLeft) * 5;
  state.score += tideBonus;
  saveBestTime(state, state.levelIndex, level.elapsed);
  state.lastClear = {
    name: level.def.name, time: level.elapsed, steps: level.steps,
    gems: level.gemsGot, tideBonus,
  };
  sfx.win();
  burstParticles(level.exit[0] + 0.5, level.exit[1] + 0.5, '#ffd740', 60, 4);
  state.screen = state.levelIndex >= LEVELS.length - 1 ? 'victory' : 'levelclear';
}

function gameOver(reason) {
  state.gameOverReason = reason;
  state.screen = 'gameover';
  sfx.lose();
}

function tryOpenNearbyGate(level) {
  const p = level.player;
  for (const gate of level.gates) {
    if (gate.open) continue;
    const dx = gate.x + 0.5 - p.x, dy = gate.y + 0.5 - p.y;
    if (dx * dx + dy * dy > 1.25 * 1.25) continue;
    if (level.keysHeld > 0) {
      level.keysHeld--;
      gate.open = true;
      sfx.gate();
      burstParticles(gate.x + 0.5, gate.y + 0.5, '#ffd740', 24, 2.6);
      showMessage('Gate open! The way to the EXIT is clear ★');
    } else if (!level.lockedWarnAt || level.elapsed - level.lockedWarnAt > 2.5) {
      level.lockedWarnAt = level.elapsed;
      sfx.locked();
      showMessage('Locked! Find the KEY 🔑 down a side passage');
    }
  }
}

function updateCrabs(level, dt) {
  const p = level.player;
  for (const crab of level.crabs) {
    if (crab.wait > 0) { crab.wait -= dt; continue; }
    if (!crab.path.length) {
      // Pick a wander target a few corridors away and pathfind to it.
      const cx = Math.floor(crab.x), cy = Math.floor(crab.y);
      for (let tries = 0; tries < 12; tries++) {
        const tx = cx + Math.floor((Math.random() * 13) - 6);
        const ty = cy + Math.floor((Math.random() * 13) - 6);
        if (tileAt(level.maze, tx, ty) !== 0) continue;
        const path = findTilePath(level.maze, cx, cy, tx, ty,
          (x, y) => gateAt(level, x, y) !== null);
        if (path && path.length > 3) { crab.path = path.slice(1); break; }
      }
      if (!crab.path.length) { crab.wait = 0.6; continue; }
    }
    const [tx, ty] = crab.path[0];
    const dx = tx + 0.5 - crab.x, dy = ty + 0.5 - crab.y;
    const dist = Math.hypot(dx, dy);
    const step = crab.speed * dt;
    if (dist <= step) { crab.x = tx + 0.5; crab.y = ty + 0.5; crab.path.shift(); }
    else { crab.x += (dx / dist) * step; crab.y += (dy / dist) * step; crab.dirX = dx / dist; }
    // A pinch costs a heart and five seconds of tide.
    const pdx = p.x - crab.x, pdy = p.y - crab.y;
    if (pdx * pdx + pdy * pdy < 0.62 * 0.62 && level.elapsed >= level.invulnUntil) {
      state.hearts--;
      level.timeLeft -= 5;
      level.invulnUntil = level.elapsed + 1.7;
      state.shake = 0.45;
      sfx.hurt();
      burstParticles(p.x, p.y, '#ff6b81', 22, 3);
      floatText(p.x, p.y - 0.8, 'PINCHED! -5s', '#ff6b81');
      const away = Math.hypot(pdx, pdy) || 1;
      movePlayer(level, (pdx / away) * 0.9, (pdy / away) * 0.9);
      level.clickPath = [];
      if (state.hearts <= 0) { gameOver('The patrol crabs pinched the last heart away.'); return; }
      showMessage(`Pinched! ${state.hearts} heart${state.hearts === 1 ? '' : 's'} left`);
    }
  }
}

let tideWarnedAt = -1;
function updatePlaying(dt) {
  const level = state.level;
  const p = level.player;
  level.elapsed += dt;
  level.timeLeft -= dt;
  state.totalTime += dt;
  if (level.timeLeft <= 30 && tideWarnedAt !== state.levelIndex) {
    tideWarnedAt = state.levelIndex;
    sfx.tideWarn();
    showMessage('🌊 The tide is rising — hurry to the EXIT!');
  }
  if (level.timeLeft <= 0) { gameOver('The tide flooded the glasshouse before you escaped.'); return; }

  // Movement: keys win; otherwise follow the clicked chalk path.
  const vec = readMoveVector();
  let mx = vec.x, my = vec.y;
  if (mx !== 0 || my !== 0) level.clickPath = [];
  else if (level.clickPath.length) {
    const [tx, ty] = level.clickPath[0];
    const dx = tx + 0.5 - p.x, dy = ty + 0.5 - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.09) level.clickPath.shift();
    else { mx = dx / dist; my = dy / dist; }
  }
  const dashing = dashHeld() && (mx !== 0 || my !== 0) && level.stamina > 0.02;
  if (dashing) {
    level.stamina = Math.max(0, level.stamina - dt * 0.55);
    if (Math.random() < 0.5) burstParticles(p.x, p.y + 0.3, '#b3e5fc', 1, 0.8);
  } else {
    level.stamina = Math.min(1, level.stamina + dt * 0.32);
  }
  const speed = dashing ? 7.6 : 4.7;
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) {
    p.dirX = mx; p.dirY = my;
    p.walkPhase += dt * (dashing ? 17 : 11);
    movePlayer(level, mx * speed * dt, my * speed * dt);
  }

  // Counted steps + chalk trail + charting.
  const tileX = Math.floor(p.x), tileY = Math.floor(p.y);
  if (tileX !== p.tileX || tileY !== p.tileY) {
    p.tileX = tileX; p.tileY = tileY;
    level.steps++; state.totalSteps++;
    level.explored[tileY * level.maze.width + tileX] = 2;
    if (level.steps % 2 === 0) sfx.step();
    if (Math.random() < 0.3) sfx.splash();
  }
  markExploredAround(level, p.x, p.y, 2.8);
  collectAt(level, tileX, tileY, false);
  tryOpenNearbyGate(level);
  for (const gate of level.gates) if (gate.open && gate.openAnim < 1) gate.openAnim = Math.min(1, gate.openAnim + dt * 1.8);
  updateCrabs(level, dt);
  if (state.screen !== 'playing') return;

  const edx = level.exit[0] + 0.5 - p.x, edy = level.exit[1] + 0.5 - p.y;
  if (edx * edx + edy * edy < 0.55 * 0.55) clearLevel();
}

function updateAmbient(dt) {
  state.clock += dt;
  state.shake = Math.max(0, state.shake - dt);
  for (const p of state.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 2.4 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) { f.life -= dt; f.y -= dt * 0.9; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  if (state.screen === 'playing') updatePlaying(dt);
  else if (state.level) {
    for (const gate of state.level.gates) if (gate.open && gate.openAnim < 1) gate.openAnim = Math.min(1, gate.openAnim + dt * 1.8);
  }
}

function render() {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 22, (Math.random() - 0.5) * state.shake * 22);
  }
  ctx.fillStyle = '#04141c';
  ctx.fillRect(-24, -24, canvas.width + 48, canvas.height + 48);
  drawMazeScene(ctx, state);
  drawTopHud(ctx, state);
  drawSidePanel(ctx, state);
  drawMessage(ctx, state);
  if (state.screen === 'title') drawTitleScreen(ctx, state);
  else if (state.screen === 'help') drawHelpOverlay(ctx, state);
  else if (state.screen === 'paused') drawPaused(ctx, state);
  else if (state.screen === 'levelclear') drawLevelClear(ctx, state);
  else if (state.screen === 'gameover') drawGameOver(ctx, state);
  else if (state.screen === 'victory') drawVictory(ctx, state);
  ctx.restore();
}

function confirmAction() {
  if (state.screen === 'title' || state.screen === 'gameover' || state.screen === 'victory') startRun();
  else if (state.screen === 'levelclear') {
    beginLevel(state.levelIndex + 1);
    state.screen = 'playing';
    showMessage(`${state.level.def.name} — chart it before the tide!`, 3);
  } else if (state.screen === 'help') state.screen = state.helpReturn || 'playing';
}

function handleAction(action) {
  ensureAudio();
  if (action === 'confirm') { confirmAction(); return; }
  if (action === 'mute') {
    state.muted = !state.muted;
    setMuted(state.muted);
    showMessage(state.muted ? 'Sound off 🔇' : 'Sound on 🔊', 1.4);
    return;
  }
  if (action === 'help') {
    if (state.screen === 'help') state.screen = state.helpReturn || 'playing';
    else { state.helpReturn = state.screen; state.screen = 'help'; }
    return;
  }
  if (action === 'pause') {
    if (state.screen === 'playing') state.screen = 'paused';
    else if (state.screen === 'paused') state.screen = 'playing';
    return;
  }
  if (action === 'restart') {
    if (state.screen === 'gameover' || state.screen === 'victory') { startRun(); return; }
    beginLevel(state.levelIndex);
    state.screen = 'playing';
    showMessage('Level restarted — fresh chalk, fresh tide');
    return;
  }
  if (action === 'flare' && state.screen === 'playing') fireFlare(false);
}

function handleClick(px, py) {
  ensureAudio();
  if (state.screen !== 'playing') { confirmAction(); return; }
  const level = state.level;
  const [tx, ty] = canvasToTile(level, px, py);
  if (tileAt(level.maze, tx, ty) === 1) return;
  const blocked = (x, y) => gateAt(level, x, y) !== null && level.keysHeld === 0;
  const path = findTilePath(level.maze, Math.floor(level.player.x), Math.floor(level.player.y), tx, ty, blocked);
  if (!path || path.length < 2) {
    if (path === null) showMessage('No route there yet — a GATE bars the way 🔒');
    return;
  }
  level.clickPath = path.slice(1);
  sfx.click();
  burstParticles(tx + 0.5, ty + 0.5, '#ffffff', 8, 1.4);
}

attachInput(canvas, {
  onAction: handleAction,
  onClickTile: handleClick,
  onAnyGesture: ensureAudio,
});

// Boot: a level behind the title, or a staged screenshot scene.
beginLevel(0);
const shotKind = params.get('shot');
if (shotKind) {
  stageShotScene(state, shotKind, { beginLevel, simulateWalkPath, fireFlare, bringCrabNearPlayer });
}

let lastStamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastStamp) / 1000);
  lastStamp = now;
  updateAmbient(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
