/**
 * Zoom-revealed scenery detail.
 *
 * Scenery draw functions receive `density`, the device pixels per world unit
 * they are being drawn at (the raster scale for cached artwork). Far away, a
 * shop or a flight screen is a few cheap shapes; as the player zooms in,
 * stock appears on shelves and in windows, and boards fill with real rows.
 * Cached artwork is re-rasterised automatically when the camera zooms in, so
 * the extra drawing is paid once per close-up, never per frame at a distance.
 */

/** Stock on shelves, window displays, rows on flight screens. */
export const NEAR = 2.2;
/** Small print: price tags, menus, labels, "calling at" lines. */
export const CLOSE = 4;

export const isNear = (density = 0) => density >= NEAR;
export const isClose = (density = 0) => density >= CLOSE;
