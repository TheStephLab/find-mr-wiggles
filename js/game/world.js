import { createRng } from '../core/rng.js';
import { createRectIndex } from '../core/geometry.js';
import { getDifficulty, worldSize, crowdSize } from '../core/difficulty.js';
import { createKit } from '../scenes/kit.js';
import { createAgent, updateAgent, servedByQueue, agentBounds, planPath } from './agents.js';
import { createCrowdLook, WIGGLES_LOOK, pickName } from './people.js';
import { createCrowd } from './crowd.js';
import { addExtras } from './extras.js';

const APPROACH_RADIUS = 80; // people this close to a line's tail are about to join it

/**
 * Build a playable world from a scene definition.
 * Everything is derived from `seed`, so a seed reproduces the same scene,
 * and a fresh seed puts Mr. Wiggles somewhere new.
 *
 * World coordinates are the ground plan (x, y) plus height z; `world.P`
 * projects them into the perspective picture the camera looks at.
 */
export function createWorld(scene, { level = 3, seed, perfFactor = 1 } = {}) {
  const difficulty = getDifficulty(level);
  const { width, height } = worldSize(difficulty, scene.aspect);
  const rng = createRng(seed);
  const kit = createKit({ rng, width, height, difficulty, view: scene.view });
  scene.build(kit);
  kit.finalize();
  // Queued passages (security lanes, escalator lines) get dearer as their lines grow.
  for (const q of kit.queues) if (q.edge) q.baseCost = q.edge.cost;

  const { nav, P } = kit;
  const walkNodes = nav.liveNodes((n) => !n.exact);
  if (!walkNodes.length) throw new Error(`Scene ${scene.id} has no walkable area`);
  const openNodes = walkNodes.filter((n) => !n.hidden);

  const world = {
    scene,
    seed: rng.seed,
    difficulty,
    width,
    height,
    P,
    pictureWidth: P.width,
    pictureHeight: P.height,
    background: kit.background,
    backdrop: kit.backdrop,
    levels: kit.levels,
    nav,
    rng,
    floor: kit.floor,
    dynamic: kit.dynamic,
    props: kit.props,
    occluders: kit.occluders,
    pois: kit.pois,
    queues: kit.queues,
    walkNodes,
    openNodes,
    agents: [],
    wiggles: null,
    time: 0,
    zAt: kit.zAt,
    floorZ: kit.floorZ,
    crossLevel: kit.crossLevel,
    visibility: kit.visibility,
    isHiddenSpot: kit.isHiddenSpot,
    blockers: kit.blockers,
    blockerIndex: createRectIndex(kit.blockers),
  };

  const homeRadius = Math.max(width, height) * 0.28;
  const placeAgent = (agent, { visibleOnly = false } = {}) => {
    const free = kit.pois.filter((p) => !p.queue && !p.visit && p.occupants < p.capacity && (!p.roles || p.roles.includes(agent.role)) && (!p.requires || p.requires(agent)));
    if (free.length && rng.chance(0.55)) {
      const poi = rng.pick(free);
      poi.occupants++;
      Object.assign(agent, {
        x: poi.x,
        y: poi.y,
        nodeId: poi.node,
        home: { x: poi.x, y: poi.y },
        task: { type: 'poi', poi },
        state: 'activity',
        poi,
        timer: rng.range(1, poi.duration[1]),
        mode: poi.mode,
        dir: poi.facing,
        action: rng.pick(poi.actions),
        sortBias: poi.sortBias,
      });
      return;
    }
    const pool = visibleOnly && openNodes.length ? openNodes : walkNodes;
    const node = rng.pick(pool);
    const jitter = visibleOnly ? 0 : 1;
    agent.x = node.x + rng.range(-10, 10) * jitter;
    agent.y = node.y + rng.range(-8, 8) * jitter;
    agent.nodeId = node.id;
    agent.home = { x: node.x, y: node.y };
    // Start some people mid-journey so the scene is moving from the first frame.
    if (rng.chance(0.5)) {
      let goal = rng.pick(walkNodes);
      // Scenes that discourage changing floors (kit.crossLevel) start most journeys on the same floor too.
      if (kit.crossLevel < 1) {
        const other = rng.chance(kit.crossLevel);
        for (let k = 0; k < 12 && (goal.level !== node.level) !== other; k++) goal = rng.pick(walkNodes);
      }
      planPath(agent, world, goal.id);
    } else if (kit.isHiddenSpot(agent.x, agent.y)) agent.timer = 0;
  };

  const count = crowdSize(difficulty, { crowdFactor: scene.crowdFactor ?? 1, perfFactor });
  for (let i = 0; i < count; i++) {
    const role = rng.weighted(kit.roles.map((r) => [r, r.weight]));
    const look = createCrowdLook(rng, {
      role: role.role,
      uniform: role.uniform,
      decoyRate: difficulty.decoyRate,
      maxDecoyTraits: difficulty.maxDecoyTraits,
      paletteBias: difficulty.paletteBias ?? 0,
    });
    const agent = createAgent({ look, x: 0, y: 0, nodeId: walkNodes[0].id, rng, homeRadius, role: role.role, jogging: role.role === 'jogger', name: pickName(rng) });
    placeAgent(agent);
    world.agents.push(agent);
  }

  for (const s of kit.stations) {
    const look = createCrowdLook(rng, { role: 'staff', uniform: s.uniform });
    const agent = createAgent({ look, x: s.x, y: s.y, nodeId: -1, rng, role: 'staff', name: pickName(rng) });
    Object.assign(agent, { state: 'fixed', dir: s.dir, mode: s.mode, action: s.action, sortBias: s.sortBias, fixedActions: s.fixedActions ?? null, timer: rng.range(0, 4) });
    world.agents.push(agent);
  }

  // Mr. Wiggles: a random activity spot or walkable spot that the camera can see.
  const wiggles = createAgent({ look: WIGGLES_LOOK, x: 0, y: 0, nodeId: walkNodes[0].id, rng, homeRadius: Math.max(width, height) * 0.2, isWiggles: true, role: 'wiggles', name: 'Mr. Wiggles' });
  placeAgent(wiggles, { visibleOnly: true });
  world.agents.splice(rng.int(0, world.agents.length), 0, wiggles);
  world.wiggles = wiggles;
  world.extras = addExtras(world);
  world.crowd = createCrowd(world);
  const passages = world.queues.filter((q) => q.edge);
  // Line choice also counts people about to join, so a burst of arrivals splits between twin lines.
  const countApproaching = () => {
    for (const q of passages) q.approaching = 0;
    for (const a of world.agents) {
      if (a.state !== 'travel' || !a.path) continue;
      const next = a.path[a.pathIndex + 1];
      const q = next?.edge?.queue;
      if (!q?.edge || a.passedQueue === next.edge) continue;
      const step = a.path[a.pathIndex];
      if (Math.hypot(step.x - a.x, step.y - a.y) < APPROACH_RADIUS) q.approaching++;
    }
  };

  world.update = (dt) => {
    const steps = Math.max(1, Math.ceil(dt / .05));
    const slice = dt / steps;
    for (let i = 0; i < steps; i++) {
      world.time += slice;
      for (const d of world.dynamic) d.update?.(slice, world.time);
      world.crowd.rebuild();
      if (passages.length) countApproaching();
      for (const q of world.queues) {
        const done = q.update(slice, (m) => m.atFront && (!q.available || q.available()));
        if (done) servedByQueue(done, world);
        if (q.edge) q.edge.cost = q.baseCost + (q.length + q.approaching) * q.memberCost;
      }
      for (const a of world.agents) updateAgent(a, world, slice);
    }
  };

  /** Picture-space bounds of an agent. */
  world.boundsOf = (agent) => agentBounds(agent, P);

  /** Nearest-to-camera agent whose picture bounds contain (px, py), expanded by `tolerance`. */
  world.agentAt = (px, py, tolerance = 0) => {
    let hit = null;
    for (const a of world.agents) {
      if (a.hidden) continue;
      const b = agentBounds(a, P);
      if (px >= b.x - tolerance && px <= b.x + b.w + tolerance && py >= b.y - tolerance && py <= b.y + b.h + tolerance) {
        if (!hit || a.sortY > hit.sortY) hit = a;
      }
    }
    return hit;
  };

  world.isWigglesAt = (px, py, tolerance = 0) => {
    if (wiggles.hidden) return false;
    const b = agentBounds(wiggles, P);
    return px >= b.x - tolerance && px <= b.x + b.w + tolerance && py >= b.y - tolerance && py <= b.y + b.h + tolerance;
  };

  /** Where Mr. Wiggles' head is in the picture (for hints and the celebration). */
  world.wigglesPoint = () => ({ x: P.X(wiggles.x, wiggles.y), y: P.Y(wiggles.y, wiggles.z) - 26 * P.s(wiggles.y) });

  /**
   * A bonus discovery under (px, py): the scene's pigeon or Slippery Sid,
   * whichever is nearest the camera. Ordinary people in front of them win,
   * so a tap is only ever credited to what is actually visible there.
   */
  world.discoveryAt = (px, py, tolerance = 0, pigeonTolerance = tolerance) => {
    const person = world.agentAt(px, py, tolerance);
    const { pigeon, sid } = world.extras;
    const bird = pigeon.hitTest(px, py, pigeonTolerance) ? pigeon.bird : null;
    if (bird && (!person || bird.y >= person.sortY - 2)) return { kind: 'pigeon', def: pigeon.def, x: px, y: py };
    if (person === sid) return { kind: 'baddie', agent: sid, x: px, y: py };
    return null;
  };

  for (const a of world.agents) {
    a.sortY = a.y + a.sortBias;
    a.z = kit.zAt(a.x, a.y);
  }
  return world;
}
