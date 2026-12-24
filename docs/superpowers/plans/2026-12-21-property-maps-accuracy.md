# Property Maps Accuracy Rebuild — Implementation Plan

> **Status, 25 Dec 2026: COMPLETE. Tasks 4 and 6's Tola design were SUPERSEDED on 21 Dec**, when the client
> rejected the portrait map. Tasks 6e–6j were run from task briefs (in the git-ignored ledger folder
> `.superpowers/sdd/2026-12-21-property-maps-accuracy/`), not from this text. Read `docs/DECISIONS.md` §24 for
> what shipped. This plan is kept as written; its Tola steps describe the rejected design.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild both property-page park maps from the client's official maps, pinned to real latitude/longitude, so the highway and its destinations, every chosen gate, the Mahua emblem and a km scale bar are all in their true places — in the same cream style.

**Architecture:** *Rectify, then trace.* `scripts/build_map.mjs` fits each source map to latitude/longitude (a homography for the photographed Pench signboard, then a least-squares affine fit to anchor points), resamples it into a true-scale north-up frame (`lib/map-projection.mjs`), and runs the existing potrace pipeline on that raster. Roads are smooth curves through verified waypoints. Every label carries a real coordinate (or the name of a point the build measured off the official map); `PropertyMap` projects them with the same shared function.

**Tech Stack:** Node 24 (`.mjs` build scripts), sharp, potrace, TypeScript/React (Next 16 static export), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-21-property-maps-accuracy-design.md` — read it first.

## Global Constraints

- **NOTHING IS COMMITTED OR PUSHED until the client declares the maps final.** His words: *"Make sure you don't update the github repo and branch untill the maps are finalized."* Tasks 1–6 end with a working-tree **snapshot**, never a commit. Only Task 7 commits, and only after he says "final".
- **Snapshot command** (Git Bash, from the repo root), replacing `N` with the task number:
  ```bash
  SNAP=.superpowers/sdd/2026-12-21-property-maps/snapshots/task-N
  mkdir -p "$SNAP" && git diff > "$SNAP/tracked.patch" && git ls-files --others --exclude-standard -z | xargs -0 -r cp --parents -t "$SNAP"
  ```
  `.superpowers/` is git-ignored (`.gitignore:42`).
- Branch `Evolve-Dev`. Run everything from **`H:\Mahua-Vann\website-mahua2.0` with a capital `H:`** — on 15 Dec 2026 every Vitest suite failed at `describe()` in a session whose paths read `h:/` (lowercase), and passed 501/501 on 21 Dec with `H:/` on the same Node. Unproven, but cheap to avoid. If `npx vitest run` prints `RUN … h:/…`, start a new shell in `H:\`.
- **Rigs write into tracked evidence files by default.** Always pass `--out .superpowers/sdd/2026-12-21-property-maps/<file>` to `scripts/measure_density.mjs` and `scripts/check_responsive.mjs`.
- CLAUDE.md architecture rule: no component hard-codes a colour, a duration or a string of copy. Colours are `var(--…)`; every label word lives in `content/`. Build scripts and previews may use literal colours.
- **Never hand-edit a generated module** (`lib/vann-map-art.ts`, `lib/tola-map-art.ts`). Change `scripts/build_map.mjs` and re-run it.
- British spelling in all copy.
- **Khutwanda Gate never appears on Tola's map** (Mahua team: *"It's not very important"*).
- Tadoba covers **only the gates of the client's simple Tadoba map**: Navegaon, Kolara, Madnapur, Alizanza, Moharli, Pangadi, Zari, Agarzari, Devada.
- **The live site is the hosting partner's ASP.NET re-implementation using our stylesheet.** Map markup may only use CSS classes already present in `https://mahuaresorts.com/_next/static/chunks/style.css`; anything new goes in an inline `style`. Task 6 checks this.
- Anchor fit ceiling: **1.5 km** worst residual (spec §6). Pench scale-bar cross-check: within **±15 %**.
- Ledger for subagent-driven execution: `.superpowers/sdd/2026-12-21-property-maps/progress.md`.

## Measured facts this plan depends on (21 Dec 2026)

All measured during planning; each task re-verifies the ones it uses.

| What | Value | How |
|---|---|---|
| Mahua Vann | 21.7303201, 79.3806655 | client's Google Maps link |
| Mahua Tola | 20.399008, 79.429495 | client's Google Maps link |
| Signboard frame corners (TL, TR, BR, BL), source px | (32.5, 62.8), (1556.7, 60.6), (1518.7, 755.6), (78.5, 759.5) | four lines fitted to the dark border, max residual 2.06 px |
| Signboard gate icons, source px | Jamtara (441.7, 359.9), Tikadi (584.5, 368.5), Karmajhiri (582.5, 384.0), Rukhad (964.0, 298.4), Masurnala (929.3, 386.9), Turia (618.1, 544.3), Teliya (665.1, 616.7), Khawasa (789.2, 600.7) | brown-pixel centroids; Tikadi/Karmajhiri separated by a printed mask |
| Signboard scale bar | (452, 732) → (848, 727) = 14 miles = 22.531 km | dark-run extent |
| Vann dry-run fit | residuals Turia 0.69, Jamtara 0.19, Khawasa 0.08, Teliya 0.42 km; scale bar measures 23.13 km (ratio 1.027) | homography + affine, the exact maths Task 2 builds |
| Detailed Tadoba map gate icons, px | Navegaon (269.3, 18.9), Moharli (392.3, 491.2), Pangadi (798.8, 481.0), Zari (737.4, 651.6) | black-pixel centroids, two confirmed at 6× |
| Tola dry-run fit | residuals Navegaon 0.41, Moharli 0.71, Pangadi 0.86, Zari 1.16 km | affine |
| NH 44 on the signboard, source px | north: (963,76) (955,148) (949,196) (961,244); Rukhad Gate and Masurnala Gate sit on it; south: (908,424) (885,456) (862,488) (839,520) (823,552) (806,584) (784,616) (768,648) | tracked row by row on its reddish line where it crosses grey |
| Blue stripe (not a river), source px | ~30 px wide, x 1260–1292 at y 170 curving to x 1170–1200 below y 600 | per-row blue extent |
| Towns (OpenStreetMap) | Seoni 22.09100, 79.55078; Nagpur 21.14981, 79.08206; Chimur 20.49423, 79.37382; Umred 20.84734, 79.32476; Chandrapur 19.95082, 79.29867; Kurai (village area) 21.81124, 79.50814 — 0.7 km from NH 44; Khawasa 21.70459, 79.43753 — 0.2 km from NH 44 | Overpass |
| Live stylesheet | has `.lg\:col-span-2/-4/-8/-10`, `hidden`, `lg:inline` | grep of the downloaded file |

---

## File structure

| File | Status | Responsibility |
|---|---|---|
| `reference/client-art/maps/*.jpg` | new | the client's four source maps, preserved in the repo |
| `lib/map-projection.mjs` | new | lat/lon ↔ map units, distance, framing. Shared by the build script and the component |
| `lib/map-projection.test.ts` | new | its tests |
| `lib/map-art-types.ts` | new | the `MapArt` type both generated modules satisfy |
| `scripts/lib/georef.mjs` | new | build-only geometry: homography, affine fit, raster warp, mask bridging, path scaling, smooth roads |
| `scripts/lib/georef.test.ts` | new | its tests |
| `scripts/build_map.mjs` | rewritten | per-map config + the rectify-then-trace pipeline |
| `lib/vann-map-art.ts`, `lib/tola-map-art.ts` | regenerated | output of the build — never edited by hand |
| `lib/map-art.test.ts` | rewritten | guarantees on the generated art |
| `components/sections/PropertyMap.tsx` | modified | coordinate labels, road strokes, scale bar, portrait layout, legend kinds, span-based phone declutter |
| `components/sections/PropertyMap.test.tsx` | rewritten | component tests |
| `content/mahua-vann.ts`, `content/mahua-tola.ts` | modified | each `mapCopy` block replaced |
| `content/mahua-vann.test.ts`, `content/mahua-tola.test.ts` | modified | map assertions |
| `scripts/serve_out.mjs` | new | serves `out/` the way IIS does, so rigs run on this branch |
| `scripts/check_maps.mjs` | new | browser rig for both maps at four widths |
| `scripts/export_map_drop_ins.mjs` | new | the partner's paste-in markup + class check |

---

### Task 1: Preserve the sources, and the shared projection module

**Files:**
- Create: `reference/client-art/maps/` (four images)
- Create: `lib/map-projection.mjs`
- Test: `lib/map-projection.test.ts`

**Interfaces:**
- Produces: `KM_PER_DEGREE` (111.32); `project(geo, {lat, lon}) → {x, y}`; `unproject(geo, {x, y}) → {lat, lon}`; `unitsPerKm(geo) → number`; `distanceKm(a, b) → number`; `frameFor(points, { marginKm, width }) → { geo, viewBox: { width, height } }`. `geo` is `{ lonMin, latMax, latRef, unitsPerDegree }`.

- [ ] **Step 1: Copy the client's maps into the repo** (the originals sit in a temp folder that can be cleared)

```bash
cd /h/Mahua-Vann/website-mahua2.0
SRC=/c/Users/yagya/AppData/Local/Temp/claude/c8936dd1d296cf12/6c45667a-df52-4697-ad91-0b1bff28a1e6/images
mkdir -p reference/client-art/maps
cp "$SRC/1.jpg" reference/client-art/maps/pench-maharashtra-tourism-map.jpg
cp "$SRC/2.jpg" reference/client-art/maps/pench-mp-tourism-road-signboard.jpg
cp "$SRC/3.jpg" reference/client-art/maps/tadoba-detailed-map.jpg
cp "$SRC/4.jpg" reference/client-art/maps/tadoba-gates-map.jpg
cmp "$SRC/4.jpg" "$SRC/5.jpg" && echo "5.jpg is the same file as 4.jpg" || echo "5.jpg DIFFERS - copy it too as tadoba-gates-map-2.jpg"
ls -la reference/client-art/maps/
```

Expected: four files, 1536×1086, 1600×900, 878×698 and 770×400. If the temp folder is gone, stop and ask the controller. The client must re-send the maps.

- [ ] **Step 2: Write the failing test** — `lib/map-projection.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { distanceKm, frameFor, KM_PER_DEGREE, project, unitsPerKm, unproject } from "./map-projection.mjs";

const VANN = { lat: 21.7303201, lon: 79.3806655 };
const TURIA_GATE = { lat: 21.7391, lon: 79.3368 }; // OpenStreetMap gate node
const TOLA = { lat: 20.399008, lon: 79.429495 };
const MADNAPUR_GATE = { lat: 20.3877757, lon: 79.4119514 }; // official TATR pin

describe("distanceKm", () => {
  it("agrees with the site's own 'five kilometres from Turia Gate'", () => {
    expect(distanceKm(VANN, TURIA_GATE)).toBeCloseTo(4.64, 1);
  });

  it("puts Madnapur Gate 2.2 km from Mahua Tola", () => {
    expect(distanceKm(TOLA, MADNAPUR_GATE)).toBeCloseTo(2.2, 1);
  });

  it("makes one degree of latitude KM_PER_DEGREE", () => {
    expect(distanceKm({ lat: 20, lon: 79 }, { lat: 21, lon: 79 })).toBeCloseTo(KM_PER_DEGREE, 6);
  });
});

describe("frameFor, project, unproject", () => {
  const points = [VANN, TURIA_GATE, { lat: 21.84273, lon: 79.24154 }, { lat: 21.70459, lon: 79.43753 }];
  const { geo, viewBox } = frameFor(points, { marginKm: 3, width: 800 });

  it("keeps the requested width and a positive height", () => {
    expect(viewBox.width).toBe(800);
    expect(viewBox.height).toBeGreaterThan(0);
  });

  it("puts every framing point inside the box, north up", () => {
    for (const p of points) {
      const { x, y } = project(geo, p);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(viewBox.width);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(viewBox.height);
    }
    expect(project(geo, { lat: 21.8, lon: 79.3 }).y).toBeLessThan(project(geo, { lat: 21.7, lon: 79.3 }).y);
  });

  it("leaves the requested margin on every side", () => {
    const xs = points.map((p) => project(geo, p).x);
    const ys = points.map((p) => project(geo, p).y);
    const margin = 3 * unitsPerKm(geo);
    expect(Math.min(...xs)).toBeCloseTo(margin, 6);
    expect(Math.min(...ys)).toBeCloseTo(margin, 6);
    expect(viewBox.width - Math.max(...xs)).toBeCloseTo(margin, 6);
    expect(Math.abs(viewBox.height - Math.max(...ys) - margin)).toBeLessThan(1);
  });

  it("round-trips through unproject", () => {
    const back = unproject(geo, project(geo, VANN));
    expect(back.lat).toBeCloseTo(VANN.lat, 9);
    expect(back.lon).toBeCloseTo(VANN.lon, 9);
  });

  it("is to scale: map distance over unitsPerKm is the real distance", () => {
    const a = project(geo, VANN);
    const b = project(geo, TURIA_GATE);
    const mapKm = Math.hypot(b.x - a.x, b.y - a.y) / unitsPerKm(geo);
    expect(mapKm).toBeCloseTo(distanceKm(VANN, TURIA_GATE), 2);
  });
});
```

- [ ] **Step 3: Run it to verify it fails**

Run: `npx vitest run lib/map-projection.test.ts`
Expected: FAIL — `Failed to resolve import "./map-projection.mjs"`.

