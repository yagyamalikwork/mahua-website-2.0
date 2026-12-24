/**
 * Lines traced off a drawn map, for scripts/build_map.mjs, and the check that
 * proves what they divide.
 *
 * Mahua Tola's map since 24 Dec 2026 draws the Mahua team's own illustrated
 * map, whose dark-green core is divided into zones by thin white lines. The
 * client asked for those zones ("simply write the name of the zone inside the
 * zone boundary"), so the build draws the boundaries as open CENTRE-LINES,
 * stroked, never as filled outlines: a stroke keeps one width at every size,
 * and a zone line is a line, not an area.
 *
 * The route, all on the source's own pixels before anything is warped:
 *   1. a mask of the white-line pixels, kept only where the flattened drawing
 *      (scripts/lib/clean.mjs) says CORE, so the buffer's range lines drop out;
 *   2. measured bridges painted into it where an icon or the orange core line
 *      hides the white line's course (recorded beside the map's config, like
 *      `clean`'s patches);
 *   3. `thin` — Zhang–Suen thinning to a one-pixel skeleton, with the
 *      staircase corners it leaves removed, so every pixel on a line has two
 *      neighbours;
 *   4. `skeletonLines` — the skeleton walked into polylines between its ends
 *      and junctions, short spurs pruned, every line meeting a junction ending
 *      on the junction's one shared point;
 * then, in scripts/build_map.mjs, each vertex goes through the map's own fit
 * and projection, and the lines are simplified (`simplifyLine`), clipped to
 * the TRACED core (`clipLines`) and their free ends carried along their own
 * course to its edge (`extendToEdge`).
 *
 * `partitionZones` is the proof: the core, minus the lines thickened
 * slightly, must fall apart into the drawing's zones, one name in each. The
 * build throws if it does not, and lib/map-art.test.ts runs the same function
 * on the generated artwork.
 *
 * Pure functions, no I/O — tested in zones.test.ts.
 */

/** 8-neighbour offsets, clockwise from north: N, NE, E, SE, S, SW, W, NW. */
const RING = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
];

/**
 * Zhang–Suen thinning of a 0/non-0 mask to a one-pixel, 8-connected skeleton,
 * with Lü and Wang's correction (a pixel is a deletion candidate only with 3 to
 * 6 neighbours, not 2 to 6: plain Zhang–Suen erases a 2-pixel-thick DIAGONAL
 * line outright, and the drawing's white lines are about 2 px thick); then a
 * pass removing the staircase corners that correction leaves (a pixel whose
 * two 4-neighbours touch each other diagonally carries no connection of its
 * own), so a line's interior pixels have exactly two neighbours and only real
 * ends and junctions do not.
 * @param {ArrayLike<number>} mask
 * @param {number} width
 * @param {number} height
 * @returns {Uint8Array} 1 on the skeleton
 */
export function thin(mask, width, height) {
  const m = new Uint8Array(width * height);
  for (let p = 0; p < m.length; p++) m[p] = mask[p] ? 1 : 0;
  for (let x = 0; x < width; x++) m[x] = m[(height - 1) * width + x] = 0;
  for (let y = 0; y < height; y++) m[y * width] = m[y * width + width - 1] = 0;
  const del = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (const step of [0, 1]) {
      del.length = 0;
      for (let y = 1; y < height - 1; y++)
        for (let x = 1; x < width - 1; x++) {
          const p = y * width + x;
          if (!m[p]) continue;
          const n = RING.map(([dx, dy]) => m[p + dy * width + dx]);
          const [p2, p3, p4, p5, p6, p7, p8, p9] = n;
          const b = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
          if (b < 3 || b > 6) continue; // Lü–Wang: 3, not Zhang–Suen's 2

          let a = 0;
          for (let i = 0; i < 8; i++) if (!n[i] && n[(i + 1) % 8]) a++;
          if (a !== 1) continue;
          if (step === 0 ? p2 * p4 * p6 || p4 * p6 * p8 : p2 * p4 * p8 || p2 * p6 * p8) continue;
          del.push(p);
        }
      if (del.length) {
        changed = true;
        for (const p of del) m[p] = 0;
      }
    }
  }
  // Staircase corners: two perpendicular 4-neighbours (N and E, say) with the
  // diagonal between them clear and the opposite three clear. N and E still
  // touch diagonally without it, and anything else beside it touches one of
  // them, so removing it disconnects nothing. Twice, as a removal can expose
  // the next step of the stair.
  for (let pass = 0; pass < 2; pass++)
    for (let y = 1; y < height - 1; y++)
      for (let x = 1; x < width - 1; x++) {
        const p = y * width + x;
        if (!m[p]) continue;
        const [n, ne, e, se, s, sw, w, nw] = RING.map(([dx, dy]) => m[p + dy * width + dx]);
        if (
          (n && e && !ne && !s && !sw && !w) ||
          (e && s && !se && !w && !nw && !n) ||
          (s && w && !sw && !n && !ne && !e) ||
          (w && n && !nw && !e && !se && !s)
        )
          m[p] = 0;
      }
  return m;
}

