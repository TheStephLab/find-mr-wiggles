/**
 * Offscreen bitmaps used as render caches.
 *
 * Browsers may discard a canvas's pixels behind our back: Chrome loses 2D
 * contexts when the GPU is under memory pressure (and restores them blank),
 * and Safari refuses new canvases once its total canvas memory is spent.
 * Caches must therefore release bitmaps they replace straight away (rather
 * than waiting for garbage collection) and rebuild anything that was lost.
 */
export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return Object.assign(document.createElement('canvas'), { width: w, height: h });
}

/** Free a bitmap's memory now; zero-sized canvases hold no pixels. */
export function releaseCanvas(canvas) {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}

/** Call `onLost` when the browser discards the canvas's pixels (on loss and again on the blank restore). */
export function watchContextLoss(canvas, onLost) {
  if (typeof canvas?.addEventListener !== 'function') return;
  canvas.addEventListener('contextlost', onLost);
  canvas.addEventListener('contextrestored', onLost);
}
