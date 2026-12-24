/**
 * Build-time geometry for scripts/build_map.mjs: straightening a photographed
 * map, pinning a drawn one to latitude/longitude, resampling it into the
 * true-scale frame of lib/map-projection.mjs, and drawing smooth roads through
 * waypoints. Pure functions, no I/O — every one is tested in georef.test.ts.
 */

/** Solve A·x = b by Gaussian elimination with partial pivoting. */
function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    if (Math.abs(M[pivot][col]) < 1e-12) throw new Error("solveLinear: singular system");
    [M[col], M[pivot]] = [M[pivot], M[col]];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col] / M[col][col];
      for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

/**
 * The projective transform (3×3 row-major, h33 = 1) taking each of four source
 * points onto its destination — what straightens a photographed rectangle.
 * @param {[number, number][]} src
 * @param {[number, number][]} dst
 * @returns {number[]}
 */
export function solveHomography(src, dst) {
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  return [...solveLinear(A, b), 1];
}

/** @param {number[]} H @param {[number, number]} p @returns {[number, number]} */
export function applyHomography(H, [x, y]) {
  const w = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
}

/** Inverse of a 3×3 matrix (row-major, length 9), by its adjugate. */
export function invert3(m) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-15) throw new Error("invert3: singular matrix");
  return [
    A / det, -(b * i - c * h) / det, (b * f - c * e) / det,
    B / det, (a * i - c * g) / det, -(a * f - c * d) / det,
    C / det, -(a * h - b * g) / det, (a * e - b * d) / det,
  ];
}

/**
 * Least-squares affine fit: to ≈ [a·x + b·y + c, d·x + e·y + f].
 * @param {{ from: [number, number], to: [number, number] }[]} pairs at least three
 * @returns {number[]} [a, b, c, d, e, f]
 */
export function fitAffine(pairs) {
  if (pairs.length < 3) throw new Error("fitAffine: needs at least three pairs");
  let sxx = 0, sxy = 0, sx = 0, syy = 0, sy = 0, n = 0;
  let sxu = 0, syu = 0, su = 0, sxv = 0, syv = 0, sv = 0;
  for (const { from: [x, y], to: [u, v] } of pairs) {
    sxx += x * x; sxy += x * y; sx += x; syy += y * y; sy += y; n += 1;
    sxu += x * u; syu += y * u; su += u;
    sxv += x * v; syv += y * v; sv += v;
  }
  const M = [[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, n]];
  const [a, b, c] = solveLinear(M, [sxu, syu, su]);
  const [d, e, f] = solveLinear(M, [sxv, syv, sv]);
  return [a, b, c, d, e, f];
}

/** @param {number[]} A @param {[number, number]} p @returns {[number, number]} */
export function applyAffine([a, b, c, d, e, f], [x, y]) {
  return [a * x + b * y + c, d * x + e * y + f];
}

/** @param {number[]} A @returns {number[]} */
export function invertAffine([a, b, c, d, e, f]) {
  const det = a * e - b * d;
  if (Math.abs(det) < 1e-18) throw new Error("invertAffine: singular");
  const ia = e / det;
  const ib = -b / det;
  const id = -d / det;
  const ie = a / det;
  return [ia, ib, -(ia * c + ib * f), id, ie, -(id * c + ie * f)];
}

