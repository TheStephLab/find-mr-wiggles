/**
 * Slippery Sid's caper loop and the officer who chases him.
 *
 *   prowl (sneak to an activity spot) → grab (reach, loot appears)
 *     → flee (sprint across the scene, officer gives chase)
 *     → gloat (taunting wave; bolts again if the officer is close)
 *     → stash the loot and prowl again.
 *
 * Both characters are ordinary agents with a `brain`. A brain returns true
 * when it has handled the tick, or false to let the normal state machine run
 * (walking a planned path, queueing). Sid only ever stops on open ground, so
 * like Mr. Wiggles he never lingers out of sight, and he is never caught.
 */
import { planPath } from './agents.js';
import { pointInRect } from '../core/geometry.js';

const SNEAK_SPEED = 30;
const RUN_SPEED = 96;
const CHASE_SPEED = 80;
const STUCK_S = 40;
const GRAB_S = 1.4;
const GLOAT_S = 3.5;
const PUZZLED_S = 2.6;
const REPLAN_S = 0.7;

export function attachCaper(world, { baddie, officer, loot }) {
  const caper = {
    phase: 'prowl',
    clock: 0,
    target: null,
    loot,
    swag: { ...baddie.look.carry },
    baddie,
    officer,
    alert: false,
    replan: 0,
    puzzled: 0,
    grabs: 0,
    chases: 0,
  };
  baddie.walkSpeed = SNEAK_SPEED;
  baddie.state = 'caper';
  officer.baseSpeed = officer.walkSpeed;
  baddie.brain = (a, w, dt) => baddieStep(caper, a, w, dt);
  officer.brain = (a, w, dt) => officerStep(caper, a, w, dt);
  return caper;
}

const levelAt = (world, x, y) => world.levels.find((l) => pointInRect(x, y, l.rect))?.name;
const onSpecialEdge = (a) => {
  const edge = a.path?.[a.pathIndex]?.edge;
  return Boolean(edge && (edge.type !== 'walk' || edge.queue));
};

/** Re-anchor an agent to the nearest node it can walk straight to, then plan. */
function go(a, world, goalNode, point = null) {
  const level = levelAt(world, a.x, a.y);
  const near = world.nav.nearest(a.x, a.y, { filter: (n) => !n.exact && !n.removed && (!level || n.level === level), blockers: world.blockers });
  if (near >= 0) a.nodeId = near;
  a.task = { type: 'caper' };
  return planPath(a, world, goalNode, point);
}

function setPhase(c, phase) {
  c.phase = phase;
  c.clock = 0;
}

function hold(a, dir, action) {
  a.state = 'caper';
  a.path = null;
  a.mode = 'stand';
  a.dir = dir;
  a.action = action;
}

function startProwl(c, a, world) {
  const { rng } = world;
  const open = world.pois.filter((p) => !p.queue && !p.visit && p.node >= 0 && !world.isHiddenSpot(p.x, p.y));
  const dist = (p) => Math.hypot(p.x - a.x, p.y - a.y);
  const nearby = open.filter((p) => dist(p) > 120 && dist(p) < 450);
  const spots = nearby.length ? nearby : open.filter((p) => dist(p) > 60);
  for (let k = 0; k < 8 && spots.length; k++) {
    const poi = spots[Math.floor(rng.next() * spots.length)];
    if (go(a, world, poi.node, { x: poi.x, y: poi.y })) {
      c.target = poi;
      a.jogging = false;
      a.walkSpeed = SNEAK_SPEED;
      return true;
    }
  }
  c.target = null;
  return startFlee(c, a, world, SNEAK_SPEED);
}

