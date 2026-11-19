/**
 * Each scene's unique, named pigeon. It pecks around a visible spot, hops,
 * waddles somewhere new now and then, and flutters away when someone walks
 * right up to it. It is depth-sorted with people (`parts()`), drawn live
 * (it is a single bird, so that is cheap), and gains feather detail, eye
 * rings and toes as the camera zooms in.
 */
import { pixelScale, DETAIL } from '../core/lod.js';
import { pointInRect, segmentIntersectsRect, inflate } from '../core/geometry.js';

const TAU = Math.PI * 2;
const SIZE = 1.3; // a touch larger than flock pigeons so it is fair to find
const WADDLE = 16;
const FLY = 70;
const OUT = 'rgba(34,24,36,0.6)';

export function createStarPigeon(world, def) {
  const { P, rng } = world;
  const spots = landingSpots(world);
  const home = rng.pick(spots);
  const b = {
    x: home.x + rng.range(-6, 6),
    y: home.y + rng.range(-4, 4),
    hx: home.x,
    hy: home.y,
    tx: null,
    ty: null,
    face: rng.chance(0.5) ? 1 : -1,
    hop: rng.range(0.5, 2),
    wander: rng.range(8, 16),
    scan: 0,
    peck: rng.range(0, 10),
    flight: 0,
    flightTotal: 0,
    lift: 0,
    z: 0,
  };
  if (!free(world, b.x, b.y)) { b.x = home.x; b.y = home.y; }
  b.z = world.zAt(b.x, b.y);
  const bounds = { x: 0, y: 0, w: 0, h: 0 };
  const part = { sortY: b.y, bounds, draw: (ctx, t) => drawStarPigeon(ctx, P, b, def, t) };
  const list = [part];

  function refresh() {
    const k = P.s(b.y) * SIZE;
    const px = P.X(b.x, b.y);
    const py = P.Y(b.y, b.z);
    bounds.x = px - 12 * k;
    bounds.y = py - (14 + b.lift) * k;
    bounds.w = 24 * k;
    bounds.h = (16 + b.lift) * k;
    part.sortY = b.y;
  }
  refresh();

  function moveTo(x, y) {
    b.tx = x;
    b.ty = y;
    if (Math.abs(x - b.x) > 0.5) b.face = x < b.x ? -1 : 1;
  }

  return {
    kind: 'pigeon',
    def,
    bird: b,
    bounds,
    update(dt) {
      b.peck += dt * 5;
      b.scan -= dt;
      if (b.scan <= 0) {
        b.scan = 0.35;
        if (!b.flight) {
          const near = world.agents.find((a) => !a.hidden && Math.abs(a.x - b.x) < 10 && Math.abs(a.y - b.y) < 7);
          if (near) {
            for (const turn of [0, 0.7, -0.7, 1.4, -1.4]) {
              const ang = Math.atan2(b.y - near.y, b.x - near.x) + turn;
              const x = b.x + Math.cos(ang) * 28, y = b.y + Math.sin(ang) * 18;
              if (free(world, x, y, b) && clear(world, b.x, b.y, x, y)) {
                moveTo(x, y);
                b.hx = x; b.hy = y;
                b.flightTotal = b.flight = Math.max(0.45, Math.hypot(x - b.x, y - b.y) / FLY);
                break;
              }
            }
          }
        }
      }
      if (b.tx != null) {
        const dx = b.tx - b.x, dy = b.ty - b.y;
        const dist = Math.hypot(dx, dy);
        const step = (b.flight ? FLY : WADDLE) * dt;
        if (dist <= step) {
          b.x = b.tx; b.y = b.ty; b.tx = null;
        } else {
          b.x += (dx / dist) * step;
          b.y += (dy / dist) * step;
        }
      }
      if (b.flight) {
        b.flight = Math.max(0, b.flight - dt);
        b.lift = Math.sin((1 - b.flight / b.flightTotal) * Math.PI) * 9;
        if (!b.flight) { b.lift = 0; b.tx = null; }
      } else if (b.tx == null) {
        b.hop -= dt;
        b.wander -= dt;
        if (b.wander <= 0) {
          b.wander = rng.range(10, 20);
          const next = rng.pick(spots);
          const d = Math.hypot(next.x - b.x, next.y - b.y);
          if (d > 30 && d < 200 && levelOf(world, next.x, next.y) === levelOf(world, b.x, b.y) && clear(world, b.x, b.y, next.x, next.y)) { b.hx = next.x; b.hy = next.y; moveTo(next.x, next.y); }
        } else if (b.hop <= 0) {
          b.hop = rng.range(1, 3.5);
          const x = b.hx + rng.range(-12, 12), y = b.hy + rng.range(-7, 7);
          if (free(world, x, y, b)) moveTo(x, y);
        }
      }
      b.z = world.zAt(b.x, b.y);
      refresh();
    },
    parts() {
      return list;
    },
    /** Picture-space hit test, padded by `tolerance`. */
    hitTest(px, py, tolerance = 0) {
      const k = P.s(b.y) * SIZE;
      const gx = P.X(b.x, b.y), gy = P.Y(b.y, b.z) - b.lift * k;
      // The body and head, not the whole (generous) culling box.
      return px >= gx - 7 * k - tolerance && px <= gx + 7 * k + tolerance && py >= gy - 10 * k - tolerance && py <= gy + 1 * k + tolerance;
    },
  };
}

