import { describe, expect, it } from "vitest";
import { GATE_MARK_SIDE } from "@/components/sections/PropertyMap";
import { fillPolygons, inside, partitionZones, pathToPolylines } from "../scripts/lib/zones.mjs";
import type { MapArt } from "./map-art-types";
import { project } from "./map-projection.mjs";
import { TOLA_MAP_ART } from "./tola-map-art";
import { VANN_MAP_ART } from "./vann-map-art";

/**
 * Guarantees on a regenerated map that `PropertyMap` depends on. Each is about
 * the artwork's content, not that the build "ran": an empty trace or a source
 * pinned 10 km out of place must fail here, not render a plausible cream box.
 */
/**
 * The third column is how far, at worst, the source may sit from the world.
 * The spec's 1.5 km holds for Vann's survey-drawn signboard. Tola's source has
 * been the Mahua team's own ILLUSTRATED map since 24 Dec 2026, and fits TIGHTER:
 * every gate within 0.93 km once Navegaon's official pin is paired with the
 * drawing's Navegaon & Ramdegi icon — scripts/build_map.mjs's
 * `TOLA.maxResidualKm` says why 1.0, and why it was 4 km that morning. Tola's
 * gates do not sit at their official pins: each stands on its own icon on the
 * drawing, carried through the same fit, so the residual is how far the eight
 * anchor gates' icons land from their pins (Zari's 0.93 km the worst).
 */
const MAPS: [string, MapArt, number][] = [
  ["Vann", VANN_MAP_ART, 1.5],
  ["Tola", TOLA_MAP_ART, 1.0],
];

const isPath = (d: string | undefined) => !!d && d.length > 200 && d.startsWith("M");

