import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQualityController } from '../js/core/quality.js';

/** Feed `count` identical frames starting at `t`; returns the time after the last frame. */
function run(q, count, intervalMs, busyMs, t = 0) {
  for (let i = 0; i < count; i++) {
    t += intervalMs;
    q.sample(intervalMs, busyMs, t);
  }
  return t;
}

test('starts at the old 2.5× ceiling and never exceeds the screen’s own density', () => {
  assert.equal(createQualityController({ deviceDpr: 3 }).dpr, 2.5);
  assert.equal(createQualityController({ deviceDpr: 2 }).dpr, 2);
  assert.equal(createQualityController({ deviceDpr: 2.625 }).steps.at(-1), 2.625);
  const desktop = createQualityController({ deviceDpr: 1 });
  run(desktop, 600, 16.7, 2);
  assert.equal(desktop.dpr, 1);
});

test('sustained slow, busy frames step the resolution down; one slow burst does not', () => {
  const q = createQualityController({ deviceDpr: 3 });
  let t = run(q, 30, 40, 12);
  assert.equal(q.dpr, 2.5, 'a single slow window is tolerated (floor rebuild, sprite warm-up)');
  t = run(q, 30, 40, 12, t);
  assert.equal(q.dpr, 2.25);
  t = run(q, 60, 40, 12, t + 1000);
  assert.equal(q.dpr, 2, 'keeps stepping down while still slow');
});

test('an OS frame cap with an idle main thread does not blur the picture', () => {
  const q = createQualityController({ deviceDpr: 3 });
  run(q, 600, 33.3, 3);
  assert.equal(q.dpr, 2.5);
});

test('sustained headroom raises detail up to the native pixel ratio', () => {
  const q = createQualityController({ deviceDpr: 3 });
  let t = run(q, 90, 16.7, 4);
  assert.equal(q.dpr, 2.75);
  t = run(q, 300, 16.7, 4, t);
  assert.equal(q.dpr, 3);
});

test('a level that proved too slow is not retried straight away', () => {
  const q = createQualityController({ deviceDpr: 3 });
  let t = run(q, 90, 16.7, 4);
  assert.equal(q.dpr, 2.75);
  t = run(q, 60, 30, 10, t + 1000);
  assert.equal(q.dpr, 2.5);
  t = run(q, 300, 16.7, 4, t + 1000);
  assert.equal(q.dpr, 2.5, 'no oscillation back to 2.75');
  run(q, 120, 16.7, 4, t + 20000);
  assert.equal(q.dpr, 2.75, 'retried after the device has had time to change');
});

test('frames right after a change, or after a reset, are ignored', () => {
  const q = createQualityController({ deviceDpr: 3 });
  let t = run(q, 60, 40, 12);
  assert.equal(q.dpr, 2.25);
  t = run(q, 25, 40, 12, t);
  assert.equal(q.dpr, 2.25, 'settling time after a change does not count');
  q.reset(t);
  run(q, 25, 200, 50, t);
  assert.equal(q.dpr, 2.25);
});
