import { describe, expect, it } from "vitest";
import {
  clipLines,
  components,
  extendToEdge,
  fillPolygons,
  inside,
  lineLength,
  linesToPath,
  paintLine,
  partitionZones,
  pathToPolylines,
  simplifyLine,
  skeletonLines,
  smoothLine,
  thin,
} from "./zones.mjs";

type P = [number, number];

/** A blank 0/1 mask with the given pixels set. */
function mask(width: number, height: number, set: (x: number, y: number) => boolean) {
  const m = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (set(x, y)) m[y * width + x] = 1;
  return m;
}

const neighbours = (m: Uint8Array, w: number, x: number, y: number) => {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && m[(y + dy) * w + (x + dx)]) n++;
  return n;
};

describe("thin", () => {
  it("thins a thick bar to a one-pixel line whose interior pixels each have two neighbours", () => {
    const w = 40;
    const h = 15;
    const skel = thin(mask(w, h, (x, y) => x >= 5 && x < 35 && y >= 5 && y < 10), w, h);
    const on: P[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (skel[y * w + x]) on.push([x, y]);
    expect(on.length).toBeGreaterThan(15);
    // One pixel thick: no column holds two skeleton pixels.
    const cols = new Map<number, number>();
    for (const [x] of on) cols.set(x, (cols.get(x) ?? 0) + 1);
    expect(Math.max(...cols.values())).toBe(1);
    const ends = on.filter(([x, y]) => neighbours(skel, w, x, y) === 1);
    expect(ends).toHaveLength(2);
    expect(on.filter(([x, y]) => neighbours(skel, w, x, y) > 2)).toHaveLength(0);
  });

  it("removes a staircase corner without breaking the line", () => {
    // A one-pixel diagonal drawn as a 4-connected staircase: every step's corner
    // pixel touches both its neighbours, so each reads as a junction until removed.
    const w = 20;
    const h = 20;
    const m = mask(w, h, (x, y) => x >= 3 && x <= 15 && (y === x || y === x + 1));
    const skel = thin(m, w, h);
    const on: P[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (skel[y * w + x]) on.push([x, y]);
    expect(on.length).toBeGreaterThan(10);
    expect(on.filter(([x, y]) => neighbours(skel, w, x, y) > 2)).toHaveLength(0);
    expect(on.filter(([x, y]) => neighbours(skel, w, x, y) === 1)).toHaveLength(2);
    // Still one piece, 8-connected.
    const seen = new Set([on[0].join()]);
    const queue = [on[0]];
    while (queue.length) {
      const [x, y] = queue.pop()!;
      for (const q of on)
        if (!seen.has(q.join()) && Math.abs(q[0] - x) <= 1 && Math.abs(q[1] - y) <= 1) {
          seen.add(q.join());
          queue.push(q);
        }
    }
    expect(seen.size).toBe(on.length);
  });

  it("counts 4-connected parts", () => {
    const w = 10;
    const h = 5;
    const { sizes } = components(mask(w, h, (x) => x < 3 || x > 6), w, h);
    expect(sizes).toEqual([15, 15]);
  });
});

describe("skeletonLines", () => {
  it("walks a T into three lines that share one junction point exactly", () => {
    const w = 40;
    const h = 30;
    const skel = mask(w, h, (x, y) => (y === 5 && x >= 5 && x <= 35) || (x === 20 && y >= 5 && y <= 25));
    const lines = skeletonLines(skel, w, h, { minSpur: 3 });
    expect(lines).toHaveLength(3);
    const key = (q: P) => q.join(",");
    const ends = lines.flatMap((l) => [key(l[0]), key(l[l.length - 1])]);
    const counts = new Map<string, number>();
    for (const k of ends) counts.set(k, (counts.get(k) ?? 0) + 1);
    expect([...counts.values()].sort()).toEqual([1, 1, 1, 3]);
    // Pixel centres: (x + 0.5, y + 0.5).
    expect(ends).toContain("5.5,5.5");
    expect(ends).toContain("20.5,25.5");
  });

  it("prunes a spur shorter than minSpur and joins what is left into one line", () => {
    const w = 40;
    const h = 20;
    const skel = mask(w, h, (x, y) => (y === 10 && x >= 5 && x <= 35) || (x === 20 && y >= 7 && y <= 10));
    const lines = skeletonLines(skel, w, h, { minSpur: 6 });
    expect(lines).toHaveLength(1);
    expect(lineLength(lines[0])).toBeGreaterThan(29);
  });
});

describe("smoothLine and simplifyLine", () => {
  it("keeps both ends where they were", () => {
    const pts: P[] = [
      [0, 0],
      [1, 1],
      [2, 0],
      [3, 1],
      [4, 0],
    ];
    const s = smoothLine(pts, 2);
    expect(s[0]).toEqual([0, 0]);
    expect(s[4]).toEqual([4, 0]);
    expect(s[2][1]).toBeCloseTo(0.4, 6);
  });

  it("drops every vertex within tolerance of the line", () => {
    const pts: P[] = Array.from({ length: 11 }, (_, i) => [i, i % 2 ? 0.05 : 0]);
    expect(simplifyLine(pts, 0.1)).toEqual([
      [0, 0],
      [10, 0],
    ]);
    expect(simplifyLine([...pts.slice(0, 5), [5, 3], ...pts.slice(6)], 0.1)).toContainEqual([5, 3]);
  });
});

describe("pathToPolylines and linesToPath", () => {
  it("reads absolute M, L, C and Z, flattening a curve", () => {
    const [a, b] = pathToPolylines("M0 0L10 0L10 10Z M20 20C20 30 30 30 30 20", 4);
    expect(a).toEqual([
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 0],
    ]);
    expect(b).toHaveLength(5);
    expect(b[4]).toEqual([30, 20]);
  });

  it("refuses relative commands rather than misread them", () => {
    expect(() => pathToPolylines("M0 0l10 0")).toThrow(/relative/);
  });

  it("round-trips its own output", () => {
    const lines: P[][] = [
      [
        [1.234, 5],
        [6, 7.891],
      ],
      [
        [0, 0],
        [1, 1],
        [2, 0],
      ],
    ];
    expect(pathToPolylines(linesToPath(lines))).toEqual([
      [
        [1.23, 5],
        [6, 7.89],
      ],
      lines[1],
    ]);
  });
});

/** A 10 × 10 square at (5, 5)–(15, 15) in a 20 × 20 box, at 8 px to the unit. */
const SQUARE = "M5 5L15 5L15 15L5 15Z";
const BOX = { width: 20, height: 20 };
const squareRaster = () => fillPolygons(pathToPolylines(SQUARE), BOX, 8);

describe("fillPolygons, clipLines, extendToEdge", () => {
  it("fills a polygon by pixel centre", () => {
    const r = squareRaster();
    expect(inside(r, [10, 10])).toBe(true);
    expect(inside(r, [5.1, 14.9])).toBe(true);
    expect(inside(r, [4.9, 10])).toBe(false);
    expect(inside(r, [15.1, 10])).toBe(false);
  });

  it("cuts a line where it leaves the region, to within a fraction of a unit", () => {
    const out = clipLines(
      [
        [
          [0, 10],
          [20, 10],
        ],
      ],
      squareRaster(),
    );
    expect(out).toHaveLength(1);
    expect(out[0][0][0]).toBeCloseTo(5, 1);
    expect(out[0][out[0].length - 1][0]).toBeCloseTo(15, 1);
  });

  it("carries a free end on to the edge along its own course, and leaves a junction alone", () => {
    const r = squareRaster();
    const lines: P[][] = [
      [
        [10, 10],
        [12, 10],
      ],
      [
        [10, 10],
        [10, 8],
      ],
      [
        [10, 10],
        [8, 10],
      ],
    ];
    const { lines: out, extensions } = extendToEdge(lines, r, { max: 4 });
    expect(extensions).toHaveLength(3);
    // Each starts at the shared junction, which does not move.
    for (const l of out) expect(l[0]).toEqual([10, 10]);
    expect(out[0][out[0].length - 1][0]).toBeCloseTo(15, 1);
    expect(out[1][out[1].length - 1][1]).toBeCloseTo(5, 1);
    expect(out[2][out[2].length - 1][0]).toBeCloseTo(5, 1);
  });

  it("throws on a free end with no edge within reach — a gap needs a measured bridge", () => {
    expect(() =>
      extendToEdge(
        [
          [
            [9, 10],
            [10, 10],
          ],
        ],
        squareRaster(),
        { max: 2, describe: () => "HERE" },
      ),
    ).toThrow(/HERE/);
  });
});

describe("partitionZones", () => {
  const points: Record<string, P> = { nw: [7, 7], ne: [13, 7], sw: [7, 13], se: [13, 13] };

  it("finds each named part a cross divides a square into", () => {
    const { parts, unplaced } = partitionZones({
      core: SQUARE,
      zones: "M10 5L10 15 M5 10L15 10",
      viewBox: BOX,
      points,
    });
    expect(unplaced).toEqual([]);
    expect(parts).toHaveLength(4);
    expect(parts.map((p) => p.names.join()).sort()).toEqual(["ne", "nw", "se", "sw"]);
    // Each a quarter of the 100-unit square, less the cut.
    for (const p of parts) expect(p.area).toBeGreaterThan(20);
  });

  it("lets the parts run together through a gap the lines leave", () => {
    const { parts } = partitionZones({
      core: SQUARE,
      // The vertical line stops 2 units short of the square's south edge.
      zones: "M10 5L10 13 M5 10L15 10",
      viewBox: BOX,
      points,
    });
    expect(parts).toHaveLength(3);
    expect(parts.find((p) => p.names.length === 2)?.names.sort()).toEqual(["se", "sw"]);
  });

  it("reports a point on a cut or outside the core as unplaced", () => {
    const { unplaced } = partitionZones({
      core: SQUARE,
      zones: "M10 5L10 15",
      viewBox: BOX,
      points: { on: [10, 10], off: [1, 1] },
    });
    expect(unplaced.sort()).toEqual(["off", "on"]);
  });
});

describe("paintLine", () => {
  it("paints a bridge as a band of the given radius about pixel centres", () => {
    const w = 20;
    const h = 10;
    const m = new Uint8Array(w * h);
    paintLine(
      m,
      w,
      h,
      [
        [2.5, 5.5],
        [17.5, 5.5],
      ],
      1,
    );
    expect(m[5 * w + 10]).toBe(1);
    expect(m[4 * w + 10]).toBe(1);
    expect(m[3 * w + 10]).toBe(0);
    // Round ends: one radius past the last point, no further.
    expect(m[5 * w + 1]).toBe(1);
    expect(m[5 * w + 0]).toBe(0);
  });
});
