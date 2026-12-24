import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeContext } from './helpers/fake-canvas.js';
import { createProjection } from '../js/core/projection.js';
import { kioskBack3d, kioskFront3d } from '../js/scenes/props.js';
import { addFacade, displayFor } from '../js/scenes/venue-props.js';
import { flightStatus, departureTime } from '../js/scenes/airport.js';
import { NEAR, CLOSE } from '../js/scenes/detail.js';

const P = createProjection({ width: 600, height: 400, topPad: 80 });
const FAR = 1;

/** Number of canvas calls a drawing makes at a given density. */
function cost(draw, density) {
  const ctx = fakeContext();
  draw(ctx, density);
  return ctx.calls;
}

test('kiosks show stock, then price tags and a menu, only as the camera zooms in', () => {
  for (const goods of ['bread', 'coffee', 'flowers', 'books', 'news', 'sweets', 'bottles']) {
    const k = { x: 100, y: 200, w: 92, d: 34, name: 'Test', colour: '#5a3a26', colour2: '#e0b07a', goods };
    const kiosk = (ctx, density) => { kioskBack3d(ctx, P, k, 0, density); kioskFront3d(ctx, P, k, 0, density); };
    const far = cost(kiosk, FAR), near = cost(kiosk, NEAR), close = cost(kiosk, CLOSE);
    assert.ok(near > far * 1.3, `${goods}: zooming in adds stock (${far} → ${near} calls)`);
    assert.ok(close > near, `${goods}: zooming closer adds small print (${near} → ${close} calls)`);
  }
});

test('shop windows fill with goods that suit the shop, only up close', () => {
  assert.equal(displayFor('Odd Socks'), 'socks');
  assert.equal(displayFor('Cloudberry Toys'), 'toys');
  assert.equal(displayFor('Clockmender'), 'clocks');
  assert.equal(displayFor('Pages & Peculiarities'), 'books');
  assert.equal(displayFor('Somewhere Else'), 'gifts');
  const props = [];
  addFacade({ P, floorZ: () => 0, addProp: (p) => props.push(p) }, { x: 50, y: 120, w: 240, name: 'Odd Socks', floors: 1 });
  assert.equal(props[0].cache, true, 'an unchanging shop front is rasterised once and reused');
  const facade = (ctx, density) => props[0].draw(ctx, 0, P, density);
  assert.ok(cost(facade, NEAR) > cost(facade, FAR) * 1.5);
});

test('departure screens follow each gate aircraft through boarding, final call and departure', () => {
  const at = (phase, closing = false, cycles = 0) => ({ index: 1, aircraft: { state: { phase, closing, cycles } } });
  assert.equal(flightStatus(at('boarding').aircraft), 'BOARDING');
  assert.equal(flightStatus(at('boarding', true).aircraft), 'FINAL CALL');
  assert.equal(flightStatus(at('takeoff').aircraft), 'DEPARTED');
  assert.equal(flightStatus(at('away').aircraft), 'ON TIME');
  const scheduled = departureTime(at('boarding'));
  assert.match(scheduled, /^\d\d:\d\d$/);
  assert.equal(departureTime(at('takeoff')), scheduled, 'a departed flight keeps its time');
  assert.notEqual(departureTime(at('away')), scheduled, 'once it has gone, the gate shows its next flight');
  assert.equal(departureTime(at('away')), departureTime(at('boarding', false, 1)), 'which is the one that then boards');
});
