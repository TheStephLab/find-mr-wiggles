/**
 * Reusable prop drawings shared by scenes. 2D helpers draw flat artwork
 * (signs, shop fronts); the 3D props take the projection `P` and a ground
 * height `z`. Keep them cheap: they run every frame when on screen.
 */
import { drawBox, onFront, poly, sideQuad, topQuad, shadow } from './draw3d.js';
import { isNear, isClose } from './detail.js';
import { pixelScale, DETAIL, hash2 } from '../core/lod.js';

export const OUT = '#2a2230';
export const FONT = '"Grandstander", "Trebuchet MS", "Segoe UI", system-ui, sans-serif';

const shadeCache = new Map();
export function shade(hex, amount) {
  const key = hex + amount;
  if (shadeCache.has(key)) return shadeCache.get(key);
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount)));
  const out = `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
  shadeCache.set(key, out);
  return out;
}

export function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

export function box(ctx, x, y, w, h, fill, stroke = OUT, lw = 1, r = 0) {
  rrect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

export function text(ctx, str, x, y, { size = 12, colour = '#222', align = 'center', weight = 'bold', baseline = 'middle', maxWidth } = {}) {
  // Text is the most expensive thing to rasterise: below ~3.5px tall it reads as a smudge anyway.
  const m = ctx.getTransform();
  const px = size * Math.hypot(m.a, m.b);
  if (px < 3.5) {
    const w = Math.min(maxWidth ?? Infinity, str.length * size * 0.55);
    const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    ctx.globalAlpha *= 0.55;
    ctx.fillStyle = colour;
    ctx.fillRect(x0, y - size * 0.3, w, size * 0.6);
    ctx.globalAlpha /= 0.55;
    return;
  }
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y, maxWidth);
}

/** Checkerboard tiles (flat floor), only for the visible part of `rect`. */
export function tiles(ctx, rect, size, c1, c2, view = rect) {
  ctx.fillStyle = c1;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  const x0 = Math.max(rect.x, Math.floor((view.x - rect.x) / size) * size + rect.x);
  const y0 = Math.max(rect.y, Math.floor((view.y - rect.y) / size) * size + rect.y);
  const x1 = Math.min(rect.x + rect.w, view.x + view.w);
  const y1 = Math.min(rect.y + rect.h, view.y + view.h);
  ctx.fillStyle = c2;
  for (let y = y0; y < y1; y += size) {
    const row = Math.round((y - rect.y) / size);
    for (let x = x0; x < x1; x += size) {
      const col = Math.round((x - rect.x) / size);
      if ((row + col) % 2 === 0) ctx.fillRect(x, y, Math.min(size, rect.x + rect.w - x), Math.min(size, rect.y + rect.h - y));
    }
  }
  if (pixelScale(ctx) * size >= 40 && pixelScale(ctx) >= DETAIL.FINE) tileDetail(ctx, rect, size, x0, y0, x1, y1);
}

/**
 * Close-up tile finish: grout, a bevel highlight, speckles and the odd
 * hairline crack. Only drawn into zoomed-in floor caches, and only for the
 * visible tiles, so its cost is bounded by the close-up bitmap size.
 */
function tileDetail(ctx, rect, size, x0, y0, x1, y1) {
  const xe = rect.x + rect.w, ye = rect.y + rect.h;
  const g = Math.max(0.35, size * 0.018);
  ctx.beginPath();
  for (let x = x0; x <= x1 && x <= xe; x += size) { ctx.moveTo(x, Math.max(rect.y, y0)); ctx.lineTo(x, Math.min(ye, y1)); }
  for (let y = y0; y <= y1 && y <= ye; y += size) { ctx.moveTo(Math.max(rect.x, x0), y); ctx.lineTo(Math.min(xe, x1), y); }
  ctx.strokeStyle = 'rgba(60,45,30,0.16)';
  ctx.lineWidth = g;
  ctx.stroke();
  ctx.beginPath();
  for (let y = y0; y < y1; y += size) {
    for (let x = x0; x < x1; x += size) {
      ctx.moveTo(x + g, Math.min(ye, y + size) - g);
      ctx.lineTo(x + g, y + g);
      ctx.lineTo(Math.min(xe, x + size) - g, y + g);
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = g * 0.8;
  ctx.stroke();
  const dot = size * 0.035;
  ctx.fillStyle = 'rgba(70,55,40,0.1)';
  for (let y = y0; y < y1; y += size) {
    for (let x = x0; x < x1; x += size) {
      const col = Math.round(x / size), row = Math.round(y / size);
      for (let i = 0; i < 3; i++) {
        const sx = x + hash2(col * 3 + i, row) * (size - dot), sy = y + hash2(row * 5 + i, col) * (size - dot);
        if (sx < xe && sy < ye) ctx.fillRect(sx, sy, dot * (1 + i * 0.2), dot * (1 + (i % 2) * 0.2));
      }
      if (hash2(col, row * 7) < 0.06) {
        const cx = x + size * 0.25, cy = y + size * (0.3 + hash2(row, col) * 0.4);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + size * 0.2, cy + size * 0.08);
        ctx.lineTo(cx + size * 0.32, cy - size * 0.05);
        ctx.lineTo(cx + size * 0.5, cy + size * 0.04);
        ctx.strokeStyle = 'rgba(60,45,30,0.22)';
        ctx.lineWidth = g * 0.6;
        ctx.stroke();
      }
    }
  }
}

/** Grid lines (paving, carpet seams). */
export function gridLines(ctx, rect, size, colour, view = rect, lw = 1) {
  const x0 = Math.max(rect.x, Math.ceil((view.x - rect.x) / size) * size + rect.x);
  const y0 = Math.max(rect.y, Math.ceil((view.y - rect.y) / size) * size + rect.y);
  const seams = (o) => {
    ctx.beginPath();
    for (let x = x0; x < Math.min(rect.x + rect.w, view.x + view.w); x += size) {
      ctx.moveTo(x + o, rect.y);
      ctx.lineTo(x + o, rect.y + rect.h);
    }
    for (let y = y0; y < Math.min(rect.y + rect.h, view.y + view.h); y += size) {
      ctx.moveTo(rect.x, y + o);
      ctx.lineTo(rect.x + rect.w, y + o);
    }
  };
  seams(0);
  ctx.strokeStyle = colour;
  ctx.lineWidth = lw;
  ctx.stroke();
  // Close up, each seam gets a catch-light on its far edge so slabs read as bevelled.
  if (pixelScale(ctx) >= DETAIL.FINE) {
    seams(lw * 0.9);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = lw * 0.6;
    ctx.stroke();
  }
}

/** Simulation seconds from 10:08; pausing and reduced motion affect every live clock equally. */
export function clockFace(ctx, cx, cy, r, time = 0) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#fffdf3';
  ctx.fill();
  ctx.strokeStyle = '#3a2e1e';
  ctx.lineWidth = r * 0.14;
  ctx.stroke();
  const seconds = 10 * 3600 + 8 * 60 + time;
  const h = seconds / 3600;
  const m = seconds / 60;
  const s = seconds;
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * r * .79, cy - Math.cos(a) * r * .79);
    ctx.lineTo(cx + Math.sin(a) * r * .89, cy - Math.cos(a) * r * .89);
    ctx.lineWidth = r * .045; ctx.strokeStyle = '#343b40'; ctx.stroke();
  }
  const hand = (angle, len, w, colour) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.sin(angle) * len, cy - Math.cos(angle) * len);
    ctx.strokeStyle = colour;
    ctx.lineWidth = w;
    ctx.stroke();
  };
  hand((h / 12) * Math.PI * 2, r * 0.5, r * 0.12, '#222');
  hand((m / 60) * Math.PI * 2, r * 0.75, r * 0.08, '#222');
  hand((s / 60) * Math.PI * 2, r * 0.84, Math.max(.8, r * .055), '#c0392b');
}

// --------------------------------------------------------------- 3D furniture
/** Bench whose seat spans x..x+w at depth y-8..y, with a slatted backrest. */
export function bench3d(ctx, P, x, y, w, facing, wood, z) {
  shadow(ctx, P, x, y - 8, w, 8, z);
  for (const lx of [x + 3, x + w - 6]) drawBox(ctx, P, { x: lx, y: y - 7, w: 3, d: 6, h: 9, z }, { front: '#4a4a4a', stroke: null });
  const backrest = (by) => {
    for (const px of [x + 2, x + w - 5]) drawBox(ctx, P, { x: px, y: by, w: 3, d: 2, h: 22, z: z + 9 }, { front: '#4a4a4a', stroke: null });
    for (const sz of [z + 17, z + 25]) drawBox(ctx, P, { x, y: by, w, d: 2, h: 5, z: sz }, { front: wood, lw: 0.6 });
  };
  if (facing === 'down') backrest(y - 9);
  drawBox(ctx, P, { x, y: y - 8, w, d: 8, h: 3, z: z + 9 }, { front: shade(wood, -0.15), top: shade(wood, 0.15) });
  if (facing === 'up') backrest(y - 0.5);
}

/** Potted plant: a 3D pot with a camera-facing bush. */
export function plant3d(ctx, P, x, y, size, leaf, z) {
  const r = 9 * size;
  shadow(ctx, P, x - r, y - r * 0.6, r * 2, r * 1.2, z);
  drawBox(ctx, P, { x: x - r * 0.8, y: y - r * 0.6, w: r * 1.6, d: r * 1.2, h: 15 * size, z }, { front: '#b76b3e' });
  onFront(ctx, P, x, y, z, (c) => {
    const blobs = [[0, -36, 11], [-9, -28, 8], [9, -28, 8], [-5, -44, 7], [6, -42, 7]];
    for (const [dx, dy, rr] of blobs) {
      c.beginPath();
      c.arc(dx * size, dy * size, rr * size, 0, Math.PI * 2);
      c.fillStyle = leaf;
      c.fill();
      c.strokeStyle = shade(leaf, -0.35);
      c.lineWidth = 0.7;
      c.stroke();
    }
    c.fillStyle = shade(leaf, 0.3);
    c.beginPath();
    c.arc(-3 * size, -39 * size, 3 * size, 0, Math.PI * 2);
    c.fill();
  });
}

export function pillar3d(ctx, P, x, y, h, w, colour, z) {
  const half = w / 2;
  shadow(ctx, P, x - half, y - half, w, w, z, 0.2);
  drawBox(ctx, P, { x: x - half - 3, y: y - half - 3, w: w + 6, d: w + 6, h: 8, z }, { front: shade(colour, -0.08) });
  drawBox(ctx, P, { x: x - half, y: y - half, w, d: w, h, z }, { front: colour, top: shade(colour, 0.2) });
  onFront(ctx, P, x - half, y + half, z, (c) => {
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.fillRect(3, -h, 3, h - 8);
    c.fillStyle = 'rgba(0,0,0,0.08)';
    c.fillRect(w - 6, -h, 4, h - 8);
  });
  drawBox(ctx, P, { x: x - half - 3, y: y - half - 3, w: w + 6, d: w + 6, h: 7, z: z + h - 7 }, { front: shade(colour, -0.08) });
}

export function bin3d(ctx, P, x, y, colour, z) {
  drawBox(ctx, P, { x: x - 6, y: y - 6, w: 12, d: 10, h: 16, z }, { front: colour });
  drawBox(ctx, P, { x: x - 7, y: y - 7, w: 14, d: 12, h: 2, z: z + 16 }, { front: shade(colour, 0.2) });
}

export function machine3d(ctx, P, x, y, w, h, colour, screen, label, z) {
  shadow(ctx, P, x, y - 12, w, 12, z);
  drawBox(ctx, P, { x, y: y - 12, w, d: 12, h, z }, { front: colour });
  onFront(ctx, P, x, y, z, (c) => {
    box(c, 4, -h + 6, w - 8, h * 0.32, screen, OUT, 0.6, 1);
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.fillRect(6, -h + 8, (w - 12) * 0.4, 2);
    c.fillStyle = '#222';
    c.fillRect(w / 2 - 5, -h * 0.4, 10, 2);
    c.fillRect(5, -14, w - 10, 6);
    if (label) text(c, label, w / 2, -h - 6, { size: 7, colour: '#222' });
  });
}

export function lampPost3d(ctx, P, x, y, h, colour, z) {
  onFront(ctx, P, x, y, z, (c) => {
    c.fillStyle = 'rgba(0,0,0,0.15)';
    c.beginPath();
    c.ellipse(0, 0, 6, 2, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = colour;
    c.fillRect(-1.5, -h, 3, h);
    box(c, -4, -5, 8, 5, colour, null);
    box(c, -6, -h - 9, 12, 10, '#f6e7a7', OUT, 0.8, 3);
  });
}

/**
 * Free-standing kiosk. Back unit (with shelves and awning) and the counter are separate sorted parts.
 * Zoomed in (`density`, see detail.js), the shelves fill with recognisable stock and, closer still,
 * price tags; the counter gains a till and a little menu.
 */
export function kioskBack3d(ctx, P, k, z, density = 0) {
  const { x, y, w, d, colour, colour2, name } = k;
  const near = isNear(density);
  shadow(ctx, P, x, y - 6, w, d + 6, z);
  drawBox(ctx, P, { x, y: y - 6, w, d: 6, h: 50, z }, { front: shade(colour, -0.25) });
  onFront(ctx, P, x, y, z, (c) => {
    for (let row = 0; row < 2; row++) {
      const sy = -44 + row * 16;
      c.fillStyle = '#7a5a3a';
      c.fillRect(4, sy + 11, w - 8, 2);
      if (near) stock(c, k.goods, 6, sy, w - 12, 11, row, isClose(density));
      else goods(c, k.goods, 6, sy, w - 12, 11, row);
    }
  });
  // side panels
  drawBox(ctx, P, { x, y, w: 3, d: d - 8, h: 50, z }, { front: shade(colour, -0.1) });
  drawBox(ctx, P, { x: x + w - 3, y, w: 3, d: d - 8, h: 50, z }, { front: shade(colour, -0.1) });
  // sloped, striped awning
  const stripes = Math.max(4, Math.round(w / 12));
  const yb = y - 8;
  const yf = y + d * 0.55;
  for (let i = 0; i < stripes; i++) {
    const x0 = x - 5 + (i * (w + 10)) / stripes;
    const x1 = x - 5 + ((i + 1) * (w + 10)) / stripes;
    poly(ctx, [P.pt(x0, yb, z + 66), P.pt(x1, yb, z + 66), P.pt(x1, yf, z + 55), P.pt(x0, yf, z + 55)], i % 2 ? colour2 : '#ffffff', null);
  }
  poly(ctx, [P.pt(x - 5, yb, z + 66), P.pt(x + w + 5, yb, z + 66), P.pt(x + w + 5, yf, z + 55), P.pt(x - 5, yf, z + 55)], null, OUT, 0.8);
  onFront(ctx, P, x - 5, yf, z + 55, (c) => {
    const sw = (w + 10) / stripes;
    c.beginPath();
    for (let i = 0; i < stripes; i++) {
      c.moveTo(i * sw, 0);
      c.arc(i * sw + sw / 2, 0, sw / 2, Math.PI, 0, true);
    }
    c.fillStyle = colour2;
    c.fill();
    c.strokeStyle = OUT;
    c.lineWidth = 0.6;
    c.stroke();
  });
  onFront(ctx, P, x + w / 2, yb, z + 66, (c) => {
    const bw = Math.min(w * 0.9, 88);
    box(c, -bw / 2, -15, bw, 14, colour, OUT, 0.8, 3);
    text(c, name, 0, -8, { size: 8, colour: '#fff', maxWidth: bw - 6 });
  });
}

export function kioskFront3d(ctx, P, k, z, density = 0) {
  const { x, y, w, d, colour } = k;
  const fy = y + d;
  drawBox(ctx, P, { x, y: fy - 8, w, d: 8, h: 18, z }, { front: colour, top: '#f3eadb' });
  onFront(ctx, P, x, fy, z, (c) => {
    c.fillStyle = 'rgba(255,255,255,0.18)';
    for (let i = 1; i < 4; i++) c.fillRect((i * w) / 4 - 1, -16, 2, 13);
    if (isClose(density)) menuCard(c, k, w);
  });
  onFront(ctx, P, x + 4, fy - 4, z + 18, (c) => {
    if (!isNear(density)) return goods(c, k.goods, 0, -8, w - 8, 8, 2);
    goods(c, k.goods, 0, -8, w * 0.62, 8, 2);
    till(c, w - 26);
  });
}

const MENUS = {
  coffee: [['Flat white', '2.60'], ['Latte', '2.80'], ['Pot of tea', '1.90']],
  bread: [['Sourdough', '3.20'], ['Iced bun', '0.90'], ['Pork pie', '3.50']],
  flowers: [['Tulips', '4.00'], ['Roses', '6.50'], ['Posy', '3.00']],
  books: [['Paperback', '7.99'], ['Map', '4.50'], ['Comic', '2.99']],
  news: [['Paper', '1.20'], ['Puzzles', '2.50'], ['Magazine', '3.80']],
  sweets: [['Fudge', '1.50'], ['Toffee', '1.20'], ['Lolly', '0.80']],
  bottles: [['Lemonade', '1.80'], ['Juice', '2.20'], ['Water', '1.00']],
};
const TICKETS = [['Single', '4.20'], ['Return', '7.80'], ['Day rover', '12.00']];

/** A small price list pinned to the counter front. */
function menuCard(c, k, w) {
  const lines = /ticket/i.test(k.name) ? TICKETS : MENUS[k.goods] ?? MENUS.sweets;
  const cw = Math.min(30, w * 0.34);
  box(c, 4, -16, cw, 13, '#2d2a26', '#f3eadb', 0.4, 1);
  lines.forEach(([item, price], i) => {
    text(c, item, 6, -13.6 + i * 3.6, { size: 2.4, colour: '#f3eadb', align: 'left', weight: 'normal', maxWidth: cw - 11 });
    text(c, price, 2 + cw, -13.6 + i * 3.6, { size: 2.4, colour: '#f6c445', align: 'right', weight: 'normal' });
  });
}

/** Cash register with a little receipt and keypad, standing on the counter. */
function till(c, x) {
  box(c, x, -7, 16, 7, '#3b4250', OUT, 0.5, 1);
  box(c, x + 2, -12, 10, 5, '#2a3a46', OUT, 0.4, 1);
  c.fillStyle = '#9ff09a';
  c.fillRect(x + 3, -11, 8, 2.4);
  c.fillStyle = '#c9ced6';
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) c.fillRect(x + 3 + i * 3.6, -5.6 + j * 2.4, 2.4, 1.6);
  c.fillStyle = '#fffdf6';
  c.fillRect(x + 12.5, -10, 2.5, 3.5);
}

/**
 * Close-up shelf stock: the same goods as `goods()`, but each item recognisable
 * (scored loaves, lidded cups, labelled bottles, sweet jars, bucketed flowers, titled spines)
 * and stacked two deep; `tags` adds price tags along the shelf edge.
 */
function stock(c, type, x, y, w, h, row, tags) {
  const n = Math.max(2, Math.floor(w / 9));
  const step = w / n;
  const base = y + h;
  for (let i = 0; i < n; i++) {
    const gx = x + (i + 0.5) * step;
    const seed = (i * 7 + row * 13) % 5;
    switch (type) {
      case 'bread': {
        // a stacked pair of loaves with scored tops, or croissants
        for (const [dy, s] of [[-2.6, 1], [-6.2, 0.8]]) {
          if (seed % 3 === 2) {
            c.fillStyle = '#d8913f';
            c.beginPath(); c.ellipse(gx, base + dy, 3.4 * s, 1.8 * s, 0, Math.PI, 0); c.fill();
            c.strokeStyle = '#a5652a'; c.lineWidth = 0.35;
            for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(gx + k * 1.2 * s, base + dy - 1.7 * s); c.lineTo(gx + k * 1.4 * s, base + dy); c.stroke(); }
          } else {
            c.fillStyle = ['#d89a52', '#c7823f', '#e8b56a'][seed % 3];
            c.beginPath(); c.ellipse(gx, base + dy, 3.6 * s, 2.4 * s, 0, 0, Math.PI * 2); c.fill();
            c.strokeStyle = '#f6d9a8'; c.lineWidth = 0.4;
            for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(gx + k * 1.4 * s - 0.6, base + dy - 1.4 * s); c.lineTo(gx + k * 1.4 * s + 0.6, base + dy + 0.6 * s); c.stroke(); }
          }
        }
        break;
      }
      case 'coffee': {
        // stacked takeaway cups (lid, sleeve) and a jar of beans
        if (seed % 3 === 0) {
          box(c, gx - 2.6, base - 8, 5.2, 8, 'rgba(220,235,240,0.75)', '#7b8a91', 0.3, 0.8);
          c.fillStyle = '#4a2c1a';
          for (let k = 0; k < 9; k++) c.fillRect(gx - 2 + (k % 3) * 1.4, base - 6.6 + Math.floor(k / 3) * 2, 1.1, 1.4);
          c.fillStyle = '#7a5a3a'; c.fillRect(gx - 2.8, base - 9, 5.6, 1.2);
        } else {
          for (const dy of [0, -5]) {
            c.fillStyle = '#f4efe6'; c.fillRect(gx - 1.8, base - 4.6 + dy, 3.6, 4.6);
            c.fillStyle = seed % 2 ? '#b07a4f' : '#3b9290'; c.fillRect(gx - 1.9, base - 3.4 + dy, 3.8, 1.6);
            c.fillStyle = '#5a3a26'; c.fillRect(gx - 2.1, base - 5.2 + dy, 4.2, 0.8);
          }
        }
        break;
      }
      case 'flowers': {
        // a zinc bucket of three blooms with leaves
        box(c, gx - 2.6, base - 4, 5.2, 4, '#9aa3ad', '#5b6470', 0.3, 0.6);
        for (let k = -1; k <= 1; k++) {
          c.strokeStyle = '#3f8f4a'; c.lineWidth = 0.45;
          c.beginPath(); c.moveTo(gx + k * 0.8, base - 4); c.lineTo(gx + k * 1.8, base - 8.5 - (k === 0 ? 1.2 : 0)); c.stroke();
          c.fillStyle = ['#e84a6f', '#f6c445', '#9b5de5', '#ff8c42', '#ffffff'][(seed + k + 5) % 5];
          c.beginPath(); c.arc(gx + k * 1.8, base - 9 - (k === 0 ? 1.2 : 0), 1.5, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#ffe07a';
          c.beginPath(); c.arc(gx + k * 1.8, base - 9 - (k === 0 ? 1.2 : 0), 0.45, 0, Math.PI * 2); c.fill();
        }
        break;
      }
      case 'books':
      case 'news': {
        if (type === 'news' && seed % 2) {
          // folded newspapers with headlines
          for (const dy of [0, -2.2]) {
            box(c, gx - 3.6, base - 2 + dy, 7.2, 2, '#f1ede2', '#8d877a', 0.25);
            c.fillStyle = '#2a2230'; c.fillRect(gx - 3, base - 1.6 + dy, 4, 0.5);
          }
          box(c, gx - 3, base - 9.5, 6, 5, '#f1ede2', '#8d877a', 0.25);
          c.fillStyle = '#c0392b'; c.fillRect(gx - 2.5, base - 9, 5, 1.1);
          c.fillStyle = '#6c6a63'; for (let k = 0; k < 3; k++) c.fillRect(gx - 2.5, base - 7.4 + k * 0.9, 5, 0.35);
        } else {
          // a row of spines of different heights with title bands
          for (let k = 0; k < 3; k++) {
            const bh = 6.5 + ((seed + k * 3) % 4) * 0.8;
            const colour = ['#c0392b', '#2980b9', '#27ae60', '#f39c12', '#8e44ad'][(seed + k) % 5];
            box(c, gx - 3.3 + k * 2.2, base - bh, 2.1, bh, colour, 'rgba(0,0,0,0.35)', 0.2);
            c.fillStyle = 'rgba(255,255,255,0.7)';
            c.fillRect(gx - 3 + k * 2.2, base - bh + 1.2, 1.5, 0.5);
            c.fillRect(gx - 3 + k * 2.2, base - 1.6, 1.5, 0.35);
          }
        }
        break;
      }
      case 'sweets': {
        // a glass jar of mixed sweets with a lid
        box(c, gx - 3, base - 8, 6, 8, 'rgba(230,245,250,0.55)', '#8fa7b0', 0.3, 1.2);
        for (let k = 0; k < 7; k++) {
          c.fillStyle = ['#ff6fb5', '#ffd23f', '#3bceac', '#ee4266', '#7b5ea7'][(seed + k) % 5];
          c.beginPath(); c.arc(gx - 1.6 + (k % 3) * 1.6, base - 1.4 - Math.floor(k / 3) * 1.7, 0.75, 0, Math.PI * 2); c.fill();
        }
        c.fillStyle = ['#c9476e', '#3b9290', '#e0b64e'][seed % 3];
        c.fillRect(gx - 3.3, base - 9.2, 6.6, 1.4);
        break;
      }
      case 'bottles': {
        for (let k = 0; k < 2; k++) {
          const bx = gx - 1.8 + k * 3.6;
          const glass = ['#7fb7d9', '#e3c55b', '#c86b85', '#6fbf73', '#e9e2d0'][(seed + k) % 5];
          box(c, bx - 1.4, base - 7.5, 2.8, 7.5, glass, 'rgba(0,0,0,0.3)', 0.2, 0.8);
          c.fillStyle = glass; c.fillRect(bx - 0.6, base - 10, 1.2, 2.6);
          c.fillStyle = '#3b4250'; c.fillRect(bx - 0.7, base - 10.6, 1.4, 0.8);
          c.fillStyle = '#fffaf0'; c.fillRect(bx - 1.4, base - 5.2, 2.8, 2.2);
          c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(bx - 1, base - 7, 0.4, 5);
        }
        break;
      }
      default:
        c.fillStyle = '#ccc';
        c.fillRect(gx - 2.5, base - 6, 5, 6);
    }
    if (tags && i % 2 === 0) {
      box(c, gx - 2.2, base + 0.4, 4.4, 2.4, '#fffdf6', '#9a8b74', 0.2);
      text(c, `${1 + ((seed * 3 + row) % 4)}.${(seed * 25) % 100 || '00'}`.slice(0, 4), gx, base + 1.6, { size: 1.6, colour: '#c0392b' });
    }
  }
}

function goods(ctx, type, x, y, w, h, row) {
  const n = Math.max(2, Math.floor(w / 7));
  for (let i = 0; i < n; i++) {
    const gx = x + (i + 0.5) * (w / n);
    const seed = (i * 7 + row * 13) % 5;
    switch (type) {
      case 'bread':
        ctx.fillStyle = ['#d89a52', '#c7823f', '#e8b56a'][seed % 3];
        ctx.beginPath();
        ctx.ellipse(gx, y + h - 3, 3, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'coffee':
        ctx.fillStyle = seed % 2 ? '#f4efe6' : '#5a3a26';
        ctx.fillRect(gx - 1.6, y + h - 6, 3.2, 5);
        break;
      case 'flowers':
        ctx.fillStyle = '#3f8f4a';
        ctx.fillRect(gx - 0.5, y + h - 6, 1, 6);
        ctx.fillStyle = ['#e84a6f', '#f6c445', '#9b5de5', '#ff8c42', '#ffffff'][seed];
        ctx.beginPath();
        ctx.arc(gx, y + h - 7, 2.4, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'books':
      case 'news':
        ctx.fillStyle = ['#c0392b', '#2980b9', '#27ae60', '#f39c12', '#8e44ad'][seed];
        ctx.fillRect(gx - 2, y + h - 8, 4, 8);
        break;
      case 'sweets':
        ctx.fillStyle = ['#ff6fb5', '#ffd23f', '#3bceac', '#ee4266', '#7b5ea7'][seed];
        ctx.beginPath();
        ctx.arc(gx, y + h - 3, 2.6, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'bottles':
        ctx.fillStyle = ['#7fb7d9', '#e3c55b', '#c86b85', '#6fbf73', '#e9e2d0'][seed];
        ctx.fillRect(gx - 1.4, y + h - 8, 2.8, 8);
        ctx.fillRect(gx - 0.6, y + h - 10, 1.2, 2);
        break;
      default:
        ctx.fillStyle = '#ccc';
        ctx.fillRect(gx - 2, y + h - 5, 4, 5);
    }
  }
}

// --------------------------------------------------------------- stairways
/** Escalator rising from (yBottom, zBottom) at the near end to (yTop, zTop) at the far end. */
export function drawEscalator(ctx, P, rect, dir, zTop, zBottom, t) {
  const { x, y: y0, w, h } = rect;
  const y1 = y0 + h;
  const xl = x - 5;
  const xr = x + w + 5;
  const band = (bx) => poly(ctx, [P.pt(bx, y0 - 8, zTop + 13), P.pt(bx, y1 + 6, zBottom + 13), P.pt(bx, y1 + 6, zBottom), P.pt(bx, y0 - 8, zTop - 10)], '#5b6470', '#2a2230', 0.8);
  // far side panel first, then the steps, then the panel nearest the camera's centre line
  const farSide = x + w / 2 < P.cx ? xl : xr;
  const nearSide = farSide === xl ? xr : xl;
  band(farSide);
  poly(ctx, [P.pt(x, y0 - 6, zTop), P.pt(x + w, y0 - 6, zTop), P.pt(x + w, y1 + 4, zBottom), P.pt(x, y1 + 4, zBottom)], '#c9ced6', '#5b6470', 0.8);
  const gap = 6;
  const offset = ((t * 30) % gap) * (dir === 'up' ? -1 : 1);
  ctx.strokeStyle = '#8c939e';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let yy = y0 + ((offset % gap) + gap) % gap; yy < y1; yy += gap) {
    const zz = zTop + ((yy - y0) / h) * (zBottom - zTop);
    const a = P.pt(x, yy, zz);
    const b = P.pt(x + w, yy, zz);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
  }
  ctx.stroke();
  for (const [yy, zz] of [[y0 - 6, zTop], [y1 + 4, zBottom]]) {
    const a = P.pt(x, yy, zz);
    const b = P.pt(x + w, yy, zz);
    ctx.strokeStyle = '#e2b007';
    ctx.lineWidth = 2 * P.s(yy);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  band(nearSide);
  for (const hx of [xl, xr]) {
    const a = P.pt(hx, y0 - 8, zTop + 14);
    const b = P.pt(hx, y1 + 6, zBottom + 14);
    ctx.strokeStyle = '#1d1f24';
    ctx.lineWidth = 3 * P.s(y1);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  const arrowY = dir === 'up' ? y1 - 12 : y0 + 12;
  const arrowZ = zTop + ((arrowY - y0) / h) * (zBottom - zTop);
  onFront(ctx, P, x + w / 2, arrowY, arrowZ, (c) => {
    c.fillStyle = 'rgba(30,140,60,0.9)';
    c.beginPath();
    if (dir === 'up') {
      c.moveTo(0, -7);
      c.lineTo(5, 0);
      c.lineTo(-5, 0);
    } else {
      c.moveTo(0, 0);
      c.lineTo(5, -7);
      c.lineTo(-5, -7);
    }
    c.fill();
  });
}

export function drawTravelator(ctx, P, rect, dir, z, t) {
  const { x, y, w, h } = rect;
  drawBox(ctx, P, { x, y, w, d: h, h: 3, z }, { front: '#5b6470', top: '#7d8590' });
  const gap = 6;
  const offset = ((t * 42) % gap) * (dir === 'right' ? 1 : -1);
  ctx.strokeStyle = '#9aa2ad';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let xx = x + 4 + ((offset % gap) + gap) % gap; xx < x + w - 4; xx += gap) {
    const a = P.pt(xx, y + 3, z + 3);
    const b = P.pt(xx, y + h - 3, z + 3);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
  }
  ctx.stroke();
  drawBox(ctx, P, { x, y: y - 2, w, d: 3, h: 13, z }, { front: '#3b4250', top: '#1d1f24' });
  drawBox(ctx, P, { x, y: y + h - 1, w, d: 3, h: 13, z }, { front: '#3b4250', top: '#1d1f24' });
  const ex = dir === 'right' ? x + 3 : x + w - 5;
  topQuad(ctx, P, ex, y + 2, 2, h - 3, z + 3.2, '#e2b007');
}

/** Queue barrier posts with belts between consecutive points. */
export function stanchions3d(ctx, P, points, belt, z) {
  ctx.strokeStyle = belt;
  ctx.beginPath();
  points.forEach(([px, py], i) => {
    const [sx, sy] = P.pt(px, py, z + 9);
    if (i) ctx.lineTo(sx, sy);
    else ctx.moveTo(sx, sy);
  });
  ctx.lineWidth = 1.6 * P.s(points[0][1]);
  ctx.stroke();
  for (const [px, py] of points) {
    onFront(ctx, P, px, py, z, (c) => {
      c.fillStyle = '#9aa0a8';
      c.fillRect(-0.9, -11, 1.8, 11);
      c.fillStyle = '#555';
      c.beginPath();
      c.ellipse(0, 0, 3, 1.2, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(0, -11, 1.4, 0, Math.PI * 2);
      c.fill();
    });
  }
}

/** Little pecking birds around a point (drawn under people). */
export function createPigeons(rng, P, cx, cy, count, spread, z) {
  const birds = Array.from({ length: count }, () => ({
    x: cx + rng.range(-spread, spread),
    y: cy + rng.range(-spread / 2, spread / 2),
    vx: 0,
    vy: 0,
    hop: rng.range(0, 3),
    face: rng.chance(0.5) ? 1 : -1,
    peck: rng.range(0, 10),
  }));
  return {
    bounds: { x: P.X(cx - spread - 20, cy + spread) - 20, y: P.Y(cy - spread, z) - 20, w: spread * 2 + 80, h: spread + 60 },
    update(dt) {
      for (const b of birds) {
        b.hop -= dt;
        if (b.hop <= 0) {
          b.hop = rng.range(0.6, 3);
          b.vx = (cx + rng.range(-spread, spread) - b.x) * 0.6;
          b.vy = (cy + rng.range(-spread / 2, spread / 2) - b.y) * 0.6;
          b.face = b.vx < 0 ? -1 : 1;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= 0.92;
        b.vy *= 0.92;
        b.peck += dt * 6;
      }
    },
    draw(ctx) {
      for (const b of birds) {
        const peck = Math.max(0, Math.sin(b.peck)) * 1.5;
        onFront(ctx, P, b.x, b.y, z, (c) => {
          c.fillStyle = 'rgba(0,0,0,0.12)';
          c.fillRect(-3, -0.5, 6, 1.4);
          c.fillStyle = '#8d939c';
          c.beginPath();
          c.ellipse(0, -3, 3.4, 2.3, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#5f6b78';
          c.beginPath();
          c.arc(b.face * 3, -4.6 + peck, 1.5, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#e0a030';
          c.fillRect(b.face * 4.4 - 0.5, -4.6 + peck, 1, 0.8);
        });
      }
    },
  };
}

/** A vertical wall facing the camera along y = const from x0..x1, z0..z1, with optional openings. */
export function frontWall(ctx, P, x0, x1, y, z0, z1, fill, gaps = []) {
  let cursor = x0;
  for (const [g0, g1] of [...gaps, [x1, x1]]) {
    if (g0 > cursor) poly(ctx, [P.pt(cursor, y, z0), P.pt(g0, y, z0), P.pt(g0, y, z1), P.pt(cursor, y, z1)], fill, OUT, 0.8);
    cursor = Math.max(cursor, g1);
  }
}

/** Info desk with a round sign on a pole. */
export function infoDesk3d(ctx, P, x, y, z, colour, signColour, glyph) {
  drawBox(ctx, P, { x: x - 30, y: y - 14, w: 60, d: 14, h: 18, z }, { front: colour, top: '#e9e2d0' });
  onFront(ctx, P, x, y - 7, z, (c) => {
    c.fillStyle = '#3b4250';
    c.fillRect(-1.5, -66, 3, 48);
    c.beginPath();
    c.arc(0, -70, 11, 0, Math.PI * 2);
    c.fillStyle = signColour;
    c.fill();
    c.strokeStyle = OUT;
    c.stroke();
    text(c, glyph, 0, -70, { size: 14, colour: glyph === 'i' ? '#fff' : '#1f2d4a' });
  });
}

export { sideQuad, topQuad };
