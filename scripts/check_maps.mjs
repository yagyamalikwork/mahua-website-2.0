// The two property maps, checked in a real browser (Dec 2026 rebuild —
// docs/superpowers/specs/2026-12-21-property-maps-accuracy-design.md).
//   npm run build && node scripts/serve_out.mjs --port 3100   (another shell)
//   node scripts/check_maps.mjs --out DIR [--port 3100] [--route vann|tola] [--widths 390,1024]
// (`--help` prints the same. `--out` is required: the rig writes one PNG per
// map per width there, and a default folder is how a run once overwrote other
// evidence.) A flag it does not know, a malformed value, or a `--route` /
// `--widths` that leaves nothing to check stops the run before a browser
// starts, with a non-zero exit: a green run that checked nothing is the worst
// thing a rig can report. The last line names what was checked.
// On both routes at 390 / 640 / 768 / 1024 / 1280 / 1366 / 1440 / 1920 it asserts:
//   1. the map renders, with the lodge's flower — and with its highway line on
//      Vann, and with NO road line at all on Tola, whose one highway is named at
//      the map's edge instead (client ruling, 21 Dec 2026)
//   2. every visible label sits inside the map's own box
//   3. no two visible labels overlap, each label's halo included — except a
//      pair on NAMED_EXCEPTIONS, which must instead keep MIN_INK_GAP_PX of
//      clear space between its glyphs, and is printed on every run
//   4. no removed name is on the map (Tola: Khutwanda and Chouradeo)
//   5. no visible label, its halo included, touches the lodge's flower, its
//      spot ring, its box or its arrow, any highway's exit arrow, a town's
//      dot, or any gate mark but its own — a label's own arrow is held to
//      assertion 6's rule for its own mark (21 Dec
//      2026: "Madnapur" sat directly under the flower and assertion 3, which
//      compared words only, could not see it). A gate's mark is its REAL shape
//      at its real rendered size: a core gate's square, a buffer gate's
//      triangle (24 Dec 2026) — a triangle is tested as a triangle, not as the
//      box around it
//   6. a label's own ink stands clear of its own mark by MIN_OWN_MARK_GAP_PX
//      (the mark grows with the type below lg; the words must grow clear of it)
//   7. every visible gate is drawn as its tier says — core a square, buffer a
//      triangle — and no gate mark renders under MIN_MARK_PX on any side, so the
//      two shapes can be told apart on a phone
// and, since the leader lines of 24 Dec 2026:
//   8. every leader line, as the segment it is, crosses no name but its own
//      (halo included), no other leader, no mark but its own gate's, and
//      neither the lodge's box, its arrow nor a highway's exit arrow
//   9. no two marks touch — gate squares and triangles, the lodge's spot ring,
//      a town's dot, the flower, and the lodge's box with its arrow — each at
//      its real outline, MIN_MARK_GAP_PX apart
//  10. the lodge's box (where a map draws one) lies wholly outside the park:
//      every point sampled along its edges is outside the park path's fill
//  11. every visible zone name, at whatever width it shows, lies inside the
//      core, crosses no zone line, and reads at MIN_ZONE_CONTRAST or better
//      against the pixels behind it, measured on the rendered page with the
//      words hidden
//  12. the section's heading, which overhangs its narrow column into the map's
//      box from lg up, touches no drawn name, leader or mark (overhang printed)
//  13. where a map asks for it: every gate's mark shows at every width, the
//      names on its phone list show below lg, the names on its tablet list
//      (gates and zones) from sm (640 px) up, and every gate and zone name
//      from lg up
//  14. the lodge's name, where the lodge has a box, lies wholly inside it: its
//      ink at least MIN_OWN_MARK_GAP_PX inside the box's border at every width
//      (the box's width is a constant measured in Cinzel, PropertyMap.tsx's
//      LODGE_BOX, and nothing else would notice the name outgrowing it)
// and saves each map section as a PNG for a human to read.
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const USAGE = `usage: node scripts/check_maps.mjs --out DIR [--port N] [--route R] [--widths W,W,...]
  Checks both park maps on a static build served by scripts/serve_out.mjs
  (npm run build && node scripts/serve_out.mjs --port 3100, in another shell).
  --out DIR       required: the folder each map section's PNG is saved to
  --port N        the server's port (default 3100)
  --route R       only the route whose path contains R: vann or tola
                  (Git Bash rewrites a leading "/" into a Windows path)
  --widths W,...  only these window widths, in px: a default shape's height,
                  else 900 px tall (default 390,640,768,1024,1280,1366,1440,1920)
  --help          this text
Exits 0 only if every assertion passed on at least one route and one width.`;
/** Stop before any browser starts: a usage error checks nothing, so it must never read as a pass. */
const usageError = (message) => {
  console.error(`check_maps: ${message}\n\n${USAGE}`);
  process.exit(2);
};
const args = process.argv.slice(2);
if (args.includes("--help")) {
  console.log(USAGE);
  process.exit(0);
}
const VALUE_FLAGS = ["port", "out", "route", "widths"];
const given = {};
for (let i = 0; i < args.length; i++) {
  const name = args[i].startsWith("--") ? args[i].slice(2) : null;
  if (name === null) usageError(`unexpected argument "${args[i]}"`);
  if (!VALUE_FLAGS.includes(name)) usageError(`unknown flag "${args[i]}"`);
  if (name in given) usageError(`--${name} given twice`);
  const value = args[i + 1];
  if (value === undefined || value.startsWith("--")) usageError(`--${name} needs a value`);
  given[name] = value;
  i++;
}
if (given.out === undefined) usageError("--out DIR is required");
const PORT = given.port ?? "3100";
if (!/^\d+$/.test(PORT) || Number(PORT) < 1 || Number(PORT) > 65535) usageError(`--port "${PORT}" is not a port number`);
const BASE = `http://localhost:${PORT}`;
const OUT = given.out;
const ONLY_ROUTE = given.route ?? null;
const ONLY_WIDTHS =
  given.widths === undefined
    ? null
    : given.widths.split(",").map((w) => {
        if (!/^\d+$/.test(w.trim()) || Number(w) <= 0) usageError(`--widths "${given.widths}": "${w}" is not a whole number of px above 0`);
        return Number(w);
      });
