import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TOLA_COPY } from "@/content/mahua-tola";
import { VANN_COPY } from "@/content/mahua-vann";
import { unitsPerKm } from "@/lib/map-projection.mjs";
import { TOLA_MAP_ART } from "@/lib/tola-map-art";
import { VANN_MAP_ART } from "@/lib/vann-map-art";
import {
  calloutAt,
  declutterMobile,
  GATE_MARK_SIDE,
  LABEL_TEXT_SIZE,
  labelReachPx,
  labelSpanPx,
  labelTier,
  LG_FONT_PX,
  MOBILE_FONT_PX,
  placeLabels,
  placePoint,
  PropertyMap,
  TIER_PX,
  type PlacedLabel,
  type PropertyMapCopy,
} from "./PropertyMap";

const CHAPTER = { id: "vann-map", shape: "map" as const, media: [] };

const COPY: PropertyMapCopy = {
  heading: { text: "Where it is", dim: "is" },
  art: "vann",
  labels: [
    { text: "Turia Gate", lat: 21.7391, lon: 79.3368, kind: "gate", gate: "core" },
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
    expect(road?.getAttribute("d")).toBe(VANN_MAP_ART.roads?.highway);
    expect(road?.getAttribute("fill")).toBe("none");
  });

  it("draws no road line at all where the artwork carries none (Mahua Tola)", () => {
    const tola = TOLA_COPY.mapCopy?.["tola-where"];
    if (!tola) throw new Error("no tola-where map copy");
    const { container } = render(<PropertyMap chapter={{ ...CHAPTER, id: "tola-map" }} copy={tola} />);
    expect(container.querySelector("svg path[data-road]")).toBeNull();
  });

  it("draws Mahua Tola's core darker, over its buffer, and no water (the Mahua team, 24 Dec 2026)", () => {
    const tola = TOLA_COPY.mapCopy?.["tola-where"];
    if (!tola) throw new Error("no tola-where map copy");
    const { container } = render(<PropertyMap chapter={{ ...CHAPTER, id: "tola-map" }} copy={tola} />);
    const regions = [...container.querySelectorAll("svg path[data-region]")];
    // Order is paint order: the core must land on top of the park's tint.
    expect(regions.map((p) => p.getAttribute("data-region"))).toEqual(["park", "core"]);
    const [park, core] = regions.map((p) => Number(p.getAttribute("fill-opacity")));
    expect(core).toBeGreaterThan(park);
    // Stacked, the core reads ~0.34 deep — the old water tint's depth.
    expect(1 - (1 - park) * (1 - core)).toBeCloseTo(0.34, 2);
    expect(regions[1].getAttribute("stroke")).toBeNull();
  });

  it("draws Mahua Tola's zone lines as a cream hairline over the core, under every mark (the Mahua team, 24 Dec 2026)", () => {
    const tola = TOLA_COPY.mapCopy?.["tola-where"];
    if (!tola) throw new Error("no tola-where map copy");
    const { container } = render(<PropertyMap chapter={{ ...CHAPTER, id: "tola-map" }} copy={tola} />);
    const lines = container.querySelectorAll('svg path[data-lines="zones"]');
    expect(lines).toHaveLength(1);
    const z = lines[0];
    expect(z.getAttribute("d")).toBe(TOLA_MAP_ART.lines?.zones);
    expect(z.getAttribute("fill")).toBe("none");
    expect(z.getAttribute("stroke")).toBe("var(--bg)");
    expect(Number(z.getAttribute("stroke-width"))).toBeCloseTo(1.25, 6);
    expect(z.getAttribute("vector-effect")).toBe("non-scaling-stroke");
    expect(z.getAttribute("stroke-linecap")).toBe("round");
    expect(z.getAttribute("stroke-linejoin")).toBe("round");
    // Paint order: after both region tints, before anything else the map draws
    // — read off the map's own <svg>, as the legend draws small svgs of its own.
    const painted = [...(z.parentElement?.children ?? [])];
    const at = painted.indexOf(z);
    expect(painted.slice(0, at).map((e) => e.getAttribute("data-region"))).toEqual(["park", "core"]);
    expect(at).toBe(2);
  });

  it("draws no zone lines where the artwork carries none (Mahua Vann)", () => {
    expect(VANN_MAP_ART.lines).toBeUndefined();
    const { container } = render(<PropertyMap chapter={CHAPTER} copy={COPY} />);
    expect(container.querySelector("svg path[data-lines]")).toBeNull();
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

  // The Mahua team, 24 Dec 2026: "we represent the Core Gates with a square and
  // buffer gates with Triangles".
  it("draws a core gate as a square and a buffer gate as a triangle, on the map and in the key", () => {
    const copy: PropertyMapCopy = {
      ...COPY,
      labels: [
        { text: "Core Gate", lat: 21.7391, lon: 79.3368, kind: "gate", gate: "core" },
        { text: "Buffer Gate", lat: 21.75, lon: 79.3, kind: "gate", gate: "buffer" },
        { text: "A Town", lat: 21.76, lon: 79.4, kind: "town" },
      ],
      legend: [
        { swatch: "coreGate", text: "Core zone gate" },
        { swatch: "bufferGate", text: "Buffer zone gate" },
      ],
    };
    const { container, getByText } = render(<PropertyMap chapter={CHAPTER} copy={copy} />);
    const markOf = (name: string) => getByText(name).parentElement!.querySelector(":scope > svg[data-gate]")!;
    const core = markOf("Core Gate");
    const buffer = markOf("Buffer Gate");
    expect(core.getAttribute("data-gate")).toBe("core");
    expect(core.querySelectorAll("rect")).toHaveLength(1);
    expect(core.querySelector("polygon")).toBeNull();
    expect(buffer.getAttribute("data-gate")).toBe("buffer");
    expect(buffer.querySelectorAll("polygon")).toHaveLength(1);
    expect(buffer.querySelector("rect")).toBeNull();
    // Nothing else is a gate mark: a town is a dot.
    expect(container.querySelectorAll("svg[role=img] svg[data-gate]")).toHaveLength(2);
    // The key draws the same two shapes, from the same code.
    const keys = [...container.querySelectorAll("ul li svg")];
    expect(keys).toHaveLength(2);
    expect(keys[0].querySelector("rect")).not.toBeNull();
    expect(keys[0].querySelector("polygon")).toBeNull();
    expect(keys[1].querySelector("polygon")).not.toBeNull();
    expect(keys[1].querySelector("rect")).toBeNull();
  });

  it("draws the core square exactly as it was: 8 units a side at lg, centred on the gate's point", () => {
    const { getByText } = render(<PropertyMap chapter={CHAPTER} copy={COPY} />);
    const mark = getByText("Turia Gate").parentElement!.querySelector(":scope > svg[data-gate]")!;
    // Sized in em of the label's own type, so it grows below lg with the type
    // and is exactly 8 units where the type is 11 (LABEL_TEXT_SIZE's lg tier).
    expect(mark.getAttribute("class")).toBe(LABEL_TEXT_SIZE.emphasis);
    const rect = mark.querySelector("rect")!;
    expect(Number(rect.getAttribute("width")) * LG_FONT_PX.gate).toBeCloseTo(8, 9);
    expect(Number(rect.getAttribute("x")) * LG_FONT_PX.gate).toBeCloseTo(-4, 9);
    expect(Number(rect.getAttribute("y")) * LG_FONT_PX.gate).toBeCloseTo(-4, 9);
    expect(GATE_MARK_SIDE.core).toBe(8);
    // The nested viewport is 1em square, centred on the point.
    expect(mark.getAttribute("width")).toBe("1em");
    expect(mark.getAttribute("x")).toBe("-0.5em");
  });

  it("centres a buffer gate's triangle on the gate's point by its centroid, a lesser mark than the square", () => {
    const copy: PropertyMapCopy = {
      ...COPY,
      labels: [{ text: "Buffer Gate", lat: 21.7391, lon: 79.3368, kind: "gate", gate: "buffer" }],
    };
    const { getByText } = render(<PropertyMap chapter={CHAPTER} copy={copy} />);
    const poly = getByText("Buffer Gate").parentElement!.querySelector(":scope > svg[data-gate] polygon")!;
    const pts = poly
      .getAttribute("points")!
      .split(" ")
      .map((p) => p.split(",").map((n) => Number(n) * LG_FONT_PX.gate));
    expect(pts).toHaveLength(3);
    // Centroid on the origin; point up (apex above, base level below it).
    expect(pts.reduce((a, p) => a + p[0], 0) / 3).toBeCloseTo(0, 3);
    expect(pts.reduce((a, p) => a + p[1], 0) / 3).toBeCloseTo(0, 3);
    expect(pts[0][1]).toBeLessThan(0);
    expect(pts[1][1]).toBeCloseTo(pts[2][1], 6);
    expect(pts[1][1]).toBeGreaterThan(0);
    // Nine units a side, and less area than the square's 64.
    expect(pts[1][0] - pts[2][0]).toBeCloseTo(GATE_MARK_SIDE.buffer, 3);
    const area = Math.abs((pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) - (pts[2][0] - pts[0][0]) * (pts[1][1] - pts[0][1])) / 2;
    expect(area).toBeLessThan(GATE_MARK_SIDE.core ** 2);
  });

  it("sets a gate's words off its mark in em, so they clear the larger mark below lg", () => {
    const copy: PropertyMapCopy = {
      ...COPY,
      labels: [
        { text: "Right Gate", lat: 21.7391, lon: 79.3368, kind: "gate", gate: "core" },
        { text: "Left Gate", lat: 21.75, lon: 79.3, kind: "gate", gate: "buffer", side: "left" },
      ],
    };
    const { getByText } = render(<PropertyMap chapter={CHAPTER} copy={copy} />);
    // 8 units at lg's 11-unit type, as the plain 8 it always was.
    expect(Number(getByText("Right Gate").getAttribute("x")!.replace(/em$/, "")) * LG_FONT_PX.gate).toBeCloseTo(8, 9);
    expect(getByText("Right Gate").getAttribute("x")).toMatch(/em$/);
    expect(Number(getByText("Left Gate").getAttribute("x")!.replace(/em$/, "")) * LG_FONT_PX.gate).toBeCloseTo(-8, 9);
  });

  it("refuses a gate with no tier, and keeps no 'gate' swatch (the key names the two shapes)", () => {
    const tierless = { text: "Tierless", lat: 21.7391, lon: 79.3368, kind: "gate" } as unknown as PropertyMapCopy["labels"][number];
    expect(() => placeLabels([tierless], VANN_MAP_ART)).toThrow(/Tierless.*no tier/);
    // The old single swatch is gone from the type and from every map's key.
    const swatches = [VANN_COPY, TOLA_COPY].flatMap((c) =>
      Object.values(c.mapCopy ?? {}).flatMap((m) => m.legend.map((e) => e.swatch as string)),
    );
    expect(swatches).not.toContain("gate");
    expect(swatches).toEqual(expect.arrayContaining(["coreGate", "bufferGate"]));
  });

  it("sets a left-side label's words to end at its mark", () => {
    const { getByText } = render(<PropertyMap chapter={CHAPTER} copy={COPY} />);
    expect(getByText("Left Water").getAttribute("text-anchor")).toBe("end");
    expect(getByText("Turia Gate").getAttribute("text-anchor")).toBe("start");
  });

  it("lays both maps out alike: the words in 2 columns of 12, the drawing in 10, no inline sizing", () => {
    // The live site's own layout (client, 21 Dec 2026: "The size needs to be the
    // one that is live now"); a portrait Tola with its own grid was sent back.
    const tola = TOLA_COPY.mapCopy?.["tola-where"];
    if (!tola) throw new Error("no tola-where map copy");
    for (const copy of [COPY, tola]) {
      const { container } = render(<PropertyMap chapter={CHAPTER} copy={copy} />);
      expect(container.querySelector(".lg\\:col-span-2"), copy.art).not.toBeNull();
      expect(container.querySelector(".lg\\:col-span-10"), copy.art).not.toBeNull();
      const svg = container.querySelector("svg[role=img]") as SVGElement;
      expect(svg.getAttribute("style"), copy.art).toBeNull();
      expect(svg.getAttribute("class"), copy.art).toBe("block h-auto w-full");
      expect(container.querySelector("style"), copy.art).toBeNull();
    }
    expect(TOLA_MAP_ART.viewBox).toEqual({ width: 660, height: 484 });
  });

  it("names a highway at the map's edge with an arrow and no line (Mahua Tola's NH 353E)", () => {
    const tola = TOLA_COPY.mapCopy?.["tola-where"];
    if (!tola) throw new Error("no tola-where map copy");
    const { container, getByText } = render(<PropertyMap chapter={{ ...CHAPTER, id: "tola-map" }} copy={tola} />);
    const words = getByText("NH 353E · To Umred, Nagpur");
    expect(words.getAttribute("text-anchor")).toBe("middle");
    expect(words.getAttribute("dy")).toBe("1em"); // hanging a line of its own size under the arrow's tail
    const g = words.parentElement!;
    const arrow = g.querySelector(":scope > [data-exit-arrow]");
    expect(arrow).not.toBeNull();
    // North: the shaft runs UP from the anchor (negative y), the words hang below it.
    expect(Number(arrow!.querySelector("line")!.getAttribute("y2"))).toBeLessThan(0);
    expect(Number(words.getAttribute("y"))).toBeGreaterThan(0);
    expect(arrow!.getAttribute("stroke")).toBe("var(--accent)");
    // No glyph arrow in the words, and no mark of a place.
    expect(words.textContent).not.toMatch(/[↑↓]/);
    expect(g.querySelector(":scope > rect, :scope > circle")).toBeNull();
    // The arrow's tip stays on the map: anchor y minus the shaft is still >= 0.
    const anchorY = placePoint({ at: "NH 353E" }, TOLA_MAP_ART).y * TOLA_MAP_ART.viewBox.height;
    expect(anchorY + Number(arrow!.querySelector("line")!.getAttribute("y2"))).toBeGreaterThanOrEqual(0);
    // And it is in the map's accessible name.
    expect(container.querySelector("svg[role=img]")!.getAttribute("aria-label")).toContain("NH 353E · To Umred, Nagpur");
  });

  // Mahua Tola's names since 24 Dec 2026: "with gate location-pin followed by
  // line connected/pointed to its respective name".
  it("draws a callout's leader from the gate's point to its words, under the mark, with the words over both", () => {
    const copy: PropertyMapCopy = {
      ...COPY,
      labels: [{ text: "Leader Gate", lat: 21.7391, lon: 79.3368, kind: "gate", gate: "core", side: "right", callout: { dx: 20, dy: -10 }, short: "Leader" }],
    };
    const { container } = render(<PropertyMap chapter={CHAPTER} copy={copy} />);
    const g = container.querySelector('[data-label="Leader Gate"]')!;
    const leader = g.querySelector("line[data-leader]")!;
    expect(leader, "no leader line").toBeTruthy();
    // No `phone` position: the leader ends in the same place at every size.
    expect([leader.getAttribute("x1"), leader.getAttribute("y1")]).toEqual(["0em", "0em"]);
    expect([Number(leader.getAttribute("x2")), Number(leader.getAttribute("y2"))]).toEqual([20, -10]);
    expect(leader.getAttribute("vector-effect")).toBe("non-scaling-stroke");
    expect(leader.getAttribute("marker-end")).toBeNull(); // no arrowhead
    // Drawn first, so the mark sits over its start and the words' halo over its end.
    const order = [...g.querySelectorAll("line[data-leader], svg[data-gate], text")];
    expect(order.map((e) => e.tagName.toLowerCase())).toEqual(["line", "svg", "text"]);
    // A core name at the lodge's tier; shown below lg, where it reads the short
    // form its copy gives, and the rest of its name only from lg up.
    const text = g.querySelector("text")!;
    expect(text.closest("svg")!.getAttribute("class")).toBe(LABEL_TEXT_SIZE.lodge);
    expect(text.textContent).toBe("Leader Gate");
    expect(text.querySelectorAll("tspan")).toHaveLength(1);
    expect(text.querySelector("tspan")!.getAttribute("class")).toBe("hidden lg:inline");
    expect(text.querySelector("tspan")!.textContent).toBe(" Gate");
    // One <text> per label, its leading words the copy's own short form.
    expect(g.querySelectorAll("text")).toHaveLength(1);
    expect(text.firstChild!.nodeType).toBe(Node.TEXT_NODE);
    expect(text.firstChild!.textContent).toBe("Leader");
  });

  // The words a phone reads come from the copy, never from the component: a
  // name whose copy gives no short form reads whole at every width.
  it("reads a callout's whole name at every width when its copy gives no short form", () => {
    const copy: PropertyMapCopy = {
      ...COPY,
      labels: [{ text: "Whole Gate", lat: 21.7391, lon: 79.3368, kind: "gate", gate: "core", callout: { dx: 20, dy: -10 } }],
    };
    const { container } = render(<PropertyMap chapter={CHAPTER} copy={copy} />);
    const text = container.querySelector('[data-label="Whole Gate"] text')!;
    expect(text.textContent).toBe("Whole Gate");
    expect(text.querySelector("tspan")).toBeNull();
  });

  it("splits a short form wherever the copy says, not at a word it knows", () => {
    const copy: PropertyMapCopy = {
      ...COPY,
      labels: [{ text: "Long Name Darwaza", lat: 21.7391, lon: 79.3368, kind: "gate", gate: "buffer", callout: { dx: 20, dy: 0 }, short: "Long Name" }],
    };
    const { container } = render(<PropertyMap chapter={CHAPTER} copy={copy} />);
    const text = container.querySelector('[data-label="Long Name Darwaza"] text')!;
    expect(text.textContent).toBe("Long Name Darwaza");
    expect(text.querySelector("tspan")!.textContent).toBe(" Darwaza");
  });

  // From the live stylesheet's `sm` (640px) up: `.sm\:inline-block` is in it,
  // inside `@media (min-width:40rem)`; any display but none draws an SVG <g>.
  it("hides a from-tablet callout's leader and words below sm only, and never its mark", () => {
    const copy: PropertyMapCopy = {
      ...COPY,
      labels: [{ text: "Tablet Gate", lat: 21.7391, lon: 79.3368, kind: "gate", gate: "buffer", callout: { dx: 20, dy: 0 }, fromTablet: true, short: "Tablet" }],
    };
    const { container } = render(<PropertyMap chapter={CHAPTER} copy={copy} />);
    const g = container.querySelector('[data-label="Tablet Gate"]')!;
    expect(g.querySelector("line[data-leader]")!.closest("g")!.getAttribute("class")).toBe("hidden sm:inline-block");
    expect(g.querySelector("text")!.closest("g")!.getAttribute("class")).toBe("hidden sm:inline-block");
    expect(g.querySelector("svg[data-gate]")!.closest("g.hidden")).toBeNull();
    // Shown from sm, below lg: the short form, then the rest from lg up.
    const text = g.querySelector("text")!;
    expect(text.textContent).toBe("Tablet Gate");
    expect(text.querySelector("tspan")!.getAttribute("class")).toBe("hidden lg:inline");
    expect(text.querySelector("tspan")!.textContent).toBe(" Gate");
  });

  it("refuses copy that asks for a phone form it cannot draw", () => {
    const at = { lat: 21.7391, lon: 79.3368 } as const;
    const bad = (l: Record<string, unknown>) => () =>
      placeLabels([{ text: "Odd Gate", ...at, kind: "gate", gate: "buffer", ...l } as never], VANN_MAP_ART);
    // Both are for a name on a leader line only.
    expect(bad({ short: "Odd" })).toThrow(/callout/);
    expect(bad({ fromTablet: true })).toThrow(/callout/);
    // Shown from a tablet, or only on a desktop: not both.
    expect(bad({ callout: { dx: 20, dy: 0 }, fromTablet: true, desktopOnly: true })).toThrow(/contradict/);
    // A short form is a shorter start of the name, never empty, never the whole.
    expect(bad({ callout: { dx: 20, dy: 0 }, short: "Gate" })).toThrow(/short form/);
    expect(bad({ callout: { dx: 20, dy: 0 }, short: "" })).toThrow(/short form/);
    expect(bad({ callout: { dx: 20, dy: 0 }, short: "Odd Gate" })).toThrow(/short form/);
    expect(bad({ callout: { dx: 20, dy: 0 }, short: "Odd", fromTablet: true })).not.toThrow();
    // A zone's name may show from a tablet up with no leader line; it has no
    // short form, as it carries no word for the key to stand in for.
    expect(bad({ kind: "zone", gate: undefined, fromTablet: true })).not.toThrow();
    expect(bad({ kind: "zone", gate: undefined, callout: { dx: 2, dy: 0 }, short: "Odd" })).toThrow(/callout/);
  });

  it("shows a from-tablet zone's name from sm up, and leaves it out of the phone pass", () => {
    const copy: PropertyMapCopy = {
      ...COPY,
      labels: [{ text: "Karwa", lat: 21.7391, lon: 79.3368, kind: "zone", fromTablet: true }],
    };
    const { container } = render(<PropertyMap chapter={CHAPTER} copy={copy} />);
    expect(container.querySelector('[data-zone][data-label="Karwa"]')!.getAttribute("class")).toBe("hidden sm:inline-block");
    // Hidden on a phone, so the phone pass neither drops it nor drops another for it.
    const zone: PlacedLabel = { text: "Karwa", x: 0.5, y: 0.5, kind: "zone", fromTablet: true };
    const plain: PlacedLabel = { text: "Plain Gate", x: 0.501, y: 0.5, kind: "gate" };
    expect(declutterMobile([zone, plain], 800, 484, { text: "L", x: 0.05, y: 0.9 }).size).toBe(0);
    // The control: the same name, shown on a phone, would cost the gate its words.
    const onPhone: PlacedLabel = { text: "Karwa", x: 0.5, y: 0.5, kind: "zone" };
    expect(declutterMobile([onPhone, plain], 800, 484, { text: "L", x: 0.05, y: 0.9 }).has(plain)).toBe(true);
  });

  it("hides a desktop-only callout's leader and words below lg, and never its mark", () => {
    const copy: PropertyMapCopy = {
      ...COPY,
      labels: [{ text: "Quiet Gate", lat: 21.7391, lon: 79.3368, kind: "gate", gate: "buffer", callout: { dx: 20, dy: 0 }, desktopOnly: true }],
    };
    const { container } = render(<PropertyMap chapter={CHAPTER} copy={copy} />);
    const g = container.querySelector('[data-label="Quiet Gate"]')!;
    expect(g.querySelector("line[data-leader]")!.closest("g.hidden")).toBeTruthy();
    expect(g.querySelector("text")!.closest("g.hidden")).toBeTruthy();
    expect(g.querySelector("svg[data-gate]")!.closest("g.hidden")).toBeNull();
    // A buffer name, a size down; and no tspan: it never shows short.
    expect(g.querySelector("text")!.closest("svg")!.getAttribute("class")).toBe(LABEL_TEXT_SIZE.normal);
    expect(g.querySelector("tspan")).toBeNull();
  });

  // "no need to for markings just simply write the name of the zone inside the
  // zone boundary" (the Mahua team, 24 Dec 2026).
  it("writes a zone's name with no mark, no leader and no halo, and names it to a screen reader", () => {
    const copy: PropertyMapCopy = {
      ...COPY,
      labels: [{ text: "Karwa", lat: 21.7391, lon: 79.3368, kind: "zone", desktopOnly: true }],
    };
    const { container } = render(<PropertyMap chapter={CHAPTER} copy={copy} />);
    const g = container.querySelector("[data-zone]")!;
    expect(g.getAttribute("data-label")).toBe("Karwa");
    expect(g.querySelector("svg[data-gate], line, circle")).toBeNull();
    const text = g.querySelector("text")!;
    expect(text.getAttribute("text-anchor")).toBe("middle");
    expect(text.getAttribute("fill")).toBe("var(--text)");
    expect(text.getAttribute("stroke")).toBeNull();
    expect(text.getAttribute("letter-spacing")).toMatch(/em$/);
    expect(container.querySelector("svg[role=img]")!.getAttribute("aria-label")).toContain("Karwa");
  });

  it("sets Mahua Tola's lodge in a box, with an arrow to a ring on its spot", () => {
    const tola = TOLA_COPY.mapCopy!["tola-where"];
    const { container } = render(<PropertyMap chapter={{ ...CHAPTER, id: "tola-where" }} copy={tola} />);
    const box = container.querySelector("svg[data-lodge-box]")!;
    expect(box, "no box").toBeTruthy();
    expect([Number(box.getAttribute("x")), Number(box.getAttribute("y"))]).toEqual([tola.lodge.callout!.x, tola.lodge.callout!.y]);
    expect(box.querySelector("rect")!.getAttribute("fill")).toBe("var(--bg)");
    expect(box.querySelector("rect")!.getAttribute("stroke")).toBe("var(--accent)");
    expect(box.querySelector("image")!.getAttribute("href")).toMatch(/emblem/);
    expect(box.querySelector("text")!.textContent).toBe("Mahua Tola");
    expect(box.getAttribute("class")).toBe(LABEL_TEXT_SIZE.lodge);
    // A shaft and a two-stroke head, and a ring with a dot at the pin itself.
    expect(container.querySelectorAll("svg[data-lodge-arrow] line")).toHaveLength(3);
    expect(container.querySelectorAll("svg[data-lodge-spot] circle")).toHaveLength(2);
    const spot = container.querySelector("svg[data-lodge-spot]")!.parentElement!.getAttribute("transform")!;
    const at = placePoint(tola.lodge, TOLA_MAP_ART);
    const [sx, sy] = spot.match(/-?[\d.]+/g)!.map(Number);
    expect(sx).toBeCloseTo(at.x * TOLA_MAP_ART.viewBox.width, 2);
    expect(sy).toBeCloseTo(at.y * TOLA_MAP_ART.viewBox.height, 2);
  });

  it("draws Mahua Vann's lodge as it always was: the flower at its spot and its name beside it, no box", () => {
    const vann = VANN_COPY.mapCopy!["vann-where"];
    const { container, getByText } = render(<PropertyMap chapter={CHAPTER} copy={vann} />);
    expect(container.querySelector("[data-lodge-callout], [data-lodge-box], [data-lodge-arrow], [data-lodge-spot]")).toBeNull();
    expect(container.querySelector("line[data-leader]")).toBeNull();
    expect(container.querySelector("[data-zone]")).toBeNull();
    const name = getByText("Mahua Vann");
    expect(name.closest("g")!.querySelector("image")!.getAttribute("href")).toMatch(/emblem/);
  });

  it("gives every label one of three type tiers, the core gates' names the lodge's", () => {
    const at = { x: 0.5, y: 0.5 };
    const c = { dx: 10, dy: 0 };
    expect(labelTier({ ...at, kind: "town" })).toBe("normal");
    expect(labelTier({ ...at, kind: "zone" })).toBe("normal");
    expect(labelTier({ ...at, kind: "gate", gate: "core" })).toBe("emphasis");
    expect(labelTier({ ...at, kind: "gate", gate: "buffer" })).toBe("emphasis");
    expect(labelTier({ ...at, kind: "gate", gate: "core", callout: c })).toBe("lodge");
    expect(labelTier({ ...at, kind: "gate", gate: "buffer", callout: c })).toBe("normal");
    // Each tier's sizes are the classes it renders with, at every breakpoint
    // the two ends are read from.
    const base = (classes: string) => Number(classes.match(/^text-\[(\d+)px\]/)?.[1]);
    const lg = (classes: string) => Number(classes.match(/(?:^| )lg:text-\[(\d+)px\]/)?.[1]);
    for (const tier of ["emphasis", "normal", "lodge"] as const) {
      expect(base(LABEL_TEXT_SIZE[tier]), tier).toBe(TIER_PX[tier].phone);
      expect(lg(LABEL_TEXT_SIZE[tier]), tier).toBe(TIER_PX[tier].lg);
    }
    // Core over buffer, at every size.
    expect(TIER_PX.lodge.lg).toBeGreaterThan(TIER_PX.normal.lg);
    expect(TIER_PX.lodge.phone).toBeGreaterThan(TIER_PX.normal.phone);
  });

  it("ends a leader exactly at its `callout` at lg's size and at its `phone` position at the phone's", () => {
    for (const tier of ["lodge", "normal"] as const) {
      const callout = { dx: -15, dy: -19.8, phone: { dx: -16, dy: -21.8 } };
      const { c, t } = calloutAt(callout, tier);
      const end = (f: number) => [c.x + t.x * f, c.y + t.y * f];
      expect(end(TIER_PX[tier].lg)[0]).toBeCloseTo(-15, 9);
      expect(end(TIER_PX[tier].lg)[1]).toBeCloseTo(-19.8, 9);
      expect(end(TIER_PX[tier].phone)[0]).toBeCloseTo(-16, 9);
      expect(end(TIER_PX[tier].phone)[1]).toBeCloseTo(-21.8, 9);
      // With no `phone`, the same place at every size.
      const still = calloutAt({ dx: 5, dy: 6 }, tier);
      expect(still.t).toEqual({ x: 0, y: 0 });
      expect(still.c).toEqual({ x: 5, y: 6 });
    }
  });

  it("keeps MOBILE_FONT_PX in step with LABEL_TEXT_SIZE's own base tier", () => {
    const base = (classes: string) => Number(classes.match(/^text-\[(\d+)px\]/)?.[1]);
    expect(base(LABEL_TEXT_SIZE.emphasis)).toBe(MOBILE_FONT_PX.gate);
    expect(base(LABEL_TEXT_SIZE.normal)).toBe(MOBILE_FONT_PX.other);
  });

  it("keeps LG_FONT_PX in step with LABEL_TEXT_SIZE's own lg tier — a gate's mark and word gap are em of it", () => {
    const lg = (classes: string) => Number(classes.match(/(?:^| )lg:text-\[(\d+)px\]/)?.[1]);
    expect(lg(LABEL_TEXT_SIZE.emphasis)).toBe(LG_FONT_PX.gate);
    expect(lg(LABEL_TEXT_SIZE.normal)).toBe(LG_FONT_PX.other);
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

  it("hides a desktopOnly label below lg like a town, and leaves it out of the phone pass", () => {
    const kept: PlacedLabel = { text: "Kept Gate", x: 0.5, y: 0.5, kind: "gate" };
    const big: PlacedLabel = { text: "Desktop Gate", x: 0.501, y: 0.5, kind: "gate", desktopOnly: true };
    // Declared first, a desktopOnly label would otherwise win the row and drop the other.
    expect(declutterMobile([big, kept], W, H, { text: "L", x: 0.05, y: 0.9 }).size).toBe(0);

    const copy: PropertyMapCopy = {
      ...COPY,
      labels: [{ text: "Desktop Gate", lat: 21.7391, lon: 79.3368, kind: "gate", gate: "core", desktopOnly: true }],
    };
    const { getByText } = render(<PropertyMap chapter={CHAPTER} copy={copy} />);
    expect(getByText("Desktop Gate").parentElement?.getAttribute("class")).toBe("hidden lg:inline");
  });

  it("measures an exit's words both ways from its anchor, on the row they hang on", () => {
    const scale = 342 / W;
    const north: PlacedLabel = { text: "To Somewhere", x: 0.5, y: 0.1, kind: "exit", toward: "north" };
    const south: PlacedLabel = { ...north, y: 0.9, toward: "south" };
    const s = labelSpanPx(north, scale, W, H);
    const px = 0.5 * W * scale;
    expect(px - s.x0).toBeCloseTo(s.x1 - px, 9);
    expect(s.y).toBeGreaterThan(0.1 * H * scale); // under the arrow's tail, not level with it
    expect(labelSpanPx(south, scale, W, H).y).toBeLessThan(0.9 * H * scale);
  });

  it("models a tiered gate's larger phone mark: its words start further out, and the mark reaches further across", () => {
    const scale = 342 / W;
    const untiered: PlacedLabel = { text: "Some Gate", x: 0.5, y: 0.5, kind: "gate" };
    const core: PlacedLabel = { ...untiered, gate: "core" };
    const buffer: PlacedLabel = { ...untiered, gate: "buffer" };
    // The mark and the words' offset are em of the label's own type (8 units at
    // lg's 11), so at the phone's 24 they are 8 * 24 / 11 units.
    const offset = ((8 * MOBILE_FONT_PX.gate) / LG_FONT_PX.gate) * scale;
    expect(labelReachPx(core, scale) - labelReachPx(untiered, scale)).toBeCloseTo(offset - 8 * scale, 9);
    const a = labelSpanPx(untiered, scale, W, H);
    const c = labelSpanPx(core, scale, W, H);
    const b = labelSpanPx(buffer, scale, W, H);
    // Starts level with the mark's far edge: the core's half is 4 lg units, the
    // buffer's triangle 4.5, each at phone type size.
    expect(a.x0).toBeCloseTo(0.5 * W * scale - 4 * scale, 9);
    expect(c.x0).toBeCloseTo(0.5 * W * scale - ((4 * MOBILE_FONT_PX.gate) / LG_FONT_PX.gate) * scale, 9);
    expect(b.x0).toBeLessThan(c.x0);
  });

  // A label on a leader line, and a lodge in a box (Mahua Tola since 24 Dec
  // 2026), are judged in a browser by scripts/check_maps.mjs, not by this
  // estimate: they are left out here, as `declutterMobile` leaves them out. So
  // on Tola, whose every gate is on a leader line and every zone name hidden on
  // a phone by name, the one label this weighs is NH 353E's exit; the two
  // synthetic cases above are what show the pass dropping a label for the lodge.
  it("never lets a kept label collide with the lodge: Vann's labels, and Tola's one label off a leader line", () => {
    const properties = [
      { copy: VANN_COPY.mapCopy?.["vann-where"], art: VANN_MAP_ART },
      { copy: TOLA_COPY.mapCopy?.["tola-where"], art: TOLA_MAP_ART },
    ];
    for (const { copy, art } of properties) {
      expect(copy, "no map copy").toBeDefined();
      const { width, height } = art.viewBox;
      const scale = 342 / width; // MOBILE_COLUMN_PX
      const placed = placeLabels(copy!.labels, art);
      const lodgeAt = { text: copy!.lodge.text, ...placePoint(copy!.lodge, art), callout: copy!.lodge.callout };
      const dropped = declutterMobile(placed, width, height, lodgeAt);
      const lodgeSpan = labelSpanPx({ text: lodgeAt.text, x: lodgeAt.x, y: lodgeAt.y, kind: "gate" }, scale, width, height);
      const rowPx = MOBILE_FONT_PX.gate * scale * 1.3;
      const checked: string[] = [];
      for (const l of placed) {
        if (l.kind === "town" || l.desktopOnly || l.fromTablet || l.callout || dropped.has(l)) continue;
        checked.push(l.text);
        const s = labelSpanPx(l, scale, width, height);
        if (copy!.lodge.callout) {
          // The name is in the box: the label's row must miss the box.
          const { x, y } = copy!.lodge.callout;
          const box = { x0: x * scale, y0: y * scale, x1: (x + 10 * TIER_PX.lodge.phone) * scale, y1: (y + 1.9 * TIER_PX.lodge.phone) * scale };
          const half = (TIER_PX[labelTier(l)].phone * scale) / 2;
          const hits = s.x0 < box.x1 && box.x0 < s.x1 && s.y - half < box.y1 && box.y0 < s.y + half;
          expect(hits, `"${l.text}" runs into "${copy!.lodge.text}"'s box`).toBe(false);
          continue;
        }
        const sameRow = Math.abs(s.y - lodgeSpan.y) < (l.kind === "gate" ? rowPx : rowPx * 0.6);
        const overlaps = s.x0 < lodgeSpan.x1 && lodgeSpan.x0 < s.x1;
        expect(sameRow && overlaps, `"${l.text}" collides with "${copy!.lodge.text}"`).toBe(false);
      }
      // A map whose every label is skipped would pass this vacuously.
      expect(checked.length, `${copy!.art}: no label left for the check`).toBeGreaterThan(0);
      if (copy!.art === "tola") expect(checked).toEqual(["NH 353E · To Umred, Nagpur"]);
    }
  });

  it("shows Mahua Tola's named gates, Madnapur and Kolara, words and leader, at every width", () => {
    // Madnapur since 24 Dec 2026, when the client moved the map's "From the
    // gate" row to it (Kolara until then); Kolara, which the rest of the page
    // still names, shows on a phone too. Whatever would hide one below lg or
    // sm — `desktopOnly`, `fromTablet`, or the phone pass dropping it — puts a
    // `hidden` class on its leader's and words' groups; neither may carry one.
    const copy = TOLA_COPY.mapCopy?.["tola-where"];
    if (!copy) throw new Error("no tola-where map copy");
    expect(copy.gettingThere.find((f) => f.label === "From the gate")?.value, "the row names Madnapur").toMatch(/Madnapur Gate/);
    const { container } = render(<PropertyMap chapter={{ ...CHAPTER, id: "tola-map" }} copy={copy} />);
    for (const name of ["Madnapur Gate", "Kolara Gate"]) {
      const g = container.querySelector(`[data-label="${name}"]`);
      expect(g, `"${name}" missing from Tola's map`).not.toBeNull();
      // The label's own groups: one round its leader, one round its words (a
      // shifted mark adds a third, round the mark, which shows at every width).
      const groups = [...g!.children].filter((c) => c.tagName.toLowerCase() === "g");
      const leader = groups.find((c) => c.querySelector("line[data-leader]"));
      const words = groups.find((c) => c.querySelector("text"));
      expect(leader, `"${name}" has no leader`).toBeDefined();
      expect(words, `"${name}" has no words`).toBeDefined();
      for (const grp of [leader!, words!])
        expect(grp.getAttribute("class") ?? "", `"${name}" hidden at some width`).not.toMatch(/hidden/);
    }
  });

  it("leaves a label on a leader line out of the phone pass: never dropped, and never dropping another", () => {
    const onLeader: PlacedLabel = { text: "Leader Gate", x: 0.5, y: 0.5, kind: "gate", gate: "core", callout: { dx: 20, dy: 0 } };
    const plain: PlacedLabel = { text: "Plain Gate", x: 0.501, y: 0.5, kind: "gate" };
    // Declared first and on the same spot, a plain label would drop the other.
    const dropped = declutterMobile([onLeader, plain], W, H, { text: "L", x: 0.05, y: 0.9 });
    expect(dropped.size).toBe(0);
  });

  it("seeds the phone pass with the lodge's box, not its spot, when the lodge has one", () => {
    // A box 10 x 1.9 em of the lodge tier at phone size, its corner at (500, 100).
    const lodgeInBox = { text: "Mahua Tola", x: 0.1, y: 0.9, callout: { x: 500, y: 100 } };
    const intoBox: PlacedLabel = { text: "Box Gate", x: 520 / W, y: (100 + TIER_PX.lodge.phone) / H, kind: "gate" };
    const atSpot: PlacedLabel = { text: "Spot Gate", x: 0.1, y: 0.9, kind: "gate" };
    const dropped = declutterMobile([intoBox, atSpot], W, H, lodgeInBox);
    expect(dropped.has(intoBox)).toBe(true);
    // The spot itself carries no name now, so a label there is not dropped for it.
    expect(dropped.has(atSpot)).toBe(false);
  });
});
