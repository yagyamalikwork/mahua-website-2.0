import { describe, expect, it } from "vitest";
import {
  applyAffine,
  applyHomography,
  bridgeUnknown,
  fillHoles,
  fitAffine,
  invert3,
  invertAffine,
  pointInPolygon,
  scalePathData,
  smoothPath,
  solveHomography,
  UNKNOWN_RGB,
  warpRaster,
} from "./georef.mjs";

type P = [number, number];

describe("solveHomography", () => {
  // The Pench signboard's own frame corners, measured 21 Dec 2026.
  const src: P[] = [
    [32.5, 62.8],
    [1556.7, 60.6],
    [1518.7, 755.6],
    [78.5, 759.5],
  ];
  const dst: P[] = [
    [0, 0],
    [1500, 0],
    [1500, 697],
    [0, 697],
  ];

  it("takes each corner of a keystoned photo onto the rectangle", () => {
    const H = solveHomography(src, dst);
    src.forEach((p, i) => {
      const [u, v] = applyHomography(H, p);
      expect(u).toBeCloseTo(dst[i][0], 6);
      expect(v).toBeCloseTo(dst[i][1], 6);
    });
  });

  it("inverts back to the photo", () => {
    const H = solveHomography(src, dst);
    const [x, y] = applyHomography(invert3(H), applyHomography(H, [700, 400]));
    expect(x).toBeCloseTo(700, 6);
    expect(y).toBeCloseTo(400, 6);
  });
});

describe("fitAffine", () => {
  const A = [0.0005, -0.00002, 79.1, -0.00001, -0.00047, 21.9];
  const pts: P[] = [
    [0, 0],
    [100, 20],
    [400, 300],
    [800, 50],
    [620, 540],
  ];

  it("recovers an exact affine from five points", () => {
    const fit = fitAffine(pts.map((p) => ({ from: p, to: applyAffine(A, p) as P })));
    fit.forEach((v, i) => expect(v).toBeCloseTo(A[i], 9));
  });

  it("round-trips through invertAffine", () => {
    const [x, y] = applyAffine(invertAffine(A), applyAffine(A, [333, 222]));
    expect(x).toBeCloseTo(333, 6);
    expect(y).toBeCloseTo(222, 6);
  });

  it("refuses fewer than three pairs", () => {
    expect(() =>
      fitAffine([
        { from: [0, 0], to: [0, 0] },
        { from: [1, 1], to: [1, 1] },
      ]),
    ).toThrow();
  });
});

describe("pointInPolygon", () => {
  const square: P[] = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ];
  it("tells inside from outside", () => {
    expect(pointInPolygon([5, 5], square)).toBe(true);
    expect(pointInPolygon([15, 5], square)).toBe(false);
  });
});

describe("warpRaster", () => {
  const src = {
    data: Buffer.from([10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180]),
    width: 3,
    height: 2,
    channels: 3,
  };

  it("copies pixel for pixel under the identity", () => {
    const out = warpRaster(src, { width: 3, height: 2, sample: (u: number, v: number) => [u, v] });
    expect([...out]).toEqual([...src.data]);
  });

  it("fills off-source pixels and paints masked ones UNKNOWN", () => {
    const out = warpRaster(src, {
      width: 2,
      height: 1,
      sample: (u: number) => (u < 1 ? null : [u, 0.5]),
      masked: (p: P) => p[0] > 1,
      fill: [1, 2, 3],
    });
    expect([...out.subarray(0, 3)]).toEqual([1, 2, 3]);
    expect([...out.subarray(3, 6)]).toEqual(UNKNOWN_RGB);
  });
});

describe("bridgeUnknown", () => {
  it("fills a run whose neighbours agree, and splits one whose neighbours differ", () => {
    const m = Uint8Array.from([1, 255, 255, 1, 1, 255, 255, 0]);
    bridgeUnknown(m, 4, 2);
    expect([...m]).toEqual([1, 1, 1, 1, 1, 1, 0, 0]);
  });

  it("takes the only neighbour a run has at a row's edge", () => {
    const m = Uint8Array.from([255, 255, 1]);
    bridgeUnknown(m, 3, 1);
    expect([...m]).toEqual([1, 1, 1]);
  });
});

describe("scalePathData", () => {
  it("scales every number and keeps every command", () => {
    expect(scalePathData("M10 20C30.5 40 -5 6e1 7 8Z", 0.5)).toBe("M5 10C15.25 20 -2.5 30 3.5 4Z");
  });
});

describe("smoothPath", () => {
  it("starts at the first point and passes through every other", () => {
    const pts: P[] = [
      [0, 0],
      [10, 5],
      [20, 0],
      [30, 10],
    ];
    const d = smoothPath(pts);
    expect(d.startsWith("M0 0")).toBe(true);
    const ends = d
      .split("C")
      .slice(1)
      .map((seg) => seg.trim().split(" ").slice(-2).map(Number));
    expect(ends).toEqual(pts.slice(1));
  });

  it("does not swing wide toward a far-away first waypoint", () => {
    // Seoni sits ~40 km beyond the map's edge. On the short on-map segment
    // (0,0)->(3,20) the first control point must stay within that segment's own
    // length (~20): uniform Catmull-Rom would put it at y = 520/6 ≈ 86.7, far past
    // the segment's end — exactly the overshoot this weighting exists to stop.
    const d = smoothPath([
      [0, -500],
      [0, 0],
      [3, 20],
    ]);
    const second = d.split("C")[2].trim().split(" ").map(Number); // c1x c1y c2x c2y x y
    expect(second[1]).toBeLessThan(20);
  });

  it("refuses a single point", () => {
    expect(() => smoothPath([[0, 0]])).toThrow();
  });
});

describe("fillHoles", () => {
  const grid = (rows: string[]) => Buffer.from(rows.join("").split("").map((c) => (c === "#" ? 255 : 0)));
  it("fills a 0 enclosed by a ring", () => {
    const m = grid(["#####", "#...#", "#.#.#", "#...#", "#####"]);
    // enclosed zeros are the 8 dots; the centre is already 255
    fillHoles(m, 5, 5);
    expect([...m].every((v) => v === 255)).toBe(true);
  });
  it("leaves a 0 that touches the border alone", () => {
    const m = grid(["#####", "#...#", "#.#.#", "#...#", "##.##"]);
    fillHoles(m, 5, 5);
    expect(m[4 * 5 + 2]).toBe(0);
    expect(m[1 * 5 + 1]).toBe(0);
  });
});
