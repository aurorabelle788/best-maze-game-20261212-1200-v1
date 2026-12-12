// render-hud.js — the counted run: TIME, STEPS, gems, keys, hearts, the
// MAP panel that fills as you chart, the rising-tide bar, and every overlay
// screen (title, help, level clear, game over, victory).
import { LAYOUT } from './render-maze.js';
import { LEVELS } from './world.js';

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || 'rgba(6,30,42,0.92)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127,231,196,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function statBox(ctx, x, y, w, label, value, valueColor) {
  panel(ctx, x, y, w, 72, 'rgba(6,30,42,0.94)');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9fd8e8';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText(label, x + w / 2, y + 17);
  ctx.fillStyle = valueColor || '#ffffff';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(value, x + w / 2, y + 48);
}

export function drawTopHud(ctx, state) {
  const level = state.level;
  ctx.fillStyle = '#04141c';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.topBar);
  // Level name block
  panel(ctx, 16, 8, 300, 72, 'rgba(6,30,42,0.94)');
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd740';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText(`LEVEL ${state.levelIndex + 1} / ${LEVELS.length}`, 32, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText(level.def.name, 32, 56);
  const lowTide = level.timeLeft < 30;
  statBox(ctx, 328, 8, 132, '⏱ TIME', formatTime(level.elapsed), '#ffffff');
  statBox(ctx, 468, 8, 118, '👣 STEPS', String(level.steps), '#ffffff');
  statBox(ctx, 594, 8, 128, '◆ GEMS', `${level.gemsGot}/${level.gems.length}`, '#37e6ff');
  statBox(ctx, 730, 8, 104, '🔑 KEYS', String(level.keysHeld), '#ffd740');
  statBox(ctx, 842, 8, 150, '❤ HEARTS', '♥'.repeat(Math.max(0, state.hearts)) + '♡'.repeat(Math.max(0, 3 - state.hearts)), '#ff6b81');
  statBox(ctx, 1000, 8, 118, '✦ FLARE', String(level.flares), '#ffab6b');
  statBox(ctx, 1126, 8, 138, '★ SCORE', String(state.score), '#ffe082');
  if (lowTide && state.screen === 'playing') {
    ctx.fillStyle = Math.floor(state.clock * 3) % 2 ? '#ff5252' : '#ffd740';
    ctx.font = '900 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌊 TIDE RISING!', 394, 96 - 8);
  }
}

function drawMinimap(ctx, state, x, y, w, h) {
  const level = state.level;
  const { maze } = level;
  const tile = Math.min(w / maze.width, h / maze.height);
  const ox = x + (w - tile * maze.width) / 2;
  const oy = y + (h - tile * maze.height) / 2;
  ctx.fillStyle = '#03101a';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  let exploredCount = 0, floorCount = 0;
  for (let ty = 0; ty < maze.height; ty++) {
    for (let tx = 0; tx < maze.width; tx++) {
      const isWall = maze.tiles[ty * maze.width + tx] === 1;
      const seen = level.explored[ty * maze.width + tx] > 0;
      if (!isWall) floorCount++;
      if (seen && !isWall) exploredCount++;
      if (!seen) continue;
      ctx.fillStyle = isWall ? level.def.palette.wallTop : '#e8f6ee';
      if (!isWall && level.explored[ty * maze.width + tx] === 2) ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + tx * tile, oy + ty * tile, tile + 0.5, tile + 0.5);
    }
  }
  const dot = (tx, ty, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ox + (tx + 0.5) * tile, oy + (ty + 0.5) * tile, r, 0, 6.29); ctx.fill();
  };
  for (const gem of level.gems) if (!gem.taken && level.explored[gem.y * maze.width + gem.x] > 0) dot(gem.x, gem.y, '#00b8d4', tile * 0.42);
  for (const key of level.keys) if (!key.taken && (level.explored[key.y * maze.width + key.x] > 0 || level.elapsed < level.flareUntil)) dot(key.x, key.y, '#ffb300', tile * 0.55);
  for (const gate of level.gates) if (!gate.open) dot(gate.x, gate.y, '#8a6420', tile * 0.5);
  // EXIT is always charted in gold — the way out is worth finding.
  const ex = ox + (level.exit[0] + 0.5) * tile, ey = oy + (level.exit[1] + 0.5) * tile;
  ctx.fillStyle = '#ffd740';
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(6, tile * 0.85), 0, 6.29); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3a2400';
  ctx.font = '900 11px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★', ex, ey + 0.5);
  // Player marker
  const px = ox + level.player.x * tile, py = oy + level.player.y * tile;
  ctx.fillStyle = '#ff1744';
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(px, py, Math.max(5, tile * 0.7), 0, 6.29); ctx.fill(); ctx.stroke();
  return floorCount ? Math.round((exploredCount / floorCount) * 100) : 0;
}