/** Open, fully visible walkable spots away from props: somewhere fair to find a small bird. */
function landingSpots(world) {
  const pool = world.openNodes.length ? world.openNodes : world.walkNodes;
  const good = pool.filter((n) => !n.exact && free(world, n.x, n.y) && world.visibility(n.x, n.y, undefined, 14) >= 1);
  return good.length >= 3 ? good : pool;
}

const levelOf = (world, x, y) => world.levels.find((l) => pointInRect(x, y, l.rect))?.name ?? world.levels[0]?.name ?? 'main';

/** Inside the picture, clear of props, on walkable ground and (if moving) on the same level. */
function free(world, x, y, from = null) {
  if (x < 4 || y < 4 || x > world.width - 4 || y > world.height - 4) return false;
  if (world.blockers.some((r) => pointInRect(x, y, r, 5))) return false;
  if (!from) return true;
  const level = levelOf(world, from.x, from.y);
  if (levelOf(world, x, y) !== level) return false;
  const id = world.nav.nearest(x, y, { filter: (n) => !n.exact && n.level === level });
  const n = world.nav.nodes[id];
  return Boolean(n) && Math.hypot(n.x - x, n.y - y) < 40;
}

function clear(world, x0, y0, x1, y1) {
  return !world.blockers.some((r) => segmentIntersectsRect(x0, y0, x1, y1, inflate(r, 3)));
}

