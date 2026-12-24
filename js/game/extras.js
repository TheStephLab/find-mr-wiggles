/**
 * Bonus discoveries hidden in every scene, alongside Mr. Wiggles:
 *  - a unique, named pigeon with its own accessory (different in each scene);
 *  - Slippery Sid, the same cheeky burglar everywhere, pulling a caper that
 *    suits the location while a police officer gives chase.
 *
 * This module is data plus spawning; behaviour lives in star-pigeon.js and
 * caper.js. Nothing here touches a canvas, so it is testable in Node.
 */
import { BADDIE_LOOK, createOfficerLook, pickName } from './people.js';
import { createAgent } from './agents.js';
import { createStarPigeon } from './star-pigeon.js';
import { attachCaper } from './caper.js';

export const DISCOVERY_KINDS = Object.freeze(['pigeon', 'baddie']);

export const BADDIE = Object.freeze({
  name: 'Slippery Sid',
  blurb: 'Black beanie, burglar mask, stripy jumper and a sack marked "$". Always up to no good.',
});

/** One unique pigeon per scene, keyed by scene id. */
export const PIGEONS = Object.freeze({
  'whistlebury-junction': Object.freeze({
    name: 'Platform Percy',
    blurb: 'Wears a tiny conductor\'s cap and inspects everyone\'s tickets.',
    body: '#8d939c', head: '#5f6b78', neck: '#3f8f78', accessory: 'conductor',
  }),
  'skyhaven-international': Object.freeze({
    name: 'Captain Coo',
    blurb: 'A snow-white dove in flying goggles and a silk scarf, cleared for take-off.',
    body: '#eef0f2', head: '#f6f7f9', neck: '#cfd8e2', accessory: 'aviator',
  }),
  'copperleaf-galleria': Object.freeze({
    name: 'Duchess Plumington',
    blurb: 'Only shops in pearls, carrying the smallest pink handbag in the land.',
    body: '#a99bbb', head: '#8b7ba3', neck: '#c47cb4', accessory: 'pearls',
  }),
  'little-lantern-market': Object.freeze({
    name: 'Crumbs',
    blurb: 'A cheeky brown pigeon waddling off with an entire baguette.',
    body: '#a47c5b', head: '#7d5a40', neck: '#5f8f66', accessory: 'baguette',
  }),
  'bramblewick-fairground': Object.freeze({
    name: 'Pom-Pom',
    blurb: 'Party hat on, bow tie straight, queuing for the Moonwheel.',
    body: '#9aa1ab', head: '#6f7884', neck: '#b06ab8', accessory: 'party',
  }),
});

/** What Sid gets up to in each scene: the loot he grabs and how the logbook describes it. */
export const CAPERS = Object.freeze({
  'whistlebury-junction': Object.freeze({ loot: { type: 'suitcase', color: '#7d4bb3' }, caught: 'wheeling off with somebody\'s purple suitcase' }),
  'skyhaven-international': Object.freeze({ loot: { type: 'bag', color: '#c9476e' }, caught: 'swiping a duty-free shopping bag' }),
  'copperleaf-galleria': Object.freeze({ loot: { type: 'icecream', color: '#f29bbf' }, caught: 'pinching a strawberry ice cream' }),
  'little-lantern-market': Object.freeze({ loot: { type: 'pie', color: '#c98a45' }, caught: 'running off with the prize-winning pie' }),
  'bramblewick-fairground': Object.freeze({ loot: { type: 'balloon', color: '#e8473c' }, caught: 'making off with a red balloon' }),
});

const FALLBACK_PIGEON = PIGEONS['whistlebury-junction'];
const FALLBACK_CAPER = CAPERS['whistlebury-junction'];

export const pigeonFor = (sceneId) => PIGEONS[sceneId] ?? FALLBACK_PIGEON;
export const caperFor = (sceneId) => CAPERS[sceneId] ?? FALLBACK_CAPER;

/** Logbook wording for a discovery. */
export function describeDiscovery(sceneId, kind) {
  if (kind === 'pigeon') {
    const p = pigeonFor(sceneId);
    return { title: p.name, text: p.blurb };
  }
  return { title: BADDIE.name, text: `Caught ${caperFor(sceneId).caught}.` };
}

/**
 * Add the scene's pigeon, Sid and his pursuer to a freshly built world.
 * Sid and the officer are real agents (they share the crowd's steering and
 * depth sorting) flagged with `cast` so crowd statistics can leave them out.
 */
export function addExtras(world) {
  const { rng, scene } = world;
  const start = rng.pick(world.openNodes.length ? world.openNodes : world.walkNodes);
  const look = { ...BADDIE_LOOK, carry: { ...BADDIE_LOOK.carry } };
  const sid = createAgent({ look, x: start.x, y: start.y, nodeId: start.id, rng, role: 'baddie', name: BADDIE.name });
  sid.isBaddie = true;
  sid.cast = 'baddie';

  const officerNode = rng.pick(world.openNodes.length ? world.openNodes : world.walkNodes);
  const officer = createAgent({ look: createOfficerLook(), x: officerNode.x, y: officerNode.y, nodeId: officerNode.id, rng, role: 'staff', name: `PC ${pickName(rng)}` });
  officer.cast = 'officer';

  for (const a of [sid, officer]) {
    a.z = world.zAt(a.x, a.y);
    a.sortY = a.y;
    world.agents.push(a);
  }
  const caper = attachCaper(world, { baddie: sid, officer, loot: caperFor(scene.id).loot });
  const pigeon = createStarPigeon(world, pigeonFor(scene.id));
  world.dynamic.push(pigeon);
  return { sid, officer, caper, pigeon };
}