/** Even–odd ray casting. @param {[number, number]} p @param {[number, number][]} poly */
export function pointInPolygon([x, y], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The colour a masked (unreadable) source pixel becomes — no source map uses pure magenta. */
export const UNKNOWN_RGB = [255, 0, 255];

/**
 * Resample `src` into a new width × height RGB raster with bilinear sampling.
 *
 * @param {{ data: Buffer, width: number, height: number, channels: number }} src
 * @param {{
 *   width: number, height: number,
 *   sample: (u: number, v: number) => [number, number] | null,
 *   masked?: (p: [number, number]) => boolean,
 *   fill?: number[], unknown?: number[],
 * }} opts
 * @returns {Buffer}
 */
export function warpRaster(src, { width, height, sample, masked = () => false, fill = [255, 255, 255], unknown = UNKNOWN_RGB }) {
  const out = Buffer.alloc(width * height * 3);
  const put = (o, c) => {
    out[o] = c[0];
    out[o + 1] = c[1];
    out[o + 2] = c[2];
  };
  const at = (x, y, ch) => src.data[(y * src.width + x) * src.channels + ch];
  for (let v = 0; v < height; v++) {
    for (let u = 0; u < width; u++) {
      const o = (v * width + u) * 3;
      const p = sample(u + 0.5, v + 0.5);
      if (!p || p[0] < 0 || p[1] < 0 || p[0] > src.width || p[1] > src.height) {
        put(o, fill);
        continue;
      }
      if (masked(p)) {
        put(o, unknown);
        continue;
      }
      const x = Math.min(Math.max(p[0] - 0.5, 0), src.width - 1);
      const y = Math.min(Math.max(p[1] - 0.5, 0), src.height - 1);
      const x0 = Math.floor(x);
      const y0 = Math.floor(y);
      const x1 = Math.min(x0 + 1, src.width - 1);
      const y1 = Math.min(y0 + 1, src.height - 1);
      const fx = x - x0;
      const fy = y - y0;
      for (let ch = 0; ch < 3; ch++) {
        out[o + ch] = Math.round(
          at(x0, y0, ch) * (1 - fx) * (1 - fy) +
            at(x1, y0, ch) * fx * (1 - fy) +
            at(x0, y1, ch) * (1 - fx) * fy +
            at(x1, y1, ch) * fx * fy,
        );
      }
    }
  }
  return out;
}

/**
 * Fill every run of 255 (UNKNOWN) in a 0/1 class mask from its neighbours on
 * the same row: their class if both agree, otherwise the left half takes the
 * left neighbour's class and the right half the right's. This carries the
 * reserve's outline straight across the Pench signboard's blue stripe. Mutates
 * `mask`.
 * @param {Uint8Array} mask
 * @param {number} width
 * @param {number} height
 */
export function bridgeUnknown(mask, width, height) {
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let x = 0;
    while (x < width) {
      if (mask[row + x] !== 255) {
        x++;
        continue;
      }
      const start = x;
      while (x < width && mask[row + x] === 255) x++;
      const end = x;
      const left = start > 0 ? mask[row + start - 1] : null;
      const right = end < width ? mask[row + end] : null;
      const a = left ?? right ?? 0;
      const b = right ?? left ?? 0;
      const mid = start + Math.floor((end - start) / 2);
      for (let k = start; k < end; k++) mask[row + k] = k < mid ? a : b;
    }
  }
}

/** Multiply every number in SVG path data by `k` (potrace emits absolute coordinates only). */
export function scalePathData(d, k) {
  return d.replace(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi, (n) => String(Math.round(Number(n) * k * 100) / 100));
}

/**
 * A smooth SVG path through every point, in order: Catmull–Rom as cubic
 * Béziers, with each tangent weighted by the neighbouring segments' lengths so a
 * far-off waypoint (a destination city beyond the map's edge) cannot swing the
 * curve wide near the points that are on the map.
 * @param {[number, number][]} points
 * @returns {string}
 */
export function smoothPath(points) {
  if (points.length < 2) throw new Error("smoothPath: needs at least two points");
  const r = (n) => Math.round(n * 100) / 100;
  const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
  let d = `M${r(points[0][0])} ${r(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const d12 = len(p1, p2);
    const k1 = d12 / (len(p0, p1) + d12);
    const k2 = d12 / (d12 + len(p2, p3));
    const c1 = [p1[0] + ((p2[0] - p0[0]) * k1) / 3, p1[1] + ((p2[1] - p0[1]) * k1) / 3];
    const c2 = [p2[0] - ((p3[0] - p1[0]) * k2) / 3, p2[1] - ((p3[1] - p1[1]) * k2) / 3];
    d += `C${r(c1[0])} ${r(c1[1])} ${r(c2[0])} ${r(c2[1])} ${r(p2[0])} ${r(p2[1])}`;
  }
  return d;
}

/**
 * Fill every enclosed hole in a 0/255 mask: flood the background (0) in from
 * every border pixel; any 0 pixel not reached that way is enclosed, so it
 * becomes 255. Mutates and returns the mask. Opt-in per region — a region whose
 * holes are real (Vann's village enclaves) must not use it.
 */
export function fillHoles(mask, width, height) {
  const reached = new Uint8Array(width * height);
  const stack = [];
  const push = (x, y) => {
    const p = y * width + x;
    if (mask[p] === 0 && !reached[p]) {
      reached[p] = 1;
      stack.push(p);
    }
  };
  for (let x = 0; x < width; x++) {
    push(x, 0);
    push(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    push(0, y);
    push(width - 1, y);
  }
  while (stack.length) {
    const p = stack.pop();
    const x = p % width;
    const y = (p - x) / width;
    if (x > 0) push(x - 1, y);
    if (x < width - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < height - 1) push(x, y + 1);
  }
  for (let p = 0; p < mask.length; p++) if (mask[p] === 0 && !reached[p]) mask[p] = 255;
  return mask;
}
