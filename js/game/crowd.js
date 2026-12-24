import { pointInRect, segmentIntersectsRect } from '../core/geometry.js';

const CELL = 48;
const NEIGHBOURS = 24;
const MAX_CANDIDATES = 96;
const RAMP_SLACK = 3; // how far walkers may brush into an escalator's 4-unit padding (never onto the stairs)
const OFFSETS = Array.from({ length: 9 }, (_, i) => [i % 3 - 1, Math.floor(i / 3) - 1]).sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2);
// Integer cell ids (no per-lookup string building); the bias keeps off-picture cells distinct.
const BIAS = 1024, SPAN = 4096;
const cellId = (cx, cy) => (cx + BIAS) * SPAN + cy + BIAS;
const cellAt = (x, y) => cellId(Math.floor(x / CELL), Math.floor(y / CELL));
const OFFSET_IDS = OFFSETS.map(([dx, dy]) => dx * SPAN + dy);
const FIXED_ANGLES = [.9, -.9, 1.35, -1.35, 1.8, -1.8, 2.3, -2.3, Math.PI];
const radius = a => Math.max(4.5, Math.min(7, a.look.height * .15));

/** Bounded local steering. It never pushes another walker or leaves a walkable corridor. */
export function createCrowd(world) {
  const cells = new Map(), membership = new Map();
  const stats = { queries: 0, candidates: 0, maxNeighbours: 0, stopped: 0 };
  const obstacles = new Map();
  // Reused per query: steering runs hundreds of times per step, so avoid garbage.
  const foundB = new Array(MAX_CANDIDATES), foundD = new Float64Array(MAX_CANDIDATES), order = [];
  const neighbours = [];
  const angles = new Float64Array(3 + FIXED_ANGLES.length);
  angles.set(FIXED_ANGLES, 3);
  const result = { x: 0, y: 0 };
  for (const b of world.blockers) {
    for (let y = Math.floor(b.y / CELL); y <= Math.floor((b.y + b.h) / CELL); y++) {
      for (let x = Math.floor(b.x / CELL); x <= Math.floor((b.x + b.w) / CELL); x++) {
        const k = cellId(x, y);
        if (!obstacles.has(k)) obstacles.set(k, []);
        obstacles.get(k).push(b);
      }
    }
  }
  function put(a) {
    const next = cellAt(a.x, a.y), old = membership.get(a);
    if (next === old) return;
    cells.get(old)?.delete(a);
    let cell = cells.get(next);
    if (!cell) cells.set(next, (cell = new Set()));
    cell.add(a); membership.set(a, next);
  }
  /** Up to 24 nearest same-level walkers. The returned array is reused by the next query. */
  function nearby(a) {
    const base = cellAt(a.x, a.y), az = a.z ?? 0;
    let count = 0;
    search: for (const offset of OFFSET_IDS) {
      const cell = cells.get(base + offset);
      if (!cell) continue;
      for (const b of cell) {
        if (b === a || b.hidden || Math.abs((b.z ?? 0) - az) > 9) continue;
        const d = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
        if (d < 80 ** 2) { foundB[count] = b; foundD[count] = d; count++; }
        if (count === MAX_CANDIDATES) break search;
      }
    }
    // Callers only test "any conflict" / "max bend", so order matters only when trimming.
    if (count > NEIGHBOURS) {
      order.length = count;
      for (let i = 0; i < count; i++) order[i] = i;
      order.sort((i, j) => foundD[i] - foundD[j] || foundB[i].id - foundB[j].id);
      for (let i = 0; i < NEIGHBOURS; i++) neighbours[i] = foundB[order[i]];
      neighbours.length = NEIGHBOURS;
    } else {
      for (let i = 0; i < count; i++) neighbours[i] = foundB[i];
      neighbours.length = count;
    }
    foundB.fill(undefined, 0, count);
    stats.queries++; stats.candidates += count;
    stats.maxNeighbours = Math.max(stats.maxNeighbours, neighbours.length);
    return neighbours;
  }
  function clear(a, x, y, constrained, za) {
    if (x < 8 || y < 8 || x > world.width - 8 || y > world.height - 8) return false;
    if (constrained) return true; // Exact graph edges/queue slots own their narrow corridor.
    if (Math.abs(world.zAt(x, y) - za) > 3) return false;
    const blocks = obstacles.get(cellAt(x, y));
    if (!blocks) return true;
    for (const b of blocks) {
      if (!pointInRect(a.x, a.y, b, 1)) {
        if (segmentIntersectsRect(a.x, a.y, x, y, b)) return false;
      } else if (b.ramp && depth(x, y, b) > Math.max(RAMP_SLACK, depth(a.x, a.y, b))) {
        // A moving stairway is only for its riders (who move constrained): walkers may brush its
        // padded edge to sidestep a crush, and step off, but never onto the stairs themselves.
        return false;
      }
    }
    return true;
  }
  /** How far (x, y) lies inside rect b (negative outside). */
  function depth(x, y, b) {
    return Math.min(x - b.x, b.x + b.w - x, y - b.y, b.y + b.h - y);
  }
  function safe(a, x, y, neighbours) {
    const vx = x - a.x, vy = y - a.y, length2 = vx * vx + vy * vy;
    for (const b of neighbours) {
      // In a line you wait for whoever is ahead of you, never for those behind.
      if (a.queue && b.queue === a.queue && b.queueRank > a.queueRank) continue;
      const gap = radius(a) + radius(b);
      const bx = b.x - a.x, by = b.y - a.y, old = bx * bx + by * by;
      const t = length2 ? Math.max(0, Math.min(1, (bx * vx + by * vy) / length2)) : 0;
      const distance2 = (bx - vx * t) ** 2 + (by - vy * t) ** 2;
      if (distance2 < gap * gap - .01) {
        const end = (b.x - x) ** 2 + (b.y - y) ** 2;
        if (old >= gap * gap - .01 || end <= old + .001) return false;
      }
    }
    return true;
  }
  return {
    stats,
    canPlace(a, x, y) {
      const position = { ...a, x, y, z: world.zAt(x, y) };
      return nearby(position).every(b => b.id === a.id || Math.hypot(b.x - x, b.y - y) >= radius(a) + radius(b) + 1);
    },
    rebuild() {
      for (const cell of cells.values()) cell.clear();
      membership.clear();
      for (const a of world.agents) if (!a.hidden) put(a);
    },
    /** Returns the new position. The returned object is reused by the next call. */
    move(a, tx, ty, distance, dt, constrained = false) {
      if (a.detour && !constrained) {
        if (world.time > a.detour.until || Math.hypot(a.detour.x - a.x, a.detour.y - a.y) < 3) a.detour = null;
        else { tx = a.detour.x; ty = a.detour.y; }
      }
      const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
      result.x = a.x; result.y = a.y;
      if (!d) return result;
      const ux = dx / d, uy = dy / d, step = Math.min(d, distance);
      const neighbours = nearby(a);
      let bend = 0;
      if (!constrained) {
        for (const b of neighbours) {
          const rx = b.x - a.x, ry = b.y - a.y;
          const ahead = rx * ux + ry * uy, side = -rx * uy + ry * ux;
          const gap = radius(a) + radius(b) + 3;
          if (ahead > 0 && ahead < 48 && Math.abs(side) < gap) {
            // Both head-on walkers keep to their own right; a stable bias avoids shivering.
            bend = Math.max(bend, (1 - ahead / 55) * 1.15);
          }
        }
      }
      a.steer = (a.steer ?? 0) + (bend - (a.steer ?? 0)) * Math.min(1, dt * 7);
      let count = 1;
      if (constrained) angles[0] = 0;
      else {
        angles[0] = a.steer; angles[1] = a.steer + .4; angles[2] = a.steer - .4;
        count = angles.length;
      }
      const za = constrained ? 0 : world.zAt(a.x, a.y);
      let found = false, bestScore = -Infinity, bestX = 0, bestY = 0, bestAngle = 0, bestVx = 0, bestVy = 0;
      for (let i = 0; i < count; i++) {
        const angle = angles[i];
        const c = Math.cos(angle), s = Math.sin(angle);
        const vx = ux * c - uy * s, vy = uy * c + ux * s;
        const x = a.x + vx * step, y = a.y + vy * step;
        if (!clear(a, x, y, constrained, za) || !safe(a, x, y, neighbours)) continue;
        const score = c - Math.abs(angle - a.steer) * .35;
        if (score > bestScore) { bestScore = score; found = true; bestX = x; bestY = y; bestAngle = angle; bestVx = vx; bestVy = vy; }
        if (score >= .999) break;
      }
      if (!found) { stats.stopped++; a.vx = 0; a.vy = 0; return result; }
      if (!a.detour && Math.abs(bestAngle) > 1.6) {
        a.detour = { x: a.x + bestVx * 25, y: a.y + bestVy * 25, until: world.time + 1 };
      }
      a.vx = (bestX - a.x) / dt; a.vy = (bestY - a.y) / dt;
      a.x = bestX; a.y = bestY; put(a);
      result.x = bestX; result.y = bestY;
      return result;
    },
  };
}
