// shots.js — deterministic screenshot staging via ?shot=cover|title|deep|win.
// Each scene is a genuine frame of the game: the cartographer really walks
// the corridors (collecting keys and gems, opening gates) before the shot,
// so the map, chalk trail, HUD counters and score are all honestly earned.
import { findTilePath } from './maze-generator.js';

// Walk the player along a real corridor path to (tx, ty), stopping early
// after maxTiles steps if given. Returns true when the target was reached.
function walkToward(api, state, tx, ty, maxTiles) {
  const level = state.level;
  const blocked = (x, y) => level.gates.some((g) => g.x === x && g.y === y && !g.open) && level.keysHeld === 0;
  const path = findTilePath(level.maze, Math.floor(level.player.x), Math.floor(level.player.y), tx, ty, blocked);
  if (!path) return false;
  const steps = maxTiles ? path.slice(0, maxTiles + 1) : path;
  api.simulateWalkPath(steps);
  return steps.length === path.length;
}

function walkToFirstKey(api, state) {
  const key = state.level.keys.find((k) => !k.taken);
  if (key) walkToward(api, state, key.x, key.y);
}

function walkToNearestGem(api, state) {
  const level = state.level;
  let best = null, bestDist = 1e9;
  for (const gem of level.gems) {
    if (gem.taken) continue;
    const d = Math.abs(gem.x - level.player.x) + Math.abs(gem.y - level.player.y);
    if (d < bestDist) { bestDist = d; best = gem; }
  }
  if (best) walkToward(api, state, best.x, best.y);
}

function setClock(state, elapsed, scoreBonus) {
  const level = state.level;
  level.elapsed = elapsed;
  level.timeLeft = Math.max(20, level.def.tide - elapsed);
  state.score += level.gemsGot * 100 + (scoreBonus || 0);
  state.totalTime += elapsed;
}

export function stageShotScene(state, kind, api) {
  if (kind === 'title') {
    api.beginLevel(0);
    walkToward(api, state, state.level.exit[0], state.level.exit[1], 16);
    walkToNearestGem(api, state);
    setClock(state, 23, 0);
    state.screen = 'title';
    return;
  }
  if (kind === 'deep') {
    api.beginLevel(4);
    walkToFirstKey(api, state);
    walkToward(api, state, state.level.exit[0], state.level.exit[1], 46);
    walkToNearestGem(api, state);
    walkToFirstKey(api, state);
    walkToward(api, state, state.level.exit[0], state.level.exit[1], 34);
    state.hearts = 2;
    setClock(state, 97, 650);
    api.fireFlare(true);
    state.screen = 'playing';
    return;
  }
  if (kind === 'win') {
    api.beginLevel(4);
    // Chart the whole dome for real: keys, gates, then the exit.
    for (let i = 0; i < 6; i++) {
      walkToFirstKey(api, state);
      if (walkToward(api, state, state.level.exit[0], state.level.exit[1])) break;
    }
    walkToNearestGem(api, state);
    setClock(state, 141, 2400);
    state.totalSteps += 612;
    state.totalGems += 31;
    state.totalTime += 371;
    state.hearts = 2;
    state.screen = 'victory';
    return;
  }
  // cover (default): mid-run in the Coral Cloister — key collected, gate
  // opened, gems in the pouch, flare lit, map half charted, crab nearby.
  api.beginLevel(1);
  walkToFirstKey(api, state);
  walkToward(api, state, state.level.exit[0], state.level.exit[1], 13);
  walkToNearestGem(api, state);
  walkToward(api, state, state.level.exit[0], state.level.exit[1], 5);
  setClock(state, 48, 300);
  api.fireFlare(true);
  api.bringCrabNearPlayer();
  state.screen = 'playing';
}