- [ ] **Step 4: Write the implementation** — `lib/map-projection.mjs`

```js
/**
 * Latitude/longitude <-> map units for the two property maps.
 *
 * One module, imported by BOTH `scripts/build_map.mjs` (which traces the
 * geography into this projection) and `components/sections/PropertyMap.tsx`
 * (which places every label with it). Plain JavaScript because node runs the
 * build script directly; `allowJs` lets the TypeScript side import it. Two
 * copies of this arithmetic would be two chances for a gate to drift off its
 * road.
 *
 * The projection is equirectangular about a reference latitude: x grows with
 * longitude scaled by cos(latRef), y grows southward. Over a 50 km map at 20°N
 * its error against the true sphere is far below one map unit. North is up and
 * a kilometre is the same length in every direction, which is what makes a
 * scale bar honest.
 *
 * @typedef {{ lat: number, lon: number }} GeoPoint
 * @typedef {{ lonMin: number, latMax: number, latRef: number, unitsPerDegree: number }} MapGeo
 */

/** Kilometres in one degree of latitude (and of longitude at the equator). */
export const KM_PER_DEGREE = 111.32;

const RAD = Math.PI / 180;

/**
 * @param {MapGeo} geo
 * @param {GeoPoint} p
 * @returns {{ x: number, y: number }}
 */
export function project(geo, p) {
  return {
    x: (p.lon - geo.lonMin) * Math.cos(geo.latRef * RAD) * geo.unitsPerDegree,
    y: (geo.latMax - p.lat) * geo.unitsPerDegree,
  };
}

/**
 * @param {MapGeo} geo
 * @param {{ x: number, y: number }} q
 * @returns {GeoPoint}
 */
export function unproject(geo, q) {
  return {
    lat: geo.latMax - q.y / geo.unitsPerDegree,
    lon: geo.lonMin + q.x / (Math.cos(geo.latRef * RAD) * geo.unitsPerDegree),
  };
}

/** @param {MapGeo} geo @returns {number} map units in one kilometre */
export function unitsPerKm(geo) {
  return geo.unitsPerDegree / KM_PER_DEGREE;
}

/** @param {GeoPoint} a @param {GeoPoint} b @returns {number} */
export function distanceKm(a, b) {
  const meanLat = ((a.lat + b.lat) / 2) * RAD;
  return Math.hypot((b.lon - a.lon) * Math.cos(meanLat), b.lat - a.lat) * KM_PER_DEGREE;
}

/**
 * The smallest north-up, true-scale frame holding every point plus a margin,
 * `width` units wide.
 *
 * @param {readonly GeoPoint[]} points
 * @param {{ marginKm: number, width: number }} opts
 * @returns {{ geo: MapGeo, viewBox: { width: number, height: number } }}
 */
export function frameFor(points, { marginKm, width }) {
  let latMin = Infinity;
  let latMax = -Infinity;
  let lonMin = Infinity;
  let lonMax = -Infinity;
  for (const p of points) {
    latMin = Math.min(latMin, p.lat);
    latMax = Math.max(latMax, p.lat);
    lonMin = Math.min(lonMin, p.lon);
    lonMax = Math.max(lonMax, p.lon);
  }
  const latRef = (latMin + latMax) / 2;
  const cos = Math.cos(latRef * RAD);
  const dLat = marginKm / KM_PER_DEGREE;
  const dLon = marginKm / (KM_PER_DEGREE * cos);
  latMin -= dLat;
  latMax += dLat;
  lonMin -= dLon;
  lonMax += dLon;
  const unitsPerDegree = width / ((lonMax - lonMin) * cos);
  const height = Math.round((latMax - latMin) * unitsPerDegree);
  return { geo: { lonMin, latMax, latRef, unitsPerDegree }, viewBox: { width, height } };
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run lib/map-projection.test.ts`
Expected: PASS, 8 tests.

- [ ] **Step 6: Typecheck the TypeScript import of a `.mjs` module**

Run: `npx tsc --noEmit -p . 2>&1 | grep -E "map-projection" || echo "no map-projection type errors"`
Expected: `no map-projection type errors`. (Other pre-existing output, if any, is not this task's concern; the full gate is Task 6.)

- [ ] **Step 7: Snapshot (no commit)** — run the snapshot command with `N=1`.

---

### Task 2: Georeferencing maths for the build

**Files:**
- Create: `scripts/lib/georef.mjs`
- Test: `scripts/lib/georef.test.ts`

**Interfaces:**
- Produces (all pure, no I/O):
  - `solveHomography(src4, dst4) → number[9]` (row-major, h33 = 1); `applyHomography(H, [x, y]) → [x, y]`; `invert3(m9) → m9`
  - `fitAffine(pairs: {from:[x,y], to:[u,v]}[]) → [a,b,c,d,e,f]` with `u = a·x + b·y + c`, `v = d·x + e·y + f`; `applyAffine(A, [x,y])`; `invertAffine(A)`
  - `pointInPolygon([x,y], poly) → boolean`
  - `UNKNOWN_RGB = [255, 0, 255]`; `warpRaster(src, { width, height, sample, masked?, fill?, unknown? }) → Buffer` (RGB). `sample(u, v)` maps an output pixel centre to a source position or `null`; `masked(p)` marks a source position unreadable
  - `bridgeUnknown(mask: Uint8Array, width, height)` — fills runs of 255 along each row from their neighbours
  - `scalePathData(d, k) → string`
  - `smoothPath(points: [x,y][]) → string` — through every point, length-weighted Catmull–Rom as cubic Béziers

- [ ] **Step 1: Write the failing test** — `scripts/lib/georef.test.ts`

```ts
import { describe, expect, it } from "vitest";
import {
  applyAffine,
  applyHomography,
  bridgeUnknown,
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
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run scripts/lib/georef.test.ts`
Expected: FAIL — cannot resolve `./georef.mjs`.

- [ ] **Step 3: Write the implementation** — `scripts/lib/georef.mjs`

```js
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
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run scripts/lib/georef.test.ts`
Expected: PASS, 14 tests.

- [ ] **Step 5: Snapshot (no commit)** — `N=2`.

---

### Task 3: Mahua Vann's art from the official signboard

**Files:**
- Create: `lib/map-art-types.ts`
- Rewrite: `scripts/build_map.mjs` (keep `close()` and `trace()` and their comments verbatim)
- Regenerate: `lib/vann-map-art.ts` (by running the script)
- Rewrite: `lib/map-art.test.ts`

**Interfaces:**
- Consumes: Task 1 (`frameFor`, `project`, `unproject`, `unitsPerKm`, `distanceKm`), Task 2 (all of `georef.mjs`).
- Produces: `MapArt` type; `VANN_MAP_ART: MapArt` with `regions.park`, `regions.water`, `roads.highway`, `roads.local` (`""` for Vann), and `measured` keys exactly: `"Jamtara Gate"`, `"Tikadi Gate"`, `"Karmajhiri Gate"`, `"Rukhad Gate"`, `"Masurnala Gate"`, `"Turia Gate"`, `"Teliya Gate"`, `"Khawasa Gate"`, `"Pench River"`, `"Totladoh Reservoir"`, `"NH 44"`, `"To Seoni · Jabalpur"`, `"To Nagpur"`, `"Pench, Maharashtra side"`.

> **Between this task and Task 5 the component and content tests are expected to be red.** `PropertyMap` still reads the old art shape (`regions.road`, `regions.core`) until Task 5 rewrites it. This task's gate is `lib/map-art.test.ts` and `scripts/lib/georef.test.ts`.

- [ ] **Step 1: Create the type** — `lib/map-art-types.ts`

```ts
/**
 * What `scripts/build_map.mjs` generates for each property map
 * (`lib/vann-map-art.ts`, `lib/tola-map-art.ts`). Geography only — every label
 * is copy and lives in content/.
 */
export type GeoPoint = { readonly lat: number; readonly lon: number };

/** The projection both the build and `PropertyMap` place points with — see `lib/map-projection.mjs`. */
export type MapGeo = {
  readonly lonMin: number;
  readonly latMax: number;
  readonly latRef: number;
  readonly unitsPerDegree: number;
};

export type MapArt = {
  readonly viewBox: { readonly width: number; readonly height: number };
  readonly geo: MapGeo;
  /** Traced region outlines in viewBox units. `core` only where a source distinguishes it. */
  readonly regions: { readonly park: string; readonly water: string; readonly core?: string };
  /** Road centre-lines in viewBox units, drawn as strokes. `local` may be "". */
  readonly roads: { readonly highway: string; readonly local: string };
  /** Points measured off the official source map (the Pench signboard's gates), by name. */
  readonly measured: Readonly<Record<string, GeoPoint>>;
  /** How well the source was pinned to the real world, for the record and the tests. */
  readonly fit: {
    readonly residualsKm: Readonly<Record<string, number>>;
    readonly scaleBarRatio: number | null;
  };
};
```

- [ ] **Step 2: Write the failing art test** — replace `lib/map-art.test.ts` entirely

```ts
import { describe, expect, it } from "vitest";
import type { MapArt } from "./map-art-types";
import { project } from "./map-projection.mjs";
import { VANN_MAP_ART } from "./vann-map-art";

/**
 * Guarantees on a regenerated map that `PropertyMap` depends on. Each is about
 * the artwork's content, not that the build "ran": an empty trace or a source
 * pinned 10 km out of place must fail here, not render a plausible cream box.
 */
const MAPS: [string, MapArt][] = [["Vann", VANN_MAP_ART]];

const isPath = (d: string) => d.length > 200 && d.startsWith("M");

describe.each(MAPS)("%s map art", (_name, art) => {
  it("has a real viewBox and projection", () => {
    expect(art.viewBox.width).toBeGreaterThan(400);
    expect(art.viewBox.height).toBeGreaterThan(200);
    expect(art.geo.unitsPerDegree).toBeGreaterThan(0);
  });

  it("traced the park and the water to real path data", () => {
    expect(isPath(art.regions.park), "park").toBe(true);
    expect(isPath(art.regions.water), "water").toBe(true);
  });

  it("draws the highway as a real line", () => {
    expect(art.roads.highway.startsWith("M")).toBe(true);
    expect(art.roads.highway).toContain("C");
  });

  it("pinned the source to the world within the spec's 1.5 km", () => {
    const residuals = Object.values(art.fit.residualsKm);
    expect(residuals.length).toBeGreaterThanOrEqual(4);
    for (const r of residuals) expect(r).toBeLessThanOrEqual(1.5);
  });

  it("puts every measured point inside its own box", () => {
    for (const [name, g] of Object.entries(art.measured)) {
      const { x, y } = project(art.geo, g);
      expect(x, `${name} x`).toBeGreaterThanOrEqual(0);
      expect(x, `${name} x`).toBeLessThanOrEqual(art.viewBox.width);
      expect(y, `${name} y`).toBeGreaterThanOrEqual(0);
      expect(y, `${name} y`).toBeLessThanOrEqual(art.viewBox.height);
    }
  });
});

describe("Vann specifically", () => {
  it("measured all eight gates the forest department's signboard shows", () => {
    const gates = Object.keys(VANN_MAP_ART.measured).filter((k) => k.endsWith(" Gate")).sort();
    expect(gates).toEqual([
      "Jamtara Gate",
      "Karmajhiri Gate",
      "Khawasa Gate",
      "Masurnala Gate",
      "Rukhad Gate",
      "Teliya Gate",
      "Tikadi Gate",
      "Turia Gate",
    ]);
  });

  it("agrees with the signboard's own scale bar within 15 %", () => {
    expect(VANN_MAP_ART.fit.scaleBarRatio).not.toBeNull();
    expect(Math.abs(VANN_MAP_ART.fit.scaleBarRatio! - 1)).toBeLessThanOrEqual(0.15);
  });

  it("does not split core from buffer — the signboard does not distinguish them", () => {
    expect(VANN_MAP_ART.regions.core).toBeUndefined();
  });
});
```

- [ ] **Step 3: Run it to verify it fails**

Run: `npx vitest run lib/map-art.test.ts`
Expected: FAIL — the old `lib/vann-map-art.ts` has no `geo`, `roads`, `measured` or `fit`.

- [ ] **Step 4: Rewrite `scripts/build_map.mjs`**

Keep the existing `close()` function and the `trace()` function **byte for byte, with their long comments** (they record four expensive lessons). Replace everything else. The file becomes, in order:

```js
// The two park maps, redrawn in the cream palette from the OFFICIAL maps the
// client supplied, pinned to real latitude/longitude. Run: node scripts/build_map.mjs
//
// Until December 2026 both maps were traced from the old WordPress site's
// schematic drawings, which were not to scale — Tola's highway looped the whole
// park. The client's review with the Mahua team found them inaccurate; the design
// is docs/superpowers/specs/2026-12-21-property-maps-accuracy-design.md.
//
// The geography is still TRACED, never hand-drawn: DECISIONS.md §8 records three
// hand-authored tigers failing because hand-written bezier coordinates are
// slightly wrong everywhere. What changed is the order: RECTIFY, THEN TRACE.
// Each source is fitted to latitude/longitude (a homography first, for the
// photographed Pench signboard), resampled into the true-scale north-up frame of
// lib/map-projection.mjs, and the original tracing pipeline below runs on that
// raster — so every region comes out already in map space, and every label the
// component places with the same projection lands where the geography is.
//
// The original pipeline's lessons all still hold: potrace fills the DARK areas,
// so masks are negated before tracing; place names perforate a colour mask, so
// close() is a real morphological close; legends and compasses must be masked
// out; and a region that fails to trace must fail the build loudly.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import potrace from "potrace";
import sharp from "sharp";
import { distanceKm, frameFor, project, unitsPerKm, unproject } from "../lib/map-projection.mjs";
import {
  applyAffine,
  applyHomography,
  bridgeUnknown,
  fitAffine,
  invert3,
  invertAffine,
  pointInPolygon,
  scalePathData,
  smoothPath,
  solveHomography,
  UNKNOWN_RGB,
  warpRaster,
} from "./lib/georef.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PREVIEW_DIR = path.join(ROOT, ".superpowers/sdd/2026-12-21-property-maps");

/** Trace at twice the viewBox's resolution, then scale the paths back down. */
const RASTER_SCALE = 2;
/** Spec §6: no anchor may misfit by more than this. Above it the build stops. */
const MAX_RESIDUAL_KM = 1.5;
/** A photographed map's own scale bar must agree with the anchors to within this. */
const MAX_SCALE_BAR_ERROR = 0.15;

// Destination towns, OpenStreetMap place nodes (21 Dec 2026). Used only as the
// far ends of road lines that run off the map's edge toward them.
const SEONI = { lat: 22.091, lon: 79.55078 };
const NAGPUR = { lat: 21.14981, lon: 79.08206 };

/**
 * Mahua Vann — the Madhya Pradesh side of Pench, from the forest department's
 * own "Tourism Road" signboard, photographed. Every pixel figure below was
 * measured on 21 Dec 2026 (docs/superpowers/plans/2026-12-21-property-maps-accuracy.md,
 * "Measured facts").
 *
 * The signboard draws core and buffer in the SAME yellow, told apart only by a
 * boundary line indistinguishable from every other line on it — so this map has
 * one reserve tint and no core (spec §6's decided fallback; the client rules on
 * it from the previews).
 */
const VANN = {
  name: "vann",
  src: "reference/client-art/maps/pench-mp-tourism-road-signboard.jpg",
  out: "lib/vann-map-art.ts",
  constant: "VANN_MAP_ART",
  width: 800,
  marginKm: 3,
  /** What a sample off the signboard's frame becomes: the board's own "outside" grey. */
  outside: [151, 146, 152],
  /** The board's black frame, four fitted lines intersected (max residual 2.06 px): TL, TR, BR, BL. */
  frameCorners: [
    [32.5, 62.8],
    [1556.7, 60.6],
    [1518.7, 755.6],
    [78.5, 759.5],
  ],
  rectified: { width: 1500, height: 697 },
  anchors: [
    { name: "Turia Gate", px: [618.1, 544.3], lat: 21.7391, lon: 79.3368, source: "OpenStreetMap gate node" },
    { name: "Jamtara", px: [441.7, 359.9], lat: 21.84273, lon: 79.24154, source: "OpenStreetMap village node, at the Jamtara Gate icon" },
    { name: "Khawasa", px: [789.2, 600.7], lat: 21.70459, lon: 79.43753, source: "OpenStreetMap village node, at the Khawasa Gate icon" },
    { name: "Teliya", px: [665.1, 616.7], lat: 21.68574, lon: 79.37089, source: "OpenStreetMap village node, at the Teliya Gate icon" },
  ],
  /** "0" to "14" on the board's bar: 14 miles. An independent check on the anchors' scale. */
  scaleBar: { from: [452, 732], to: [848, 727], km: 22.531 },
  /** Source-pixel box around the reserve; the frame holds it plus every measured point. */
  frameBox: [125, 100, 1435, 685],
  masks: {
    /** Its yellow swatches would otherwise trace as reserve. */
    legend: [
      [1222, 500],
      [1515, 500],
      [1515, 748],
      [1222, 748],
    ],
    /**
     * A painted blue stripe across the signboard — NOT a river. Measured row by
     * row (~30 px wide), padded 4 px each side so bilinear sampling never reads it.
     */
    stripe: [
      [1256, 150], [1256, 170], [1240, 200], [1229, 230], [1220, 260], [1211, 290], [1204, 320],
      [1197, 350], [1190, 380], [1185, 410], [1180, 440], [1175, 470], [1173, 500], [1171, 530],
      [1169, 560], [1168, 590], [1167, 620], [1167, 650], [1166, 680], [1167, 710], [1167, 765],
      [1205, 765], [1205, 740], [1204, 710], [1204, 680], [1204, 650], [1205, 620], [1206, 590],
      [1207, 560], [1208, 530], [1211, 500], [1213, 470], [1216, 440], [1221, 410], [1226, 380],
      [1233, 350], [1240, 320], [1248, 290], [1258, 260], [1267, 230], [1279, 200], [1296, 170],
      [1296, 150],
    ],
  },
  regions: {
    // Reserve yellow ≈ (210, 220, 130). Excludes the board's grey (~151,146,152),
    // its yellow border (B ≈ 49) and the stripe's teal (R ≈ 107).
    park: {
      test: ([r, g, b]) => r >= 170 && g >= 180 && b >= 95 && b <= 175 && g - b >= 55,
      dilate: 5,
      turdSize: 1000,
      bridge: true,
    },
    // Reservoir ≈ (98, 152, 190) and the darker river.
    water: { test: ([r, g, b]) => b - r >= 45 && b >= 120, dilate: 2, turdSize: 300 },
  },
  roads: {
    // NH 44: Seoni, then its line on the board (north stretch, Rukhad Gate and
    // Masurnala Gate, which the board draws ON it, the south stretch), then Nagpur.
    highway: [
      [
        SEONI,
        [963, 76], [955, 148], [949, 196], [961, 244],
        [964.0, 298.4], [929.3, 386.9],
        [908, 424], [885, 456], [862, 488], [839, 520], [823, 552], [806, 584], [784, 616], [768, 648],
        NAGPUR,
      ],
    ],
    local: [],
  },
  /** Points read off the board: the eight gate icons, and where each label is anchored. */
  measure: {
    "Jamtara Gate": [441.7, 359.9],
    "Tikadi Gate": [584.5, 368.5],
    "Karmajhiri Gate": [582.5, 384.0],
    "Rukhad Gate": [964.0, 298.4],
    "Masurnala Gate": [929.3, 386.9],
    "Turia Gate": [618.1, 544.3],
    "Teliya Gate": [665.1, 616.7],
    "Khawasa Gate": [789.2, 600.7],
    "Pench River": [548, 236],
    "Totladoh Reservoir": [300, 640],
    "NH 44": [858, 500],
    "To Seoni · Jabalpur": [975, 90],
    "To Nagpur": [760, 668],
    "Pench, Maharashtra side": [760, 700],
  },
};

const MAPS = [VANN];

const sameRgb = (a) => (b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const isUnknown = sameRgb(UNKNOWN_RGB);

/* ---- keep the existing close() function and its comment here, unchanged ---- */

/* ---- keep the existing trace() function and its comment here, unchanged ---- */

/**
 * Source pixel <-> latitude/longitude for one map, and how well that fits.
 * A homography first if the map is a photograph of a rectangle, then a
 * least-squares affine fit from the straightened plane to (lon, lat).
 */
function georeference(map) {
  let toPlane = (p) => p;
  let fromPlane = (p) => p;
  if (map.frameCorners) {
    const { width: w, height: h } = map.rectified;
    const H = solveHomography(map.frameCorners, [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ]);
    const Hi = invert3(H);
    toPlane = (p) => applyHomography(H, p);
    fromPlane = (p) => applyHomography(Hi, p);
  }
  const A = fitAffine(map.anchors.map((a) => ({ from: toPlane(a.px), to: [a.lon, a.lat] })));
  const Ai = invertAffine(A);
  const toGeo = (px) => {
    const [lon, lat] = applyAffine(A, toPlane(px));
    return { lat, lon };
  };
  const toPx = (g) => fromPlane(applyAffine(Ai, [g.lon, g.lat]));

  const residualsKm = Object.fromEntries(map.anchors.map((a) => [a.name, +distanceKm(toGeo(a.px), a).toFixed(2)]));
  const worst = Math.max(...Object.values(residualsKm));
  if (worst > MAX_RESIDUAL_KM) {
    throw new Error(
      `${map.name}: an anchor misfits by ${worst} km (ceiling ${MAX_RESIDUAL_KM}). Residuals: ${JSON.stringify(residualsKm)}. ` +
        `Spec §6: stop and report — a thin-plate-spline warp is the decided fallback, not a looser ceiling.`,
    );
  }

  let scaleBarRatio = null;
  if (map.scaleBar) {
    scaleBarRatio = +(distanceKm(toGeo(map.scaleBar.from), toGeo(map.scaleBar.to)) / map.scaleBar.km).toFixed(3);
    if (Math.abs(scaleBarRatio - 1) > MAX_SCALE_BAR_ERROR) {
      throw new Error(`${map.name}: the source's own scale bar disagrees with the anchors by ${scaleBarRatio}.`);
    }
  }
  return { toGeo, toPx, toPlane, residualsKm, scaleBarRatio };
}

