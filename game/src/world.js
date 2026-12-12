// world.js — the five flooded glasshouses and how each level is stocked:
// exit at the farthest room, brass gates across the true route, their keys
// hidden down side branches, tideglass gems, flare shells and patrol crabs.
import { generateMazeTiles, bfsDistances, findTilePath, shuffleWith, tileAt } from './maze-generator.js';

export const LEVELS = [
  { name: 'The Fern Nave', cells: [13, 9], braid: 0.10, gates: 1, gems: 6, crabs: 1, tide: 150,
    palette: { deep: '#06222b', wall: '#14635e', wallTop: '#2fa08f', wallDark: '#0a3d3a', floorA: '#175263', floorB: '#1b5d6e', accent: '#7fe7c4', water: '#1b7f8c' } },
  { name: 'Coral Cloister', cells: [15, 10], braid: 0.12, gates: 1, gems: 8, crabs: 2, tide: 165,
    palette: { deep: '#2b1020', wall: '#8c3a54', wallTop: '#d96a7e', wallDark: '#571f33', floorA: '#5c2a40', floorB: '#6b3349', accent: '#ffb3a0', water: '#7c3a63' } },
  { name: 'The Amber Orangery', cells: [17, 11], braid: 0.13, gates: 2, gems: 10, crabs: 2, tide: 185,
    palette: { deep: '#2b1c06', wall: '#8a5a17', wallTop: '#d99a35', wallDark: '#573a0d', floorA: '#5c451c', floorB: '#6b5222', accent: '#ffd97a', water: '#8c6a1b' } },
  { name: 'Violet Baptistry', cells: [19, 12], braid: 0.14, gates: 2, gems: 12, crabs: 3, tide: 205,
    palette: { deep: '#170b33', wall: '#4b348c', wallTop: '#7a5fd0', wallDark: '#2c1e57', floorA: '#38246b', floorB: '#422c7d', accent: '#c4a8ff', water: '#4a3a8c' } },
  { name: 'The Drowned Dome', cells: [21, 13], braid: 0.15, gates: 3, gems: 14, crabs: 4, tide: 230,
    palette: { deep: '#03182e', wall: '#17507e', wallTop: '#2f83c4', wallDark: '#0c3355', floorA: '#14456e', floorB: '#18537f', accent: '#8fd6ff', water: '#1b5f9c' } },
];

export function createRunState(seedBase) {
  return {
    screen: 'title',           // title | playing | paused | help | levelclear | gameover | victory
    seedBase,
    levelIndex: 0,
    level: null,
    score: 0,
    hearts: 3,
    totalSteps: 0,
    totalGems: 0,
    totalTime: 0,
    bestTimes: loadBestTimes(),
    muted: false,
    clock: 0,                  // seconds since page load, for animation
    shake: 0,
    particles: [],
    floaters: [],              // floating score text
    lastClear: null,           // stats of the level just cleared
  };
}

function loadBestTimes() {
  try { return JSON.parse(localStorage.getItem('tideglass-best') || '{}'); } catch { return {}; }
}
export function saveBestTime(state, levelIndex, seconds) {
  const key = String(levelIndex);
  if (!state.bestTimes[key] || seconds < state.bestTimes[key]) {
    state.bestTimes[key] = Math.round(seconds * 10) / 10;
    try { localStorage.setItem('tideglass-best', JSON.stringify(state.bestTimes)); } catch { /* private mode */ }
  }
}

function roomTiles(maze) {
  const rooms = [];
  for (let y = 1; y < maze.height; y += 2)
    for (let x = 1; x < maze.width; x += 2) rooms.push([x, y]);
  return rooms;
}

function floorNeighbours(maze, x, y) {
  let n = 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
    if (tileAt(maze, x + dx, y + dy) === 0) n++;
  return n;
}

