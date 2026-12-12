// maze-generator.js — seeded randomness, maze carving, and BFS pathfinding.
// A maze is a tile grid: odd coordinates are rooms, carved passages join them,
// everything else is wall. Gates later sit on passage tiles and block them.

export function makeSeededRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function nextRandom() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

export function shuffleWith(random, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Carve a perfect maze over cellsWide x cellsHigh rooms, then knock out a
// few extra walls ("braiding") so the maze has loops worth choosing between.
export function generateMazeTiles(cellsWide, cellsHigh, seed, braidChance) {
  const random = makeSeededRandom(seed);
  const width = cellsWide * 2 + 1;
  const height = cellsHigh * 2 + 1;
  const tiles = new Uint8Array(width * height).fill(1); // 1 = wall, 0 = floor
  const visited = new Uint8Array(cellsWide * cellsHigh);
  const stack = [[0, 0]];
  visited[0] = 1;
  tiles[1 * width + 1] = 0;
  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const neighbours = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx >= 0 && ny >= 0 && nx < cellsWide && ny < cellsHigh && !visited[ny * cellsWide + nx]) {
        neighbours.push([nx, ny, dx, dy]);
      }
    }
    if (neighbours.length === 0) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = neighbours[Math.floor(random() * neighbours.length)];
    tiles[(cy * 2 + 1 + dy) * width + (cx * 2 + 1 + dx)] = 0; // passage between rooms
    tiles[(ny * 2 + 1) * width + (nx * 2 + 1)] = 0;           // the room itself
    visited[ny * cellsWide + nx] = 1;
    stack.push([nx, ny]);
  }
  // Braid: open some dead-end walls to create loops (route choices).
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (tiles[y * width + x] !== 1) continue;
      const horizontal = tiles[y * width + x - 1] === 0 && tiles[y * width + x + 1] === 0;
      const vertical = tiles[(y - 1) * width + x] === 0 && tiles[(y + 1) * width + x] === 0;
      if ((horizontal || vertical) && random() < braidChance) tiles[y * width + x] = 0;
    }
  }
  return { tiles, width, height, cellsWide, cellsHigh, random };
}

export function tileAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.width || y >= maze.height) return 1;
  return maze.tiles[y * maze.width + x];
}

// Breadth-first distances over floor tiles. blocked(x,y) may veto a tile
// (locked gates). Returns an Int32Array of distances, -1 for unreachable.
export function bfsDistances(maze, startX, startY, blocked) {
  const dist = new Int32Array(maze.width * maze.height).fill(-1);
  const queue = [startY * maze.width + startX];
  dist[startY * maze.width + startX] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % maze.width, cy = (cur / maze.width) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= maze.width || ny >= maze.height) continue;
      const idx = ny * maze.width + nx;
      if (dist[idx] !== -1 || maze.tiles[idx] === 1) continue;
      if (blocked && blocked(nx, ny)) continue;
      dist[idx] = dist[cur] + 1;
      queue.push(idx);
    }
  }
  return dist;
}

// Shortest tile path from start to goal (inclusive), or null if none.
export function findTilePath(maze, startX, startY, goalX, goalY, blocked) {
  const dist = bfsDistances(maze, goalX, goalY, blocked);
  if (dist[startY * maze.width + startX] < 0) return null;
  const path = [];
  let x = startX, y = startY;
  path.push([x, y]);
  while (x !== goalX || y !== goalY) {
    const here = dist[y * maze.width + x];
    let stepped = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= maze.width || ny >= maze.height) continue;
      if (dist[ny * maze.width + nx] === here - 1) { x = nx; y = ny; stepped = true; break; }
    }
    if (!stepped) return null;
    path.push([x, y]);
  }
  return path;
}

// Deterministic 0..1 hash of a tile coordinate, for floor/wall variation.
export function tileHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + (salt | 0) * 974634211) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}