/** The true-scale frame: every point the map must hold, plus its margin. */
function frameOf(map, fit) {
  const pts = [...(map.framePoints ?? [])];
  if (map.frameBox) {
    const [x0, y0, x1, y1] = map.frameBox;
    for (const px of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) pts.push(fit.toGeo(px));
  }
  for (const px of Object.values(map.measure ?? {})) pts.push(fit.toGeo(px));
  return frameFor(pts, { marginKm: map.marginKm, width: map.width });
}

/** Resample the source into the frame at RASTER_SCALE. */
function rasterise(map, src, fit, frame) {
  const width = frame.viewBox.width * RASTER_SCALE;
  const height = frame.viewBox.height * RASTER_SCALE;
  const polys = Object.values(map.masks ?? {});
  const plane = map.rectified;
  const onPlane = (px) => {
    if (!plane) return true;
    const [x, y] = fit.toPlane(px);
    return x >= 0 && y >= 0 && x <= plane.width && y <= plane.height;
  };
  const rgb = warpRaster(src, {
    width,
    height,
    fill: map.outside,
    sample: (u, v) => {
      const px = fit.toPx(unproject(frame.geo, { x: u / RASTER_SCALE, y: v / RASTER_SCALE }));
      return onPlane(px) ? px : null;
    },
    masked: (px) => polys.some((poly) => pointInPolygon(px, poly)),
  });
  return { rgb, width, height };
}

/** A 0/255 mask (255 = in the region) from a colour test, bridging masked pixels if asked. */
function classMask(raster, test, { bridge = false } = {}) {
  const n = raster.width * raster.height;
  const cls = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    const c = [raster.rgb[p * 3], raster.rgb[p * 3 + 1], raster.rgb[p * 3 + 2]];
    cls[p] = isUnknown(c) ? 255 : test(c) ? 1 : 0;
  }
  if (bridge) bridgeUnknown(cls, raster.width, raster.height);
  const out = Buffer.alloc(n);
  for (let p = 0; p < n; p++) out[p] = cls[p] === 1 ? 255 : 0;
  return out;
}

/** Each road chain is a list of waypoints: a source pixel [x, y], or a {lat, lon}. */
function roadsOf(map, fit, frame) {
  const toXY = (w) => {
    const g = Array.isArray(w) ? fit.toGeo(w) : w;
    const { x, y } = project(frame.geo, g);
    return [x, y];
  };
  const draw = (chains) => (chains ?? []).map((chain) => smoothPath(chain.map(toXY))).join(" ");
  return { highway: draw(map.roads.highway), local: draw(map.roads.local) };
}

function measuredOf(map, fit) {
  return Object.fromEntries(
    Object.entries(map.measure ?? {}).map(([name, px]) => {
      const g = fit.toGeo(px);
      return [name, { lat: +g.lat.toFixed(5), lon: +g.lon.toFixed(5) }];
    }),
  );
}

