/**
 * Flatten a drawn map into its colour classes before it is traced.
 *
 * Mahua Tola's source since 24 Dec 2026 is an ILLUSTRATED map: flat fills
 * (outside, buffer, core) under lines, gate icons, leader arrows and printed
 * names. A colour test straight on it notches every fill where something is
 * printed over it, and the anti-aliased fringe of a black line blended into the
 * light buffer green is the same colour as the dark core green. So, on the
 * source, before any warp:
 *
 *   1. classify — each pixel takes the nearest reference colour within
 *      `tolerance`; anything else, and anything within `inkGrow` px of an `ink`
 *      seed (a line, an arrow, a letter, with its fringe), is INK;
 *   2. paint — measured patches recorded in the map's config overwrite it
 *      (a title or legend becomes outside, a gate icon becomes INK, a piece of
 *      boundary an icon hides becomes the class the drawing shows either side);
 *   3. fill — every INK pixel takes the class of the nearest classified pixel
 *      (a multi-source breadth-first fill), so a line, an arrow or a word
 *      vanishes into whatever surrounds it and a boundary crossing it carries on
 *      straight through;
 *   4. keep the largest reserve — every other blob of a `keep` class (a legend
 *      swatch, a stray fringe) becomes outside, and any pocket of outside the
 *      reserve encloses is filled from around it.
 *
 * The result is one flat grey per class, which the ordinary pipeline in
 * scripts/build_map.mjs then warps and traces with plain thresholds.
 */

/** The class value of a pixel still to be filled. */
export const INK = 255;

/**
 * @param {{ data: Buffer, width: number, height: number, channels: number }} src
 * @param {{
 *   classes: { name: string, rgb: number[][] }[],
 *   tolerance: number,
 *   ink: (rgb: number[]) => boolean,
 *   inkGrow: number,
 * }} spec
 * @returns {Uint8Array} one class index per pixel, or INK
 */
export function classify(src, { classes, tolerance, ink, inkGrow }) {
  const { width, height, channels, data } = src;
  const n = width * height;
  const cls = new Uint8Array(n);
  const seed = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    const o = p * channels;
    const c = [data[o], data[o + 1], data[o + 2]];
    if (ink(c)) {
      seed[p] = 1;
      continue;
    }
    let best = INK;
    let bestD = tolerance;
    classes.forEach((k, i) => {
      for (const ref of k.rgb) {
        const d = Math.hypot(c[0] - ref[0], c[1] - ref[1], c[2] - ref[2]);
        if (d <= bestD) {
          bestD = d;
          best = i;
        }
      }
    });
    cls[p] = best;
  }
  // Grow every seed by `inkGrow` px (a square), so a line's blended fringe goes with it.
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!seed[y * width + x]) continue;
      for (let v = Math.max(0, y - inkGrow); v <= Math.min(height - 1, y + inkGrow); v++)
        for (let u = Math.max(0, x - inkGrow); u <= Math.min(width - 1, x + inkGrow); u++) cls[v * width + u] = INK;
    }
  return cls;
}

/** Even–odd ray casting. */
function inPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Overwrite measured areas, in order. A patch is `{ cls, box: [x0, y0, x1, y1], pad? }`
 * (inclusive pixel bounds, grown by `pad`) or `{ cls, poly: [[x, y], …] }`
 * (pixel centres inside it); `cls` is a class name or "ink".
 * @param {Uint8Array} cls
 * @param {number} width
 * @param {number} height
 * @param {{ cls: string, box?: number[], pad?: number, poly?: number[][] }[]} patches
 * @param {string[]} names the class names, in index order
 */
export function paint(cls, width, height, patches, names) {
  for (const patch of patches) {
    const value = patch.cls === "ink" ? INK : names.indexOf(patch.cls);
    if (value < 0) throw new Error(`clean: unknown class "${patch.cls}"`);
    if (patch.box) {
      const pad = patch.pad ?? 0;
      const [x0, y0, x1, y1] = patch.box;
      for (let y = Math.max(0, y0 - pad); y <= Math.min(height - 1, y1 + pad); y++)
        for (let x = Math.max(0, x0 - pad); x <= Math.min(width - 1, x1 + pad); x++) cls[y * width + x] = value;
    } else if (patch.poly) {
      const xs = patch.poly.map((q) => q[0]);
      const ys = patch.poly.map((q) => q[1]);
      for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(height - 1, Math.ceil(Math.max(...ys))); y++)
        for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(width - 1, Math.ceil(Math.max(...xs))); x++)
          if (inPolygon(x + 0.5, y + 0.5, patch.poly)) cls[y * width + x] = value;
    } else throw new Error("clean: a patch needs a box or a poly");
  }
}

