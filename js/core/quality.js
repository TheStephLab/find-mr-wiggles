/**
 * Adaptive render resolution.
 *
 * Phones vary enormously: the same scene can be effortless at 3× on one and a
 * slideshow at 2× on another. The controller watches rendered-frame intervals
 * and main-thread work, stepping the canvas pixel ratio down when frames are
 * slow and back up towards the screen's native density (for extra detail) once
 * there is sustained headroom.
 *
 * Busy time matters as well as the interval: an OS that caps animation at
 * 30 fps (e.g. a battery saver) produces long intervals with an idle main
 * thread, and dropping resolution there would only blur the picture.
 */
export const DPR_STEPS = Object.freeze([1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3]);

const SLOW_INTERVAL = 24; // ms: under ~42 fps
const BUSY_FLOOR = 6; // ms of our own work before a long interval counts as ours
const SLOW_BUSY = 14; // ms: our work alone nearly fills a 60 Hz frame
const FAST_INTERVAL = 18.5; // ms: holding ~60 fps
const FAST_BUSY = 9;
const SETTLE_MS = 1000; // ignore frames while caches re-rasterise after a change
const RETRY_MS = 20000; // how long a level that proved too slow stays off-limits
const SLOW_WINDOWS = 2;
const FAST_WINDOWS = 3;

export function createQualityController({ deviceDpr = 1, startDpr = 2.5, minDpr = 1, maxDpr = 3, window = 30 } = {}) {
  const top = Math.max(1, Math.min(deviceDpr || 1, maxDpr));
  const steps = DPR_STEPS.filter((d) => d >= Math.min(minDpr, top) && d < top);
  steps.push(top);
  let level = 0;
  for (let i = 0; i < steps.length; i++) if (steps[i] <= Math.min(startDpr, top)) level = i;
  let ceiling = steps.length - 1;
  let ceilingUntil = 0;
  let holdUntil = -Infinity;
  let frames = 0, sumInterval = 0, sumBusy = 0, slow = 0, fast = 0;

  function clearWindow() {
    frames = 0;
    sumInterval = 0;
    sumBusy = 0;
  }

  function change(delta, now) {
    level += delta;
    slow = 0;
    fast = 0;
    holdUntil = now + SETTLE_MS;
    clearWindow();
    return true;
  }

  return {
    get dpr() {
      return steps[level];
    },
    get steps() {
      return steps.slice();
    },
    /**
     * Feed one rendered frame: the time since the previous one and how long our
     * own work took. Returns true when `dpr` changed.
     */
    sample(intervalMs, busyMs, now) {
      if (now < holdUntil) return false;
      if (now >= ceilingUntil) ceiling = steps.length - 1;
      frames++;
      sumInterval += Math.min(intervalMs, 100);
      sumBusy += Math.min(busyMs, 100);
      if (frames < window) return false;
      const interval = sumInterval / frames;
      const busy = sumBusy / frames;
      clearWindow();
      if (busy > SLOW_BUSY || (interval > SLOW_INTERVAL && busy > BUSY_FLOOR)) {
        fast = 0;
        if (++slow >= SLOW_WINDOWS && level > 0) {
          ceiling = level - 1;
          ceilingUntil = now + RETRY_MS;
          return change(-1, now);
        }
        return false;
      }
      slow = 0;
      if (interval < FAST_INTERVAL && busy < FAST_BUSY) {
        if (++fast >= FAST_WINDOWS && level < ceiling) return change(1, now);
      } else fast = 0;
      return false;
    },
    /** Forget partial measurements, e.g. after a pause, so stale time is not counted. */
    reset(now) {
      clearWindow();
      slow = 0;
      fast = 0;
      holdUntil = now + SETTLE_MS;
    },
  };
}