/**
 * Walk a one-pixel skeleton into polylines between its ends and junctions.
 * Pixel (x, y) becomes the point (x + 0.5, y + 0.5) — its centre, the same
 * convention scripts/lib/georef.mjs's `warpRaster` samples by, so a line lands
 * where the traced regions put the same pixel. Adjacent junction pixels are one
 * junction, and every line meeting it ends on its centroid, so lines that meet
 * on the drawing share a point exactly. Spurs (a line from a junction to a
 * free end) shorter than `minSpur` pixels are thinning debris and are dropped;
 * a junction left with two lines is then no junction, and they are joined.
 * @param {Uint8Array} skel 1 on the skeleton
 * @param {number} width
 * @param {number} height
 * @param {{ minSpur?: number }} [opts]
 * @returns {[number, number][][]}
 */
export function skeletonLines(skel, width, height, { minSpur = 6 } = {}) {
  const n = width * height;
  const nbrs = (p) => {
    const x = p % width;
    const y = (p - x) / width;
    const out = [];
    for (const [dx, dy] of RING) {
      const u = x + dx;
      const v = y + dy;
      if (u >= 0 && v >= 0 && u < width && v < height && skel[v * width + u]) out.push(v * width + u);
    }
    return out;
  };
  const isNode = (p) => nbrs(p).length !== 2;
  // Cluster adjacent node pixels into one node each.
  const cluster = new Int32Array(n).fill(-1);
  const nodes = [];
  for (let s = 0; s < n; s++) {
    if (!skel[s] || cluster[s] >= 0 || !isNode(s)) continue;
    const id = nodes.length;
    const members = [s];
    cluster[s] = id;
    for (let i = 0; i < members.length; i++)
      for (const q of nbrs(members[i]))
        if (cluster[q] < 0 && isNode(q)) {
          cluster[q] = id;
          members.push(q);
        }
    let sx = 0;
    let sy = 0;
    for (const p of members) {
      sx += (p % width) + 0.5;
      sy += Math.floor(p / width) + 0.5;
    }
    nodes.push({ members, at: [sx / members.length, sy / members.length] });
  }
  const pt = (p) => [(p % width) + 0.5, Math.floor(p / width) + 0.5];
  const visited = new Uint8Array(n);
  /** @type {{ a: number, b: number, pts: [number, number][] }[]} */
  const edges = [];
  const seenPair = new Set();
  for (const [id, node] of nodes.entries())
    for (const s of node.members)
      for (const q of nbrs(s)) {
        if (cluster[q] === id) continue;
        if (cluster[q] >= 0) {
          const key = [Math.min(s, q), Math.max(s, q)].join(",");
          if (!seenPair.has(key)) {
            seenPair.add(key);
            edges.push({ a: id, b: cluster[q], pts: [node.at, nodes[cluster[q]].at] });
          }
          continue;
        }
        if (visited[q]) continue;
        const pts = [node.at, pt(q)];
        visited[q] = 1;
        let prev = s;
        let cur = q;
        let end = -1;
        for (;;) {
          // `cur` is no node, so it has exactly two neighbours: where we came from, and on.
          const next = nbrs(cur).find((r) => r !== prev);
          if (next === undefined) break;
          if (cluster[next] >= 0) {
            end = cluster[next];
            pts.push(nodes[end].at);
            break;
          }
          if (visited[next]) break;
          visited[next] = 1;
          pts.push(pt(next));
          prev = cur;
          cur = next;
        }
        if (end >= 0) edges.push({ a: id, b: end, pts });
      }
  // Closed loops with no node at all.
  for (let s = 0; s < n; s++) {
    if (!skel[s] || visited[s] || cluster[s] >= 0) continue;
    const pts = [pt(s)];
    visited[s] = 1;
    let prev = -1;
    let cur = s;
    for (;;) {
      const next = nbrs(cur).find((r) => r !== prev && !visited[r]);
      if (next === undefined) break;
      visited[next] = 1;
      pts.push(pt(next));
      prev = cur;
      cur = next;
    }
    pts.push(pts[0]);
    edges.push({ a: -1, b: -1, pts });
  }
  // Prune spurs, then join lines through any node left with exactly two.
  const degree = () => {
    const d = new Map();
    for (const e of edges) for (const k of [e.a, e.b]) if (k >= 0) d.set(k, (d.get(k) ?? 0) + 1);
    return d;
  };
  const length = (pts) => pts.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0);
  for (let again = true; again; ) {
    again = false;
    const d = degree();
    for (let i = edges.length - 1; i >= 0; i--) {
      const e = edges[i];
      const da = d.get(e.a) ?? 0;
      const db = d.get(e.b) ?? 0;
      const spur = (da === 1 && db >= 3) || (db === 1 && da >= 3);
      if (spur && length(e.pts) < minSpur) {
        edges.splice(i, 1);
        again = true;
        break;
      }
    }
    if (again) continue;
    for (const [k, deg] of degree()) {
      if (deg !== 2) continue;
      const [i, j] = edges.flatMap((e, idx) => (e.a === k || e.b === k ? [idx] : []));
      if (i === j || j === undefined) continue;
      const ei = edges[i];
      const ej = edges[j];
      const a = ei.a === k ? [...ei.pts].reverse() : ei.pts; // ends at k
      const b = ej.a === k ? ej.pts : [...ej.pts].reverse(); // starts at k
      const joined = { a: ei.a === k ? ei.b : ei.a, b: ej.a === k ? ej.b : ej.a, pts: [...a, ...b.slice(1)] };
      edges.splice(Math.max(i, j), 1);
      edges.splice(Math.min(i, j), 1, joined);
      again = true;
      break;
    }
  }
  return edges.map((e) => e.pts);
}