// Build one level: maze, exit, gates+keys, gems, flare shells, crabs.
export function buildLevel(levelIndex, seedBase) {
  const def = LEVELS[levelIndex];
  const start = [1, 1];

  // One construction attempt. Gates must stand on bridge tiles of the true
  // route (blocking one disconnects the exit, so no braided loop bypasses
  // it) and every key must wait in a side branch reachable with all gates
  // shut. Attempts that cannot promise both are rejected and re-rolled with
  // a fresh seed and slightly less braiding.
  function attemptBuild(attempt) {
    const seed = seedBase + levelIndex * 7919 + attempt * 104729;
    const maze = generateMazeTiles(def.cells[0], def.cells[1], seed, def.braid * Math.pow(0.72, attempt));
    const random = maze.random;
    const distFromStart = bfsDistances(maze, start[0], start[1], null);
    // Exit: the room farthest from the start along the corridors.
    let exit = start, best = -1;
    for (const [x, y] of roomTiles(maze)) {
      const d = distFromStart[y * maze.width + x];
      if (d > best) { best = d; exit = [x, y]; }
    }
    const solution = findTilePath(maze, start[0], start[1], exit[0], exit[1], null) || [start, exit];
    const bridgeTiles = [];
    for (let i = 8; i < solution.length - 4; i++) {
      const [bx, by] = solution[i];
      const cut = bfsDistances(maze, start[0], start[1], (x, y) => x === bx && y === by);
      if (cut[exit[1] * maze.width + exit[0]] === -1) bridgeTiles.push(i);
    }
    if (bridgeTiles.length < def.gates) return null;
    const gates = [];
    for (let i = 0; i < def.gates; i++) {
      const want = Math.floor(solution.length * (i + 1) / (def.gates + 1));
      const spaced = bridgeTiles.filter((idx) =>
        gates.every((g) => Math.abs(g.x - solution[idx][0]) + Math.abs(g.y - solution[idx][1]) >= 6));
      if (!spaced.length) return null;
      const pick = spaced.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a));
      const [gx, gy] = solution[pick];
      gates.push({ x: gx, y: gy, open: false, openAnim: 0 });
    }
    const gateBlocked = (x, y) => gates.some((g) => g.x === x && g.y === y);
    const reachableNoGates = bfsDistances(maze, start[0], start[1], gateBlocked);
    const used = new Set([start.join(','), exit.join(','), ...gates.map((g) => g.x + ',' + g.y)]);
    const sideRooms = roomTiles(maze).filter(([x, y]) =>
      !used.has(x + ',' + y) && reachableNoGates[y * maze.width + x] > 6);
    if (sideRooms.length < gates.length) return null;
    const deadEnds = shuffleWith(random, sideRooms.filter(([x, y]) => floorNeighbours(maze, x, y) === 1));
    const otherRooms = shuffleWith(random, sideRooms.filter(([x, y]) => floorNeighbours(maze, x, y) > 1));
    const keySpots = [...deadEnds, ...otherRooms];
    const keys = keySpots.slice(0, gates.length).map(([kx, ky]) => {
      used.add(kx + ',' + ky);
      return { x: kx, y: ky, taken: false };
    });
    return { maze, random, distFromStart, exit, solution, gates, keys, used };
  }

  let built = null;
  for (let attempt = 0; attempt < 60 && !built; attempt++) built = attemptBuild(attempt);
  if (!built) built = attemptBuild(999) || attemptBuild(1000);
  const { maze, random, distFromStart, exit, solution, gates, keys, used } = built;

  // Gems favour dead ends and far rooms: the wrong turns pay, if you survive.
  const gemCandidates = shuffleWith(random, roomTiles(maze).filter(([x, y]) =>
    !used.has(x + ',' + y) && distFromStart[y * maze.width + x] > 4));
  gemCandidates.sort((a, b) => floorNeighbours(maze, a[0], a[1]) - floorNeighbours(maze, b[0], b[1]));
  const gems = gemCandidates.slice(0, def.gems).map(([x, y]) => { used.add(x + ',' + y); return { x, y, taken: false }; });

  const flareSpots = shuffleWith(random, roomTiles(maze).filter(([x, y]) => !used.has(x + ',' + y)));
  const flareShells = flareSpots.slice(0, 2).map(([x, y]) => { used.add(x + ',' + y); return { x, y, taken: false }; });

  // Crabs patrol from far rooms; they wander the corridors on their own.
  const crabSpots = shuffleWith(random, roomTiles(maze).filter(([x, y]) =>
    distFromStart[y * maze.width + x] > solution.length * 0.45 && !used.has(x + ',' + y)));
  const crabs = crabSpots.slice(0, def.crabs).map(([x, y], i) => ({
    x: x + 0.5, y: y + 0.5, homeX: x, homeY: y, path: [], wait: i * 0.7,
    speed: 1.55 + levelIndex * 0.16, phase: random() * 6.28, dirX: 1, dirY: 0,
  }));

  return {
    def, maze, start, exit, solutionLength: solution.length,
    gates, keys, gems, flareShells, crabs,
    explored: new Uint8Array(maze.width * maze.height),
    player: { x: start[0] + 0.5, y: start[1] + 0.5, dirX: 1, dirY: 0, walkPhase: 0, moving: false, tileX: start[0], tileY: start[1] },
    elapsed: 0, timeLeft: def.tide, steps: 0,
    gemsGot: 0, keysHeld: 0, flares: 3, stamina: 1,
    flareUntil: -1, invulnUntil: -1, clickPath: [], message: null,
    finished: false,
  };
}

export function gateAt(level, x, y) {
  return level.gates.find((g) => g.x === x && g.y === y && !g.open) || null;
}

// Tiles the player cannot walk through right now (walls handled by maze).
export function isBlockedForPlayer(level, x, y) {
  return gateAt(level, x, y) !== null;
}
