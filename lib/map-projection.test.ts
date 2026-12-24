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

describe("frameFor with a fixed viewBox", () => {
  // Tadoba's gates span ~42 km north-south and ~29 km east-west: in a wide
  // 660 x 484 frame the height binds and the content sits centred east-west.
  const tall = [
    { lat: 20.4836633, lon: 79.2828617 }, // Navegaon
    { lat: 20.1835709, lon: 79.5578884 }, // Pangadi
    { lat: 20.1016476, lon: 79.5096975 }, // Zari
    TOLA,
  ];
  const { geo, viewBox } = frameFor(tall, { marginKm: 3, width: 660, height: 484 });
  const xs = tall.map((p) => project(geo, p).x);
  const ys = tall.map((p) => project(geo, p).y);
  const margin = 3 * unitsPerKm(geo);

  it("keeps exactly the requested width and height", () => {
    expect(viewBox).toEqual({ width: 660, height: 484 });
  });

  it("fits the binding axis with exactly the margin either side", () => {
    expect(Math.min(...ys)).toBeCloseTo(margin, 6);
    expect(viewBox.height - Math.max(...ys)).toBeCloseTo(margin, 6);
  });

  it("centres the content on the other axis, with at least the margin", () => {
    const west = Math.min(...xs);
    const east = viewBox.width - Math.max(...xs);
    expect(west).toBeCloseTo(east, 6);
    expect(west).toBeGreaterThan(margin);
  });

  it("is still true scale and north-up", () => {
    const a = project(geo, TOLA);
    const b = project(geo, MADNAPUR_GATE);
    expect(Math.hypot(b.x - a.x, b.y - a.y) / unitsPerKm(geo)).toBeCloseTo(distanceKm(TOLA, MADNAPUR_GATE), 2);
    expect(project(geo, { lat: 20.4, lon: 79.4 }).y).toBeLessThan(project(geo, { lat: 20.3, lon: 79.4 }).y);
  });

  it("binds on width instead when the content is the wider way", () => {
    const wide = [
      { lat: 20.3, lon: 79.0 },
      { lat: 20.35, lon: 79.6 },
    ];
    const f = frameFor(wide, { marginKm: 2, width: 660, height: 484 });
    const wx = wide.map((p) => project(f.geo, p).x);
    const wy = wide.map((p) => project(f.geo, p).y);
    const m = 2 * unitsPerKm(f.geo);
    expect(Math.min(...wx)).toBeCloseTo(m, 6);
    expect(660 - Math.max(...wx)).toBeCloseTo(m, 6);
    expect(Math.min(...wy)).toBeCloseTo(484 - Math.max(...wy), 6);
  });

  it("leaves the width-only frame exactly as it was", () => {
    const pts = [VANN, TURIA_GATE];
    const a = frameFor(pts, { marginKm: 3, width: 800 });
    const b = frameFor(pts, { marginKm: 3, width: 800, height: undefined });
    expect(b).toEqual(a);
    expect(Number.isInteger(a.viewBox.height)).toBe(true);
  });
});