/** The warped source with the traced regions, anchors and measured points drawn over it — for a human to read. */
async function writePreview(map, raster, frame, regions, fit, measured) {
  const s = RASTER_SCALE;
  const square = (g, colour, r) => {
    const { x, y } = project(frame.geo, g);
    return `<rect x="${x * s - r}" y="${y * s - r}" width="${2 * r}" height="${2 * r}" fill="${colour}"/>`;
  };
  const fills = { park: "#00a000", core: "#005000", water: "#0050ff" };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${raster.width}" height="${raster.height}">
  <g transform="scale(${s})" fill-opacity="0.35" stroke="#000" stroke-width="0.6">
    ${Object.entries(regions)
      .map(([k, d]) => `<path d="${d}" fill="${fills[k] ?? "#888"}"/>`)
      .join("")}
  </g>
  <g transform="scale(${s})" fill="none" stroke="#c00" stroke-width="2">
    <path d="${map.roads ? roadsOf(map, fit, frame).highway : ""}"/>
  </g>
  ${map.anchors.map((a) => square(a, "#ff0000", 7) + square(fit.toGeo(a.px), "#ff9900", 4)).join("")}
  ${Object.values(measured)
    .map((g) => square(g, "#0000ff", 4))
    .join("")}
</svg>`;
  await mkdir(PREVIEW_DIR, { recursive: true });
  const file = path.join(PREVIEW_DIR, `preview-${map.name}.png`);
  await sharp(raster.rgb, { raw: { width: raster.width, height: raster.height, channels: 3 } })
    .composite([{ input: Buffer.from(svg) }])
    .png()
    .toFile(file);
  return file;
}

async function build(map) {
  const { data, info } = await sharp(path.join(ROOT, map.src)).raw().toBuffer({ resolveWithObject: true });
  const src = { data, width: info.width, height: info.height, channels: info.channels };
  const fit = georeference(map);
  const frame = frameOf(map, fit);
  const raster = rasterise(map, src, fit, frame);

  const regions = {};
  for (const [name, spec] of Object.entries(map.regions)) {
    if (spec === "frame") {
      regions[name] = `M0 0H${frame.viewBox.width}V${frame.viewBox.height}H0Z`;
      continue;
    }
    const mask = classMask(raster, spec.test, { bridge: spec.bridge });
    const d = await trace(await close(mask, raster, spec.dilate, spec.erode ?? spec.dilate), spec.turdSize);
    if (!d || d.length < 200) {
      throw new Error(
        `${map.name}: "${name}" traced to ${d?.length ?? 0} chars. A region that fails to trace must fail ` +
          `the build loudly, not render an empty cream rectangle.`,
      );
    }
    regions[name] = scalePathData(d, 1 / RASTER_SCALE);
  }

  const roads = roadsOf(map, fit, frame);
  const measured = measuredOf(map, fit);
  const g = frame.geo;
  const art = {
    viewBox: frame.viewBox,
    geo: {
      lonMin: +g.lonMin.toFixed(6),
      latMax: +g.latMax.toFixed(6),
      latRef: +g.latRef.toFixed(6),
      unitsPerDegree: +g.unitsPerDegree.toFixed(4),
    },
    regions,
    roads,
    measured,
    fit: { residualsKm: fit.residualsKm, scaleBarRatio: fit.scaleBarRatio },
  };

  const body = `// GENERATED FILE — do not edit by hand.
// Produced by scripts/build_map.mjs from ${map.src}.
// Run \`node scripts/build_map.mjs\` to regenerate.
//
// Geography only — region outlines and road lines in this map's own viewBox, the
// projection that places a latitude/longitude on it, and the points measured off
// the source. Every label is copy and lives in content/.

import type { MapArt } from "./map-art-types";

export const ${map.constant}: MapArt = ${JSON.stringify(art, null, 2)};
`;
  await writeFile(path.join(ROOT, map.out), body, "utf8");

  const preview = await writePreview(map, raster, frame, regions, fit, measured);
  console.log(
    `${map.name}: viewBox ${frame.viewBox.width}×${frame.viewBox.height}, ` +
      `${unitsPerKm(g).toFixed(2)} units/km; residuals km ${JSON.stringify(fit.residualsKm)}; ` +
      `scale bar ${fit.scaleBarRatio ?? "n/a"}; regions ${Object.entries(regions)
        .map(([k, d]) => `${k} ${d.length}c`)
        .join(", ")}\n  -> ${map.out}\n  preview ${path.relative(ROOT, preview)}`,
  );
}

for (const map of MAPS) await build(map);
```

- [ ] **Step 5: Run the build**

Run: `node scripts/build_map.mjs`
Expected, approximately (the dry run during planning predicts these):
```
vann: viewBox 800×3xx, ~10.x units/km; residuals km {"Turia Gate":0.69,"Jamtara":0.19,"Khawasa":0.08,"Teliya":0.42}; scale bar 1.027; regions park …c, water …c
```
If it throws on a residual or the scale bar, **stop and report to the controller** — do not loosen a constant.

- [ ] **Step 6: Read the preview** — open `.superpowers/sdd/2026-12-21-property-maps/preview-vann.png` with the Read tool and check all of the following by eye:
  - the green park tint covers the yellow reserve with no hole or bite **where the blue stripe was** (east of Rukhad), and none spills over the grey;
  - the blue water tint covers the reservoir and the river;
  - the red NH 44 line runs over the board's own faint red highway line, through Rukhad and Masurnala gates;
  - each red anchor square has its orange "where the board puts it" square within a few pixels;
  - the eight blue gate squares sit on the eight brown gate icons.

  If a colour test leaks or misses, adjust only that test's thresholds in `VANN.regions` (state the sampled pixel values that justify the change in a comment), re-run, re-read.

- [ ] **Step 7: Run the art tests**

Run: `npx vitest run lib/map-art.test.ts scripts/lib/georef.test.ts lib/map-projection.test.ts`
Expected: PASS.

- [ ] **Step 8: Snapshot (no commit)** — `N=3`. Record the console line from Step 5 in the ledger.

---

### Task 4: Mahua Tola's art from the detailed Tadoba map

**Files:**
- Modify: `scripts/build_map.mjs` (add `TOLA`, add it to `MAPS`)
- Regenerate: `lib/tola-map-art.ts`
- Modify: `lib/map-art.test.ts`

**Interfaces:**
- Consumes: Task 3's pipeline, unchanged.
- Produces: `TOLA_MAP_ART: MapArt` with `regions.park` (the full frame, the buffer surround), `regions.core`, `regions.water`, `roads.highway` (NH 353E), `roads.local`, `measured` keys `"Irai Dam backwaters"` and `"Tadoba Lake"`.

- [ ] **Step 1: Extend the art test** — in `lib/map-art.test.ts`, import the Tola art and add it to `MAPS`, then append a Tola block:

```ts
import { TOLA_MAP_ART } from "./tola-map-art";
// …
const MAPS: [string, MapArt][] = [
  ["Vann", VANN_MAP_ART],
  ["Tola", TOLA_MAP_ART],
];
```

```ts
describe("Tola specifically", () => {
  it("draws the buffer as the whole frame — no source gives its boundary", () => {
    const { width, height } = TOLA_MAP_ART.viewBox;
    expect(TOLA_MAP_ART.regions.park).toBe(`M0 0H${width}V${height}H0Z`);
  });

  it("traced the core from the detailed map", () => {
    expect(TOLA_MAP_ART.regions.core?.startsWith("M")).toBe(true);
    expect(TOLA_MAP_ART.regions.core!.length).toBeGreaterThan(200);
  });

  it("is a portrait map, as Tadoba truly is (Navegaon to Zari is 42 km, Navegaon to Pangadi 29 km)", () => {
    expect(TOLA_MAP_ART.viewBox.height).toBeGreaterThan(TOLA_MAP_ART.viewBox.width);
  });

  it("draws local roads as well as the highway", () => {
    expect(TOLA_MAP_ART.roads.local.startsWith("M")).toBe(true);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run lib/map-art.test.ts`
Expected: FAIL — the old `lib/tola-map-art.ts` has the old shape.

- [ ] **Step 3: Add the Tola config** — in `scripts/build_map.mjs`, after `NAGPUR` add the Tadoba town constants, after `VANN` add `TOLA`, and change `MAPS`:

```js
const CHIMUR = { lat: 20.49423, lon: 79.37382 };
const UMRED = { lat: 20.84734, lon: 79.32476 };
const CHANDRAPUR = { lat: 19.95082, lon: 79.29867 };

// The official Tadoba-Andhari Tiger Reserve pins (mytadoba.mahaforest.gov.in,
// one Google Maps link per gate), resolved 21 Dec 2026. Only the gates of the
// client's own simple Tadoba map — and never Khutwanda (the Mahua team: "It's
// not very important").
const TADOBA_GATES = {
  navegaon: { lat: 20.4836633, lon: 79.2828617 },
  kolara: { lat: 20.3946906, lon: 79.3628361 },
  madnapur: { lat: 20.3877757, lon: 79.4119514 },
  alizanza: { lat: 20.4295997, lon: 79.3218059 },
  moharli: { lat: 20.1919499, lon: 79.3349375 },
  pangadi: { lat: 20.1835709, lon: 79.5578884 },
  zari: { lat: 20.1016476, lon: 79.5096975 },
  agarzariDevada: { lat: 20.1380369, lon: 79.3276422 },
};
const MAHUA_TOLA = { lat: 20.399008, lon: 79.429495 }; // the client's own Google Maps pin
```

```js
/**
 * Mahua Tola — Tadoba, its shapes from the client's detailed Tadoba map (a
 * drawing, so no homography), fitted to the official pins of the four gates it
 * draws. Its frame is the client's SIMPLE map's: the gates above, the lodge and
 * Chimur. Tadoba really is taller than it is wide, so this map is portrait.
 */
const TOLA = {
  name: "tola",
  src: "reference/client-art/maps/tadoba-detailed-map.jpg",
  out: "lib/tola-map-art.ts",
  constant: "TOLA_MAP_ART",
  // Narrower than Vann's 800 on purpose: label sizes are in viewBox units, and a
  // portrait map renders narrower on a desktop — 520 keeps its words the size
  // Vann's are.
  width: 520,
  marginKm: 4,
  outside: [255, 255, 255],
  anchors: [
    { name: "Navegaon Gate", px: [269.3, 18.9], ...TADOBA_GATES.navegaon, source: "official TATR pin" },
    { name: "Moharli Gate", px: [392.3, 491.2], ...TADOBA_GATES.moharli, source: "official TATR pin" },
    { name: "Pangadi Gate", px: [798.8, 481.0], ...TADOBA_GATES.pangadi, source: "official TATR pin" },
    { name: "Zari Gate", px: [737.4, 651.6], ...TADOBA_GATES.zari, source: "official TATR pin" },
  ],
  framePoints: [...Object.values(TADOBA_GATES), MAHUA_TOLA, CHIMUR],
  masks: {
    compass: [[0, 0], [75, 0], [75, 75], [0, 75]],
    badge: [[0, 80], [112, 80], [112, 182], [0, 182]],
    topNote: [[105, 0], [245, 0], [245, 62], [105, 62]],
    legend: [[585, 0], [878, 0], [878, 252], [585, 252]],
    legendBottom: [[0, 525], [228, 525], [228, 698], [0, 698]],
  },
  regions: {
    park: "frame",
    // Tadoba NP dark green ≈ (65–111, 125–169, 1–23) and Andhari light green ≈
    // (129–156, 196, 18–46): both are core.
    core: { test: ([r, g, b]) => g >= 110 && g - r >= 35 && b <= 80, dilate: 5, turdSize: 1000 },
    // Backwaters ≈ (164, 214, 215); lakes and river are deeper blues.
    water: { test: ([r, g, b]) => b >= 150 && b - r >= 40 && g >= 120, dilate: 2, turdSize: 150 },
  },
  roads: {
    // NH 353E comes down from Umred into Chimur.
    highway: [[UMRED, CHIMUR]],
    local: [
      [CHIMUR, TADOBA_GATES.kolara], // SH 261, the way from the highway to Kolara
      [TADOBA_GATES.kolara, TADOBA_GATES.madnapur],
      [TADOBA_GATES.navegaon, TADOBA_GATES.alizanza],
      [TADOBA_GATES.moharli, TADOBA_GATES.agarzariDevada, CHANDRAPUR],
    ],
  },
  measure: {
    "Irai Dam backwaters": [262, 565],
    "Tadoba Lake": [286, 96],
  },
};

const MAPS = [VANN, TOLA];
```

- [ ] **Step 4: Add the core-edge sanity report** (prints, does not fail) — in `scripts/build_map.mjs`, add this function above `build()`, and call it at the end of `build()` when `map.name === "tola"`:

```js
/** Km from a point to the nearest edge of a 0/255 region mask (its own value decides which side it is on). */
function edgeDistanceKm(mask, raster, frame, g) {
  const { x, y } = project(frame.geo, g);
  const cx = Math.round(x * RASTER_SCALE);
  const cy = Math.round(y * RASTER_SCALE);
  const perKm = unitsPerKm(frame.geo) * RASTER_SCALE;
  const R = Math.ceil(3 * perKm);
  const at = (u, v) => mask[v * raster.width + u];
  const centre = at(cx, cy);
  let best = Infinity;
  for (let v = Math.max(0, cy - R); v <= Math.min(raster.height - 1, cy + R); v++)
    for (let u = Math.max(0, cx - R); u <= Math.min(raster.width - 1, cx + R); u++)
      if (at(u, v) !== centre) best = Math.min(best, Math.hypot(u - cx, v - cy));
  return { inside: centre === 255, km: +(best / perKm).toFixed(2) };
}
```

In `build()`, keep the core mask in a variable (change the loop to record `masks[name] = mask`, declaring `const masks = {};` before it), then after the `console.log`:

```js
  if (map.name === "tola") {
    // Kolara is a core gate, so its pin should sit on the traced core's edge;
    // Khutwanda (not drawn) too. A gate kilometres inside or outside means the
    // drawing and the official pins disagree there — report it to the client.
    for (const [name, gt] of [["Kolara", TADOBA_GATES.kolara], ["Khutwanda (not drawn)", { lat: 20.275967, lon: 79.315531 }], ["Moharli", TADOBA_GATES.moharli]]) {
      const r = edgeDistanceKm(masks.core, raster, frame, gt);
      console.log(`  ${name}: ${r.inside ? "inside" : "outside"} the core, ${r.km} km from its edge`);
    }
  }
```

- [ ] **Step 5: Run the build**

Run: `node scripts/build_map.mjs`
Expected: both maps build; `tola` reports residuals close to Navegaon 0.41, Moharli 0.71, Pangadi 0.86, Zari 1.16 km, a portrait viewBox (`520×7xx`), and Kolara within ~1 km of the core's edge.

- [ ] **Step 6: Read the preview** — open `.superpowers/sdd/2026-12-21-property-maps/preview-tola.png` and check:
  - the dark-green core tint covers both greens of the drawing, with no badge, legend or compass traced;
  - the blue water tint covers the Irai backwaters and Tadoba Lake;
  - the red highway runs off the top edge north of Chimur (local roads are not drawn in the preview, which is expected);
  - each red/orange anchor pair is close;
  - the northern part of the frame (around Chimur, above the drawing's top edge) is plain white, which is expected — the buffer surround covers it on the real map.

- [ ] **Step 7: Run the art tests**

Run: `npx vitest run lib/map-art.test.ts`
Expected: PASS (both maps).

- [ ] **Step 8: Snapshot (no commit)** — `N=4`. Record both console blocks (residuals, Kolara/Khutwanda edge distances) in the ledger.

---

### Task 5: The component and the content

**Files:**
- Modify: `components/sections/PropertyMap.tsx`
- Rewrite: `components/sections/PropertyMap.test.tsx`
- Modify: `content/mahua-vann.ts` (the `"vann-where"` object, lines ~182–252)
- Modify: `content/mahua-tola.ts` (the `"tola-where"` object, lines ~272–401)
- Modify: `content/mahua-vann.test.ts`, `content/mahua-tola.test.ts` (their "places every map label inside the artwork" tests)

**Interfaces:**
- Consumes: `MapArt` (Task 3), `project`/`unitsPerKm` (Task 1), both generated arts.
- Produces (exported from `PropertyMap.tsx`): `MapLabelKind = "gate" | "town" | "water" | "road"`; `MapWhere`; `MapLabelCopy`; `PlacedLabel`; `MapLegendEntryCopy` (swatches `"core" | "park" | "water" | "highway" | "road" | "gate" | "town"`); `PropertyMapCopy` (adds `scale: { km, label }`; `lodge` is `{ text, lat, lon }`); `placePoint(where, art) → { x, y }` fractions; `placeLabels(labels, art) → PlacedLabel[]`; `labelReachPx(l: PlacedLabel, scale)`; `labelSpanPx(l, scale, width, height) → { x0, x1, y }`; `declutterMobile(labels: PlacedLabel[], width, height, lodge: { text, x, y })`; `LABEL_TEXT_SIZE`, `MOBILE_FONT_PX` unchanged.

- [ ] **Step 1: Rewrite the component test** — replace `components/sections/PropertyMap.test.tsx` entirely

```tsx
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TOLA_COPY } from "@/content/mahua-tola";
import { VANN_COPY } from "@/content/mahua-vann";
import { unitsPerKm } from "@/lib/map-projection.mjs";
import { TOLA_MAP_ART } from "@/lib/tola-map-art";
import { VANN_MAP_ART } from "@/lib/vann-map-art";
import {
  declutterMobile,
  LABEL_TEXT_SIZE,
  labelSpanPx,
  MOBILE_FONT_PX,
  placeLabels,
  placePoint,
  PropertyMap,
  type PlacedLabel,
  type PropertyMapCopy,
} from "./PropertyMap";

const CHAPTER = { id: "vann-map", shape: "map" as const, media: [] };

const COPY: PropertyMapCopy = {
  heading: { text: "Where it is", dim: "is" },
  art: "vann",
  labels: [
    { text: "Turia Gate", lat: 21.7391, lon: 79.3368, kind: "gate" },
    { text: "Left Water", lat: 21.75, lon: 79.3, kind: "water", side: "left" },
  ],
  lodge: { text: "Mahua Vann", lat: 21.7303201, lon: 79.3806655 },
  legend: [{ swatch: "park", text: "Tiger reserve" }],
  gettingThere: [{ label: "From the gate", value: "Five kilometres from Turia Gate" }],
  scale: { km: 10, label: "10 km" },
};

describe("PropertyMap", () => {
  it("draws every region the artwork carries, and no other", () => {
    const { container } = render(<PropertyMap chapter={CHAPTER} copy={COPY} />);
    expect(container.querySelectorAll("svg path[data-region]")).toHaveLength(Object.keys(VANN_MAP_ART.regions).length);
  });

  it("draws the highway as a stroke, not a filled shape", () => {
    const { container } = render(<PropertyMap chapter={CHAPTER} copy={COPY} />);
    const road = container.querySelector('svg path[data-road="highway"]');
    expect(road?.getAttribute("d")).toBe(VANN_MAP_ART.roads.highway);
    expect(road?.getAttribute("fill")).toBe("none");
  });

  it("places every label and the lodge inside the artwork's own box", () => {
    for (const l of [...COPY.labels, COPY.lodge]) {
      const { x, y } = placePoint(l, VANN_MAP_ART);
      expect(x, `${l.text}`).toBeGreaterThanOrEqual(0);
      expect(x, `${l.text}`).toBeLessThanOrEqual(1);
      expect(y, `${l.text}`).toBeGreaterThanOrEqual(0);
      expect(y, `${l.text}`).toBeLessThanOrEqual(1);
    }
  });

  it("resolves a label measured off the source map by name", () => {
    const at = placePoint({ at: "Turia Gate" }, VANN_MAP_ART);
    const ll = placePoint(VANN_MAP_ART.measured["Turia Gate"], VANN_MAP_ART);
    expect(at).toEqual(ll);
    expect(() => placePoint({ at: "Nowhere Gate" }, VANN_MAP_ART)).toThrow(/Nowhere Gate/);
  });

  it("renders the lodge's name and the getting-there facts", () => {
    const { getByText } = render(<PropertyMap chapter={CHAPTER} copy={COPY} />);
    expect(getByText("Mahua Vann")).toBeTruthy();
    expect(getByText("Five kilometres from Turia Gate")).toBeTruthy();
  });

  it("draws a scale bar exactly as long as its kilometres", () => {
    const { getByText } = render(<PropertyMap chapter={CHAPTER} copy={COPY} />);
    const bar = getByText("10 km").closest("g")!.querySelector("line");
    expect(Number(bar!.getAttribute("x2"))).toBeCloseTo(unitsPerKm(VANN_MAP_ART.geo) * 10, 6);
  });

  it("sets a left-side label's words to end at its mark", () => {
    const { getByText } = render(<PropertyMap chapter={CHAPTER} copy={COPY} />);
    expect(getByText("Left Water").getAttribute("text-anchor")).toBe("end");
    expect(getByText("Turia Gate").getAttribute("text-anchor")).toBe("start");
  });

  it("gives a portrait map a wider text column and a height-capped figure", () => {
    // Asserted on the data attribute and the grid class, not on the inline
    // `calc()` style: jsdom may drop a calc() it cannot parse, which would make
    // this test fail for jsdom's reasons. check_maps.mjs sees the real layout.
    const tola = TOLA_COPY.mapCopy?.["tola-where"];
    expect(tola).toBeDefined();
    const { container } = render(<PropertyMap chapter={{ ...CHAPTER, id: "tola-map" }} copy={tola!} />);
    expect(container.querySelector("figure")?.getAttribute("data-portrait")).toBe("true");
    expect(container.querySelector(".lg\\:col-span-8")).not.toBeNull();

    const vann = render(<PropertyMap chapter={CHAPTER} copy={COPY} />).container;
    expect(vann.querySelector("figure")?.getAttribute("data-portrait")).toBeNull();
  });

  it("keeps MOBILE_FONT_PX in step with LABEL_TEXT_SIZE's own base tier", () => {
    const base = (classes: string) => Number(classes.match(/^text-\[(\d+)px\]/)?.[1]);
    expect(base(LABEL_TEXT_SIZE.emphasis)).toBe(MOBILE_FONT_PX.gate);
    expect(base(LABEL_TEXT_SIZE.normal)).toBe(MOBILE_FONT_PX.other);
  });
});

describe("declutterMobile", () => {
  const W = 800;
  const H = 484;
  const lodge = { text: "Mahua Vann", x: 0.58, y: 0.63 };

  it("keeps whichever of a colliding cluster is declared first", () => {
    const labels: PlacedLabel[] = [
      { text: "Kept Gate", x: 0.5, y: 0.5, kind: "gate" },
      { text: "Crowded Gate One", x: 0.502, y: 0.501, kind: "gate" },
      { text: "Crowded Gate Two", x: 0.498, y: 0.499, kind: "gate" },
      { text: "Distant Gate", x: 0.05, y: 0.05, kind: "gate" },
    ];
    const dropped = declutterMobile(labels, W, H, lodge);
    expect(dropped.has(labels[0])).toBe(false);
    expect(dropped.has(labels[3])).toBe(false);
    expect(dropped.has(labels[1])).toBe(true);
    expect(dropped.has(labels[2])).toBe(true);
  });

  it("drops a gate label that runs into the lodge's own name", () => {
    const turia: PlacedLabel = { text: "Turia Gate", x: 0.5, y: 0.62, kind: "gate" };
    const far: PlacedLabel = { text: "Pench Reservoir", x: 0.36, y: 0.4, kind: "water" };
    const dropped = declutterMobile([turia, far], W, H, lodge);
    expect(dropped.has(turia)).toBe(true);
    expect(dropped.has(far)).toBe(false);
  });

  it("knows a left-side label's words run the other way", () => {
    // A right-side label at x 0.6 and a left-side one at x 0.55 on the same row
    // do not overlap: one runs right from 0.6, the other left from 0.55.
    const right: PlacedLabel = { text: "Right Gate", x: 0.6, y: 0.2, kind: "gate" };
    const left: PlacedLabel = { text: "Left Gate", x: 0.55, y: 0.2, kind: "gate", side: "left" };
    expect(declutterMobile([right, left], W, H, { text: "L", x: 0.05, y: 0.9 }).size).toBe(0);
  });

  it("never lets a kept label collide with the lodge, on either real map", () => {
    const properties = [
      { copy: VANN_COPY.mapCopy?.["vann-where"], art: VANN_MAP_ART },
      { copy: TOLA_COPY.mapCopy?.["tola-where"], art: TOLA_MAP_ART },
    ];
    for (const { copy, art } of properties) {
      expect(copy, "no map copy").toBeDefined();
      const { width, height } = art.viewBox;
      const scale = 342 / width; // MOBILE_COLUMN_PX
      const placed = placeLabels(copy!.labels, art);
      const lodgeAt = { text: copy!.lodge.text, ...placePoint(copy!.lodge, art) };
      const dropped = declutterMobile(placed, width, height, lodgeAt);
      const lodgeSpan = labelSpanPx({ ...lodgeAt, kind: "gate" }, scale, width, height);
      const rowPx = MOBILE_FONT_PX.gate * scale * 1.3;
      for (const l of placed) {
        if (l.kind === "town" || dropped.has(l)) continue;
        const s = labelSpanPx(l, scale, width, height);
        const sameRow = Math.abs(s.y - lodgeSpan.y) < (l.kind === "gate" ? rowPx : rowPx * 0.6);
        const overlaps = s.x0 < lodgeSpan.x1 && lodgeSpan.x0 < s.x1;
        expect(sameRow && overlaps, `"${l.text}" collides with "${copy!.lodge.text}"`).toBe(false);
      }
    }
  });

  it("does not cost Mahua Tola the gate its own copy names", () => {
    const copy = TOLA_COPY.mapCopy?.["tola-where"];
    const { width, height } = TOLA_MAP_ART.viewBox;
    const placed = placeLabels(copy!.labels, TOLA_MAP_ART);
    const dropped = declutterMobile(placed, width, height, { text: copy!.lodge.text, ...placePoint(copy!.lodge, TOLA_MAP_ART) });
    const kolara = placed.find((l) => l.text === "Kolara");
    expect(kolara, '"Kolara" missing from Tola\'s map copy').toBeDefined();
    expect(dropped.has(kolara!)).toBe(false);
  });
});
```

- [ ] **Step 2: Rewrite the two content tests** — in `content/mahua-vann.test.ts`, replace the `it("places every map label inside the artwork", …)` block with:

```ts
  it("places every map label, and the lodge, inside the artwork", () => {
    const map = VANN_COPY.mapCopy?.["vann-where"];
    expect(map, "no map copy").toBeDefined();
    for (const l of [...map!.labels, map!.lodge]) {
      const { x, y } = placePoint(l, VANN_MAP_ART);
      expect(x, `${l.text} x`).toBeGreaterThanOrEqual(0);
      expect(x, `${l.text} x`).toBeLessThanOrEqual(1);
      expect(y, `${l.text} y`).toBeGreaterThanOrEqual(0);
      expect(y, `${l.text} y`).toBeLessThanOrEqual(1);
    }
  });

  it("marks all eight gates on the forest department's signboard", () => {
    const map = VANN_COPY.mapCopy?.["vann-where"];
    const gates = map!.labels.filter((l) => l.kind === "gate").map((l) => l.text).sort();
    expect(gates).toEqual([
      "Jamtara Gate",
      "Karmajhiri Gate",
      "Khawasa Gate",
      "Masurnala Gate",
      "Rukhad Gate",
      "Teliya Gate",
      "Tikadi Gate",
      "Turia Gate",
    ]);
  });

  it("names where NH 44 leads, both ways, and points to Pench's Maharashtra side", () => {
    const map = VANN_COPY.mapCopy?.["vann-where"];
    const roads = map!.labels.filter((l) => l.kind === "road").map((l) => l.text);
    expect(roads).toEqual(expect.arrayContaining(["NH 44", "To Seoni · Jabalpur", "To Nagpur", "Pench, Maharashtra side"]));
  });
```

and add these imports at the top of that file:

```ts
import { placePoint } from "@/components/sections/PropertyMap";
import { VANN_MAP_ART } from "@/lib/vann-map-art";
```

In `content/mahua-tola.test.ts`, replace its `it("places every map label inside the artwork", …)` block with:

```ts
  it("places every map label, and the lodge, inside the artwork", () => {
    const map = TOLA_COPY.mapCopy?.["tola-where"];
    expect(map, "no map copy").toBeDefined();
    for (const l of [...map!.labels, map!.lodge]) {
      const { x, y } = placePoint(l, TOLA_MAP_ART);
      expect(x, `${l.text} x`).toBeGreaterThanOrEqual(0);
      expect(x, `${l.text} x`).toBeLessThanOrEqual(1);
      expect(y, `${l.text} y`).toBeGreaterThanOrEqual(0);
      expect(y, `${l.text} y`).toBeLessThanOrEqual(1);
    }
  });

  it("marks exactly the gates of the client's Tadoba map, and never Khutwanda", () => {
    const map = TOLA_COPY.mapCopy?.["tola-where"];
    const gates = map!.labels.filter((l) => l.kind === "gate").map((l) => l.text).sort();
    expect(gates).toEqual(["Agarzari · Devada", "Alizanza", "Kolara", "Madnapur", "Moharli", "Navegaon", "Pangadi", "Zari"]);
    expect(map!.labels.some((l) => /Khutwanda/i.test(l.text))).toBe(false);
  });
```

and add:

```ts
import { placePoint } from "@/components/sections/PropertyMap";
import { TOLA_MAP_ART } from "@/lib/tola-map-art";
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npx vitest run components/sections/PropertyMap.test.tsx content/mahua-vann.test.ts content/mahua-tola.test.ts`
Expected: FAIL — `placePoint`, `placeLabels`, `labelSpanPx` are not exported; the copy still has `x`/`y`.

- [ ] **Step 4: Change the component's types and placement** — in `components/sections/PropertyMap.tsx`:

Replace the imports and the `ART` constant with:

```tsx
import { Enter } from "@/components/motion/Enter";
import { ChapterMark } from "@/components/ui/ChapterMark";
import { ChapterSurface } from "@/components/ui/ChapterSurface";
import { TwoToneHeading } from "@/components/ui/TwoToneHeading";
import type { TwoTone } from "@/content/home";
import type { PropertyChapter } from "@/content/property-chapters";
import type { MapArt } from "@/lib/map-art-types";
import { project, unitsPerKm } from "@/lib/map-projection.mjs";
import { ENTER } from "@/lib/motion";
import { TOLA_MAP_ART } from "@/lib/tola-map-art";
import { VANN_MAP_ART } from "@/lib/vann-map-art";

const ART: Record<"vann" | "tola", MapArt> = { vann: VANN_MAP_ART, tola: TOLA_MAP_ART };
```

Replace everything from `/** What a mark on the map is` through the end of `export type PropertyMapCopy = { … };` with:

```tsx
/** What a mark on the map is, which decides how it is drawn and set. */
export type MapLabelKind = "gate" | "town" | "water" | "road";

/**
 * Where a label sits: a real latitude/longitude, or (`at`) the name of a point
 * `scripts/build_map.mjs` measured off the official source map and recorded in
 * the artwork's `measured` table. Mahua Vann's gates use `at`: their only
 * authority is the forest department's signboard, so their positions are what
 * the build measured there — never numbers retyped here to drift from it.
 */
export type MapWhere = { readonly lat: number; readonly lon: number } | { readonly at: string };

export type MapLabelCopy = MapWhere & {
  readonly text: string;
  readonly kind: MapLabelKind;
  /** Which side of its mark the words sit. "left" for a mark near the map's right edge. */
  readonly side?: "left" | "right";
  /** A second line under the first — the Maharashtra pointer's list of gates. */
  readonly detail?: string;
};

/** A label projected into the artwork's own box, as fractions 0–1 — what `declutterMobile` measures. */
export type PlacedLabel = {
  readonly text: string;
  readonly kind: MapLabelKind;
  readonly x: number;
  readonly y: number;
  readonly side?: "left" | "right";
  readonly detail?: string;
};

export type MapLegendEntryCopy = {
  readonly swatch: "core" | "park" | "water" | "highway" | "road" | "gate" | "town";
  readonly text: string;
};

export type PropertyMapCopy = {
  readonly heading: TwoTone;
  readonly art: keyof typeof ART;
  readonly labels: readonly MapLabelCopy[];
  /** The lodge itself — drawn as the brand's flower at the client's own Google Maps pin. */
  readonly lodge: { readonly text: string; readonly lat: number; readonly lon: number };
  readonly legend: readonly MapLegendEntryCopy[];
  readonly gettingThere: readonly { readonly label: string; readonly value: string }[];
  /** The scale bar: a round number of kilometres, and the words printed over it. */
  readonly scale: { readonly km: number; readonly label: string };
};

/** Where a point lands on this artwork, as fractions of its box. Throws on an unknown `at`. */
export function placePoint(where: MapWhere, art: MapArt): { x: number; y: number } {
  const g = "at" in where ? art.measured[where.at] : where;
  if (!g) throw new Error(`No point "${"at" in where ? where.at : ""}" measured on this map's artwork`);
  const { x, y } = project(art.geo, g);
  return { x: x / art.viewBox.width, y: y / art.viewBox.height };
}

export function placeLabels(labels: readonly MapLabelCopy[], art: MapArt): PlacedLabel[] {
  return labels.map((l) => ({ text: l.text, kind: l.kind, side: l.side, detail: l.detail, ...placePoint(l, art) }));
}
```

Replace the `REGION` constant with:

```tsx
/** Region fills, in the cream palette. A map draws only the regions its artwork carries. */
const REGION = [
  { key: "park", fill: "var(--text)", opacity: 0.1 },
  { key: "core", fill: "var(--text)", opacity: 0.2 },
  { key: "water", fill: "var(--text)", opacity: 0.34 },
] as const;

/**
 * Road line widths in px ON SCREEN, whatever size the map renders at
 * (`vector-effect: non-scaling-stroke`). The old maps drew the road as a traced
 * filled shape; it is a line now because it is drawn through waypoints.
 */
const ROAD = { highway: 5, local: 2 } as const;
```

Replace the `SWATCH` record's type and entries (keep its doc comment, append one line: "Dec 2026: `zone` and `village` retired with the old maps; `highway`, `road` and `town` added.") with:

```tsx
const SWATCH: Record<
  MapLegendEntryCopy["swatch"],
  { fill: string; opacity: number; mark: "region" | "highway" | "road" | "gate" | "town" }
> = {
  park: { fill: "var(--text)", opacity: 0.1, mark: "region" },
  core: { fill: "var(--text)", opacity: 0.2, mark: "region" },
  water: { fill: "var(--text)", opacity: 0.34, mark: "region" },
  highway: { fill: "var(--accent)", opacity: 0.95, mark: "highway" },
  road: { fill: "var(--accent)", opacity: 0.9, mark: "road" },
  gate: { fill: "var(--accent)", opacity: 1, mark: "gate" },
  town: { fill: "var(--text)", opacity: 1, mark: "town" },
};
```

In `LegendMark`, replace the `road`, `zone` and `village` lines with:

```tsx
      {s.mark === "highway" && <line x1="1" y1="6" x2="15" y2="6" stroke={s.fill} strokeOpacity={s.opacity} strokeWidth="3.5" />}
      {s.mark === "road" && <line x1="1" y1="6" x2="15" y2="6" stroke={s.fill} strokeOpacity={s.opacity} strokeWidth="1.5" />}
      {s.mark === "town" && <circle cx="8" cy="6" r="3" fill={s.fill} fillOpacity={s.opacity} />}
```

Delete `ZONE_MIN_REACH_PX` and its comment. Replace `labelReachPx` and `declutterMobile` (keep their doc comments, editing any sentence that names `zone` or `village`) with:

```tsx
export function labelReachPx(l: PlacedLabel, scale: number): number {
  const fontPx = (l.kind === "gate" ? MOBILE_FONT_PX.gate : MOBILE_FONT_PX.other) * scale;
  const markerGap = l.kind === "water" || l.kind === "road" ? 0 : 8 * scale;
  // `detail` is not counted: it only renders from `lg` up (see the label's
  // <tspan>), and this pass only decides what a PHONE shows.
  return markerGap + l.text.length * AVG_CHAR_WIDTH_EM * fontPx;
}

/**
 * The horizontal stretch a label's words cover at phone width, in rendered px,
 * and its row. A left-side label's words run LEFT from its mark — the old pass
 * assumed every label ran right, which a right-edge gate set to "left" breaks.
 */
export function labelSpanPx(
  l: PlacedLabel,
  scale: number,
  width: number,
  height: number,
): { x0: number; x1: number; y: number } {
  const px = l.x * width * scale;
  const reach = labelReachPx(l, scale);
  const mark = l.kind === "water" || l.kind === "road" ? 0 : 4 * scale;
  const y = l.y * height * scale;
  return l.side === "left" ? { x0: px - reach, x1: px + mark, y } : { x0: px - mark, x1: px + reach, y };
}

export function declutterMobile(
  labels: readonly PlacedLabel[],
  width: number,
  height: number,
  lodge: { readonly text: string; readonly x: number; readonly y: number },
): ReadonlySet<PlacedLabel> {
  const scale = MOBILE_COLUMN_PX / width;
  const rowPx = MOBILE_FONT_PX.gate * scale * 1.3; // a generous single line-height
  const kept: PlacedLabel[] = [{ text: lodge.text, x: lodge.x, y: lodge.y, kind: "gate" }];
  const dropped = new Set<PlacedLabel>();
  for (const l of labels) {
    if (l.kind === "town") continue; // towns are hidden below lg altogether
    const a = labelSpanPx(l, scale, width, height);
    const collides = kept.some((k) => {
      const b = labelSpanPx(k, scale, width, height);
      const rowGap = k.kind === l.kind ? rowPx : rowPx * 0.6;
      if (Math.abs(a.y - b.y) >= rowGap) return false; // different rows
      return a.x0 < b.x1 && b.x0 < a.x1;
    });
    if (collides) dropped.add(l);
    else kept.push(l);
  }
  return dropped;
}
```

- [ ] **Step 5: Change the component's body** — in `PropertyMap(…)`:

Replace the lines from `const art = ART[copy.art];` through `const mobileDropped = …;` with:

```tsx
  const art = ART[copy.art];
  const { width, height } = art.viewBox;
  const placed = placeLabels(copy.labels, art);
  const lodge = placePoint(copy.lodge, art);
  // Tadoba is taller than it is wide; its text column widens and its drawing is
  // capped to the screen's height so the whole map is seen at once. Both grid
  // classes already exist in the live site's stylesheet; the cap is inline
  // because no class for it does.
  const portrait = height > width;
  const named = (kind: MapLabelKind) => placed.filter((l) => l.kind === kind).map((l) => l.text);
  const mapAriaLabel = `Map of ${copy.lodge.text} and the reserve around it — ${[
    ...named("gate"),
    ...named("town"),
    ...named("water"),
    copy.lodge.text,
  ].join(", ")}.`;
  const mobileDropped = declutterMobile(placed, width, height, { text: copy.lodge.text, ...lodge });
  const scaleUnits = unitsPerKm(art.geo) * copy.scale.km;
```

Change the two column wrappers: `<div className="lg:col-span-2">` becomes `<div className={portrait ? "lg:col-span-4" : "lg:col-span-2"}>`, and `<div className="lg:col-span-10">` becomes `<div className={portrait ? "lg:col-span-8" : "lg:col-span-10"}>`. Change `<figure>` to:

```tsx
            <figure
              data-portrait={portrait ? "true" : undefined}
              style={
                portrait ? { maxWidth: `calc(82vh * ${(width / height).toFixed(4)})`, marginInline: "auto" } : undefined
              }
            >
```

Replace the `{REGION.map(…)}` block and the whole `{copy.labels.map(…)}` block with:

```tsx
                {REGION.map((r) => {
                  const d = art.regions[r.key];
                  if (!d) return null;
                  return (
                    <path
                      key={r.key}
                      data-region={r.key}
                      d={d}
                      fill={r.fill}
                      fillOpacity={r.opacity}
                      {...(r.key === "water" ? { stroke: "var(--text)", strokeOpacity: 0.5, strokeWidth: 1.2 } : {})}
                    />
                  );
                })}

                {art.roads.local && (
                  <path
                    data-road="local"
                    d={art.roads.local}
                    fill="none"
                    stroke="var(--accent)"
                    strokeOpacity={0.9}
                    strokeWidth={ROAD.local}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                )}
                <path
                  data-road="highway"
                  d={art.roads.highway}
                  fill="none"
                  stroke="var(--accent)"
                  strokeOpacity={0.95}
                  strokeWidth={ROAD.highway}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />

                {placed.map((l) => {
                  const hideBelowLg = l.kind === "town" || mobileDropped.has(l);
                  const marked = l.kind === "gate" || l.kind === "town";
                  const left = l.side === "left";
                  const tx = marked ? (left ? -8 : 8) : 0;
                  return (
                    <g
                      key={`${l.text}-${l.x}`}
                      transform={`translate(${l.x * width} ${l.y * height})`}
                      className={hideBelowLg ? "hidden lg:inline" : undefined}
                    >
                      {l.kind === "town" && <circle r="3" fill="var(--text)" />}
                      {l.kind === "gate" && <rect x="-4" y="-4" width="8" height="8" fill="var(--accent)" />}
                      <text
                        x={tx}
                        y={marked ? 4 : 0}
                        textAnchor={left ? "end" : "start"}
                        className={`font-[family-name:var(--font-label)] ${l.kind === "gate" ? LABEL_TEXT_SIZE.emphasis : LABEL_TEXT_SIZE.normal}`}
                        letterSpacing="0.08em"
                        fill={l.kind === "water" ? "var(--dim)" : "var(--text)"}
                        fontStyle={l.kind === "water" ? "italic" : undefined}
                      >
                        {l.text}
                        {/* The second line shows from `lg` up only: on a phone the
                            Maharashtra pointer's 65-character gate list would run
                            ~386 map units — off the map's left edge. */}
                        {l.detail && (
                          <tspan x={tx} dy="1.35em" fill="var(--dim)" className="hidden lg:inline">
                            {l.detail}
                          </tspan>
                        )}
                      </text>
                    </g>
                  );
                })}
```

In the lodge block, change `translate(${copy.lodge.x * width} ${copy.lodge.y * height})` to `translate(${lodge.x * width} ${lodge.y * height})`. Keep the emblem and its long comment.

Immediately before the north-arrow `<g>`, add:

```tsx
                {/* Scale. Its length is the artwork's own projection times a round
                    number of kilometres, so it is exactly as true as the map. */}
                <g
                  transform={`translate(${width * 0.03} ${height * 0.95})`}
                  stroke="var(--accent)"
                  fill="none"
                  strokeWidth={1.5}
                >
                  <line x1="0" y1="0" x2={scaleUnits} y2="0" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1="-5" x2="0" y2="5" vectorEffect="non-scaling-stroke" />
                  <line x1={scaleUnits} y1="-5" x2={scaleUnits} y2="5" vectorEffect="non-scaling-stroke" />
                  <text
                    x={scaleUnits / 2}
                    y="-9"
                    textAnchor="middle"
                    className={`font-[family-name:var(--font-label)] ${LABEL_TEXT_SIZE.normal}`}
                    letterSpacing="0.12em"
                    fill="var(--accent-text)"
                    stroke="none"
                  >
                    {copy.scale.label}
                  </text>
                </g>
```

- [ ] **Step 6: Replace Mahua Vann's map copy** — in `content/mahua-vann.ts`, replace the whole `"vann-where": { … } satisfies PropertyMapCopy,` object with:

```ts
    "vann-where": {
      heading: { text: "Five kilometres from the gate", dim: "gate" },
      art: "vann",
      // Rebuilt 21 Dec 2026 from the forest department's own "Tourism Road"
      // signboard (reference/client-art/maps/pench-mp-tourism-road-signboard.jpg),
      // pinned to real coordinates by scripts/build_map.mjs — see
      // docs/superpowers/specs/2026-12-21-property-maps-accuracy-design.md. The
      // old map's villages are gone: nothing official places them.
      //
      // ORDER IS PRIORITY ON A PHONE: declutterMobile keeps the first of two
      // colliding labels, so Turia — the gate this page names — leads.
      labels: [
        { text: "Turia Gate", at: "Turia Gate", kind: "gate" },
        { text: "Karmajhiri Gate", at: "Karmajhiri Gate", kind: "gate" },
        { text: "Jamtara Gate", at: "Jamtara Gate", kind: "gate" },
        { text: "Tikadi Gate", at: "Tikadi Gate", kind: "gate" },
        { text: "Teliya Gate", at: "Teliya Gate", kind: "gate" },
        { text: "Khawasa Gate", at: "Khawasa Gate", kind: "gate" },
        { text: "Masurnala Gate", at: "Masurnala Gate", kind: "gate" },
        { text: "Rukhad Gate", at: "Rukhad Gate", kind: "gate" },
        // NH 44, and where it leads.
        { text: "To Seoni · Jabalpur", at: "To Seoni · Jabalpur", kind: "road" },
        { text: "NH 44", at: "NH 44", kind: "road" },
        { text: "To Nagpur", at: "To Nagpur", kind: "road", side: "left" },
        {
          text: "Pench, Maharashtra side",
          at: "Pench, Maharashtra side",
          kind: "road",
          side: "left",
          detail: "Khursapar · Sillari · Chorbahuli · Koltimara · Surewani · Khubala",
        },
        // Kurai, the town on NH 44 north of the lodge (OpenStreetMap village
        // area, 0.7 km from the highway). Khawasa is NOT repeated as a town:
        // Khawasa Gate sits on it, and two labels saying "Khawasa" a few
        // pixels apart would be one name twice.
        { text: "Kurai", lat: 21.81124, lon: 79.50814, kind: "town" },
        { text: "Pench River", at: "Pench River", kind: "water" },
        { text: "Totladoh Reservoir", at: "Totladoh Reservoir", kind: "water" },
      ],
      // The client's own Google Maps pin, 21 Dec 2026 — 4.6 km from Turia Gate.
      lodge: { text: "Mahua Vann", lat: 21.7303201, lon: 79.3806655 },
      legend: [
        // One tint: the signboard draws core and buffer in the same yellow.
        { swatch: "park", text: "Tiger reserve" },
        { swatch: "water", text: "Water" },
        { swatch: "highway", text: "National highway" },
        { swatch: "gate", text: "Park entry gate" },
        { swatch: "town", text: "Town" },
      ],
      gettingThere: [
        { label: "By air or train", value: "Nagpur, then by road to Khawasa" },
        { label: "By road", value: "Khawasa Bus Stop, 8 km" },
        { label: "From the gate", value: "Five kilometres from Turia Gate" },
      ],
      scale: { km: 10, label: "10 km" },
    } satisfies PropertyMapCopy,
```

- [ ] **Step 7: Replace Mahua Tola's map copy** — in `content/mahua-tola.ts`, replace the whole `"tola-where": { … } satisfies PropertyMapCopy,` object. **Keep its `heading` line and its `gettingThere` array exactly as they are now**; everything else becomes:

```ts
    "tola-where": {
      // (keep the existing comment and `heading: …` line here, unchanged)
      art: "tola",
      // Rebuilt 21 Dec 2026. Gates are the official Tadoba-Andhari Tiger Reserve
      // pins (mytadoba.mahaforest.gov.in, one Google Maps link per gate), and
      // ONLY the gates of the client's own simple Tadoba map — his ruling. The
      // shapes are traced from his detailed Tadoba map by scripts/build_map.mjs.
      //
      // Khutwanda is deliberately absent — the Mahua team: "It's not very
      // important" (21 Dec 2026).
      //
      // ORDER IS PRIORITY ON A PHONE: Kolara — the gate this page names — leads,
      // then Madnapur, the nearest gate to the lodge (2.2 km).
      labels: [
        { text: "Kolara", lat: 20.3946906, lon: 79.3628361, kind: "gate" },
        { text: "Madnapur", lat: 20.3877757, lon: 79.4119514, kind: "gate" },
        { text: "Moharli", lat: 20.1919499, lon: 79.3349375, kind: "gate" },
        { text: "Navegaon", lat: 20.4836633, lon: 79.2828617, kind: "gate" },
        { text: "Alizanza", lat: 20.4295997, lon: 79.3218059, kind: "gate" },
        { text: "Pangadi", lat: 20.1835709, lon: 79.5578884, kind: "gate", side: "left" },
        { text: "Zari", lat: 20.1016476, lon: 79.5096975, kind: "gate" },
        // One official pin for both: a single entry point, 30 m apart
        // (OpenStreetMap agrees). The client's map draws them either side of
        // the road; an accurate map draws one mark.
        { text: "Agarzari · Devada", lat: 20.1380369, lon: 79.3276422, kind: "gate" },
        { text: "Chimur", lat: 20.49423, lon: 79.37382, kind: "town" },
        { text: "NH 353E · To Umred, Nagpur", lat: 20.522, lon: 79.37, kind: "road" },
        { text: "To Chandrapur", lat: 20.078, lon: 79.318, kind: "road" },
        { text: "Irai Dam backwaters", at: "Irai Dam backwaters", kind: "water" },
        { text: "Tadoba Lake", at: "Tadoba Lake", kind: "water" },
      ],
      // The client's own Google Maps pin, 21 Dec 2026.
      lodge: { text: "Mahua Tola", lat: 20.399008, lon: 79.429495 },
      legend: [
        { swatch: "core", text: "Core area" },
        // No source draws the buffer's boundary, so it is the soft surround.
        { swatch: "park", text: "Buffer area" },
        { swatch: "water", text: "Water" },
        { swatch: "highway", text: "National highway" },
        { swatch: "road", text: "Road" },
        { swatch: "gate", text: "National park entry gate" },
        { swatch: "town", text: "Town" },
      ],
      // (keep the existing `gettingThere: [ … ],` array here, unchanged)
      scale: { km: 5, label: "5 km" },
    } satisfies PropertyMapCopy,
```

- [ ] **Step 8: Run the focused tests**

Run: `npx vitest run components/sections/PropertyMap.test.tsx content/mahua-vann.test.ts content/mahua-tola.test.ts lib/map-art.test.ts`
Expected: PASS. If "never lets a kept label collide with the lodge" fails, change the named label's `side` (or move it later in the list) — never weaken the test.

- [ ] **Step 9: Run the whole suite, lint and typecheck**

Run: `npx vitest run && npm run lint && npx tsc --noEmit -p .`
Expected: every test passes (the count rises from 501; record the new count), lint 0 errors, tsc clean.

- [ ] **Step 10: Snapshot (no commit)** — `N=5`.

---

### Task 6: Verify in a browser, tune by eye, send previews, prepare the partner's drop-ins

**Files:**
- Create: `scripts/serve_out.mjs`, `scripts/check_maps.mjs`, `scripts/export_map_drop_ins.mjs`
- Modify (tuning only, if a check fails): `content/mahua-vann.ts`, `content/mahua-tola.ts` (label `side`/order), `scripts/build_map.mjs` (`measure` label anchor pixels, `marginKm`)

**Interfaces:**
- Consumes: the built static export in `out/`.
- Produces: screenshots and drop-ins in `.superpowers/sdd/2026-12-21-property-maps/`.

- [ ] **Step 1: Write the static server** — `scripts/serve_out.mjs`

```js
// Serves the static export (out/) the way IIS does — a folder serves its
// index.html, with or without the trailing slash — so the browser rigs run on
// Evolve-Dev, where `next start` refuses an `output: "export"` build.
//   npm run build && node scripts/serve_out.mjs [--port 3100]
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "out");
const i = process.argv.indexOf("--port");
const PORT = Number(i === -1 ? 3100 : process.argv[i + 1]);
const TYPES = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json",
  ".avif": "image/avif", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png",
  ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp4": "video/mp4", ".txt": "text/plain", ".svg": "image/svg+xml",
};

createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  let file = join(ROOT, pathname);
  if (!file.startsWith(ROOT)) {
    res.writeHead(403).end();
    return;
  }
  try {
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
  } catch {
    // not found: fall through to the 404 below
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/html" });
    res.end(await readFile(join(ROOT, "404.html")).catch(() => "404"));
  }
}).listen(PORT, () => console.log(`serving out/ on http://localhost:${PORT}`));
```

- [ ] **Step 2: Write the map rig** — `scripts/check_maps.mjs`

```js
// The two property maps, checked in a real browser (Dec 2026 rebuild —
// docs/superpowers/specs/2026-12-21-property-maps-accuracy-design.md).
//   npm run build && node scripts/serve_out.mjs --port 3100   (another shell)
//   node scripts/check_maps.mjs --port 3100 [--out DIR]
// On both routes at 390 / 768 / 1440 / 1920 it asserts:
//   1. the map renders, with its highway and the lodge's flower
//   2. every visible label sits inside the map's own box
//   3. no two visible labels overlap
//   4. Khutwanda is not on Tola's map
// and saves each map section as a PNG for a human to read.
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const BASE = `http://localhost:${flag("port", "3100")}`;
const OUT = flag("out", ".superpowers/sdd/2026-12-21-property-maps/shots");
const ROUTES = [
  ["/mahua-vann", "vann-where"],
  ["/mahua-tola", "tola-where"],
];
const SHAPES = [
  [390, 844],
  [768, 1024],
  [1440, 900],
  [1920, 1080],
];

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
let failures = 0;
const fail = (m) => {
  failures++;
  console.log(`  FAIL ${m}`);
};