/**
 * A moving average over `radius` points either side, the two ends held — it
 * takes the pixel staircase out of a traced line without moving where it
 * starts or stops.
 * @param {[number, number][]} pts
 * @param {number} radius
 * @returns {[number, number][]}
 */
export function smoothLine(pts, radius) {
  if (pts.length < 3 || radius < 1) return pts.map((q) => [q[0], q[1]]);
  return pts.map((q, i) => {
    if (i === 0 || i === pts.length - 1) return [q[0], q[1]];
    const r = Math.min(radius, i, pts.length - 1 - i);
    let sx = 0;
    let sy = 0;
    for (let k = i - r; k <= i + r; k++) {
      sx += pts[k][0];
      sy += pts[k][1];
    }
    return [sx / (2 * r + 1), sy / (2 * r + 1)];
  });
}

/**
 * Douglas–Peucker: the fewest vertices that keep every dropped point within
 * `tolerance` of the line.
 * @param {[number, number][]} pts
 * @param {number} tolerance
 * @returns {[number, number][]}
 */
export function simplifyLine(pts, tolerance) {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop();
    const [ax, ay] = pts[i];
    const [bx, by] = pts[j];
    const len = Math.hypot(bx - ax, by - ay);
    let best = -1;
    let bestD = tolerance;
    for (let k = i + 1; k < j; k++) {
      const [px, py] = pts[k];
      const d = len === 0 ? Math.hypot(px - ax, py - ay) : Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len;
      if (d > bestD) {
        bestD = d;
        best = k;
      }
    }
    if (best >= 0) {
      keep[best] = 1;
      stack.push([i, best], [best, j]);
    }
  }
  return pts.filter((_, k) => keep[k]);
}