// `highway`: does this map draw a highway LINE? `edge`: the words of a label
// that must be on the map at every width, naming a highway where it leaves it.
// `core` / `buffer`: the gates (by their label's words) that must be a square /
// a triangle. `everyMark`: every gate's mark shows at every width. `phone`:
// names that must show below lg. `tablet`: names (gates' and zones') that
// must show from sm up.
// `zones`: zone names that must show from lg up.
const TOLA_CORE = ["Navegaon Gate", "Kolara Gate", "Moharli Gate", "Pangadi Gate", "Zari Gate"];
const ALL_ROUTES = [
  [
    "/mahua-vann",
    "vann-where",
    {
      highway: true,
      core: ["Turia Gate", "Karmajhiri Gate", "Jamtara Gate"],
      buffer: ["Teliya Gate", "Khawasa Gate", "Masurnala Gate", "Rukhad Gate"],
      absent: ["Tikadi Gate", "Koltimara", "Surewani", "Khubala"],
    },
  ],
  [
    "/mahua-tola",
    "tola-where",
    {
      highway: false,
      edge: "NH 353E · To Umred, Nagpur",
      // The nineteen gates of the Mahua team's own map, 24 Dec 2026.
      core: TOLA_CORE,
      buffer: [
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
      ],
      absent: ["Khutwanda", "Chouradeo"],
      everyMark: true,
      phone: ["Madnapur Gate", ...TOLA_CORE],
      // The buffer names, and the two zone names, a tablet has room for, from
      // `sm` up (24 Dec 2026).
      tablet: [
        "Nimdhale Gate",
        "Alizanza Gate",
        "Palasgaon Gate",
        "Shirkada Gate",
        "Samanth Gate",
        "Keslaghat Gate",
        "Peth Zari Gate",
        "Mamla Gate",
        "Junona Gate",
        "Karwa",
        "Kolsa",
      ],
      zones: ["Tadoba", "Kolara", "Moharli", "Karwa", "Kolsa"],
    },
  ],
];
const ROUTES = ALL_ROUTES.filter(([route]) => !ONLY_ROUTE || route.includes(ONLY_ROUTE));
if (!ROUTES.length) usageError(`--route "${ONLY_ROUTE}" matches none of ${ALL_ROUTES.map(([r]) => r).join(", ")}`);
const DEFAULT_SHAPES = [
  [390, 844],
  // Tailwind's `sm`, where a label may first show (`fromTablet`), at its
  // largest type from there up: the binding width for a tablet's names.
  [640, 900],
  [768, 1024],
  [1024, 768],
  [1280, 800],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
];
// `--widths` picks from the defaults, and takes any other width too (at a
// 900 px tall window), to look between the shapes this rig always runs.
const SHAPES = ONLY_WIDTHS
  ? ONLY_WIDTHS.map((w) => DEFAULT_SHAPES.find(([d]) => d === w) ?? [w, 900])
  : DEFAULT_SHAPES;
if (!SHAPES.length) usageError("--widths leaves no width to check");
// What this run covers, for its last line: a run is read by that line.
const SCOPE = `${ROUTES.length} route${ROUTES.length === 1 ? "" : "s"} × ${SHAPES.length} width${SHAPES.length === 1 ? "" : "s"}: ${ROUTES.map(([r]) => r).join(", ")} at ${SHAPES.map(([w]) => w).join(", ")}`;
// Tailwind's `lg`, where the maps switch to their desktop layout and type.
const LG_PX = 1024;
// ...and its `sm`, where a `fromTablet` label begins to show.
const SM_PX = 640;

// Pairs whose FONT boxes collide but whose glyphs stand clear, accepted by
// name. A pair here is a ruling, not a skip: it is re-measured on its real ink
// every run and still fails under MIN_INK_GAP_PX. Assertion 3 stays exactly as
// strict for every other pair, and for a named one at any other width.
//
// Madnapur / Mahua Tola at 1440 and 1920 sat here until 21 Dec 2026, when
// Madnapur's words moved and cleared the lodge's name with no exception; this
// rig reported the entry as not needed and it was deleted rather than left to
// excuse a future collision.
//
// Jamtara / Karmajhiri on Mahua Vann at 1024, 24 Dec 2026: the first run at
// 1024 (added that day, where `lg` begins) found their font boxes meeting, one
// line above the other, with 8.0 px of clear space between the letters. Vann's
// map is approved and was not to change, so the pair is accepted by name here
// rather than moved.
const NAMED_EXCEPTIONS = [
  { route: "/mahua-vann", widths: [1024], pair: ["Karmajhiri Gate", "Jamtara Gate"] },
];
// Clear space between two glyph boxes, on either axis, that a named pair must
// keep. A halo reaches ~1.5 px, so 4 px leaves neither name's halo touching
// the other's letters, with room to spare.
const MIN_INK_GAP_PX = 4;
// A gate mark must render at least this big, on its smaller side, at every
// width checked: below it a square and a triangle read as the same dot (a 24 Dec
// 2026 measurement: 3.4 px on Vann and 4.1 px on Tola at 390 px, before the
// marks were sized in em of their label's type).
const MIN_MARK_PX = 6;
// Clear space between a label's ink and its own mark, either axis.
const MIN_OWN_MARK_GAP_PX = 1;
// Clear space between any two marks (assertion 9).
const MIN_MARK_GAP_PX = 1;
// A zone name's words against what is behind them (WCAG's body-text floor).
const MIN_ZONE_CONTRAST = 4.5;
// A label's halo — PropertyMap.tsx's 3 px cream stroke under its fill — reaches
// ~1.5 px beyond its glyphs; boxes grow by that plus half a pixel.
const HALO_REACH_PX = 2;

