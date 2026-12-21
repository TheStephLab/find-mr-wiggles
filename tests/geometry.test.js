import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRectIndex, pointInRect, segmentIntersectsRect } from '../js/core/geometry.js';
import { createRng } from '../js/core/rng.js';

test('the blocker index answers exactly like testing every rect, visiting each at most once', () => {
  const rng = createRng(5);
  const rects = Array.from({ length: 60 }, () => ({ x: rng.range(-50, 900), y: rng.range(-50, 700), w: rng.range(1, 140), h: rng.range(1, 90) }));
  // Grid-aligned edges are the easy case to get wrong.
  rects.push({ x: 128, y: 64, w: 64, h: 64 });
  const index = createRectIndex(rects, 64);
  for (let i = 0; i < 3000; i++) {
    const x0 = rng.chance(0.2) ? 192 : rng.range(-100, 1000);
    const y0 = rng.chance(0.2) ? 128 : rng.range(-100, 800);
    const x1 = x0 + rng.range(-120, 120);
    const y1 = y0 + rng.range(-120, 120);
    const crosses = (r) => segmentIntersectsRect(x0, y0, x1, y1, r);
    assert.equal(index.some(x0, y0, x1, y1, crosses), rects.some(crosses));
    const inside = (r) => pointInRect(x0, y0, r);
    assert.equal(index.some(x0, y0, x0, y0, inside), rects.some(inside));
  }
  let visits = 0;
  index.some(-1000, -1000, 2000, 2000, () => (visits++, false));
  assert.equal(visits, rects.length);
});