function ell(ctx, x, y, rx, ry, rot, fill, stroke, lw = 0.22) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function shadeHex(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Draw the bird in picture space (exported for portraits and tests). */
export function drawStarPigeon(ctx, P, b, def, t, { k = P.s(b.y) * SIZE, x = P.X(b.x, b.y), y = P.Y(b.y, b.z) } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ell(ctx, 0, 0, Math.max(1.5, 4.2 - b.lift * 0.2), 1.1, 0, 'rgba(0,0,0,0.16)', null);
  ctx.translate(0, -b.lift);
  ctx.scale(b.face, 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const px = pixelScale(ctx);
  const fine = px >= DETAIL.FINE;
  const ultra = px >= DETAIL.ULTRA;
  const flying = b.flight > 0;
  const walking = b.tx != null && !flying;
  const stride = walking ? Math.sin(t * 16) : 0;
  const peck = walking || flying ? 0 : Math.max(0, Math.sin(b.peck)) * 1.6;
  const body = def.body, dark = shadeHex(body, -0.3);

  if (!flying) {
    ctx.beginPath();
    ctx.moveTo(-0.5, -2.2); ctx.lineTo(-0.7 + stride * 0.6, 0);
    ctx.moveTo(0.8, -2.2); ctx.lineTo(0.7 - stride * 0.6, 0);
    if (fine) {
      for (const fx of [-0.7 + stride * 0.6, 0.7 - stride * 0.6]) {
        ctx.moveTo(fx - 0.6, 0.1); ctx.lineTo(fx + 0.8, 0.1);
        ctx.moveTo(fx, 0); ctx.lineTo(fx + 0.5, 0.35);
      }
    }
    ctx.strokeStyle = '#d0606a';
    ctx.lineWidth = 0.45;
    ctx.stroke();
  }
  // tail
  ctx.beginPath();
  ctx.moveTo(-3, -3.7); ctx.lineTo(-6.6, -2.7); ctx.lineTo(-6.4, -1.5); ctx.lineTo(-2.7, -2.3);
  ctx.closePath();
  ctx.fillStyle = dark; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.2; ctx.stroke();
  if (fine) { ctx.fillStyle = shadeHex(body, -0.55); ctx.fillRect(-6.5, -2.7, 0.9, 1.2); }
  // body with a soft belly light
  ell(ctx, 0, -3.6, 3.9, 2.6, 0, body, OUT);
  ell(ctx, 0.9, -2.8, 2.4, 1.3, 0.1, 'rgba(255,255,255,0.14)', null);
  if (ultra) {
    // scalloped breast and back feathers
    ctx.beginPath();
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 4 - row; i++) {
        const fx = -1.6 + i * 1.1 + row * 0.5, fy = -4.6 + row * 0.9;
        ctx.moveTo(fx - 0.5, fy);
        ctx.quadraticCurveTo(fx, fy + 0.55, fx + 0.5, fy);
      }
    }
    ctx.strokeStyle = 'rgba(30,20,40,0.18)';
    ctx.lineWidth = 0.1;
    ctx.stroke();
  }
  // wing (raised and flapping in flight)
  if (flying) {
    const flap = Math.sin(t * 30) * 2.4;
    ctx.beginPath();
    ctx.moveTo(-1.8, -4.4); ctx.quadraticCurveTo(-2.6, -8 - flap, -0.2, -9.2 - flap); ctx.quadraticCurveTo(0.6, -6.8, 1.2, -4.6);
    ctx.closePath();
    ctx.fillStyle = shadeHex(body, -0.12); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.2; ctx.stroke();
  } else {
    ell(ctx, -0.7, -3.9, 2.9, 1.6, -0.15, shadeHex(body, -0.12), OUT, 0.18);
    ctx.beginPath();
    ctx.moveTo(-2.2, -3.7); ctx.lineTo(-0.2, -4.2);
    ctx.moveTo(-2.4, -3.1); ctx.lineTo(-0.4, -3.6);
    ctx.strokeStyle = shadeHex(body, -0.5);
    ctx.lineWidth = 0.32;
    ctx.stroke();
  }
  const hx = 3.4, hy = -6.5 + peck;
  // neck, iridescent close up
  ell(ctx, 2.3, -4.9 + peck * 0.5, 1.45, 1.6, 0.3, def.neck, null);
  if (ultra) {
    ell(ctx, 2.0, -5.2 + peck * 0.5, 0.9, 1.0, 0.3, 'rgba(190,90,200,0.35)', null);
    ell(ctx, 2.7, -4.6 + peck * 0.5, 0.7, 0.8, 0.3, 'rgba(70,200,150,0.3)', null);
  }
  ell(ctx, hx, hy, 1.55, 1.5, 0, def.head, OUT);
  // beak with a pale cere
  ctx.beginPath();
  ctx.moveTo(hx + 1.3, hy - 0.2); ctx.lineTo(hx + 2.8, hy + 0.3); ctx.lineTo(hx + 1.3, hy + 0.55);
  ctx.closePath();
  ctx.fillStyle = '#3b3640'; ctx.fill();
  if (fine) ell(ctx, hx + 1.35, hy - 0.15, 0.4, 0.25, 0, '#efe9e0', null);
  // eye
  ell(ctx, hx + 0.6, hy - 0.35, 0.42, 0.42, 0, fine ? '#e8822f' : '#222', null);
  if (fine) ell(ctx, hx + 0.65, hy - 0.35, 0.2, 0.2, 0, '#141414', null);
  if (ultra) ell(ctx, hx + 0.55, hy - 0.45, 0.07, 0.07, 0, '#fff', null);
  accessory(ctx, def.accessory, hx, hy, t);
  ctx.restore();
}