describe.each(MAPS)("%s map art", (_name, art, ceilingKm) => {
  it("has a real viewBox and projection", () => {
    expect(art.viewBox.width).toBeGreaterThan(400);
    expect(art.viewBox.height).toBeGreaterThan(200);
    expect(art.geo.unitsPerDegree).toBeGreaterThan(0);
  });

  it("traced the park to real path data", () => {
    expect(isPath(art.regions.park), "park").toBe(true);
  });

  it("pinned the source to the world within its ceiling (1.5 km; Tola's illustration 1.0 km)", () => {
    const residuals = Object.values(art.fit.residualsKm);
    expect(residuals.length).toBeGreaterThanOrEqual(4);
    for (const r of residuals) expect(r).toBeLessThanOrEqual(ceilingKm);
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
  // Eight until 24 Dec 2026, when the Mahua team had Tikadi Gate removed: the
  // build no longer measures a point nothing draws.
  it("measured the seven gates the map still draws — Tikadi was removed (the Mahua team, 24 Dec 2026)", () => {
    const gates = Object.keys(VANN_MAP_ART.measured).filter((k) => k.endsWith(" Gate")).sort();
    expect(gates).toEqual([
      "Jamtara Gate",
      "Karmajhiri Gate",
      "Khawasa Gate",
      "Masurnala Gate",
      "Rukhad Gate",
      "Teliya Gate",
      "Turia Gate",
    ]);
  });

  // The Mahua team, 24 Dec 2026: "Khawasa Gate is placed right on the NH44 line,
  // it needs to be slightly more inset and away from the highway line." The
  // icon sat 2.5 units from the centre-line, so its mark lay across the stroke.
  //
  // 9.9 is SOLVED, not chosen: the smallest centre-line distance at which the
  // gate's triangle (9 units a side from `lg` up) leaves 2 px between its nearest
  // corner and the edge of NH 44's 5 px non-scaling stroke at 1024 px, the
  // narrowest `lg` width, where the map renders at 0.957 px per unit (measured
  // in a browser on the static build). It is 0.76 km of nudge;
  // scripts/build_map.mjs says why not more.
  it("sets Khawasa Gate's mark off NH 44's centre-line by a solved distance (the Mahua team, 24 Dec 2026)", () => {
    const nums = (s: string) => (s.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number);
    const line: [number, number][] = [];
    let cur: [number, number] = [0, 0];
    for (const seg of VANN_MAP_ART.roads!.highway.match(/[MC][^MC]*/g) ?? []) {
      const n = nums(seg);
      if (seg[0] === "M") {
        cur = [n[0], n[1]];
        line.push(cur);
        continue;
      }
      for (let i = 0; i < n.length; i += 6) {
        const [p1, p2, p3]: [number, number][] = [
          [n[i], n[i + 1]],
          [n[i + 2], n[i + 3]],
          [n[i + 4], n[i + 5]],
        ];
        for (let k = 1; k <= 40; k++) {
          const u = k / 40;
          const v = 1 - u;
          line.push([
            v ** 3 * cur[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u ** 3 * p3[0],
            v ** 3 * cur[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u ** 3 * p3[1],
          ]);
        }
        cur = p3;
      }
    }
    const k = project(VANN_MAP_ART.geo, VANN_MAP_ART.measured["Khawasa Gate"]);
    let nearest = Infinity;
    for (let i = 0; i < line.length - 1; i++) {
      const [a, b] = [line[i], line[i + 1]];
      const ab = [b[0] - a[0], b[1] - a[1]];
      const u = Math.max(0, Math.min(1, ((k.x - a[0]) * ab[0] + (k.y - a[1]) * ab[1]) / (ab[0] ** 2 + ab[1] ** 2)));
      nearest = Math.min(nearest, Math.hypot(k.x - (a[0] + u * ab[0]), k.y - (a[1] + u * ab[1])));
    }
    expect(nearest).toBeGreaterThanOrEqual(9.9);
  });

  it("agrees with the signboard's own scale bar within 15 %", () => {
    expect(VANN_MAP_ART.fit.scaleBarRatio).not.toBeNull();
    expect(Math.abs(VANN_MAP_ART.fit.scaleBarRatio! - 1)).toBeLessThanOrEqual(0.15);
  });

  it("does not split core from buffer — the signboard does not distinguish them", () => {
    expect(VANN_MAP_ART.regions.core).toBeUndefined();
  });

  it("traced the water to real path data", () => {
    expect(isPath(VANN_MAP_ART.regions.water), "water").toBe(true);
  });

  it("is pinned within the spec's 1.5 km — Tola's own 1.0 km ceiling is Tola's alone", () => {
    for (const r of Object.values(VANN_MAP_ART.fit.residualsKm)) expect(r).toBeLessThanOrEqual(1.5);
  });

  it("draws the highway as a real line", () => {
    expect(VANN_MAP_ART.roads?.highway.startsWith("M")).toBe(true);
    expect(VANN_MAP_ART.roads?.highway).toContain("C");
  });
});

/** Every absolute coordinate pair in potrace-style path data. */
const pathBox = (d: string) => {
  const n = (d.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number);
  const xs = n.filter((_, i) => i % 2 === 0);
  const ys = n.filter((_, i) => i % 2 === 1);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
};

describe("Tola specifically", () => {
  it("is drawn in the live site's own frame, 660 × 484 (client, 21 Dec 2026)", () => {
    expect(TOLA_MAP_ART.viewBox).toEqual({ width: 660, height: 484 });
  });

  // Was "draws the reserve as one traced tint … no core, no buffer" (client,
  // 21 Dec 2026: "Reserve only, like Pench"). Superseded 24 Dec 2026 by the
  // Mahua team's request: their own map's core and buffer, and no water.
  it("draws the core inside the reserve, both whole inside the frame — no water, no frame rectangle", () => {
    expect(Object.keys(TOLA_MAP_ART.regions).sort()).toEqual(["core", "park"]);
    expect(isPath(TOLA_MAP_ART.regions.core), "core").toBe(true);
    const { width, height } = TOLA_MAP_ART.viewBox;
    for (const key of ["park", "core"] as const) {
      const b = pathBox(TOLA_MAP_ART.regions[key]!);
      expect(b.x0, `${key} x0`).toBeGreaterThan(0);
      expect(b.y0, `${key} y0`).toBeGreaterThan(0);
      expect(b.x1, `${key} x1`).toBeLessThan(width);
      expect(b.y1, `${key} y1`).toBeLessThan(height);
    }
    // A bounding-box check only: scripts/build_map.mjs asserts it pixel by
    // pixel (core ⊆ park) and refuses to write the artwork otherwise.
    const core = pathBox(TOLA_MAP_ART.regions.core!);
    const park = pathBox(TOLA_MAP_ART.regions.park);
    expect(core.x0).toBeGreaterThanOrEqual(park.x0);
    expect(core.y0).toBeGreaterThanOrEqual(park.y0);
    expect(core.x1).toBeLessThanOrEqual(park.x1);
    expect(core.y1).toBeLessThanOrEqual(park.y1);
  });

  it("draws no road line at all — the client removed them (21 Dec 2026)", () => {
    expect(TOLA_MAP_ART.roads).toBeUndefined();
  });

  it("measured where NH 353E leaves the top edge: just inside it, above Chimur", () => {
    const exit = project(TOLA_MAP_ART.geo, TOLA_MAP_ART.measured["NH 353E"]);
    const chimur = project(TOLA_MAP_ART.geo, { lat: 20.49423, lon: 79.37382 });
    expect(exit.y).toBeCloseTo(17, 0);
    expect(exit.y).toBeLessThan(chimur.y);
    // NH 353E runs almost due north from Chimur to Umred.
    expect(Math.abs(exit.x - chimur.x)).toBeLessThan(10);
  });

  // 24 Dec 2026: the official Navegaon pin pairs with the drawing's green
  // "Navegaon & Ramdegi Buffer Gate" icon, not its orange core-gate icon.
  it("fits the eight official pins to the team's map, Navegaon's on the Navegaon & Ramdegi icon", () => {
    expect(Object.keys(TOLA_MAP_ART.fit.residualsKm).sort()).toEqual([
      "Agarzari · Devada Gate",
      "Alizanza Gate",
      "Kolara Gate",
      "Madnapur Gate",
      "Moharli Gate",
      "Navegaon & Ramdegi Gate",
      "Pangadi Gate",
      "Zari Gate",
    ]);
  });

  it("measured every gate icon on the team's map but Khutwanda and Chouradeo, and the core's five zone names", () => {
    const keys = Object.keys(TOLA_MAP_ART.measured);
    expect(keys.filter((k) => k.endsWith(" Gate")).sort()).toEqual([...CORE_GATES, ...BUFFER_GATES].sort());
    expect(keys.filter((k) => k.endsWith(" zone")).sort()).toEqual([...ZONES].sort());
    // Nothing else but where the highway leaves the frame.
    expect(keys.length).toBe(CORE_GATES.length + BUFFER_GATES.length + ZONES.length + 1);
    // The client removed both (24 Dec 2026); no point is measured for either.
    expect(keys.filter((k) => /khutwanda|chouradeo/i.test(k))).toEqual([]);
  });

  it("draws the core's zone lines as open centre-lines, every vertex on the traced core", () => {
    const d = TOLA_MAP_ART.lines?.zones;
    expect(d, "lines.zones").toBeDefined();
    expect(d!.startsWith("M")).toBe(true);
    // Open polylines only: no curves to fill, no closed subpath.
    expect(d).not.toMatch(/[CcZz]/);
    const lines = pathToPolylines(d!);
    expect(lines.length).toBeGreaterThanOrEqual(6);
    const core = fillPolygons(pathToPolylines(TOLA_MAP_ART.regions.core!), TOLA_MAP_ART.viewBox, 8);
    // A vertex may sit a hair off the rasterised core where a line ends on its
    // edge: inside, or within a quarter of a unit of it.
    const onCore = ([x, y]: [number, number]) =>
      inside(core, [x, y]) ||
      Array.from({ length: 16 }, (_, k) => (k * Math.PI) / 8).some((a) =>
        inside(core, [x + 0.25 * Math.cos(a), y + 0.25 * Math.sin(a)]),
      );
    for (const l of lines) for (const v of l) expect(onCore(v), `zone line vertex ${v}`).toBe(true);
  });

  // scripts/build_map.mjs's `TOLA.zones.parts` says why SIX pieces for five
  // zones: the Khutwanda buffer finger cuts a 10 km² piece of Tadoba off from
  // the rest, unnamed on the team's map as on ours.
  it("divides the traced core into the team's five zones, each name alone in its own piece", () => {
    const points = Object.fromEntries(
      ZONES.map((n) => {
        const { x, y } = project(TOLA_MAP_ART.geo, TOLA_MAP_ART.measured[n]);
        return [n, [x, y] as [number, number]];
      }),
    );
    const { parts, unplaced } = partitionZones({
      core: TOLA_MAP_ART.regions.core!,
      zones: TOLA_MAP_ART.lines!.zones,
      viewBox: TOLA_MAP_ART.viewBox,
      points,
      halfWidth: 0.5,
    });
    expect(unplaced).toEqual([]);
    expect(parts.map((p) => p.names.join(" + ")).sort()).toEqual(["", ...ZONES].sort());
    // The unnamed piece is the small one: under a fifth of the smallest zone.
    const unnamed = parts.find((p) => p.names.length === 0)!;
    const smallest = Math.min(...parts.filter((p) => p.names.length).map((p) => p.area));
    expect(unnamed.area).toBeLessThan(smallest / 5);
  });

  // The Mahua team, 24 Dec 2026: core gates as squares, buffer gates as
  // triangles. At 1440 px wide every pair of marks must clear 2 px, and today
  // every pair does with no gate moved off its icon.
  it("keeps every two gate marks at least 2 px apart at 1440 px wide", () => {
    const mark = (name: string): [number, number][] => {
      const { x, y } = project(TOLA_MAP_ART.geo, TOLA_MAP_ART.measured[name]);
      if (CORE_GATES.includes(name)) {
        const h = SQUARE / 2;
        return [[x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y + h]];
      }
      const t = (TRIANGLE * Math.sqrt(3)) / 2;
      return [[x, y - (2 * t) / 3], [x + TRIANGLE / 2, y + t / 3], [x - TRIANGLE / 2, y + t / 3]];
    };
    const gates = [...CORE_GATES, ...BUFFER_GATES];
    for (let i = 0; i < gates.length; i++)
      for (let j = i + 1; j < gates.length; j++) {
        const gap = polygonGap(mark(gates[i]), mark(gates[j]));
        expect(gap * PX_PER_UNIT_1440, `${gates[i]} | ${gates[j]}`).toBeGreaterThanOrEqual(2);
      }
  });
});

const CORE_GATES = ["Navegaon Gate", "Kolara Gate", "Moharli Gate", "Pangadi Gate", "Zari Gate"];
const BUFFER_GATES = [
  "Navegaon & Ramdegi Gate",
  "Nimdhale Gate",
  "Alizanza Gate",
  "Madnapur Gate",
  "Belara Gate",
  "Palasgaon Gate",
  "Shirkada Gate",
  "Pangadi Aswal Chuha Gate",
  "Samanth Gate",
  "Keslaghat Gate",
  "Peth Zari Gate",
  "Mamla Gate",
  "Agarzari & Dewada Adegaon Gate",
  "Junona Gate",
];
const ZONES = ["Tadoba zone", "Kolara zone", "Moharli zone", "Karwa zone", "Kolsa zone"];

/** PropertyMap's own mark sizes from `lg` up, in viewBox units: a core gate's square, a buffer gate's triangle. */
const SQUARE = GATE_MARK_SIDE.core;
const TRIANGLE = GATE_MARK_SIDE.buffer;
/**
 * Mahua Tola's map at a 1440 px window: its 660-unit viewBox drawn 1112 px
 * wide (measured in a browser on the static build, 24 Dec 2026).
 */
const PX_PER_UNIT_1440 = 1112 / 660;

/** The gap between two convex polygons (0 if they touch or overlap). */
function polygonGap(a: [number, number][], b: [number, number][]): number {
  const contains = (poly: [number, number][], [px, py]: [number, number]) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i];
      const [xj, yj] = poly[j];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  if (a.some((p) => contains(b, p)) || b.some((p) => contains(a, p))) return 0;
  const cross = (o: [number, number], p: [number, number], q: [number, number]) =>
    (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++) {
      const [p1, p2] = [a[i], a[(i + 1) % a.length]];
      const [q1, q2] = [b[j], b[(j + 1) % b.length]];
      if (cross(p1, p2, q1) * cross(p1, p2, q2) < 0 && cross(q1, q2, p1) * cross(q1, q2, p2) < 0) return 0;
    }
  const seg =([px, py]: [number, number], [ax, ay]: [number, number], [bx, by]: [number, number]) => {
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  };
  let gap = Infinity;
  for (const [p, q] of [
    [a, b],
    [b, a],
  ])
    for (const v of p) for (let i = 0; i < q.length; i++) gap = Math.min(gap, seg(v, q[i], q[(i + 1) % q.length]));
  return gap;
}