/** Paint a polyline `radius` px thick into a 0/1 mask (pixel centres at index + 0.5). */
export function paintLine(mask, width, height, pts, radius) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - radius - 1));
    const x1 = Math.min(width - 1, Math.ceil(Math.max(ax, bx) + radius + 1));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by) - radius - 1));
    const y1 = Math.min(height - 1, Math.ceil(Math.max(ay, by) + radius + 1));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) if (segmentDistance([x + 0.5, y + 0.5], pts[i], pts[i + 1]) <= radius) mask[y * width + x] = 1;
  }
}

/** Distance from `p` to the segment a–b. */
export function segmentDistance([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Polylines as SVG path data: `M x y L x y …` per line, `digits` decimals. */
export function linesToPath(lines, digits = 2) {
  const f = (v) => String(+v.toFixed(digits));
  return lines.map((l) => `M${f(l[0][0])} ${f(l[0][1])}` + l.slice(1).map((q) => `L${f(q[0])} ${f(q[1])}`).join("")).join(" ");
}

/**
 * Absolute SVG path data (what potrace and `linesToPath` write: M, L, C, Z)
 * as one point list per subpath, each cubic flattened into `steps` chords.
 * @param {string} d
 * @param {number} [steps]
 * @returns {[number, number][][]}
 */
export function pathToPolylines(d, steps = 8) {
  const tokens = d.match(/[MLCZmlcz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  const out = [];
  let cur = null;
  let cmd = "";
  let i = 0;
  const num = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i])) {
      cmd = tokens[i++];
      if (cmd !== cmd.toUpperCase()) throw new Error(`pathToPolylines: relative command "${cmd}" not supported`);
      if (cmd === "Z") {
        if (cur && cur.length) cur.push([cur[0][0], cur[0][1]]);
        continue;
      }
    }
    if (cmd === "M") {
      cur = [[num(), num()]];
      out.push(cur);
      cmd = "L"; // further pairs after M are line-tos
    } else if (cmd === "L") {
      cur.push([num(), num()]);
    } else if (cmd === "C") {
      const p0 = cur[cur.length - 1];
      const p1 = [num(), num()];
      const p2 = [num(), num()];
      const p3 = [num(), num()];
      for (let k = 1; k <= steps; k++) {
        const u = k / steps;
        const v = 1 - u;
        cur.push([
          v ** 3 * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u ** 3 * p3[0],
          v ** 3 * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u ** 3 * p3[1],
        ]);
      }
    } else throw new Error(`pathToPolylines: unexpected token "${tokens[i]}"`);
  }
  return out;
}

/**
 * Fill closed polygons into a `scale`-px-per-unit raster, even–odd (a pixel is
 * in if its centre is), as potrace's own path data is filled.
 * @param {[number, number][][]} polys in units
 * @param {{ width: number, height: number }} viewBox
 * @param {number} scale
 * @returns {{ mask: Uint8Array, width: number, height: number, scale: number }}
 */
export function fillPolygons(polys, viewBox, scale) {
  const width = Math.round(viewBox.width * scale);
  const height = Math.round(viewBox.height * scale);
  const mask = new Uint8Array(width * height);
  const edges = [];
  for (const poly of polys)
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      if (a[1] !== b[1]) edges.push([a[0] * scale, a[1] * scale, b[0] * scale, b[1] * scale]);
    }
  for (let y = 0; y < height; y++) {
    const cy = y + 0.5;
    const xs = [];
    for (const [ax, ay, bx, by] of edges) if (ay > cy !== by > cy) xs.push(ax + ((cy - ay) * (bx - ax)) / (by - ay));
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const from = Math.max(0, Math.ceil(xs[k] - 0.5));
      const to = Math.min(width - 1, Math.floor(xs[k + 1] - 0.5));
      for (let x = from; x <= to; x++) mask[y * width + x] = 1;
    }
  }
  return { mask, width, height, scale };
}