// Does an axis-aligned box meet a convex polygon (its corners, in screen px)?
// Separating-axis test: the box's two axes and each of the polygon's edge normals.
const boxMeetsPolygon = (box, poly) => {
  const boxPts = [[box.x0, box.y0], [box.x1, box.y0], [box.x1, box.y1], [box.x0, box.y1]];
  const axes = [[1, 0], [0, 1]];
  for (let i = 0; i < poly.length; i++) {
    const [p, q] = [poly[i], poly[(i + 1) % poly.length]];
    axes.push([-(q[1] - p[1]), q[0] - p[0]]);
  }
  for (const [ax, ay] of axes) {
    const proj = (pts) => pts.map(([x, y]) => x * ax + y * ay);
    const [a, b] = [proj(boxPts), proj(poly)];
    if (Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a)) return false; // a gap on this axis
  }
  return true;
};

// Do two convex shapes — polygons, boxes or line segments (a two-point
// "polygon"), in screen px — come within `margin` px of each other? The same
// separating-axis test, on unit axes so the margin is in pixels.
const within = (a, b, margin = 0) => {
  const axes = [];
  for (const poly of [a, b])
    for (let i = 0; i < poly.length; i++) {
      const [p, q] = [poly[i], poly[(i + 1) % poly.length]];
      const [nx, ny] = [-(q[1] - p[1]), q[0] - p[0]];
      const len = Math.hypot(nx, ny);
      if (len > 1e-9) axes.push([nx / len, ny / len]);
    }
  for (const [ax, ay] of axes) {
    const pa = a.map(([x, y]) => x * ax + y * ay);
    const pb = b.map(([x, y]) => x * ax + y * ay);
    if (Math.max(...pa) + margin <= Math.min(...pb) || Math.max(...pb) + margin <= Math.min(...pa)) return false;
  }
  return true;
};
const boxPoly = (t) => [[t.x0, t.y0], [t.x1, t.y0], [t.x1, t.y1], [t.x0, t.y1]];

// WCAG relative luminance of an sRGB colour, 0–255 channels.
const luminance = ([r, g, b]) => {
  const c = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
};
const contrast = (a, b) => {
  const [hi, lo] = [Math.max(a, b), Math.min(a, b)];
  return (hi + 0.05) / (lo + 0.05);
};

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
let failures = 0;
const fail = (m) => {
  failures++;
  console.log(`  FAIL ${m}`);
};

