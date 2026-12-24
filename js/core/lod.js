/**
 * Zoom-dependent level of detail.
 *
 * Drawing code asks how many device pixels one local unit covers and adds
 * finer detail only when it would actually be visible. Almost everything
 * that uses this is rasterised into a cache (floor close-ups, sprite atlas
 * buckets, static prop bitmaps), so the extra detail costs a little once per
 * cache entry rather than every frame, and zoomed-out frames pay nothing.
 */

/** Device pixels per local unit under the context's current transform. */
export function pixelScale(ctx) {
  const m = ctx.getTransform?.();
  return m ? Math.hypot(m.a, m.b) : 1;
}

/** Thresholds in device pixels per unit. */
export const DETAIL = Object.freeze({
  /** Surface texture: tile bevels, grout, speckles, box edge highlights. */
  FINE: 2.6,
  /** Close-up texture: fabric weave, seams, feather scallops. */
  ULTRA: 5,
});

/** Small deterministic hash in [0, 1) for stable per-tile/per-item variation. */
export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