/** Is the point (in units) inside a `fillPolygons` raster? */
export function inside(raster, [x, y]) {
  const u = Math.floor(x * raster.scale);
  const v = Math.floor(y * raster.scale);
  return u >= 0 && v >= 0 && u < raster.width && v < raster.height && raster.mask[v * raster.width + u] === 1;
}

/**
 * Cut every line where it leaves the region, keeping the pieces inside it at
 * least `minLength` units long. Crossings are found to `1 / 64` of a unit.
 * @param {[number, number][][]} lines in units
 * @param {{ mask: Uint8Array, width: number, height: number, scale: number }} region
 * @param {{ minLength?: number, step?: number }} [opts]
 */
export function clipLines(lines, region, { minLength = 1, step = 0.1 } = {}) {
  const out = [];
  const crossing = (a, b) => {
    // a inside, b outside: the last inside point on a–b.
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 12; k++) {
      const m = (lo + hi) / 2;
      if (inside(region, [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m])) lo = m;
      else hi = m;
    }
    return [a[0] + (b[0] - a[0]) * lo, a[1] + (b[1] - a[1]) * lo];
  };
  for (const line of lines) {
    let piece = null;
    const flush = () => {
      if (piece && piece.length >= 2 && lineLength(piece) >= minLength) out.push(piece);
      piece = null;
    };
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i];
      const b = line[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      let prev = a;
      let prevIn = inside(region, a);
      if (i === 0 && prevIn) piece = [a];
      for (let k = 1; k <= n; k++) {
        const q = k === n ? b : [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        const qIn = inside(region, q);
        if (prevIn && !qIn) {
          piece.push(crossing(prev, q));
          flush();
        } else if (!prevIn && qIn) {
          piece = [crossing(q, prev)];
        }
        prev = q;
        prevIn = qIn;
      }
      if (prevIn) piece.push(b);
    }
    flush();
  }
  return out;
}

/** The length of a polyline. */
export function lineLength(pts) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return s;
}

/**
 * Carry every FREE end (one no other line also ends on) on along its own
 * course until it meets the region's edge, at most `max` units — a line on the
 * drawing stops where the orange core line starts, short of the middle of that
 * line, where the traced edge runs. Throws on an end with no edge within
 * `max`: a line stopping inside the core is a gap that needs a measured bridge.
 * Returns the lines (new arrays) and each extension, for the record.
 * `describe` words a point for that error (the build adds its source pixel).
 * @param {[number, number][][]} lines in units
 * @param {{ mask: Uint8Array, width: number, height: number, scale: number }} region
 * @param {{ max?: number, back?: number, step?: number, describe?: (q: [number, number]) => string }} [opts]
 */
export function extendToEdge(lines, region, { max = 4, back = 1.5, step = 0.02, describe } = {}) {
  const key = (q) => `${q[0].toFixed(3)},${q[1].toFixed(3)}`;
  const ends = new Map();
  for (const l of lines) for (const q of [l[0], l[l.length - 1]]) ends.set(key(q), (ends.get(key(q)) ?? 0) + 1);
  const out = lines.map((l) => l.map((q) => [q[0], q[1]]));
  const extensions = [];
  for (const l of out)
    for (const atStart of [true, false]) {
      const end = atStart ? l[0] : l[l.length - 1];
      if (ends.get(key(end)) > 1) continue; // a junction
      // Direction: from a point `back` units along the line to the end.
      const seq = atStart ? l : [...l].reverse();
      let from = seq[seq.length - 1];
      let walked = 0;
      for (let i = 1; i < seq.length; i++) {
        walked += Math.hypot(seq[i][0] - seq[i - 1][0], seq[i][1] - seq[i - 1][1]);
        if (walked >= back) {
          from = seq[i];
          break;
        }
      }
      const len = Math.hypot(end[0] - from[0], end[1] - from[1]);
      const dir = [(end[0] - from[0]) / len, (end[1] - from[1]) / len];
      let t = 0;
      while (t <= max && inside(region, [end[0] + dir[0] * t, end[1] + dir[1] * t])) t += step;
      if (t > max) {
        const at = describe ? describe(end) : `(${end.map((v) => v.toFixed(1)).join(", ")})`;
        throw new Error(`zone line ends at ${at} with no core edge within ${max} units along its course — a gap that needs a measured bridge`);
      }
      const reach = Math.max(0, t - step);
      if (reach > 0) {
        const q = [end[0] + dir[0] * reach, end[1] + dir[1] * reach];
        if (atStart) l.unshift(q);
        else l.push(q);
      }
      extensions.push({ at: [+end[0].toFixed(2), +end[1].toFixed(2)], units: +reach.toFixed(2) });
    }
  return { lines: out, extensions };
}