for (const [route, id, expect] of ROUTES) {
  for (const [w, h] of SHAPES) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto(BASE + route, { waitUntil: "load" });
    await page.locator(`#${id}`).scrollIntoViewIfNeeded();
    await page.waitForTimeout(1800); // the section's own entrance
    const r = await page.evaluate(async (sectionId) => {
      const section = document.getElementById(sectionId);
      const svg = section?.querySelector("svg[role=img]");
      if (!svg) return null;
      await document.fonts.ready;
      const b = svg.getBoundingClientRect();
      const shown = (el) => {
        const q = el.getBoundingClientRect();
        return q.width > 0 || q.height > 0;
      };
      const toScreen = (el, x, y) => {
        const p = new DOMPoint(x, y).matrixTransform(el.getScreenCTM());
        return [p.x, p.y];
      };
      const screenToMap = (x, y) => {
        const p = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM().inverse());
        return [p.x, p.y];
      };
      // A label's INK box in screen px: the glyphs themselves, not the font's
      // ascent-to-descent box getBoundingClientRect() returns. Canvas measureText
      // on the element's own computed font, measured at a large reference size
      // because Chrome rounds TextMetrics to whole pixels, which is ±0.5 of an
      // 11 px label, then scaled back, anchored at the first glyph's real
      // baseline position, and carried to the screen by the element's CTM.
      // Anything this cannot measure faithfully returns null, and the pair then
      // fails as an ordinary collision: a label whose second line is shown, a
      // text-transform or small-caps the canvas would not apply, an unloaded
      // font, or an ink box that does not sit inside the font box. A tspan the
      // page hides (" Gate" below lg) is left out of the measured words; one
      // shown on the same line, with no position of its own, is part of them.
      const ctx = document.createElement("canvas").getContext("2d");
      const REF_PX = 200;
      const hidden = (el) => getComputedStyle(el).display === "none";
      const inkBox = (t, font) => {
        if (!("letterSpacing" in ctx) || !t.getNumberOfChars()) return null;
        const spans = [...t.querySelectorAll("tspan")];
        if (spans.some((s) => !hidden(s) && ["x", "y", "dx", "dy"].some((a) => s.hasAttribute(a)))) return null;
        const words = [...t.childNodes].map((n) => (n.nodeType === 1 && hidden(n) ? "" : n.textContent)).join("");
        const cs = getComputedStyle(t);
        if (cs.textTransform !== "none" || cs.fontVariantCaps !== "normal") return null;
        const k = parseFloat(cs.fontSize) / REF_PX;
        ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${REF_PX}px ${cs.fontFamily}`;
        if (!document.fonts.check(ctx.font, words)) return null;
        ctx.letterSpacing = `${cs.letterSpacing === "normal" ? 0 : parseFloat(cs.letterSpacing) / k}px`;
        const m = ctx.measureText(words);
        const o = t.getStartPositionOfChar(0); // the baseline, after text-anchor
        const [lx0, ly0, lx1, ly1] = [
          o.x - m.actualBoundingBoxLeft * k,
          o.y - m.actualBoundingBoxAscent * k,
          o.x + m.actualBoundingBoxRight * k,
          o.y + m.actualBoundingBoxDescent * k,
        ];
        const pts = [
          [lx0, ly0],
          [lx1, ly0],
          [lx0, ly1],
          [lx1, ly1],
        ].map(([x, y]) => toScreen(t, x, y));
        const ink = {
          x0: Math.min(...pts.map((p) => p[0])),
          y0: Math.min(...pts.map((p) => p[1])),
          x1: Math.max(...pts.map((p) => p[0])),
          y1: Math.max(...pts.map((p) => p[1])),
        };
        const SLACK = 2; // a serif may overhang its advance by a fraction of a px
        const inside =
          ink.x0 >= font.left - SLACK &&
          ink.x1 <= font.right + SLACK &&
          ink.y0 >= font.top - SLACK &&
          ink.y1 <= font.bottom + SLACK;
        return inside ? ink : null;
      };
      // Which label an element belongs to: its label group's `data-label`
      // (a label on a leader line, a zone's name), else the words drawn beside
      // it in its own <g>, as every other label is built.
      const labelOf = (el) =>
        el.closest("[data-label]")?.getAttribute("data-label") ??
        el.closest("g")?.querySelector(":scope > text")?.textContent ??
        "";
      const boxPoly = (t) => [[t.x0, t.y0], [t.x1, t.y0], [t.x1, t.y1], [t.x0, t.y1]];
      const circlePoly = (cx, cy, r) =>
        Array.from({ length: 16 }, (_, i) => [cx + r * Math.cos((i * Math.PI) / 8), cy + r * Math.sin((i * Math.PI) / 8)]);
      // The marks: every gate's square (<rect>) or triangle (<polygon>), each in
      // its gate's own nested <svg data-gate>; a town's dot; the lodge's flower
      // where it stands on the map; and, where the lodge has a box, the box and
      // the ring on its spot. Each is kept as its real outline in screen px (a
      // polygon's corners carried through its CTM), not as the box around it.
      const marks = [];
      for (const el of svg.querySelectorAll("svg[data-gate] > :is(rect, polygon)")) {
        if (!shown(el)) continue;
        const poly =
          el.tagName === "polygon"
            ? [...el.points].map((p) => toScreen(el, p.x, p.y))
            : (() => {
                const q = el.getBoundingClientRect();
                return boxPoly({ x0: q.left, y0: q.top, x1: q.right, y1: q.bottom });
              })();
        marks.push({
          el,
          kind: el.tagName === "polygon" ? "gate triangle" : "gate square",
          owner: labelOf(el),
          tier: el.closest("svg[data-gate]")?.getAttribute("data-gate") ?? null,
          poly,
        });
      }
      for (const el of svg.querySelectorAll('image[href*="emblem"]')) {
        if (!shown(el) || el.closest("[data-lodge-box]")) continue;
        const q = el.getBoundingClientRect();
        marks.push({ el, kind: "flower", owner: labelOf(el), poly: boxPoly({ x0: q.left, y0: q.top, x1: q.right, y1: q.bottom }) });
      }
      for (const el of svg.querySelectorAll("circle[data-town]")) {
        if (!shown(el)) continue;
        const q = el.getBoundingClientRect();
        marks.push({ el, kind: "town dot", owner: labelOf(el), poly: circlePoly((q.left + q.right) / 2, (q.top + q.bottom) / 2, q.width / 2) });
      }
      const ring = svg.querySelector("[data-lodge-spot] > circle");
      if (ring && shown(ring)) {
        const q = ring.getBoundingClientRect();
        const stroke = parseFloat(getComputedStyle(ring).strokeWidth) || 0;
        marks.push({ el: ring, kind: "lodge ring", owner: "the lodge", poly: circlePoly((q.left + q.right) / 2, (q.top + q.bottom) / 2, q.width / 2 + stroke / 2) });
      }
      const boxRect = svg.querySelector("[data-lodge-box] > rect");
      let lodgeBox = null;
      if (boxRect && shown(boxRect)) {
        const bb = boxRect.getBBox();
        const poly = [
          [bb.x, bb.y],
          [bb.x + bb.width, bb.y],
          [bb.x + bb.width, bb.y + bb.height],
          [bb.x, bb.y + bb.height],
        ].map(([x, y]) => toScreen(boxRect, x, y));
        marks.push({ el: boxRect, kind: "lodge box", owner: "the lodge", poly });
        // Its edges sampled in the map's own units, for assertion 10.
        const samples = [];
        for (let i = 0; i <= 40; i++) {
          const f = i / 40;
          for (const [x, y] of [
            [bb.x + f * bb.width, bb.y],
            [bb.x + f * bb.width, bb.y + bb.height],
            [bb.x, bb.y + f * bb.height],
            [bb.x + bb.width, bb.y + f * bb.height],
          ])
            samples.push(screenToMap(...toScreen(boxRect, x, y)));
        }
        const park = svg.querySelector('path[data-region="park"]');
        const inPark = samples.filter(([x, y]) => park?.isPointInFill(new DOMPoint(x, y)));
        lodgeBox = {
          samples: samples.length,
          inPark: inPark.length,
          first: inPark[0] ?? null,
          // Its border, for assertion 14: a non-scaling stroke, so screen px,
          // centred on the edge.
          strokePx: parseFloat(getComputedStyle(boxRect).strokeWidth) || 0,
        };
      }
      // Line segments, in screen px: each leader, the lodge's arrow and a
      // highway's exit arrow (its shaft and the two strokes of its head).
      const segOf = (el) => {
        if (el.tagName === "line")
          return [
            toScreen(el, el.x1.baseVal.value, el.y1.baseVal.value),
            toScreen(el, el.x2.baseVal.value, el.y2.baseVal.value),
          ];
        const pts = [...el.points].map((p) => toScreen(el, p.x, p.y));
        return pts.slice(1).map((p, i) => [pts[i], p]);
      };
      const leaders = [...svg.querySelectorAll("line[data-leader]")]
        .filter(shown)
        .map((el) => ({ owner: labelOf(el), seg: segOf(el) }));
      const arrows = [];
      // `owner` as a visible name's `label` reads, so a name can tell its own
      // arrow (assertion 5). An exit arrow's own <g> holds no words: its label
      // is the group around it.
      for (const el of svg.querySelectorAll("[data-lodge-arrow] line"))
        if (shown(el)) arrows.push({ kind: "the lodge's arrow", owner: "the lodge", seg: segOf(el) });
      for (const el of svg.querySelectorAll("[data-exit-arrow] :is(line, polyline)"))
        if (shown(el)) {
          const s = segOf(el);
          const owner = labelOf(el.closest("[data-exit-arrow]").parentElement);
          for (const seg of el.tagName === "line" ? [s] : s) arrows.push({ kind: `the exit arrow of "${owner}"`, owner, seg });
        }
      const markIndex = new Map(marks.map((m, i) => [m.el, i]));
      const ownMark = (t) => {
        const box = t.closest("[data-lodge-box]");
        if (box) return markIndex.get(box.querySelector(":scope > rect")) ?? -1;
        const group = t.closest("[data-label]") ?? t.parentElement;
        const el = group?.querySelector(':scope > svg[data-gate] > :is(rect, polygon), :scope > g > svg[data-gate] > :is(rect, polygon), :scope > image[href*="emblem"], :scope > circle[data-town]');
        return el && markIndex.has(el) ? markIndex.get(el) : -1;
      };
      const visible = [...svg.querySelectorAll("text")]
        .map((t) => ({ el: t, text: t.textContent ?? "", box: t.getBoundingClientRect() }))
        .filter((t) => t.box.width > 0 && t.box.height > 0)
        .map((t) => ({
          text: t.text,
          label: t.el.closest("[data-lodge-box]") ? "the lodge" : labelOf(t.el),
          zone: Boolean(t.el.closest("[data-zone]")),
          inBox: Boolean(t.el.closest("[data-lodge-box]")),
          fill: getComputedStyle(t.el).fill,
          px: parseFloat(getComputedStyle(t.el).fontSize) * (b.width / svg.viewBox.baseVal.width),
          x0: t.box.left,
          y0: t.box.top,
          x1: t.box.right,
          y1: t.box.bottom,
          ink: inkBox(t.el, t.box),
          own: ownMark(t.el),
        }));
      // Assertion 11: each zone name's ink box against the core's fill and the
      // zone lines, in the map's own units.
      const core = svg.querySelector('path[data-region="core"]');
      const zoneLines = svg.querySelector('path[data-lines="zones"]');
      const zoneLinePts = [];
      if (zoneLines) {
        const len = zoneLines.getTotalLength();
        for (let s = 0; s <= len; s += 0.4) {
          const p = zoneLines.getPointAtLength(s);
          zoneLinePts.push(toScreen(zoneLines, p.x, p.y));
        }
      }
      const zoneLineHalfPx = zoneLines ? parseFloat(getComputedStyle(zoneLines).strokeWidth) / 2 : 0;
      for (const t of visible.filter((v) => v.zone)) {
        const k = t.ink ?? t;
        const pts = [];
        for (let i = 0; i <= 20; i++) {
          const f = i / 20;
          pts.push([k.x0 + f * (k.x1 - k.x0), k.y0], [k.x0 + f * (k.x1 - k.x0), k.y1]);
          pts.push([k.x0, k.y0 + f * (k.y1 - k.y0)], [k.x1, k.y0 + f * (k.y1 - k.y0)]);
        }
        t.outsideCore = core ? pts.filter(([x, y]) => !core.isPointInFill(new DOMPoint(...screenToMap(x, y)))).length : pts.length;
        const g = zoneLineHalfPx + 1;
        t.zoneLineHits = zoneLinePts.filter(([x, y]) => x > k.x0 - g && x < k.x1 + g && y > k.y0 - g && y < k.y1 + g).length;
      }
      // Assertion 12: the heading's line boxes, where it renders.
      const heading = section.querySelector("h2");
      let headingRects = [];
      if (heading) {
        const range = document.createRange();
        range.selectNodeContents(heading);
        headingRects = [...range.getClientRects()]
          .filter((q) => q.width > 0 && q.height > 0)
          .map((q) => ({ x0: q.left, y0: q.top, x1: q.right, y1: q.bottom }));
      }
      return {
        box: { x0: b.left, y0: b.top, x1: b.right, y1: b.bottom },
        unitPx: b.width / svg.viewBox.baseVal.width,
        visible: visible.map((v) => ({ ...v, el: undefined })), // an element cannot leave the page
        marks: marks.map((m) => ({ ...m, el: undefined })),
        leaders,
        arrows,
        lodgeBox,
        headingRects,
        all: [...svg.querySelectorAll("text")].map((t) => t.textContent ?? ""),
        highway: Boolean(svg.querySelector('path[data-road="highway"]')?.getAttribute("d")),
        anyRoad: [...svg.querySelectorAll("path[data-road]")].some((p) => (p.getAttribute("d") ?? "").trim() !== ""),
        emblem: Boolean(svg.querySelector('image[href*="emblem"]')),
      };
    }, id);

    console.log(`${route} @ ${w}x${h}: ${r ? r.visible.length : 0} visible labels`);
    if (!r) {
      fail(`${route} @ ${w}: no map svg`);
      await page.close();
      continue;
    }
    const at = `${route} @ ${w}`;
    if (expect.highway && !r.highway) fail(`${at}: no highway`);
    if (!expect.highway && r.anyRoad) fail(`${at}: draws a road line — this map names its highway at the edge, with no line`);
    if (expect.edge && !r.visible.some((t) => t.text === expect.edge)) fail(`${at}: the edge label "${expect.edge}" is not visible`);
    if (!r.emblem) fail(`${at}: no lodge emblem`);
    for (const t of r.visible) {
      if (t.x0 < r.box.x0 - 1 || t.x1 > r.box.x1 + 1 || t.y0 < r.box.y0 - 1 || t.y1 > r.box.y1 + 1) fail(`${at}: "${t.text}" runs off the map`);
    }
    // Every label paints a halo — PropertyMap.tsx's 3 px cream stroke under its
    // fill — which reaches ~1.5 px beyond its glyphs and erases whatever lies
    // beneath, another label's letters included. getBoundingClientRect() measures
    // the fill only, so two labels 0–2 px apart used to pass while one's halo ate
    // the other's first letter (Teliya Gate / Totladoh Reservoir at 390, found by
    // review, Dec 2026). Each box therefore grows by the halo's reach plus half a
    // pixel, and grown boxes must not touch at all.
    const grow = (t) => ({
      x0: t.x0 - HALO_REACH_PX,
      y0: t.y0 - HALO_REACH_PX,
      x1: t.x1 + HALO_REACH_PX,
      y1: t.y1 + HALO_REACH_PX,
    });
    const exceptionsHere = NAMED_EXCEPTIONS.filter((e) => e.route === route && e.widths.includes(w));
    const named = (p, q) => exceptionsHere.find((e) => e.pair.includes(p) && e.pair.includes(q) && p !== q);
    // Clear space between two boxes on whichever axis separates them; ≤ 0 means the ink overlaps.
    const gapBetween = (p, q) => Math.max(q.x0 - p.x1, p.x0 - q.x1, q.y0 - p.y1, p.y0 - q.y1);
    const exercised = new Set();
    for (let i = 0; i < r.visible.length; i++)
      for (let j = i + 1; j < r.visible.length; j++) {
        const [p, q] = [r.visible[i], r.visible[j]];
        const a = grow(p);
        const b = grow(q);
        if (!(a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1)) continue;
        const exception = named(p.text, q.text);
        if (!exception) {
          fail(`${at}: "${p.text}" overlaps "${q.text}" (halo included)`);
          continue;
        }
        exercised.add(exception);
        if (!p.ink || !q.ink) {
          fail(`${at}: "${p.text}" overlaps "${q.text}" — named exception, but its ink could not be measured`);
          continue;
        }
        const gap = gapBetween(p.ink, q.ink);
        if (gap < MIN_INK_GAP_PX)
          fail(`${at}: "${p.text}" overlaps "${q.text}" — named exception, but ink gap ${gap.toFixed(1)} px is under ${MIN_INK_GAP_PX} px`);
        else console.log(`  ACCEPTED (named exception): ${p.text} / ${q.text} at ${w}, ink gap ${gap.toFixed(1)} px`);
      }
    // A stale exception should be seen too, so it can be deleted rather than linger.
    for (const e of exceptionsHere) if (!exercised.has(e)) console.log(`  note: named exception ${e.pair.join(" / ")} at ${w} was not needed this run`);
    // 4. Removed names, in any case: copy that set one in capitals is still that name.
    for (const name of expect.absent)
      if (r.all.some((t) => t.toLowerCase().includes(name.toLowerCase()))) fail(`${at}: "${name}" is still on the map`);
    // 5. Words against marks. The same halo-grown box as assertion 3, against
    // each mark exactly as drawn; a label may sit beside its own mark only (the
    // lodge's name inside its own box). No named exceptions here, and no
    // tolerance beyond the halo's own reach.
    const describe = (m) => (m.kind === "flower" ? "the lodge's flower" : m.owner === "the lodge" ? `the ${m.kind}` : `the ${m.kind} of "${m.owner}"`);
    for (const t of r.visible) {
      const a = grow(t);
      r.marks.forEach((m, i) => {
        if (i === t.own) return;
        if (boxMeetsPolygon(a, m.poly)) fail(`${at}: "${t.text}" (halo included) touches ${describe(m)}`);
      });
      // ...and against every arrow, each stroke as the segment it is: the
      // lodge's, and every highway's exit arrow. A name across an arrow reads as
      // the arrow pointing at it (24 Dec 2026: until then only the leaders were
      // tested against the arrows). A name's OWN arrow — an exit's, whose words
      // hang off its tail, and the lodge's, whose name sits in the box it leaves
      // — is its mark, held to assertion 6's rule for a label and its own mark:
      // the words' ink, grown by MIN_OWN_MARK_GAP_PX. The font box would not do
      // there: NH 353E's at 390 px reaches its own arrow's tail with the font's
      // ascent, above the capitals' ink.
      for (const ar of r.arrows) {
        if (ar.owner !== t.label) {
          if (within(boxPoly(a), ar.seg)) fail(`${at}: "${t.text}" (halo included) touches ${ar.kind}`);
          continue;
        }
        const box = t.ink ?? t;
        const g = MIN_OWN_MARK_GAP_PX;
        if (within(boxPoly({ x0: box.x0 - g, y0: box.y0 - g, x1: box.x1 + g, y1: box.y1 + g }), ar.seg))
          fail(`${at}: "${t.text}" ${t.ink ? "(its ink)" : "(its font box: ink not measurable)"} is within ${g} px of ${ar.kind}, its own`);
      }
      // 6. A label stands clear of its OWN mark too: its ink, grown by the gap.
      // (The lodge's name sits inside its box by design.)
      const own = r.marks[t.own];
      if (own && !t.inBox) {
        const box = t.ink ?? { x0: t.x0, y0: t.y0, x1: t.x1, y1: t.y1 };
        const g = MIN_OWN_MARK_GAP_PX;
        if (boxMeetsPolygon({ x0: box.x0 - g, y0: box.y0 - g, x1: box.x1 + g, y1: box.y1 + g }, own.poly))
          fail(`${at}: "${t.text}" ${t.ink ? "(its ink)" : "(its font box: ink not measurable)"} is within ${g} px of its own ${own.kind}`);
      }
    }
    // 7. Every visible gate is drawn as its tier says, and big enough to read.
    const gateMarks = r.marks.filter((m) => m.kind.startsWith("gate"));
    const sizes = new Set();
    for (const m of gateMarks) {
      const xs = m.poly.map((p) => p[0]);
      const ys = m.poly.map((p) => p[1]);
      const [mw, mh] = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
      const want = expect.core.includes(m.owner) ? "core" : expect.buffer.includes(m.owner) ? "buffer" : null;
      if (!want) fail(`${at}: the gate "${m.owner}" has no expected tier in this rig`);
      else if ((want === "core") !== (m.kind === "gate square") || m.tier !== want)
        fail(`${at}: "${m.owner}" should be a ${want === "core" ? "square" : "triangle"} (${want}) but is a ${m.kind} (data-gate=${m.tier})`);
      if (Math.min(mw, mh) < MIN_MARK_PX) fail(`${at}: the mark of "${m.owner}" renders ${mw.toFixed(1)} x ${mh.toFixed(1)} px, under ${MIN_MARK_PX} px`);
      sizes.add(`${m.kind === "gate square" ? "square" : "triangle"} ${mw.toFixed(1)}x${mh.toFixed(1)}`);
    }
    // 8. Leader lines, each as the segment it is.
    for (const [i, l] of r.leaders.entries()) {
      for (const t of r.visible)
        if (t.label !== l.owner && within(l.seg, boxPoly(grow(t)))) fail(`${at}: the leader of "${l.owner}" crosses "${t.text}" (halo included)`);
      for (const k of r.leaders.slice(i + 1)) if (within(l.seg, k.seg)) fail(`${at}: the leaders of "${l.owner}" and "${k.owner}" cross`);
      for (const m of r.marks) if (m.owner !== l.owner && within(l.seg, m.poly)) fail(`${at}: the leader of "${l.owner}" crosses ${describe(m)}`);
      for (const a of r.arrows) if (within(l.seg, a.seg)) fail(`${at}: the leader of "${l.owner}" crosses ${a.kind}`);
    }
    // 9. No two marks touch, each at its real outline. The lodge's arrow
    // starts under its box and ends on its ring by design: one mark, three parts.
    const markish = [...r.marks.map((m) => ({ name: describe(m), lodge: m.owner === "the lodge", poly: m.poly })), ...r.arrows.map((a) => ({ name: a.kind, lodge: a.kind === "the lodge's arrow", arrow: true, poly: a.seg }))];
    for (let i = 0; i < markish.length; i++)
      for (let j = i + 1; j < markish.length; j++) {
        const [p, q] = [markish[i], markish[j]];
        if (p.lodge && q.lodge) continue;
        if (p.arrow && q.arrow && p.name === q.name) continue; // one arrow's own strokes
        if (within(p.poly, q.poly, MIN_MARK_GAP_PX)) fail(`${at}: ${p.name} and ${q.name} are within ${MIN_MARK_GAP_PX} px`);
      }
    // 10. The lodge's box lies wholly outside the park.
    if (r.lodgeBox) {
      if (r.lodgeBox.inPark)
        fail(`${at}: ${r.lodgeBox.inPark} of ${r.lodgeBox.samples} points on the lodge box's edge are inside the park (first at ${r.lodgeBox.first.map((v) => v.toFixed(1)).join(", ")})`);
      const bx = r.marks.find((m) => m.kind === "lodge box");
      const [xs, ys] = [bx.poly.map((p) => p[0]), bx.poly.map((p) => p[1])];
      if (Math.min(...xs) < r.box.x0 - 1 || Math.max(...xs) > r.box.x1 + 1 || Math.min(...ys) < r.box.y0 - 1 || Math.max(...ys) > r.box.y1 + 1)
        fail(`${at}: the lodge's box runs off the map`);
      // 14. The lodge's name inside its own box: its ink, not its font box (whose
      // ascent and advance are not the letters), at least MIN_OWN_MARK_GAP_PX
      // inside the inner edge of the border.
      const half = r.lodgeBox.strokePx / 2;
      const inner = { x0: Math.min(...xs) + half, y0: Math.min(...ys) + half, x1: Math.max(...xs) - half, y1: Math.max(...ys) - half };
      const names = r.visible.filter((t) => t.inBox);
      if (!names.length) fail(`${at}: the lodge's box holds no visible name`);
      for (const t of names) {
        if (!t.ink) {
          fail(`${at}: "${t.text}" in the lodge's box — its ink could not be measured`);
          continue;
        }
        const room = Math.min(t.ink.x0 - inner.x0, inner.x1 - t.ink.x1, t.ink.y0 - inner.y0, inner.y1 - t.ink.y1);
        console.log(`  lodge box: "${t.text}" stands ${room.toFixed(1)} px inside its border at the nearest`);
        if (room < MIN_OWN_MARK_GAP_PX)
          fail(`${at}: "${t.text}" reaches within ${room.toFixed(1)} px of the lodge box's border (or past it), under ${MIN_OWN_MARK_GAP_PX} px`);
      }
    }
    // 11. Zone names: inside the core, across no zone line (contrast below).
    for (const t of r.visible.filter((v) => v.zone)) {
      if (!t.ink) fail(`${at}: the zone name "${t.text}" — its ink could not be measured`);
      if (t.outsideCore) fail(`${at}: the zone name "${t.text}" reaches outside the core (${t.outsideCore} edge points)`);
      if (t.zoneLineHits) fail(`${at}: the zone name "${t.text}" meets a zone line (${t.zoneLineHits} points of it)`);
    }
    // 12. The heading against everything drawn on the map.
    const overhang = Math.max(0, ...r.headingRects.filter((q) => q.y1 > r.box.y0 && q.y0 < r.box.y1).map((q) => q.x1 - r.box.x0));
    for (const q of r.headingRects) {
      const hp = boxPoly(q);
      for (const t of r.visible) if (within(hp, boxPoly(grow(t)))) fail(`${at}: the heading touches "${t.text}"`);
      for (const l of r.leaders) if (within(hp, l.seg)) fail(`${at}: the heading touches the leader of "${l.owner}"`);
      for (const m of r.marks) if (within(hp, m.poly)) fail(`${at}: the heading touches ${describe(m)}`);
    }
    console.log(`  heading overhang into the map: ${overhang.toFixed(1)} px (${(overhang / r.unitPx).toFixed(1)} units)`);
    // 13. What must show where.
    if (expect.everyMark) {
      const marked = new Set(gateMarks.map((m) => m.owner));
      for (const g of [...expect.core, ...expect.buffer]) if (!marked.has(g)) fail(`${at}: the gate "${g}" has no visible mark`);
    }
    const names = new Set(r.visible.map((t) => t.label));
    if (expect.phone && w < LG_PX) for (const n of expect.phone) if (!names.has(n)) fail(`${at}: "${n}" must show below lg and does not`);
    if (expect.tablet && w >= SM_PX) for (const n of expect.tablet) if (!names.has(n)) fail(`${at}: "${n}" must show from sm up and does not`);
    if (expect.everyMark && w >= LG_PX)
      for (const n of [...expect.core, ...expect.buffer, ...(expect.zones ?? [])]) if (!names.has(n)) fail(`${at}: "${n}" must show from lg up and does not`);
    console.log(`  gate marks (px): ${[...sizes].join(" | ")}`);
    console.log(`  visible: ${r.visible.map((t) => `${t.text} [${t.px.toFixed(1)}px]`).join(" / ")}`);

    // For the pictures and the contrast, after every assertion above: an element
    // screenshot of a section taller than the viewport paints the fixed header
    // and booking bar wherever the viewport happens to sit — across the middle
    // of Tola's map at 390 px — which is not what a visitor sees at any one
    // scroll position.
    await page.evaluate(() => {
      for (const el of document.querySelectorAll("body *")) if (getComputedStyle(el).position === "fixed") el.style.visibility = "hidden";
    });
    // 11, continued: each zone name's words against the darkest pixel behind
    // them, read off the page with the words hidden.
    const zoneTexts = page.locator(`#${id} [data-zone] text`);
    for (let i = 0; i < (await zoneTexts.count()); i++) {
      const t = zoneTexts.nth(i);
      if (!(await t.isVisible())) continue;
      await t.scrollIntoViewIfNeeded();
      const m = await t.evaluate((el) => {
        const q = el.getBoundingClientRect();
        const [r, g, b] = getComputedStyle(el).fill.match(/\d+(\.\d+)?/g).map(Number);
        return { x: q.left, y: q.top, width: q.width, height: q.height, fill: [r, g, b], text: el.textContent };
      });
      await t.evaluate((el) => (el.style.visibility = "hidden"));
      const png = await page.screenshot({ clip: { x: m.x, y: m.y, width: m.width, height: m.height } });
      await t.evaluate((el) => (el.style.visibility = ""));
      const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      let darkest = 1;
      for (let p = 0; p < info.width * info.height; p++) darkest = Math.min(darkest, luminance([data[3 * p], data[3 * p + 1], data[3 * p + 2]]));
      const ratio = contrast(luminance(m.fill), darkest);
      console.log(`  zone "${m.text}": ${ratio.toFixed(2)}:1 against the darkest pixel behind it`);
      if (ratio < MIN_ZONE_CONTRAST) fail(`${at}: the zone name "${m.text}" reads ${ratio.toFixed(2)}:1, under ${MIN_ZONE_CONTRAST}:1`);
    }
    await page.locator(`#${id}`).screenshot({ path: path.join(OUT, `${id}-${w}.png`) });
    await page.close();
  }
}

await browser.close();
console.log(failures ? `\n${failures} FAILURE(S) (${SCOPE})` : `\nALL PASS (${SCOPE})`);
process.exit(failures ? 1 : 0);