function startFlee(c, a, world, speed = RUN_SPEED) {
  const { rng, openNodes } = world;
  const far = Math.max(world.width, world.height) * 0.3;
  const pool = openNodes.length ? openNodes : world.walkNodes;
  for (let k = 0; k < 10; k++) {
    const node = pool[Math.floor(rng.next() * pool.length)];
    if (k < 7 && Math.hypot(node.x - a.x, node.y - a.y) < far) continue;
    if (go(a, world, node.id)) {
      a.jogging = speed > SNEAK_SPEED;
      a.walkSpeed = speed;
      return true;
    }
  }
  hold(a, 'down', null);
  return false;
}

function baddieStep(c, a, world, dt) {
  c.clock += dt;
  const moving = a.state === 'travel' || a.state === 'queue';
  if (moving) {
    if (c.clock < STUCK_S) return false;
    // Wedged somewhere for too long: drop the plan and carry on from here.
    a.queue?.leave(a);
    a.queue = null;
    a.atFront = false;
  }
  switch (c.phase) {
    case 'prowl':
      if (c.target && Math.hypot(a.x - c.target.x, a.y - c.target.y) < 16) {
        setPhase(c, 'grab');
        hold(a, c.target.facing ?? 'up', 'reach');
        return true;
      }
      if (a.state === 'caper' && c.clock < 1.2) return true;
      setPhase(c, 'prowl');
      startProwl(c, a, world);
      return true;
    case 'grab':
      if (c.clock < GRAB_S) return true;
      a.look.carry = { ...c.loot };
      a.action = null;
      c.grabs++;
      c.chases = 0;
      c.alert = true;
      setPhase(c, 'flee');
      startFlee(c, a, world);
      return true;
    case 'flee':
      setPhase(c, 'gloat');
      hold(a, 'down', 'wave');
      a.jogging = false;
      return true;
    case 'gloat': {
      const o = c.officer;
      const close = c.alert && !o.hidden && Math.hypot(o.x - a.x, o.y - a.y) < 70;
      if (close) {
        // Bolt again; after a couple of laps the officer runs out of puff.
        if (++c.chases >= 2) c.alert = false;
        setPhase(c, 'flee');
        startFlee(c, a, world);
        return true;
      }
      if (c.clock < GLOAT_S) return true;
      // Got away: the loot vanishes into the swag sack and he sneaks off again.
      a.look.carry = { ...c.swag };
      a.action = null;
      c.alert = false;
      setPhase(c, 'prowl');
      startProwl(c, a, world);
      return true;
    }
    default:
      setPhase(c, 'prowl');
      return true;
  }
}

function officerStep(c, a, world, dt) {
  if (a.state === 'visit') return false;
  if (c.alert) {
    c.puzzled = 0;
    if (a.state === 'queue') {
      a.queue.leave(a);
      a.queue = null;
      a.atFront = false;
    } else if (a.state === 'activity' && a.poi) {
      a.poi.occupants = Math.max(0, a.poi.occupants - 1);
      a.poi.release?.(a);
      a.poi = null;
      a.sortBias = 0;
    }
    a.jogging = true;
    a.walkSpeed = CHASE_SPEED;
    a.action = null;
    c.replan -= dt;
    const sid = c.baddie;
    if ((c.replan <= 0 || a.state !== 'travel') && !onSpecialEdge(a)) {
      c.replan = REPLAN_S;
      if (Math.hypot(sid.x - a.x, sid.y - a.y) > 24) go(a, world, sid.nodeId);
    }
    if (a.state === 'travel') return false;
    hold(a, sid.x < a.x ? 'left' : 'right', 'wave');
    return true;
  }
  if (a.jogging && !c.puzzled) {
    // Lost him: stop, radio it in, then go back to the beat.
    c.puzzled = PUZZLED_S;
    a.jogging = false;
    a.walkSpeed = a.baseSpeed;
    hold(a, 'down', 'phone');
  }
  if (c.puzzled > 0) {
    c.puzzled -= dt;
    if (c.puzzled <= 0) {
      c.puzzled = 0;
      a.state = 'idle';
      a.action = null;
      a.task = null;
      a.timer = 0.3;
      return false;
    }
    return true;
  }
  return false;
}
