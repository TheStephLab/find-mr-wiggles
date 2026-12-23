export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function pointInRect(px, py, r, pad = 0) {
  return px >= r.x - pad && px <= r.x + r.w + pad && py >= r.y - pad && py <= r.y + r.h + pad;
}

export function inflate(r, by) {
  return { x: r.x - by, y: r.y - by, w: r.w + by * 2, h: r.h + by * 2 };
}

/** Liang–Barsky: does segment (x1,y1)-(x2,y2) pass through rect r? Allocation-free: it runs in steering loops. */
export function segmentIntersectsRect(x1, y1, x2, y2, r) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = 0;
  let t1 = 1;
  for (let i = 0; i < 4; i++) {
    const p = i === 0 ? -dx : i === 1 ? dx : i === 2 ? -dy : dy;
    const q = i === 0 ? x1 - r.x : i === 1 ? r.x + r.w - x1 : i === 2 ? y1 - r.y : r.y + r.h - y1;
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
      if (t0 > t1) return false;
    }
  }
  return true;
}

/**
 * Uniform-grid index over fixed rectangles (scene blockers). `some()` runs a test
 * only on rects overlapping the query box, each at most once, so it answers the
 * same question as `rects.some(test)` whenever no rect outside the box can pass.
 */
export function createRectIndex(rects, cell = 64) {
  const cells = new Map();
  const key = (cx, cy) => (cx + 1024) * 4096 + cy + 1024;
  rects.forEach((r, i) => {
    for (let cy = Math.floor(r.y / cell); cy <= Math.floor((r.y + r.h) / cell); cy++) {
      for (let cx = Math.floor(r.x / cell); cx <= Math.floor((r.x + r.w) / cell); cx++) {
        const k = key(cx, cy);
        let list = cells.get(k);
        if (!list) cells.set(k, (list = []));
        list.push(i);
      }
    }
  });
  const seen = new Uint32Array(rects.length);
  let stamp = 0;
  return {
    size: rects.length,
    some(x0, y0, x1, y1, test) {
      if (++stamp === 0xffffffff) {
        seen.fill(0);
        stamp = 1;
      }
      const cx1 = Math.floor(Math.max(x0, x1) / cell), cy1 = Math.floor(Math.max(y0, y1) / cell);
      for (let cy = Math.floor(Math.min(y0, y1) / cell); cy <= cy1; cy++) {
        for (let cx = Math.floor(Math.min(x0, x1) / cell); cx <= cx1; cx++) {
          const list = cells.get(key(cx, cy));
          if (!list) continue;
          for (const i of list) {
            if (seen[i] === stamp) continue;
            seen[i] = stamp;
            if (test(rects[i])) return true;
          }
        }
      }
      return false;
    },
  };
}