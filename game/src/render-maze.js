// render-maze.js — draws the glasshouse itself: floors, glass-and-brass
// walls, chalk trail, keys, gates, gems, crabs, the cartographer and the
// glowing EXIT portal. Everything is procedural canvas art; no image files.
import { tileAt, tileHash } from './maze-generator.js';

export const LAYOUT = {
  width: 1280, height: 720,
  topBar: 88,
  mazeArea: { x: 16, y: 100, w: 896, h: 604 },
  sidePanel: { x: 928, y: 100, w: 336, h: 604 },
};

export function mazeView(level) {
  const { maze } = level;
  const area = LAYOUT.mazeArea;
  const tile = Math.min(area.w / maze.width, area.h / maze.height);
  return {
    tile,
    ox: area.x + (area.w - tile * maze.width) / 2,
    oy: area.y + (area.h - tile * maze.height) / 2,
  };
}

export function canvasToTile(level, px, py) {
  const view = mazeView(level);
  return [Math.floor((px - view.ox) / view.tile), Math.floor((py - view.oy) / view.tile)];
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFloorTile(ctx, level, view, x, y) {
  const pal = level.def.palette;
  const px = view.ox + x * view.tile, py = view.oy + y * view.tile, t = view.tile;
  const seen = level.explored[y * level.maze.width + x] > 0;
  ctx.fillStyle = (x + y) % 2 === 0 ? pal.floorA : pal.floorB;
  ctx.fillRect(px, py, t + 1, t + 1);
  if (seen) { ctx.fillStyle = 'rgba(255,246,200,0.13)'; ctx.fillRect(px, py, t + 1, t + 1); }
  if (!seen) { ctx.fillStyle = 'rgba(2,10,18,0.34)'; ctx.fillRect(px, py, t + 1, t + 1); }
  // Standing-water shimmer: deterministic sparkles that drift with time.
  const h = tileHash(x, y, 7);
  if (h > 0.62) {
    ctx.fillStyle = pal.water;
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(h * 40);
    ctx.beginPath();
    ctx.ellipse(px + t * (0.3 + h * 0.4), py + t * 0.62, t * 0.30, t * 0.13, 0, 0, 6.29);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Chalk trail: a pale dot on every tile the cartographer has walked.
  if (level.explored[y * level.maze.width + x] === 2) {
    ctx.fillStyle = 'rgba(255,250,220,0.85)';
    ctx.beginPath();
    ctx.arc(px + t / 2, py + t / 2, Math.max(2.2, t * 0.13), 0, 6.29);
    ctx.fill();
  }
}

function drawWallTile(ctx, level, view, x, y) {
  const pal = level.def.palette;
  const t = view.tile;
  const px = view.ox + x * t, py = view.oy + y * t;
  const seen = level.explored[y * level.maze.width + x] > 0;
  // Block body with a lit top face, so corridors read at a glance.
  ctx.fillStyle = pal.wallDark;
  ctx.fillRect(px, py, t + 1, t + 1);
  ctx.fillStyle = pal.wall;
  roundedRect(ctx, px + 1, py + 1, t - 2, t - 3, Math.min(5, t * 0.22));
  ctx.fill();
  ctx.fillStyle = pal.wallTop;
  roundedRect(ctx, px + 2.5, py + 2, t - 5, Math.max(3, t * 0.25), Math.min(4, t * 0.18));
  ctx.fill();
  // Glass panes: a diagonal sheen on some blocks, brass rivets on others.
  const h = tileHash(x, y, 13);
  if (h > 0.55) {
    ctx.strokeStyle = 'rgba(255,255,255,0.20)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px + t * 0.18, py + t * 0.82);
    ctx.lineTo(px + t * 0.62, py + t * 0.16);
    ctx.stroke();
  }
  if (!seen) { ctx.fillStyle = 'rgba(2,10,18,0.26)'; ctx.fillRect(px, py, t + 1, t + 1); }
}

function labelPill(ctx, cx, cy, text, bg, fg, fontPx) {
  ctx.font = `900 ${fontPx}px system-ui, sans-serif`;
  const w = ctx.measureText(text).width + fontPx * 0.9;
  ctx.fillStyle = bg;
  roundedRect(ctx, cx - w / 2, cy - fontPx * 0.72, w, fontPx * 1.44, fontPx * 0.72);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 1);
}

function drawExitPortal(ctx, state, level, view) {
  const t = view.tile;
  const cx = view.ox + (level.exit[0] + 0.5) * t;
  const cy = view.oy + (level.exit[1] + 0.5) * t;
  const pulse = 0.75 + 0.25 * Math.sin(state.clock * 4);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, t * 3.4 * pulse);
  glow.addColorStop(0, 'rgba(255,214,64,0.85)');
  glow.addColorStop(0.45, 'rgba(255,170,0,0.35)');
  glow.addColorStop(1, 'rgba(255,170,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - t * 3, cy - t * 3, t * 6, t * 6);
  // Arch doorway with a bright core.
  ctx.fillStyle = '#5a3a00';
  ctx.beginPath();
  ctx.moveTo(cx - t * 0.42, cy + t * 0.48);
  ctx.lineTo(cx - t * 0.42, cy - t * 0.1);
  ctx.arc(cx, cy - t * 0.1, t * 0.42, Math.PI, 0);
  ctx.lineTo(cx + t * 0.42, cy + t * 0.48);
  ctx.closePath(); ctx.fill();
  const core = ctx.createLinearGradient(cx, cy - t * 0.5, cx, cy + t * 0.5);
  core.addColorStop(0, '#fff7c4'); core.addColorStop(1, '#ffb300');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.moveTo(cx - t * 0.30, cy + t * 0.44);
  ctx.lineTo(cx - t * 0.30, cy - t * 0.08);
  ctx.arc(cx, cy - t * 0.08, t * 0.30, Math.PI, 0);
  ctx.lineTo(cx + t * 0.30, cy + t * 0.44);
  ctx.closePath(); ctx.fill();
}

// Labels are painted after the walls so a neighbouring block can never
// swallow the words the player (and the screenshot) needs to read.
function drawItemLabels(ctx, level, view) {
  const t = view.tile;
  const exitCx = view.ox + (level.exit[0] + 0.5) * t;
  const exitCy = view.oy + (level.exit[1] + 0.5) * t;
  labelPill(ctx, Math.max(78, Math.min(850, exitCx)), Math.max(132, exitCy - t * 0.98),
    '★ EXIT ★', '#ffd740', '#3a2400', Math.max(19, t * 0.72));
  for (const gate of level.gates) {
    if (gate.open) continue;
    labelPill(ctx, view.ox + (gate.x + 0.5) * t, view.oy + gate.y * t - t * 0.30,
      'GATE', '#3a2400', '#ffd740', Math.max(11, t * 0.44));
  }
  for (const key of level.keys) {
    if (key.taken) continue;
    labelPill(ctx, view.ox + (key.x + 0.5) * t, view.oy + key.y * t - t * 0.14,
      'KEY', '#ffd740', '#3a2400', Math.max(11, t * 0.44));
  }
}

function drawGate(ctx, state, level, view, gate) {
  const t = view.tile;
  const px = view.ox + gate.x * t, py = view.oy + gate.y * t;
  const sink = gate.openAnim * t * 0.92;
  ctx.save();
  ctx.beginPath(); ctx.rect(px, py, t, t); ctx.clip();
  ctx.fillStyle = 'rgba(20,14,4,0.55)';
  ctx.fillRect(px, py, t, t);
  ctx.fillStyle = '#c9973f';
  for (let i = 0; i < 4; i++) ctx.fillRect(px + t * (0.10 + i * 0.24), py + sink, t * 0.13, t);
  ctx.fillStyle = '#8a6420';
  ctx.fillRect(px, py + t * 0.16 + sink, t, t * 0.12);
  ctx.fillRect(px, py + t * 0.72 + sink, t, t * 0.12);
  if (!gate.open) {
    ctx.fillStyle = '#ffd740';
    ctx.beginPath(); ctx.arc(px + t / 2, py + t / 2, t * 0.20, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3a2400';
    ctx.beginPath(); ctx.arc(px + t / 2, py + t * 0.46, t * 0.07, 0, 6.29); ctx.fill();
    ctx.fillRect(px + t / 2 - t * 0.035, py + t * 0.46, t * 0.07, t * 0.16);
  }
  ctx.restore();
}

function drawKey(ctx, state, view, item) {
  const t = view.tile;
  const cx = view.ox + (item.x + 0.5) * t;
  const cy = view.oy + (item.y + 0.5) * t + Math.sin(state.clock * 3 + item.x) * t * 0.06;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, t * 1.1);
  glow.addColorStop(0, 'rgba(255,215,64,0.55)'); glow.addColorStop(1, 'rgba(255,215,64,0)');
  ctx.fillStyle = glow; ctx.fillRect(cx - t, cy - t, t * 2, t * 2);
  ctx.strokeStyle = '#ffd740'; ctx.lineWidth = Math.max(2.4, t * 0.13); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx - t * 0.16, cy - t * 0.14, t * 0.17, 0, 6.29); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - t * 0.04, cy - t * 0.02); ctx.lineTo(cx + t * 0.30, cy + t * 0.30);
  ctx.moveTo(cx + t * 0.16, cy + t * 0.16); ctx.lineTo(cx + t * 0.30, cy + t * 0.10);
  ctx.moveTo(cx + t * 0.26, cy + t * 0.26); ctx.lineTo(cx + t * 0.40, cy + t * 0.20);
  ctx.stroke();
}