function accessory(ctx, kind, hx, hy, t) {
  switch (kind) {
    case 'conductor':
      ctx.beginPath();
      ctx.moveTo(hx - 1.5, hy - 0.9); ctx.lineTo(hx - 1.3, hy - 2.3); ctx.lineTo(hx + 1.4, hy - 2.3); ctx.lineTo(hx + 1.5, hy - 0.9);
      ctx.closePath();
      ctx.fillStyle = '#1f2d4a'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.18; ctx.stroke();
      ctx.fillStyle = '#e1b84a'; ctx.fillRect(hx - 1.5, hy - 1.3, 3, 0.35);
      ell(ctx, hx + 1.7, hy - 0.85, 1.0, 0.3, 0.15, '#111', null);
      ell(ctx, hx, hy - 1.85, 0.25, 0.25, 0, '#e1b84a', null);
      break;
    case 'aviator':
      ctx.beginPath();
      ctx.moveTo(2.4, -4.6);
      ctx.quadraticCurveTo(-0.5, -5.6, -3.4, -4.6 + Math.sin(t * 6) * 0.6);
      ctx.strokeStyle = '#fffdf5'; ctx.lineWidth = 0.75; ctx.stroke();
      ctx.strokeStyle = '#d64545'; ctx.lineWidth = 0.2; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(hx - 1.5, hy - 0.5); ctx.lineTo(hx + 1.3, hy - 0.5);
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 0.45; ctx.stroke();
      ell(ctx, hx + 0.6, hy - 0.45, 0.7, 0.65, 0, 'rgba(150,210,240,0.75)', '#b5893a', 0.3);
      break;
    case 'pearls':
      ctx.fillStyle = '#fbf6ec';
      for (let i = 0; i < 6; i++) {
        const a = 0.2 + i * 0.32;
        ctx.beginPath();
        ctx.arc(2.3 + Math.cos(a) * 1.4, -4.6 + Math.sin(a) * 0.9, 0.28, 0, TAU);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0.6, -2.6, 0.7, Math.PI, 0);
      ctx.strokeStyle = '#a83f7a'; ctx.lineWidth = 0.18; ctx.stroke();
      ctx.fillStyle = '#ff6fb5';
      ctx.fillRect(-0.3, -2.6, 1.8, 1.3);
      ctx.fillStyle = '#e1b84a';
      ctx.fillRect(0.45, -2.3, 0.3, 0.3);
      break;
    case 'baguette':
      ctx.save();
      ctx.translate(hx + 2.2, hy + 0.3);
      ctx.rotate(-0.22);
      ctx.beginPath();
      ctx.ellipse(1.6, 0, 3.6, 0.6, 0, 0, TAU);
      ctx.fillStyle = '#d9a25f'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.16; ctx.stroke();
      ctx.beginPath();
      for (const s of [-0.8, 0.6, 2, 3.4]) { ctx.moveTo(s, -0.3); ctx.lineTo(s + 0.6, 0.15); }
      ctx.strokeStyle = '#f3d39a'; ctx.lineWidth = 0.18; ctx.stroke();
      ctx.restore();
      break;
    case 'party': {
      ctx.beginPath();
      ctx.moveTo(hx - 1.1, hy - 1.1); ctx.lineTo(hx + 1.0, hy - 1.25); ctx.lineTo(hx - 0.3, hy - 4.4);
      ctx.closePath();
      ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.16; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(hx - 0.8, hy - 1.9); ctx.lineTo(hx + 0.65, hy - 2.0);
      ctx.moveTo(hx - 0.55, hy - 2.9); ctx.lineTo(hx + 0.25, hy - 2.95);
      ctx.strokeStyle = '#3bceac'; ctx.lineWidth = 0.4; ctx.stroke();
      ell(ctx, hx - 0.3, hy - 4.5, 0.45, 0.45, 0, '#ff6fb5', null);
      ctx.beginPath();
      ctx.moveTo(2.6, -4.4); ctx.lineTo(1.6, -5.0); ctx.lineTo(1.6, -3.8); ctx.closePath();
      ctx.moveTo(2.6, -4.4); ctx.lineTo(3.6, -5.0); ctx.lineTo(3.6, -3.8); ctx.closePath();
      ctx.fillStyle = '#e8473c'; ctx.fill();
      break;
    }
    default:
      break;
  }
}