/**
 * Clear every pixel within `radius` units of any segment of `lines`.
 * @param {{ mask: Uint8Array, width: number, height: number, scale: number }} raster
 */
export function cutLines(raster, lines, radius) {
  const { mask, width, height, scale } = raster;
  for (const l of lines)
    for (let i = 0; i < l.length - 1; i++) {
      const a = [l[i][0] * scale, l[i][1] * scale];
      const b = [l[i + 1][0] * scale, l[i + 1][1] * scale];
      const r = radius * scale;
      const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - r - 1));
      const x1 = Math.min(width - 1, Math.ceil(Math.max(a[0], b[0]) + r + 1));
      const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - r - 1));
      const y1 = Math.min(height - 1, Math.ceil(Math.max(a[1], b[1]) + r + 1));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) if (segmentDistance([x + 0.5, y + 0.5], a, b) <= r) mask[y * width + x] = 0;
    }
}

/**
 * 4-connected components of a 0/1 mask.
 * @returns {{ label: Int32Array, sizes: number[] }}
 */
export function components(mask, width, height) {
  const label = new Int32Array(width * height).fill(-1);
  const sizes = [];
  const stack = new Int32Array(width * height);
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || label[s] >= 0) continue;
    const id = sizes.length;
    let top = 0;
    let size = 0;
    label[s] = id;
    stack[top++] = s;
    while (top) {
      const p = stack[--top];
      size++;
      const x = p % width;
      for (const q of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width]) {
        if (q < 0 || q >= mask.length || !mask[q] || label[q] >= 0) continue;
        label[q] = id;
        stack[top++] = q;
      }
    }
    sizes.push(size);
  }
  return { label, sizes };
}

/**
 * What the zone lines divide the core into. The core path is filled at
 * `scale` px per unit, every pixel within `halfWidth` units of a zone line is
 * cut out — the lines "thickened slightly", so that a part only counts as
 * separate if a real line separates it — and the rest is split into
 * 4-connected parts. Each named point is looked up in that raster.
 *
 * Returns every part, largest first, with its area in square units and the
 * names that fall in it; a name on a cut pixel or outside the core is
 * reported under `unplaced`. `label` (each pixel's part `id`, −1 off the core)
 * with `width`, `height` and `scale` is the raster itself, for a picture.
 * @param {{
 *   core: string, zones: string, viewBox: { width: number, height: number },
 *   points: Record<string, [number, number]>, scale?: number, halfWidth?: number,
 * }} args
 */
export function partitionZones({ core, zones, viewBox, points, scale = 4, halfWidth = 0.5 }) {
  const raster = fillPolygons(pathToPolylines(core), viewBox, scale);
  cutLines(raster, pathToPolylines(zones), halfWidth);
  const { label, sizes } = components(raster.mask, raster.width, raster.height);
  const parts = sizes.map((px, id) => ({ id, area: +(px / (scale * scale)).toFixed(1), names: /** @type {string[]} */ ([]) }));
  const unplaced = [];
  for (const [name, [x, y]] of Object.entries(points)) {
    const u = Math.floor(x * scale);
    const v = Math.floor(y * scale);
    const id = u >= 0 && v >= 0 && u < raster.width && v < raster.height ? label[v * raster.width + u] : -1;
    if (id >= 0) parts[id].names.push(name);
    else unplaced.push(name);
  }
  parts.sort((a, b) => b.area - a.area);
  return { parts, unplaced, label, width: raster.width, height: raster.height, scale };
}