export function drawSidePanel(ctx, state) {
  const level = state.level;
  const p = LAYOUT.sidePanel;
  panel(ctx, p.x, p.y, p.w, p.h, 'rgba(5,26,38,0.96)');
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('🗺 MAP', p.x + 20, p.y + 34);
  ctx.fillStyle = '#9fd8e8';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('fills as you chart', p.x + 140, p.y + 36);
  const charted = drawMinimap(ctx, state, p.x + 16, p.y + 58, p.w - 32, 230);
  ctx.fillStyle = '#7fe7c4';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillText(`CHARTED ${charted}%`, p.x + 20, p.y + 314);
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffd740'; ctx.fillText('★ EXIT', p.x + 190, p.y + 314);
  ctx.fillStyle = '#ff6b81'; ctx.fillText('● YOU', p.x + 262, p.y + 314);
  // Tide bar
  const tideFrac = Math.max(0, Math.min(1, level.timeLeft / level.def.tide));
  ctx.fillStyle = '#9fd8e8';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText(`🌊 TIDE  ${formatTime(level.timeLeft)} left`, p.x + 20, p.y + 350);
  ctx.fillStyle = '#0a2e3d';
  ctx.beginPath(); ctx.roundRect(p.x + 20, p.y + 364, p.w - 40, 22, 11); ctx.fill();
  ctx.fillStyle = level.timeLeft < 30 ? '#ff5252' : '#29b6f6';
  if (tideFrac > 0) { ctx.beginPath(); ctx.roundRect(p.x + 20, p.y + 364, (p.w - 40) * tideFrac, 22, 11); ctx.fill(); }
  // Stamina (dash)
  ctx.fillStyle = '#9fd8e8';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText('⚡ DASH', p.x + 20, p.y + 412);
  ctx.fillStyle = '#0a2e3d';
  ctx.beginPath(); ctx.roundRect(p.x + 110, p.y + 402, p.w - 130, 16, 8); ctx.fill();
  ctx.fillStyle = '#ffd740';
  if (level.stamina > 0) { ctx.beginPath(); ctx.roundRect(p.x + 110, p.y + 402, (p.w - 130) * level.stamina, 16, 8); ctx.fill(); }
  // Controls card
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText('HOW TO PLAY', p.x + 20, p.y + 446);
  ctx.font = '700 16.5px system-ui, sans-serif';
  ctx.fillStyle = '#cfeef7';
  const lines = [
    'WASD / Arrows — walk',
    'Click a corridor — pathfind there',
    'Shift / Space — dash   F — flare',
    'Find KEY → open GATE → EXIT ★',
    'Crabs cost a heart. Beat the tide!',
    'P pause · R restart · M mute · H help',
  ];
  lines.forEach((line, i) => ctx.fillText(line, p.x + 20, p.y + 472 + i * 22));
}

export function drawMessage(ctx, state) {
  const msg = state.level.message;
  if (!msg || state.clock > msg.until) return;
  ctx.font = '900 30px system-ui, sans-serif';
  const w = ctx.measureText(msg.text).width + 56;
  const x = 464 - w / 2, y = 636;
  panel(ctx, x, y, w, 52, 'rgba(4,20,28,0.94)');
  ctx.fillStyle = '#ffe082';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(msg.text, 464, y + 27);
}

function overlayPanel(ctx, w, h) {
  ctx.fillStyle = 'rgba(2,12,20,0.62)';
  ctx.fillRect(0, LAYOUT.topBar, LAYOUT.width, LAYOUT.height - LAYOUT.topBar);
  const x = (LAYOUT.width - w) / 2, y = LAYOUT.topBar + (LAYOUT.height - LAYOUT.topBar - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(5,32,46,0.97)');
  return { x, y, cx: LAYOUT.width / 2 };
}

function centerText(ctx, text, cx, y, font, color) {
  ctx.font = font; ctx.fillStyle = color;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y);
}

export function drawTitleScreen(ctx, state) {
  const { cx, y } = overlayPanel(ctx, 860, 520);
  centerText(ctx, '🌊 TIDEGLASS 🌊', cx, y + 62, '900 64px system-ui, sans-serif', '#7fe7c4');
  centerText(ctx, 'C A R T O G R A P H E R', cx, y + 122, '900 44px system-ui, sans-serif', '#ffd740');
  centerText(ctx, 'Chart five flooded glasshouse mazes before the tide takes them.', cx, y + 172, '700 23px system-ui, sans-serif', '#e8f6ee');
  const lines = [
    '🗺  Your MAP fills in as you walk — chalk marks your trail',
    '🔑  Brass GATES block the true route: detour for their KEY',
    '◆  Tideglass gems reward the wrong turns   ✦ F flare reveals the way',
    '🦀  Patrol crabs cost a heart and 5 seconds of tide',
    'WASD / Arrows walk · Click = pathfind · Shift = dash',
  ];
  lines.forEach((line, i) => centerText(ctx, line, cx, y + 228 + i * 40, '700 24px system-ui, sans-serif', '#cfeef7'));
  const blink = Math.floor(state.clock * 2) % 2 === 0;
  centerText(ctx, blink ? '▶  PRESS ENTER OR CLICK TO START  ◀' : 'PRESS ENTER OR CLICK TO START', cx, y + 468, '900 32px system-ui, sans-serif', '#ffffff');
}