for (const [route, id] of ROUTES) {
  for (const [w, h] of SHAPES) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto(BASE + route, { waitUntil: "load" });
    await page.locator(`#${id}`).scrollIntoViewIfNeeded();
    await page.waitForTimeout(1800); // the section's own entrance
    const r = await page.evaluate((sectionId) => {
      const svg = document.querySelector(`#${sectionId} svg[role=img]`);
      if (!svg) return null;
      const b = svg.getBoundingClientRect();
      const visible = [...svg.querySelectorAll("text")]
        .map((t) => ({ text: t.textContent ?? "", box: t.getBoundingClientRect() }))
        .filter((t) => t.box.width > 0 && t.box.height > 0)
        .map((t) => ({ text: t.text, x0: t.box.left, y0: t.box.top, x1: t.box.right, y1: t.box.bottom }));
      return {
        box: { x0: b.left, y0: b.top, x1: b.right, y1: b.bottom },
        visible,
        all: [...svg.querySelectorAll("text")].map((t) => t.textContent ?? ""),
        highway: Boolean(svg.querySelector('path[data-road="highway"]')?.getAttribute("d")),
        emblem: Boolean(svg.querySelector('image[href*="emblem"]')),
      };
    }, id);

    console.log(`${route} @ ${w}x${h}: ${r ? r.visible.length : 0} visible labels`);
    if (!r) {
      fail(`${route} @ ${w}: no map svg`);
      await page.close();
      continue;
    }
    if (!r.highway) fail(`${route} @ ${w}: no highway`);
    if (!r.emblem) fail(`${route} @ ${w}: no lodge emblem`);
    if (route === "/mahua-tola" && r.all.some((t) => /Khutwanda/i.test(t))) fail("Khutwanda is on Tola's map");
    for (const t of r.visible) {
      if (t.x0 < r.box.x0 - 1 || t.x1 > r.box.x1 + 1 || t.y0 < r.box.y0 - 1 || t.y1 > r.box.y1 + 1)
        fail(`${route} @ ${w}: "${t.text}" runs off the map`);
    }
    for (let i = 0; i < r.visible.length; i++)
      for (let j = i + 1; j < r.visible.length; j++) {
        const a = r.visible[i];
        const b = r.visible[j];
        if (a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1)
          fail(`${route} @ ${w}: "${a.text}" overlaps "${b.text}"`);
      }
    await page.locator(`#${id}`).screenshot({ path: path.join(OUT, `${id}-${w}.png`) });
    await page.close();
  }
}