function drawGem(ctx, state, view, item) {
  const t = view.tile;
  const cx = view.ox + (item.x + 0.5) * t;
  const cy = view.oy + (item.y + 0.5) * t + Math.sin(state.clock * 3.4 + item.x * 2 + item.y) * t * 0.07;
  const r = t * 0.30;
  ctx.fillStyle = '#37e6ff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.72, cy - r * 0.1); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.72, cy - r * 0.1);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.34, cy - r * 0.1); ctx.lineTo(cx, cy + r * 0.3); ctx.lineTo(cx - r * 0.34, cy - r * 0.1);
  ctx.closePath(); ctx.fill();
}

function drawFlareShell(ctx, state, view, item) {
  const t = view.tile;
  const cx = view.ox + (item.x + 0.5) * t, cy = view.oy + (item.y + 0.5) * t;
  ctx.fillStyle = '#ff8a3d';
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.30, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#fff3e0'; ctx.lineWidth = Math.max(1.6, t * 0.07);
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.19, 0.4, 4.6); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.09, 0.4, 4.6); ctx.stroke();
}

function drawCrab(ctx, state, view, crab) {
  const t = view.tile;
  const cx = view.ox + crab.x * t, cy = view.oy + crab.y * t;
  const scuttle = Math.sin(state.clock * 14 + crab.phase) * t * 0.05;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + t * 0.30, t * 0.38, t * 0.13, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#b8321f'; ctx.lineWidth = Math.max(2, t * 0.09); ctx.lineCap = 'round';
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + side * t * 0.30, cy + (i - 1) * t * 0.16);
    ctx.lineTo(cx + side * t * 0.58, cy + (i - 1) * t * 0.26 + scuttle * side);
    ctx.stroke();
  }
  ctx.fillStyle = '#e6452b';
  ctx.beginPath(); ctx.ellipse(cx, cy, t * 0.40, t * 0.30, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ff7a52';
  ctx.beginPath(); ctx.ellipse(cx, cy - t * 0.08, t * 0.30, t * 0.19, 0, 0, 6.29); ctx.fill();
  for (const side of [-1, 1]) { // claws
    ctx.fillStyle = '#e6452b';
    ctx.beginPath(); ctx.arc(cx + side * t * 0.48, cy - t * 0.34 + scuttle, t * 0.17, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#8c2312';
    ctx.beginPath(); ctx.arc(cx + side * t * 0.55, cy - t * 0.42 + scuttle, t * 0.08, 0, 6.29); ctx.fill();
  }
  for (const side of [-1, 1]) { // stalk eyes
    ctx.strokeStyle = '#8c2312'; ctx.lineWidth = Math.max(1.6, t * 0.06);
    ctx.beginPath(); ctx.moveTo(cx + side * t * 0.13, cy - t * 0.22); ctx.lineTo(cx + side * t * 0.16, cy - t * 0.40); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(cx + side * t * 0.16, cy - t * 0.44, t * 0.10, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#1a0505';
    ctx.beginPath(); ctx.arc(cx + side * t * 0.16, cy - t * 0.44, t * 0.05, 0, 6.29); ctx.fill();
  }
}

function drawCartographer(ctx, state, level, view) {
  const t = view.tile;
  const p = level.player;
  const cx = view.ox + p.x * t, cy = view.oy + p.y * t;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * t * 0.07 : Math.sin(state.clock * 2) * t * 0.02;
  const invuln = level.elapsed < level.invulnUntil;
  if (invuln && Math.floor(state.clock * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  // Lantern glow
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, t * 2.3);
  glow.addColorStop(0, 'rgba(255,236,170,0.50)');
  glow.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = glow; ctx.fillRect(cx - t * 2.4, cy - t * 2.4, t * 4.8, t * 4.8);
  // Shadow + white charting ring so YOU is unmissable
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, cy + t * 0.42, t * 0.34, t * 0.12, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2.4, t * 0.10);
  ctx.beginPath(); ctx.ellipse(cx, cy + t * 0.40, t * 0.44, t * 0.17, 0, 0, 6.29); ctx.stroke();
  const face = p.dirX < -0.2 ? -1 : 1;
  const sway = p.moving ? Math.sin(p.walkPhase) * t * 0.05 : 0;
  // Boots
  ctx.fillStyle = '#263238';
  ctx.fillRect(cx - t * 0.20 + sway, cy + t * 0.28 - bob * 0.4, t * 0.15, t * 0.16);
  ctx.fillRect(cx + t * 0.06 - sway, cy + t * 0.28 - bob * 0.4, t * 0.15, t * 0.16);
  // Yellow raincoat
  ctx.fillStyle = '#ffc61a';
  ctx.beginPath();
  ctx.moveTo(cx - t * 0.30, cy + t * 0.34 - bob);
  ctx.lineTo(cx - t * 0.20, cy - t * 0.16 - bob);
  ctx.lineTo(cx + t * 0.20, cy - t * 0.16 - bob);
  ctx.lineTo(cx + t * 0.30, cy + t * 0.34 - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e09c00';
  ctx.fillRect(cx - t * 0.035, cy - t * 0.16 - bob, t * 0.07, t * 0.50);
  // Chart roll on the back
  ctx.fillStyle = '#fff8e1';
  ctx.save();
  ctx.translate(cx - face * t * 0.26, cy - t * 0.05 - bob);
  ctx.rotate(face * 0.5);
  ctx.fillRect(-t * 0.07, -t * 0.30, t * 0.14, t * 0.60);
  ctx.restore();
  // Head + sou'wester hat
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(cx, cy - t * 0.30 - bob, t * 0.20, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(cx + face * t * 0.08, cy - t * 0.30 - bob, t * 0.035, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ff8f00';
  ctx.beginPath(); ctx.ellipse(cx, cy - t * 0.44 - bob, t * 0.34, t * 0.10, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy - t * 0.46 - bob, t * 0.20, Math.PI, 0); ctx.fill();
  // Lantern in hand
  const lx = cx + face * t * 0.40, ly = cy + t * 0.10 - bob + sway * 0.5;
  ctx.fillStyle = '#37474f'; ctx.fillRect(lx - t * 0.09, ly - t * 0.13, t * 0.18, t * 0.28);
  ctx.fillStyle = '#fff59d'; ctx.fillRect(lx - t * 0.055, ly - t * 0.08, t * 0.11, t * 0.17);
  ctx.globalAlpha = 1;
  labelPill(ctx, cx, cy - t * 1.02, 'YOU', '#ffffff', '#0b2a3a', Math.max(11, t * 0.46));
}

function drawFlareArrow(ctx, state, level, view) {
  if (level.elapsed >= level.flareUntil) return;
  const t = view.tile;
  const px = view.ox + level.player.x * t, py = view.oy + level.player.y * t;
  const ex = view.ox + (level.exit[0] + 0.5) * t, ey = view.oy + (level.exit[1] + 0.5) * t;
  const angle = Math.atan2(ey - py, ex - px);
  const ax = px + Math.cos(angle) * t * 1.5, ay = py + Math.sin(angle) * t * 1.5;
  ctx.save();
  ctx.translate(ax, ay); ctx.rotate(angle);
  ctx.fillStyle = '#ff8a3d';
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(t * 0.55, 0); ctx.lineTo(-t * 0.35, -t * 0.34); ctx.lineTo(-t * 0.12, 0); ctx.lineTo(-t * 0.35, t * 0.34);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  labelPill(ctx, ax, ay - t * 0.75, 'EXIT →', '#ff8a3d', '#2b1200', Math.max(12, t * 0.5));
}

export function drawMazeScene(ctx, state) {
  const level = state.level;
  const view = mazeView(level);
  const { maze } = level;
  ctx.fillStyle = level.def.palette.deep;
  const area = LAYOUT.mazeArea;
  roundedRect(ctx, area.x - 6, area.y - 6, area.w + 12, area.h + 12, 16);
  ctx.fill();
  for (let y = 0; y < maze.height; y++)
    for (let x = 0; x < maze.width; x++)
      if (tileAt(maze, x, y) === 0) drawFloorTile(ctx, level, view, x, y);
  // Click-to-walk path dots
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [x, y] of level.clickPath) {
    ctx.beginPath();
    ctx.arc(view.ox + (x + 0.5) * view.tile, view.oy + (y + 0.5) * view.tile, Math.max(2, view.tile * 0.11), 0, 6.29);
    ctx.fill();
  }
  for (const gem of level.gems) if (!gem.taken) drawGem(ctx, state, view, gem);
  for (const shell of level.flareShells) if (!shell.taken) drawFlareShell(ctx, state, view, shell);
  for (const key of level.keys) if (!key.taken) drawKey(ctx, state, view, key);
  drawExitPortal(ctx, state, level, view);
  for (const gate of level.gates) drawGate(ctx, state, level, view, gate);
  for (let y = 0; y < maze.height; y++)
    for (let x = 0; x < maze.width; x++)
      if (tileAt(maze, x, y) === 1) drawWallTile(ctx, level, view, x, y);
  drawItemLabels(ctx, level, view);
  for (const crab of level.crabs) drawCrab(ctx, state, view, crab);
  drawCartographer(ctx, state, level, view);
  drawFlareArrow(ctx, state, level, view);
  // Particles and floating score text
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(view.ox + p.x * view.tile, view.oy + p.y * view.tile, p.size, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    const fx = view.ox + f.x * view.tile, fy = view.oy + f.y * view.tile;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
  }
  ctx.globalAlpha = 1;
}