/**
 * Every INK pixel takes the class of the nearest classified pixel (4-connected
 * breadth-first, all classified pixels seeding at once). Mutates `cls`.
 * @param {Uint8Array} cls
 * @param {number} width
 * @param {number} height
 */
export function fillInk(cls, width, height) {
  const n = width * height;
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  for (let p = 0; p < n; p++) if (cls[p] !== INK) queue[tail++] = p;
  if (tail === 0) throw new Error("clean: nothing classified to fill from");
  while (head < tail) {
    const p = queue[head++];
    const x = p % width;
    const c = cls[p];
    const visit = (q) => {
      if (cls[q] === INK) {
        cls[q] = c;
        queue[tail++] = q;
      }
    };
    if (x > 0) visit(p - 1);
    if (x < width - 1) visit(p + 1);
    if (p >= width) visit(p - width);
    if (p < n - width) visit(p + width);
  }
}

/**
 * Keep only the largest 4-connected blob of the `keep` classes (the reserve):
 * every other blob of them becomes `outside`. Then any `outside` the reserve
 * encloses (not reachable from the image border) is re-filled from around it.
 * Mutates `cls`; returns the kept blob's pixel count.
 * @param {Uint8Array} cls
 * @param {number} width
 * @param {number} height
 * @param {number[]} keep class indices that make up the reserve
 * @param {number} outside the class index of outside
 */
export function keepLargest(cls, width, height, keep, outside) {
  const n = width * height;
  const isKeep = (p) => keep.includes(cls[p]);
  const label = new Int32Array(n).fill(-1);
  const stack = new Int32Array(n);
  let best = -1;
  let bestSize = 0;
  let next = 0;
  for (let s = 0; s < n; s++) {
    if (label[s] !== -1 || !isKeep(s)) continue;
    const id = next++;
    let top = 0;
    let size = 0;
    label[s] = id;
    stack[top++] = s;
    while (top) {
      const p = stack[--top];
      size++;
      const x = p % width;
      for (const q of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width]) {
        if (q < 0 || q >= n || label[q] !== -1 || !isKeep(q)) continue;
        label[q] = id;
        stack[top++] = q;
      }
    }
    if (size > bestSize) {
      bestSize = size;
      best = id;
    }
  }
  for (let p = 0; p < n; p++) if (label[p] !== -1 && label[p] !== best) cls[p] = outside;
  // Outside that the border cannot reach is enclosed by the reserve: fill it from around.
  const reached = new Uint8Array(n);
  let top = 0;
  const push = (p) => {
    if (cls[p] === outside && !reached[p]) {
      reached[p] = 1;
      stack[top++] = p;
    }
  };
  for (let x = 0; x < width; x++) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    push(y * width);
    push(y * width + width - 1);
  }
  while (top) {
    const p = stack[--top];
    const x = p % width;
    if (x > 0) push(p - 1);
    if (x < width - 1) push(p + 1);
    if (p >= width) push(p - width);
    if (p < n - width) push(p + width);
  }
  let enclosed = 0;
  for (let p = 0; p < n; p++)
    if (cls[p] === outside && !reached[p]) {
      cls[p] = INK;
      enclosed++;
    }
  if (enclosed) fillInk(cls, width, height);
  return bestSize;
}

/**
 * The whole pass: classify, paint, fill, keep the largest reserve. Returns the
 * class per pixel and a flat 3-channel image, one grey per class (`classes[i].grey`).
 * @param {{ data: Buffer, width: number, height: number, channels: number }} src
 * @param {{
 *   classes: { name: string, rgb: number[][], grey: number }[],
 *   tolerance: number, ink: (rgb: number[]) => boolean, inkGrow: number,
 *   patches: { cls: string, box?: number[], pad?: number, poly?: number[][] }[],
 *   outside: string, keep: string[],
 * }} spec
 */
export function cleanSource(src, spec) {
  const { width, height } = src;
  const names = spec.classes.map((k) => k.name);
  const cls = classify(src, spec);
  paint(cls, width, height, spec.patches, names);
  fillInk(cls, width, height);
  const reserve = keepLargest(
    cls,
    width,
    height,
    spec.keep.map((k) => names.indexOf(k)),
    names.indexOf(spec.outside),
  );
  const data = Buffer.alloc(width * height * 3);
  for (let p = 0; p < width * height; p++) data.fill(spec.classes[cls[p]].grey, p * 3, p * 3 + 3);
  return { cls, reserve, image: { data, width, height, channels: 3 } };
}
