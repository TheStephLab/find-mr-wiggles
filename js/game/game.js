import { createCamera, resizeCamera, screenToWorld, zoomAt, panBy, centreOn } from '../core/camera.js';
import { createQualityController } from '../core/quality.js';
import { createWorld } from './world.js';
import { createRenderer } from './renderer.js';
import { attachInput } from './input.js';

const FOUND_DELAY_MS = 1600;
const DEFAULT_HINT_COOLDOWN_MS = 8000;
// 90–144 Hz screens are paced to ~60 fps: simulating and redrawing the whole crowd
// up to twice as often as a 60 Hz phone costs battery and heat for little visible gain.
const FRAME_MS = 1000 / 60;
const FRAME_SLACK_MS = 2.5;

/**
 * One play-through of a scene: owns the world, camera, render loop, timer,
 * guesses and hints. The UI layer talks to it through the returned API.
 */
export function createGame({ canvas, scene, level, seed, perfFactor = 1, reducedMotion = false, onFound, onGuess, onDiscover, onAutoPause }) {
  const world = createWorld(scene, { level, seed, perfFactor });
  const renderer = createRenderer(canvas, world);
  const rect = canvas.getBoundingClientRect();
  const camera = createCamera({ viewW: rect.width || 800, viewH: rect.height || 600, worldW: world.pictureWidth, worldH: world.pictureHeight });
  const HINT_COOLDOWN_MS = world.difficulty.hintCooldown ?? DEFAULT_HINT_COOLDOWN_MS;
  const tapTolerance = world.difficulty.tapTolerance ?? 1;
  const speed = reducedMotion ? 0.55 : 1;
  // Portrait phones: start zoomed to fill the height rather than showing a thin strip.
  const cover = Math.max(camera.viewW / world.pictureWidth, camera.viewH / world.pictureHeight);
  centreOn(camera, world.pictureWidth / 2, world.pictureHeight / 2, Math.min(cover, camera.minScale * 2.6));

  let state = 'ready'; // ready | running | paused | found | destroyed
  let elapsed = 0;
  let misses = 0;
  let hintsUsed = 0;
  let lastHintAt = -Infinity;
  let hint = null;
  let tween = null;
  let crosshair = false;
  let cursorX = camera.viewW / 2, cursorY = camera.viewH / 2;
  let last = performance.now();
  let due = 0;
  let frame = 0;
  let slowFrames = 0;
  const markers = [];
  const confetti = [];
  let qualityDpr = window.devicePixelRatio || 1;
  let quality = createQualityController({ deviceDpr: qualityDpr });
  let resolutionDirty = false;

  /** Size the backing store to the CSS size × the adaptive pixel ratio (the renderer reads it back). */
  function applyResolution(r = canvas.getBoundingClientRect()) {
    if (!r.width || !r.height) return;
    canvas.width = Math.round(r.width * quality.dpr);
    canvas.height = Math.round(r.height * quality.dpr);
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    if ((window.devicePixelRatio || 1) !== qualityDpr) {
      qualityDpr = window.devicePixelRatio || 1;
      quality = createQualityController({ deviceDpr: qualityDpr });
    }
    applyResolution(r);
    resizeCamera(camera, r.width, r.height);
    cursorX = r.width / 2;
    cursorY = r.height / 2;
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  resize();

  function tweenCamera(toX, toY, toScale, ms = 700) {
    const from = { cx: camera.x + camera.viewW / camera.scale / 2, cy: camera.y + camera.viewH / camera.scale / 2, s: camera.scale };
    tween = { from, to: { cx: toX, cy: toY, s: toScale }, t0: performance.now(), ms };
  }

  function stepTween(now) {
    if (!tween) return;
    const k = Math.min(1, (now - tween.t0) / tween.ms);
    const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    const { from, to } = tween;
    centreOn(camera, from.cx + (to.cx - from.cx) * e, from.cy + (to.cy - from.cy) * e, from.s * (to.s / from.s) ** e);
    if (k >= 1) tween = null;
  }

  function overlay(ctx, cam, t) {
    const now = performance.now();
    if (hint) {
      const age = (now - hint.t0) / 1000;
      if (age > 6) hint = null;
      else {
        const alpha = age < 5 ? 1 : 6 - age;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.setLineDash([18, 12]);
        ctx.lineDashOffset = -t * 30;
        ctx.lineWidth = Math.max(3, 4 / cam.scale);
        ctx.strokeStyle = '#ffd23f';
        ctx.beginPath();
        ctx.arc(hint.x, hint.y, hint.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,210,63,0.08)';
        ctx.fill();
        ctx.restore();
      }
    }
    for (let i = markers.length - 1; i >= 0; i--) {
      const m = markers[i];
      const age = (now - m.t0) / 1000;
      if (age > 1.2) {
        markers.splice(i, 1);
        continue;
      }
      const r = (10 + age * 30) / cam.scale;
      ctx.save();
      ctx.globalAlpha = 1 - age / 1.2;
      ctx.lineWidth = 3 / cam.scale;
      ctx.strokeStyle = m.bonus ? '#ffd23f' : m.person ? '#ff5a5f' : '#ffffff';
      ctx.beginPath();
      ctx.arc(m.x, m.y, r, 0, Math.PI * 2);
      ctx.stroke();
      if (m.person) {
        const s = 8 / cam.scale;
        ctx.beginPath();
        ctx.moveTo(m.x - s, m.y - s);
        ctx.lineTo(m.x + s, m.y + s);
        ctx.moveTo(m.x + s, m.y - s);
        ctx.lineTo(m.x - s, m.y + s);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (state === 'found') {
      const w = world.wigglesPoint();
      const k = world.P.s(world.wiggles.y);
      const pulse = 1 + Math.sin(t * 6) * 0.08;
      ctx.save();
      ctx.lineWidth = Math.max(2.5, 4 / cam.scale);
      ctx.strokeStyle = '#ffd23f';
      ctx.shadowColor = 'rgba(255,210,63,0.9)';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.ellipse(w.x, w.y + 4 * k, 26 * k * pulse, 34 * k * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      for (const p of confetti) {
        ctx.fillStyle = p.c;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillRect(-2, -1, 4, 2);
        ctx.restore();
      }
    }
    if (crosshair && state === 'running') {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const dpr = canvas.width / cam.viewW;
      const cx = cursorX * dpr;
      const cy = cursorY * dpr;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * dpr;
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 4 * dpr;
      ctx.beginPath();
      ctx.arc(cx, cy, 16 * dpr, 0, Math.PI * 2);
      ctx.moveTo(cx - 26 * dpr, cy);
      ctx.lineTo(cx - 8 * dpr, cy);
      ctx.moveTo(cx + 8 * dpr, cy);
      ctx.lineTo(cx + 26 * dpr, cy);
      ctx.moveTo(cx, cy - 26 * dpr);
      ctx.lineTo(cx, cy - 8 * dpr);
      ctx.moveTo(cx, cy + 8 * dpr);
      ctx.lineTo(cx, cy + 26 * dpr);
      ctx.stroke();
      ctx.restore();
    }
  }

  function loop(now) {
    if (state === 'destroyed') return;
    if (now < due - FRAME_SLACK_MS) {
      frame = requestAnimationFrame(loop);
      return;
    }
    due = Math.max(due + FRAME_MS, now);
    const started = performance.now();
    const rawMs = now - last;
    const dt = Math.min(0.05, Math.max(0, rawMs / 1000));
    last = now;
    if (state === 'running') {
      elapsed += Math.max(0, rawMs);
      world.update(dt * speed);
    } else if (state === 'found' || state === 'ready') {
      world.update(dt * speed);
      for (const p of confetti) {
        p.vy += 260 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.r += p.vr * dt;
      }
    }
    stepTween(now);
    // Sprite preparation budget: generous while the start card hides the scene,
    // then adaptive so a heavy frame is followed by a lighter one.
    slowFrames = rawMs > 24 ? Math.min(30, slowFrames + 3) : Math.max(0, slowFrames - 1);
    if (state === 'ready') renderer.setSpriteBudget(22, 48);
    else if (slowFrames > 6) renderer.setSpriteBudget(2, 1);
    else renderer.setSpriteBudget(5, 4);
    // Static scenery is likewise cached behind the start card, then topped up gently.
    renderer.setPropBudget(state === 'ready' ? 16 : 2);
    if (resolutionDirty) {
      resolutionDirty = false;
      applyResolution();
    }
    renderer.render(camera, world.time, (ctx, cam) => overlay(ctx, cam, now / 1000));
    // Adapt only during play: the start card deliberately spends extra time preparing sprites.
    if (state === 'running' && quality.sample(rawMs, performance.now() - started, now)) resolutionDirty = true;
    if (state !== 'paused') frame = requestAnimationFrame(loop);
  }

  function guessAt(sx, sy) {
    if (state !== 'running') return;
    const p = screenToWorld(camera, sx, sy);
    // Harder levels need a more precise tap (tolerance is in screen pixels).
    const tolerance = Math.min(14, (7 * tapTolerance) / camera.scale);
    if (world.isWigglesAt(p.x, p.y, tolerance)) {
      found();
      return;
    }
    const tight = Math.min(5, 3 / camera.scale);
    // Bonus finds are never wrong guesses; the small pigeon gets a friendlier tap area.
    const discovery = world.discoveryAt(p.x, p.y, tight, Math.min(10, 8 / camera.scale));
    if (discovery) {
      markers.push({ x: p.x, y: p.y, t0: performance.now(), person: false, bonus: true });
      onDiscover?.(discovery);
      return;
    }
    const person = world.agentAt(p.x, p.y, tight);
    markers.push({ x: p.x, y: p.y, t0: performance.now(), person: Boolean(person) });
    if (person) misses++;
    onGuess?.({ person, misses });
  }

  function found() {
    state = 'found';
    const w = world.wiggles;
    const head = world.wigglesPoint();
    if (w.poi) w.poi.occupants = Math.max(0, w.poi.occupants - 1);
    w.queue?.leave(w);
    Object.assign(w, { state: 'fixed', mode: 'stand', dir: 'down', action: 'wave', fixedActions: ['wave'], path: null, poi: null, queue: null, sortBias: 0 });
    const colours = ['#ffd23f', '#ff6fb5', '#3bceac', '#5b8def', '#e98a3a', '#8b5cc7'];
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 60 + Math.random() * 140;
      confetti.push({ x: head.x, y: head.y - 14, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: Math.random() * 6, vr: (Math.random() - 0.5) * 12, c: colours[i % colours.length] });
    }
    // Frame him in the upper part of the screen; the results card docks at the bottom.
    const target = Math.max(camera.scale, Math.min(3, camera.maxScale));
    tweenCamera(head.x, head.y + (camera.viewH * 0.24) / target, target, 900);
    navigator.vibrate?.(60);
    setTimeout(() => {
      if (state === 'found') onFound?.({ timeMs: elapsed, misses, hintsUsed, difficulty: world.difficulty.level });
    }, FOUND_DELAY_MS);
  }

  const input = attachInput(canvas, camera, {
    onTap: guessAt,
    onInteract: () => {
      tween = null;
      crosshair = false;
    },
  });

  function moveKeyboardCursor(dx, dy) {
    const towardCentre = (position, centre, delta) => (centre - position) * delta > 0
      ? Math.sign(delta) * Math.min(Math.abs(delta), Math.abs(centre - position)) : 0;
    const cx = towardCentre(cursorX, camera.viewW / 2, dx);
    const cy = towardCentre(cursorY, camera.viewH / 2, dy);
    cursorX += cx; cursorY += cy;
    dx -= cx; dy -= cy;
    const x = camera.x, y = camera.y;
    panBy(camera, -dx, -dy);
    // Once the camera reaches an edge, move the reticle over the remaining
    // picture instead of making edge targets unreachable to keyboard players.
    cursorX = Math.max(0, Math.min(camera.viewW, cursorX + dx - (camera.x - x) * camera.scale));
    cursorY = Math.max(0, Math.min(camera.viewH, cursorY + dy - (camera.y - y) * camera.scale));
  }

  function onKey(e) {
    if (state !== 'running') return;
    const step = 80;
    const k = e.key;
    if (!crosshair) { cursorX = camera.viewW / 2; cursorY = camera.viewH / 2; }
    let handled = true;
    if (k === 'ArrowLeft' || k === 'a') moveKeyboardCursor(-step, 0);
    else if (k === 'ArrowRight' || k === 'd') moveKeyboardCursor(step, 0);
    else if (k === 'ArrowUp' || k === 'w') moveKeyboardCursor(0, -step);
    else if (k === 'ArrowDown' || k === 's') moveKeyboardCursor(0, step);
    else if (k === '+' || k === '=') zoomAt(camera, cursorX, cursorY, 1.3);
    else if (k === '-' || k === '_') zoomAt(camera, cursorX, cursorY, 1 / 1.3);
    else if (k === 'Enter' || k === ' ') guessAt(cursorX, cursorY);
    else handled = false;
    if (handled) {
      crosshair = true;
      tween = null;
      e.preventDefault();
    }
  }
  canvas.addEventListener('keydown', onKey);

  function onVisibility() {
    if (document.hidden && state === 'running') onAutoPause?.();
  }
  document.addEventListener('visibilitychange', onVisibility);

  frame = requestAnimationFrame(loop);

  return {
    world,
    camera,
    get renderStats() { return { ...renderer.stats, cachePixels: renderer.cachePixels, dpr: quality.dpr }; },
    get state() {
      return state;
    },
    get sprites() {
      return renderer.sprites;
    },
    get elapsed() {
      return elapsed;
    },
    get stats() {
      return { timeMs: elapsed, misses, hintsUsed };
    },
    start() {
      if (state === 'ready') {
        state = 'running';
        last = performance.now();
        quality.reset(last);
      }
      canvas.focus({ preventScroll: true });
    },
    pause() {
      if (state !== 'running') return;
      state = 'paused';
      cancelAnimationFrame(frame);
    },
    resume() {
      if (state !== 'paused') return;
      state = 'running';
      last = performance.now();
      quality.reset(last);
      frame = requestAnimationFrame(loop);
      canvas.focus({ preventScroll: true });
    },
    zoomBy(factor) {
      tween = null;
      zoomAt(camera, camera.viewW / 2, camera.viewH / 2, factor);
    },
    /** Returns false while the hint is cooling down. */
    hint() {
      if (state !== 'running') return false;
      const now = performance.now();
      if (now - lastHintAt < HINT_COOLDOWN_MS) return false;
      lastHintAt = now;
      hintsUsed++;
      const w = world.wigglesPoint();
      const base = Math.min(world.pictureWidth, world.pictureHeight) * 0.3;
      const r = Math.max(70, base / (1 + (hintsUsed - 1) * 0.8));
      const a = Math.random() * Math.PI * 2;
      const off = Math.random() * r * 0.55;
      hint = { x: w.x + Math.cos(a) * off, y: w.y + Math.sin(a) * off, r, t0: now };
      const fit = Math.min(camera.viewW, camera.viewH) / (r * 2.6);
      tweenCamera(hint.x, hint.y, Math.max(camera.minScale, Math.min(fit, camera.maxScale)), 800);
      return true;
    },
    hintCooldownLeft() {
      return Math.max(0, HINT_COOLDOWN_MS - (performance.now() - lastHintAt));
    },
    destroy() {
      state = 'destroyed';
      cancelAnimationFrame(frame);
      input.detach();
      resizeObserver.disconnect();
      canvas.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
