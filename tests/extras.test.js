import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENES, SCENE_IDS } from '../js/scenes/index.js';
import { createWorld } from '../js/game/world.js';
import { PIGEONS, CAPERS } from '../js/game/extras.js';
import { createProgressStore, parseState } from '../js/core/storage.js';
import { achievementProgress, newlyEarned } from '../js/core/achievements.js';
import { tiles } from '../js/scenes/props.js';
import { drawBox } from '../js/scenes/draw3d.js';
import { createProjection } from '../js/core/projection.js';
import { drawPerson } from '../js/game/draw-person.js';
import { BADDIE_LOOK, WIGGLES_LOOK } from '../js/game/people.js';
import { drawStarPigeon } from '../js/game/star-pigeon.js';
import { fakeContext } from './helpers/fake-canvas.js';

test('every scene has its own named pigeon and a caper for Slippery Sid', () => {
  assert.deepEqual(Object.keys(PIGEONS).sort(), [...SCENE_IDS].sort());
  assert.deepEqual(Object.keys(CAPERS).sort(), [...SCENE_IDS].sort());
  assert.equal(new Set(Object.values(PIGEONS).map((p) => p.name)).size, SCENE_IDS.length);
  assert.equal(new Set(Object.values(PIGEONS).map((p) => p.accessory)).size, SCENE_IDS.length);
});

for (const scene of SCENES) {
  test(`${scene.title}: Sid keeps pulling capers in plain view and the pigeon stays findable`, () => {
    const world = createWorld(scene, { level: 3, seed: 2024 });
    const { caper, sid, officer, pigeon } = world.extras;
    assert.equal(sid.look.mask, BADDIE_LOOK.mask, 'Sid looks the same everywhere');
    let hiddenRun = 0, worstHidden = 0, chased = 0, sawLoot = false;
    for (let i = 0; i < 20 * 150; i++) {
      world.update(1 / 20);
      if (caper.alert && officer.jogging) chased++;
      if (sid.look.carry.type === CAPERS[scene.id].loot.type) sawLoot = true;
      if (sid.state !== 'travel' && world.isHiddenSpot(sid.x, sid.y)) { hiddenRun++; worstHidden = Math.max(worstHidden, hiddenRun); } else hiddenRun = 0;
      const b = pigeon.bird;
      assert.ok(b.x >= 0 && b.x <= world.width && b.y >= 0 && b.y <= world.height, 'pigeon stays in the picture');
    }
    assert.ok(caper.grabs >= 1, `only ${caper.grabs} capers in 2.5 minutes`);
    assert.ok(sawLoot, 'the loot is visibly carried');
    assert.ok(chased > 0, 'the officer gives chase');
    assert.ok(worstHidden <= 20, `Sid lingered out of sight for ${worstHidden / 20}s`);
    assert.ok(Number.isFinite(sid.x) && Number.isFinite(officer.x));
  });
}

test('the nearest thing to the camera wins a discovery tap', () => {
  const world = createWorld(SCENES[3], { level: 1, seed: 3 });
  const { pigeon, sid } = world.extras;
  const b = pigeon.bird;
  const x = world.P.X(b.x, b.y), y = world.P.Y(b.y, b.z) - 3;
  world.agentAt = () => null;
  assert.equal(world.discoveryAt(x, y, 0)?.kind, 'pigeon');
  world.agentAt = () => ({ sortY: b.y + 50 });
  assert.equal(world.discoveryAt(x, y, 0), null, 'a person in front of the pigeon blocks it');
  world.agentAt = () => sid;
  assert.equal(world.discoveryAt(-999, -999, 0)?.kind, 'baddie');
});

test('discoveries persist once, survive reloads and are cleared by reset', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  const store = createProgressStore({ storage });
  const now = new Date('2026-11-19T12:00:00Z');
  assert.deepEqual(store.recordDiscovery('little-lantern-market', 'pigeon', { now }), { isNew: true, at: now.toISOString() });
  assert.equal(store.recordDiscovery('little-lantern-market', 'pigeon', { now: new Date() }).isNew, false);
  assert.throws(() => store.recordDiscovery('little-lantern-market', 'unicorn'));
  assert.deepEqual(createProgressStore({ storage }).getDiscoveries('little-lantern-market'), { pigeon: now.toISOString() });
  store.reset();
  assert.deepEqual(store.getDiscoveries('little-lantern-market'), {});
  const dirty = parseState(JSON.stringify({ version: 3, discoveries: { a: { pigeon: 'not a date', baddie: '2026-01-01T00:00:00Z', extra: 'x' }, b: 7 } }));
  assert.deepEqual(dirty.discoveries, { a: { baddie: '2026-01-01T00:00:00Z' } });
});

test('achievements are derived from completions and discoveries', () => {
  const empty = { scenes: {}, discoveries: {} };
  assert.equal(achievementProgress(empty, SCENE_IDS).filter((a) => a.earned).length, 0);
  const one = { scenes: { [SCENE_IDS[0]]: { completed: true } }, discoveries: { [SCENE_IDS[0]]: { pigeon: 'x', baddie: 'y' } } };
  assert.deepEqual(newlyEarned(empty, one, SCENE_IDS).map((a) => a.id), ['first-find', 'pigeon-first', 'sid-first', 'full-house']);
  const all = { scenes: {}, discoveries: {} };
  for (const id of SCENE_IDS) { all.scenes[id] = { completed: true }; all.discoveries[id] = { pigeon: 'x', baddie: 'y' }; }
  const progress = achievementProgress(all, SCENE_IDS);
  assert.ok(progress.every((a) => a.earned));
  const seenItAll = progress.find((a) => a.id === 'seen-it-all');
  assert.equal(seenItAll.have, SCENE_IDS.length);
  assert.equal(seenItAll.need, SCENE_IDS.length);
});

test('zooming in adds surface and character detail; zoomed-out drawing is unchanged', () => {
  const calls = (scale, draw) => {
    const ctx = fakeContext({ scale });
    draw(ctx);
    return ctx.calls;
  };
  const rect = { x: 0, y: 0, w: 200, h: 200 };
  const floor = (ctx) => tiles(ctx, rect, 40, '#eee', '#ddd', rect);
  assert.equal(calls(1, floor), calls(2, floor), 'no tile detail at overview zoom');
  assert.ok(calls(4, floor) > calls(1, floor) * 2, 'grout, bevels and speckles appear close up');

  const P = createProjection({ width: 800, height: 600 });
  const crate = (ctx) => drawBox(ctx, P, { x: 300, y: 300, w: 40, d: 20, h: 30 }, { front: '#a0784c' });
  assert.ok(calls(6, crate) > calls(1, crate), 'props gain edge highlights close up');

  const pose = { dir: 'down', mode: 'walk', phase: 1, t: 0, action: null };
  for (const look of [WIGGLES_LOOK, BADDIE_LOOK]) {
    const person = (lod) => (ctx) => drawPerson(ctx, look, pose, 0, 0, lod, 1);
    assert.ok(calls(8, person('fine')) > calls(8, person('full')), `${look.name} gains close-up detail at the fine level`);
  }
  const bird = { face: 1, lift: 0, flight: 0, tx: null, peck: 0 };
  const pigeon = (ctx) => drawStarPigeon(ctx, null, bird, PIGEONS['bramblewick-fairground'], 0, { k: 1, x: 0, y: 0 });
  assert.ok(calls(8, pigeon) > calls(1, pigeon), 'the pigeon gains feathers close up');
});