await browser.close();
console.log(failures ? `\n${failures} FAILURE(S)` : "\nALL PASS");
process.exit(failures ? 1 : 0);
```

- [ ] **Step 3: Build and serve**

```bash
npm run build
node scripts/serve_out.mjs --port 3100
```
(Run the server in the background.)

- [ ] **Step 4: Run the map rig**

Run: `node scripts/check_maps.mjs --port 3100`
Expected: `ALL PASS`. On a failure, tune **only** these, then rebuild (`node scripts/build_map.mjs && npm run build`, restart the server) and re-run:
  - a label running off an edge or overlapping a neighbour → set its `side` in content, or move its anchor pixel in `build_map.mjs`'s `measure` for the `at:` labels;
  - the pointer or a destination clipped at the bottom/top → raise that map's `marginKm` by 1;
  - never delete a gate, never drop a label from the copy to make the rig pass.

- [ ] **Step 5: Read every screenshot** — open each of the eight PNGs in `.superpowers/sdd/2026-12-21-property-maps/shots/` with the Read tool, **390 first**. Confirm by eye, and write one line per screenshot in the ledger:
  - the flower sits where it should: east-south-east of Turia Gate on Vann (4.6 km), north-east of Madnapur on Tola (2.2 km);
  - NH 44 reads as one continuous road with "To Seoni · Jabalpur" at the top and "To Nagpur" plus the Maharashtra pointer at the bottom;
  - Tola's highway arrives at Chimur from the top edge, with its label;
  - the scale bar is visible and its label legible;
  - at 390 the lodge, Turia Gate (Vann), Kolara and Moharli (Tola) and the road destinations are visible. **Madnapur is expected to drop on a phone**: at 390 it sits ~17 px from the lodge and ~48 px from Kolara on the same row, and both outrank it — list in the ledger every label the phone pass drops, so the client sees the trade.

- [ ] **Step 6: Run the project's own rigs** (with the server still on 3100)

```bash
node scripts/check_responsive.mjs --port 3100 --out .superpowers/sdd/2026-12-21-property-maps/responsive.json
node scripts/measure_density.mjs --url http://localhost:3100/mahua-vann/ --out .superpowers/sdd/2026-12-21-property-maps/density-vann.json
node scripts/measure_density.mjs --url http://localhost:3100/mahua-tola/ --out .superpowers/sdd/2026-12-21-property-maps/density-tola.json
```

Record in the ledger: `check_responsive.mjs` assertion 2 and 3 totals against the documented 54 and 21 (CLAUDE.md); the `vann-where` and `tola-where` chapter mean/worst empty %. Find the previous figures with `grep -rn '"vann-where"\|"tola-where"' docs/reviews/2026-08-26-restructure/`. **A map chapter's worst screen over 45 % is a finding to report, not to fix by padding** (non-negotiable #8). Report it.

- [ ] **Step 7: Write the drop-in exporter** — `scripts/export_map_drop_ins.mjs`

```js
// What the hosting partner pastes into their ASP.NET views to update the two
// maps on mahuaresorts.com, which is THEIR re-implementation of our pages, not
// our static export (spec §7). Reads the built pages in out/, and checks every
// CSS class the markup uses against the live site's own stylesheet — new markup
// must not need a stylesheet they do not have.
//   npm run build && node scripts/export_map_drop_ins.mjs [--out DIR]
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const args = process.argv.slice(2);
const i = args.indexOf("--out");
const OUT = i === -1 ? ".superpowers/sdd/2026-12-21-property-maps/drop-in" : args[i + 1];
const LIVE_CSS = "https://mahuaresorts.com/_next/static/chunks/style.css";