export function drawHelpOverlay(ctx, state) {
  const { cx, y } = overlayPanel(ctx, 760, 470);
  centerText(ctx, 'HOW TO PLAY', cx, y + 52, '900 42px system-ui, sans-serif', '#7fe7c4');
  const lines = [
    'Walk with WASD or the arrow keys. Click any corridor',
    'and the cartographer pathfinds there along the chalk route.',
    'Hold Shift / Space to dash — watch the ⚡ DASH meter.',
    'Press F to fire a flare: it charts the map around you',
    'and points an arrow at the EXIT for a few seconds.',
    'Gates need keys. Gems are score. Crabs hurt.',
    'Reach the golden EXIT before the 🌊 TIDE timer empties.',
    'P / Esc pause · R restart level · M mute · H close help',
  ];
  lines.forEach((line, i) => centerText(ctx, line, cx, y + 118 + i * 38, '700 23px system-ui, sans-serif', '#e8f6ee'));
}

export function drawLevelClear(ctx, state) {
  const c = state.lastClear;
  const { cx, y } = overlayPanel(ctx, 720, 470);
  centerText(ctx, '★ LEVEL CHARTED! ★', cx, y + 60, '900 52px system-ui, sans-serif', '#ffd740');
  centerText(ctx, c.name, cx, y + 116, '800 28px system-ui, sans-serif', '#7fe7c4');
  const rows = [
    ['⏱ TIME', formatTime(c.time)], ['👣 STEPS', String(c.steps)],
    ['◆ GEMS', `${c.gems}  (+${c.gems * 100})`], ['🌊 TIDE BONUS', `+${c.tideBonus}`],
    ['★ SCORE', String(state.score)],
  ];
  rows.forEach(([label, value], i) => {
    ctx.font = '800 26px system-ui, sans-serif'; ctx.fillStyle = '#9fd8e8';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, cx - 220, y + 176 + i * 44);
    ctx.font = '900 30px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(value, cx + 220, y + 176 + i * 44);
  });
  centerText(ctx, 'PRESS ENTER FOR THE NEXT GLASSHOUSE ▶', cx, y + 424, '900 27px system-ui, sans-serif', '#ffffff');
}

export function drawGameOver(ctx, state) {
  const { cx, y } = overlayPanel(ctx, 720, 430);
  centerText(ctx, '🌊 THE TIDE WINS 🌊', cx, y + 66, '900 54px system-ui, sans-serif', '#ff6b81');
  centerText(ctx, state.gameOverReason || 'The glasshouse floods.', cx, y + 130, '700 26px system-ui, sans-serif', '#e8f6ee');
  centerText(ctx, `Reached level ${state.levelIndex + 1} of ${LEVELS.length} · ★ SCORE ${state.score}`, cx, y + 196, '800 28px system-ui, sans-serif', '#ffd740');
  centerText(ctx, `👣 ${state.totalSteps} steps · ◆ ${state.totalGems} gems · ⏱ ${formatTime(state.totalTime)}`, cx, y + 244, '700 25px system-ui, sans-serif', '#cfeef7');
  centerText(ctx, 'PRESS ENTER OR R TO TRY AGAIN', cx, y + 340, '900 30px system-ui, sans-serif', '#ffffff');
}

export function drawVictory(ctx, state) {
  const { cx, y } = overlayPanel(ctx, 820, 520);
  centerText(ctx, '🏆 ALL FIVE CHARTED! 🏆', cx, y + 62, '900 56px system-ui, sans-serif', '#ffd740');
  centerText(ctx, 'Every flooded glasshouse is on your map. The tide bows to you.', cx, y + 122, '700 24px system-ui, sans-serif', '#e8f6ee');
  const rows = [
    ['★ FINAL SCORE', String(state.score)],
    ['⏱ TOTAL TIME', formatTime(state.totalTime)],
    ['👣 TOTAL STEPS', String(state.totalSteps)],
    ['◆ GEMS COLLECTED', String(state.totalGems)],
    ['❤ HEARTS LEFT', '♥'.repeat(Math.max(0, state.hearts))],
  ];
  rows.forEach(([label, value], i) => {
    ctx.font = '800 26px system-ui, sans-serif'; ctx.fillStyle = '#9fd8e8';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, cx - 250, y + 186 + i * 46);
    ctx.font = '900 32px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(value, cx + 250, y + 186 + i * 46);
  });
  centerText(ctx, 'PRESS ENTER TO CHART THEM AGAIN', cx, y + 462, '900 29px system-ui, sans-serif', '#ffffff');
}

export function drawPaused(ctx, state) {
  const { cx, y } = overlayPanel(ctx, 520, 260);
  centerText(ctx, '⏸ PAUSED', cx, y + 78, '900 54px system-ui, sans-serif', '#ffffff');
  centerText(ctx, 'P / Esc to resume · R restart · H help', cx, y + 160, '700 24px system-ui, sans-serif', '#cfeef7');
}