/** The whole <section id="…">…</section>; map sections contain no nested <section>. */
function sectionOf(html, id) {
  const start = html.indexOf(`<section id="${id}"`);
  if (start === -1) throw new Error(`no section #${id}`);
  const end = html.indexOf("</section>", start);
  return html.slice(start, end + "</section>".length);
}

/** Does the stylesheet define `.cls`, escaped the way Tailwind writes it? */
function hasClass(css, cls) {
  const needle = "." + cls.replace(/([^a-zA-Z0-9_-])/g, "\\$1");
  let at = css.indexOf(needle);
  while (at !== -1) {
    const next = css[at + needle.length];
    if (next === undefined || " {:,.>~+[)\n\r\t".includes(next)) return true;
    at = css.indexOf(needle, at + 1);
  }
  return false;
}

const css = await (await fetch(LIVE_CSS)).text();
await mkdir(OUT, { recursive: true });
let missing = 0;
for (const [page, id] of [
  ["out/mahua-vann/index.html", "vann-where"],
  ["out/mahua-tola/index.html", "tola-where"],
]) {
  const section = sectionOf(await readFile(page, "utf8"), id);
  await writeFile(path.join(OUT, `${id}.section.html`), section, "utf8");
  const classes = new Set([...section.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/).filter(Boolean)));
  const absent = [...classes].filter((c) => !hasClass(css, c));
  missing += absent.length;
  console.log(`${id}: ${section.length} chars, ${classes.size} classes, ${absent.length} missing from the live stylesheet`);
  for (const c of absent) console.log(`  MISSING  ${c}`);
}
await writeFile(
  path.join(OUT, "README.txt"),
  [
    "Mahua Resorts — updated park maps (December 2026)",
    "",
    "Two files, one per property page. Each is the complete <section> for the map.",
    "",
    "  vann-where.section.html  ->  the Mahua Vann page: replace the existing <section id=\"vann-where\"> … </section>",
    "  tola-where.section.html  ->  the Mahua Tola page: replace the existing <section id=\"tola-where\"> … </section>",
    "",
    "They use only CSS classes your copy of our stylesheet already defines, plus inline styles.",
    "The flower image they reference is /brand/emblem-120.webp, which you already serve.",
    "No JavaScript is required for the map.",
    "",
  ].join("\n"),
  "utf8",
);
console.log(missing ? `\n${missing} class(es) missing — fix before sending` : "\nall classes present in the live stylesheet");
process.exit(missing ? 1 : 0);
```

- [ ] **Step 8: Export and check the drop-ins**

Run: `node scripts/export_map_drop_ins.mjs`
Expected: `all classes present in the live stylesheet`. If any class is missing, replace it in `PropertyMap.tsx` with an inline `style` (or with a class the live stylesheet has), then repeat from Step 3.

- [ ] **Step 9: Stop the server** (Windows trap, CLAUDE.md):

```powershell
$c = Get-NetTCPConnection -LocalPort 3100 -State Listen -ErrorAction SilentlyContinue
if ($c) { foreach ($p in ($c.OwningProcess | Select-Object -Unique)) { taskkill /F /T /PID $p } }
Get-NetTCPConnection -LocalPort 3100 -State Listen -ErrorAction SilentlyContinue
```
Expected: the final command prints nothing.

- [ ] **Step 10: Send the previews to the client** — `SendUserFile` with `vann-where-1440.png`, `vann-where-390.png`, `tola-where-1440.png`, `tola-where-390.png`. Then tell him, plainly, the things he must rule on:
  1. **Vann is one tint**: the signboard does not distinguish core from buffer, so the old core/buffer shading is gone;
  2. **Tola's map is portrait** (Tadoba is taller than wide), so its text column is wider;
  3. **Chimur–Kolara road** (SH 261) is drawn to connect the highway to the park — not on his simple map;
  4. **Khawasa** is labelled once, as its gate, not twice;
  5. the anchor residuals (from the ledger) and the density figures, as numbers;
  6. still open from before: the site's "five kilometres from Kolara Gate" against Madnapur being nearest.

  Ask (in an AskUserQuestion popup — he misses prose questions): **"Are the maps final?"** with options *Final — publish them* / *Changes needed*.

- [ ] **Step 11: Snapshot (no commit)** — `N=6`.

---

### Task 7: Finalise — ONLY after the client says the maps are final

**Files:**
- Modify: `docs/DECISIONS.md` (new section), `docs/PROJECT-STATE.md`, `CLAUDE.md`, `docs/superpowers/specs/2026-12-21-property-maps-accuracy-design.md` (status line)

- [ ] **Step 1: Confirm the gate.** The client's own message says final. If not, do not continue; take his changes back to Task 5/6.

- [ ] **Step 2: Update the documents**
  - `docs/DECISIONS.md`: a new section "§24 — The property maps, rebuilt from official sources (Dec 2026)": his five requirements and rulings (MP side + pointer; Tadoba = his simple map's gates; Khutwanda excluded; approach A); the method (rectify then trace; anchors and residuals; the scale-bar cross-check); the findings (the old maps were schematic; the signboard has no core line; Tadoba is portrait; the blue stripe is not a river); and whatever he ruled on in Task 6, Step 10.
  - `CLAUDE.md`: in the Evolve-Dev branch note, record that **mahuaresorts.com is the hosting partner's ASP.NET MVC re-implementation of our pages** (jQuery, Google Tag Manager, our stylesheet kept, our JS not used, indexing on), so updates reach it as drop-ins, not by rebuilding `Evolve-Dev-static` alone. **Correct the Tests row**: the 15 Dec "Node upgrade broke Vitest" diagnosis was wrong — the same Node 24.22.1 ran 501/501 on 21 Dec. The only observed difference is the drive letter's case in the paths Vitest printed (`h:/` failing, `H:/` passing): unproven, but run from `H:`. Add `node scripts/serve_out.mjs`, `node scripts/check_maps.mjs` and `node scripts/export_map_drop_ins.mjs` to Commands, and update the `build_map.mjs` line.
  - `docs/PROJECT-STATE.md`: a dated section for the map rebuild, and update the "five kilometres from Kolara Gate" flag's status.
  - The spec's status line: "final, approved by the client on <date>".

- [ ] **Step 3: Run every gate**

```bash
npx vitest run && npm run lint && npm run build && node scripts/check_docs.mjs
```
Expected: all pass.

- [ ] **Step 4: Commit and push `Evolve-Dev`** — in Git Bash, from the repo root:

```bash
git add reference/client-art/maps lib/map-projection.mjs lib/map-projection.test.ts lib/map-art-types.ts \
  lib/vann-map-art.ts lib/tola-map-art.ts lib/map-art.test.ts scripts/lib scripts/build_map.mjs \
  scripts/serve_out.mjs scripts/check_maps.mjs scripts/export_map_drop_ins.mjs \
  components/sections/PropertyMap.tsx components/sections/PropertyMap.test.tsx \
  content/mahua-vann.ts content/mahua-tola.ts content/mahua-vann.test.ts content/mahua-tola.test.ts \
  docs/DECISIONS.md docs/PROJECT-STATE.md CLAUDE.md docs/superpowers/specs/2026-12-21-property-maps-accuracy-design.md \
  docs/superpowers/plans/2026-12-21-property-maps-accuracy.md
git status --short   # nothing unexpected staged, nothing intended left unstaged
git commit -F .superpowers/sdd/2026-12-21-property-maps/commit-message.txt
git push origin Evolve-Dev
```

Write `commit-message.txt` first: a subject line, a body saying what changed and why (the old maps were the old site's schematics; the new ones are traced from the official maps and pinned to coordinates; the anchor residuals and the scale-bar cross-check, as numbers; what the client ruled), ending with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. A file, because PowerShell eats a multi-line `-m` (CLAUDE.md).

- [ ] **Step 5: Rebuild and push `Evolve-Dev-static`** — re-read that branch's `README.md` first; if its file counts change, update them in the same commit.

```bash
npm run build
git worktree add ../mahua-static Evolve-Dev-static
cd ../mahua-static
# remove the old build, keeping the three files this branch adds of its own
find . -mindepth 1 -maxdepth 1 ! -name .git ! -name README.md ! -name web.config ! -name .gitattributes -exec rm -rf {} +
cp -r ../website-mahua2.0/out/. .
git add -A && git status --short | head -20
git commit -q -m "The website as plain files, with the rebuilt park maps" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git push origin Evolve-Dev-static
cd ../website-mahua2.0 && git worktree remove ../mahua-static
```

- [ ] **Step 6: Hand over the drop-ins** — give the client `.superpowers/sdd/2026-12-21-property-maps/drop-in/` (zip it into the project root, git-ignored, as before) to pass to the hosting partner, with one short line: *"Replace the two `<section>` blocks named in README.txt; no new CSS or JavaScript is needed."*
