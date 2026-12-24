// The two park maps, redrawn in the cream palette from the OFFICIAL maps the
// client supplied, pinned to real latitude/longitude.
//   node scripts/build_map.mjs [--preview DIR]
// writes lib/vann-map-art.ts and lib/tola-map-art.ts and nothing else. With
// --preview it also saves, into DIR, the pictures a human reads to check a
// tracing: each map's warped source with its regions, anchors and measured
// points over it (preview-*.png), a drawn map's flattened fills (cleaned-*.png),
// and Tola's zone lines and the parts they cut the core into (zones-*.png,
// zones-parts-*.png). `--help` prints the same.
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
import { distanceKm, frameFor, KM_PER_DEGREE, project, unitsPerKm, unproject } from "../lib/map-projection.mjs";
import { cleanSource } from "./lib/clean.mjs";
import {
  clipLines,
  extendToEdge,
  fillPolygons,
  linesToPath,
  paintLine,
  partitionZones,
  pathToPolylines,
  simplifyLine,
  skeletonLines,
  smoothLine,
  thin,
} from "./lib/zones.mjs";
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
} from "./lib/georef.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const USAGE = `usage: node scripts/build_map.mjs [--preview DIR]
  Traces both park maps and writes lib/vann-map-art.ts and lib/tola-map-art.ts.
  --preview DIR  also save the tracing's check pictures (preview-*, cleaned-*,
                 zones-*, zones-parts-*.png) into DIR
  --help         this text`;
const args = process.argv.slice(2);
if (args.includes("--help")) {
  console.log(USAGE);
  process.exit(0);
}
if (args.length && !(args.length === 2 && args[0] === "--preview" && !args[1].startsWith("--"))) {
  console.error(`build_map: unexpected arguments "${args.join(" ")}"\n\n${USAGE}`);
  process.exit(2);
}
/** Where the check pictures go, or null: a plain run writes the two art modules and nothing else. */
const PREVIEW_DIR = args.length ? path.resolve(args[1]) : null;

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
const CHIMUR = { lat: 20.49423, lon: 79.37382 };
const UMRED = { lat: 20.84734, lon: 79.32476 };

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

/** A point `km` due north of `p` — room a frame must hold for words, not a place. */
const northOf = (p, km) => ({ lat: p.lat + km / KM_PER_DEGREE, lon: p.lon });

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
    // Reservoir ≈ (98, 152, 190); the river is darker and thin. Sampled on the
    // rectified raster (21 Dec 2026): river core pixels run (45-58, 73-93, 94-140)
    // — e.g. (50,78,114), (47,86,124), (51,73,115) — so the old `b >= 120` floor
    // dropped most of its run through the reserve; 95 keeps it, while grey (b-r ~ 1),
    // black lines (7,34,49) and the green park all still fail `b - r >= 45`. The river
    // is also only ~3-4 px wide, which a symmetric dilate-2/erode-2 close erased
    // (turdSize was not the filter: 60/150/300 trace identically); `erode: 1` keeps it.
    water: { test: ([r, g, b]) => b - r >= 45 && b >= 95, dilate: 2, erode: 1, turdSize: 300 },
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
  /**
   * Points read off the board: the eight gate icons, and where each label is anchored.
   *
   * Two gates are NUDGED off their icon centroids, for legibility, not accuracy
   * (21 Dec 2026, scripts/check_maps.mjs): Jamtara's and Karmajhiri's words both
   * run left, as the board itself sets them, and overlap by ~29 map units side
   * to side — so their rows must clear one desktop label height (15 units) plus
   * the rig's 4 px halo clearance. At the centroids they sat 10 units apart.
   * Jamtara (icon 441.7, 359.9) moves 6 px north and Karmajhiri (icon 582.5,
   * 384.0) 7 px south: ~0.37 km and ~0.43 km, inside the fit's own worst
   * residual (Turia, 0.69 km). Their marks move with them, to just past the edge
   * of their printed icons (~7 × 9 px).
   *
   * Khawasa Gate is nudged off its icon too (24 Dec 2026), for the Mahua team and
   * not for a label. The board draws the gate's icon ON NH 44, and the team: "this
   * Khawasa at the moment is where the town is, it needs to come a bit inset ...
   * it's on the highway just a bit more inset" (the client: "slightly more inset
   * and away from the highway line"). Its FIT ANCHOR (the "Khawasa" entry in
   * `anchors`, [789.2, 600.7]) does not move, so the fit and every region are
   * unchanged; only this display point does. It moves INTO the park, along the
   * shortest way off NH 44's centre-line: 7.4 map units (0.76 km) west-north-west,
   * to [777.5, 595.4] from the icon's [789.2, 600.7].
   *
   * 7.4 is SOLVED, not picked, measured in a browser at each width: the smallest
   * nudge at which the gate's triangle (9 units a side at `lg`, em-sized below it — see
   * PropertyMap.tsx's `GateMark`) clears the highway's 5 px stroke by 2 px at
   * every width from `lg` (1024 px) up. Needed per width: 1920 px 0.57 km,
   * 1440 px 0.61, 1024 px 0.76 — and, to clear at the narrower ones too, 768 px
   * 0.92, 640 px 1.19, 390 px 1.98, 320 px 2.26: past the 1.5 km the client's
   * "slightly" can bear, so below `lg` the mark still touches the line (the
   * highway is a 5 px non-scaling stroke, much fatter than the map on a phone).
   * 0.76 km is a little over the fit's own worst residual (Turia, 0.69 km);
   * Jamtara and Karmajhiri were nudged less (0.37 and 0.43 km).
   */
  measure: {
    "Jamtara Gate": [441.7, 353.9],
    "Karmajhiri Gate": [582.5, 391.0],
    "Rukhad Gate": [964.0, 298.4],
    "Masurnala Gate": [929.3, 386.9],
    "Turia Gate": [618.1, 544.3],
    "Teliya Gate": [665.1, 616.7],
    "Khawasa Gate": [777.5, 595.4],
    // Label anchors, not features — tuned in a browser (21 Dec 2026,
    // scripts/check_maps.mjs). "Pench River" and "NH 44" sit just clear of the
    // line they name instead of starting on it. At 390 px wide the type is ~2.2×
    // its desktop size in map units, and the south-west corner is crowded: the
    // reservoir's name sits at the reservoir's NORTH end, between Karmajhiri's
    // row and Turia's, because at its south end it shared Teliya Gate's, "To
    // Nagpur"'s and the scale's rows — and far enough west that it
    // ends well short of "NH 44", which shares its row. "To Nagpur" and
    // "Pench, Maharashtra side" stack right of NH 44, clear of the road's stroke.
    // Keep "Pench, Maharashtra side" where it is or higher: the frame's lowest
    // point is frameBox's bottom-left corner, ~5 map units below it, and a lower
    // anchor would grow the map.
    "Pench River": [580, 236],
    "Totladoh Reservoir": [271, 459],
    "NH 44": [875, 501],
    "To Seoni · Jabalpur": [975, 90],
    "To Nagpur": [791, 663],
    "Pench, Maharashtra side": [725, 722],
  },
};

/**
 * Mahua Tola's anchors: the eight gates' ICONS on the team's map, each fitted to
 * that gate's official pin. A drawing, so a least-squares affine fit and no
 * homography.
 *
 * Reference point: the centre of each icon's BOUNDING BOX — outer edges of its
 * two towers, tower tips to the foot of its base — measured on 5–7× zooms with
 * a 10 px grid (24 Dec 2026). Every gate icon on the drawing is the same
 * picture at the same size (~47 × 44 px), so the box centre is the same point
 * on each; it can be read to ±1 px even where the icon sits on a boundary line
 * of its own colour (Kolara's, Moharli's, Pangadi's and Zari's orange icons
 * merge with the orange core line, so an ink centroid would be dragged along
 * the line) or overlaps a neighbour (Pangadi over Pangadi Aswal Chuha, the
 * Agarzari pair); and any fixed offset between it and the real gate is a pure
 * translation, which the fit absorbs. The orange icons are core gates, the
 * dark green ones buffer gates.
 *
 * The official Navegaon pin pairs with the drawing's GREEN "Navegaon & Ramdegi
 * Buffer Gate" icon at the park's north tip, not its orange "NAVEGAON GATE
 * (Core)" icon on the core's north edge (24 Dec 2026): the pin is ~6 km north
 * of the orange icon, and fitted on the other seven gates alone it lands within
 * 0.8 km of the green one. Paired that way every gate fits within 0.93 km; paired
 * with the orange icon, Navegaon alone was 3.92 km off (see `maxResidualKm`).
 *
 * Declared outside `TOLA` so `TOLA.measure` can READ these eight pixels rather
 * than repeat them (`tolaAnchorPx`): a gate the fit is built on and the mark
 * drawn for it are then one number, and re-measuring an anchor moves both.
 */
const TOLA_ANCHORS = [
  // Green "Navegaon & Ramdegi Buffer Gate" icon on the outer boundary, box
  // [322, 202, 371, 245]: tower tips at y 202, the base's flared foot from x 322
  // to 371 at y 245 (read on g − r profiles, 24 Dec 2026, the outer line's hump
  // running over its arch).
  { name: "Navegaon & Ramdegi Gate", px: [346.5, 223.5], ...TADOBA_GATES.navegaon, source: "official TATR pin" },
  // Orange "KOLARA GATE (Core)" icon, box [456, 379, 501, 422].
  { name: "Kolara Gate", px: [478.5, 400.5], ...TADOBA_GATES.kolara, source: "official TATR pin" },
  // Orange "MOHARLI (Core)" icon, box [414, 726, 462, 769] (the orange core line
  // runs down into its top at x 436–438; the box starts at the tower tips, y 726).
  { name: "Moharli Gate", px: [438, 747.5], ...TADOBA_GATES.moharli, source: "official TATR pin" },
  // Orange "PANGADI GATE (Core)" icon, box [800, 770, 847, 813] — the core line
  // leaves its base at y 813–815, so the box stops at the base's own foot.
  { name: "Pangadi Gate", px: [823.5, 791.5], ...TADOBA_GATES.pangadi, source: "official TATR pin" },
  // Orange "ZARI GATE (Core)" icon, box [732, 891, 781, 938].
  { name: "Zari Gate", px: [756.5, 914.5], ...TADOBA_GATES.zari, source: "official TATR pin" },
  // Green "Alizanza Buffer Gate" icon, box [389, 313, 435, 357].
  { name: "Alizanza Gate", px: [412, 335], ...TADOBA_GATES.alizanza, source: "official TATR pin" },
  // Green "Madhapur Buffer Gate" icon — the drawing's spelling of Madnapur, the
  // first of the north-east row (its leader arrow), box [559, 385, 606, 427].
  { name: "Madnapur Gate", px: [582.5, 406], ...TADOBA_GATES.madnapur, source: "official TATR pin" },
  // The two overlapping green icons of "Agarzari Gate & Dewada Adegaon Buffer
  // Gate", one label and one official pin for both: their joint box [396, 842, 475, 898].
  { name: "Agarzari · Devada Gate", px: [435.5, 870], ...TADOBA_GATES.agarzariDevada, source: "official TATR pin" },
];

/**
 * One of `TOLA_ANCHORS`' pixels, by the anchor's name — a copy, so nothing
 * downstream can move the anchor by writing to it. Throws on a name no anchor
 * carries, so renaming an anchor cannot quietly orphan its gate's mark.
 * @param {string} name
 * @returns {[number, number]}
 */
function tolaAnchorPx(name) {
  const anchor = TOLA_ANCHORS.find((a) => a.name === name);
  if (!anchor) throw new Error(`build_map: Mahua Tola has no anchor named "${name}" for its measured point`);
  return [anchor.px[0], anchor.px[1]];
}

/**
 * Mahua Tola — Tadoba, its CORE and BUFFER from the Mahua team's own illustrated
 * map (24 Dec 2026), fitted to the official pins of eight of its gates (those of
 * the client's own simple Tadoba map: `TADOBA_GATES`).
 *
 * ITS FRAME IS THE LIVE SITE'S: 660 × 484, landscape (client, 21 Dec 2026 —
 * "The size needs to be the one that is live now on mahuaresorts.com … just need
 * more accurate outline and remove the golden lines and accurate markings").
 * Tadoba is taller than it is wide, so the HEIGHT binds: the scale is the
 * largest at which everything below fits 484 units tall, and the reserve sits
 * centred east–west with open country either side — which is also how the live
 * map is composed. (It was drawn 420 × 552 portrait for a day; the client sent
 * that back.)
 *
 * Two regions: the whole reserve (`park` — buffer and core, out to the drawing's
 * black outer boundary) and the core over it (`core` — the dark green inside its
 * orange boundary). This SUPERSEDES the 21 Dec ruling "Reserve only, like Pench"
 * (one tint traced from the official detailed map, tadoba-detailed-map.jpg, which
 * draws no buffer): after a meeting with the Mahua team the client asked, 24 Dec
 * 2026, to "just translocate the attached map … the core should be in dark grey
 * … removing the Irai Dam Backwaters" — so there is no water on this map at all
 * (Tadoba Lake went too, by popup ruling the same day: the attached map shows
 * neither). The team's map is an ILLUSTRATION ("The Indian Voyage"), not a
 * survey: see `anchors` and `maxResidualKm` for what that costs.
 *
 * No roads: the one highway, NH 353E, is named where it leaves the map's top
 * edge, with no line (client ruling, 21 Dec 2026, "Name it at the map edge").
 */
const TOLA = {
  name: "tola",
  src: "reference/client-art/maps/tadoba-core-and-buffer-map.jpg",
  out: "lib/tola-map-art.ts",
  constant: "TOLA_MAP_ART",
  width: 660,
  height: 484,
  marginKm: 3,
  outside: [255, 255, 255],
  /** Every region traced here must lie wholly inside the frame — a reserve cut by its edge fails the build. */
  insideFrame: true,
  /** The eight gates' icons, fitted to their official pins: `TOLA_ANCHORS`, above. */
  anchors: TOLA_ANCHORS,
  /**
   * TIGHTER than the 1.5 km every map is held to (24 Dec 2026). With Navegaon's
   * pin on the Navegaon & Ramdegi icon (see `anchors`), the affine fit leaves
   * every gate within 0.93 km — Zari 0.93 the worst, Agarzari · Devada 0.84,
   * Pangadi 0.80, Moharli 0.79, Kolara 0.62, Madnapur 0.65, Navegaon & Ramdegi
   * 0.47, Alizanza 0.34 — so this map carries the smallest of 1.0 / 1.5 / 2.0 /
   * 2.5 km that all eight clear: 1.0. A re-measurement or a drawing that fits
   * worse than that stops the build. A gate's mark and label do NOT sit at its
   * official pin: every gate stands on its own icon on the drawing (`measure`,
   * below), carried through this same fit, so the marks always agree with the
   * drawing under them. The residual is how far an anchor gate's icon lands
   * from its official pin: at most 0.93 km, Zari's (docs/DECISIONS.md §24).
   *
   * History: 4 km from the morning of 24 Dec 2026, when the pin was paired with
   * the orange "NAVEGAON GATE (Core)" icon and sat 3.92 km off it; dropping
   * Navegaon as an anchor (tuning the fit to flatter it) and a thin-plate-spline
   * warp (it dragged the drawing's north-west ~6 km out of shape) were both
   * refused then, and neither is needed now.
   */
  maxResidualKm: 1.0,
  // What the frame must hold: the gates (official pins), the lodge, Chimur, the
  // whole reserve — and, above Chimur, room for NH 353E's edge label (`edges`
  // below), which sits between the frame's top and Chimur's own name. 3 km of
  // it: at 2.3 km the label's phone-sized words reached within its halo of
  // Navegaon Gate's square (scripts/check_maps.mjs, 390 px, 21 Dec 2026).
  framePoints: [...Object.values(TADOBA_GATES), MAHUA_TOLA, CHIMUR, northOf(CHIMUR, 3)],
  /**
   * The reserve's extreme pixels on the source — buffer included, so the frame
   * holds the whole outline — measured 24 Dec 2026 over `clean` below (the
   * flattened classes, largest reserve only): north (the outer boundary's hump
   * over the Navegaon & Ramdegi icon), south (below Chandrapur), west (beside
   * Nimdhale) and east (beside Samanth). `insideFrame` above holds the traced
   * result to it.
   */
  framePx: [
    [344, 206],
    [589, 1134],
    [186, 419],
    [1073, 865],
  ],
  /**
   * The drawing is flattened into its three fills BEFORE it is warped and traced
   * (scripts/lib/clean.mjs): every pixel takes the nearest reference colour, a
   * line, arrow or printed name (with its blended fringe) is filled from what
   * surrounds it, and the measured patches below decide what the drawing hides.
   * Without it the icons notch the core and bump the outline, and the black
   * outer line's fringe — dark blended into light green — reads as core.
   */
  clean: {
    // Fill colours sampled off the drawing (24 Dec 2026). The buffer is shaded:
    // (164, 187, 117) at large, (172, 201, 135) near Palasgaon, (156, 182, 109) at Shioni.
    classes: [
      { name: "outside", grey: 255, rgb: [[209, 212, 165]] },
      { name: "buffer", grey: 128, rgb: [[164, 187, 117], [172, 201, 135], [156, 182, 109]] },
      { name: "core", grey: 0, rgb: [[105, 138, 83]] },
    ],
    tolerance: 30,
    // Ink, grown 2 px with its fringe: black (outer boundary, arrows, names),
    // orange (core boundary, core-gate icons), white (range lines), blue (names).
    ink: ([r, g, b]) => Math.max(r, g, b) < 90 || r - g >= 40 || (Math.min(r, g, b) > 200 && b > 185) || b - g > 15,
    inkGrow: 2,
    outside: "outside",
    keep: ["buffer", "core"],
    /**
     * In order. Boxes are inclusive source-pixel bounds; a polygon takes the
     * pixel centres inside it, so its edges along a box's right or bottom side
     * sit one past the box. Gate-icon boxes are the anchor boxes above (or the
     * icons' own, measured the same way), padded 2 px.
     *
     * An icon wholly inside one fill is simply INK ("ink"), filled from around
     * it. An icon that sits ON a boundary hides that boundary's course, and a
     * fill from around it would cut a step through it — so its box is painted
     * the fill on one side and a polygon, along the course the drawing shows
     * either side of it (or through its translucent arch), the fill on the other.
     */
    patches: [
      // The title, the logo and the legend (its swatches are core and buffer green).
      { cls: "outside", box: [20, 10, 560, 75] },
      { cls: "outside", box: [980, 20, 1240, 110] },
      { cls: "outside", box: [920, 120, 1245, 450] },
      // Wholly inside one fill: Nimdhale (its outer line runs through it in a
      // straight diagonal, which the fill reproduces), the Agarzari & Dewada pair,
      // Samanth, Mamla; Peth Zari from y 953, below the tip of Zari's core tongue.
      { cls: "ink", box: [202, 320, 249, 362], pad: 2 },
      { cls: "ink", box: [396, 842, 475, 898], pad: 2 },
      { cls: "ink", box: [951, 891, 999, 935], pad: 2 },
      { cls: "ink", box: [522, 1020, 569, 1063], pad: 2 },
      { cls: "ink", box: [720, 953, 773, 995] },
      // Navegaon & Ramdegi, on the outer boundary: the line enters at (322, 229),
      // humps over the icon's arch to (345, 206) and leaves at (373, 242).
      { cls: "buffer", box: [322, 201, 373, 248] },
      {
        cls: "outside",
        poly: [[322, 201], [322, 229], [328, 226], [334, 216], [340, 208], [345, 206], [350, 209], [353, 216], [356, 227], [361, 236], [367, 240], [374, 242], [374, 201]],
      },
      // Navegaon (core gate): the core line crosses under it level, y ≈ 335.
      { cls: "buffer", box: [317, 307, 368, 356] },
      { cls: "core", poly: [[317, 336], [369, 335], [369, 357], [317, 357]] },
      // Alizanza: the core line enters at (387, 338) and leaves its foot at (428, 359).
      { cls: "buffer", box: [387, 311, 437, 359] },
      { cls: "core", poly: [[387, 338], [400, 341], [412, 343], [420, 351], [429, 360], [387, 360]] },
      // Kolara (core gate) with Chouradeo over its right tower: the core line runs
      // in level at y ≈ 375, then down behind both towers to (503, 415).
      { cls: "core", box: [454, 377, 503, 424] },
      { cls: "buffer", box: [485, 368, 536, 415] },
      { cls: "core", poly: [[485, 376], [491, 376], [494, 385], [497, 397], [500, 408], [503, 416], [485, 416]] },
      // Madhapur, Belara, Palasgaon: buffer icons whose right towers poke up
      // through the outer line, which stays visible over them.
      { cls: "buffer", box: [557, 383, 608, 429] },
      { cls: "buffer", box: [605, 399, 657, 447] },
      { cls: "outside", poly: [[640, 399], [658, 399], [658, 417], [654, 414], [650, 406], [644, 400]] },
      { cls: "buffer", box: [650, 432, 701, 481] },
      { cls: "outside", poly: [[688, 432], [702, 432], [702, 438], [694, 434]] },
      // Shirkada: the outer line crosses its top-right corner, (770, 504) to (793, 522).
      { cls: "buffer", box: [741, 504, 793, 551] },
      { cls: "outside", poly: [[770, 504], [794, 504], [794, 523], [788, 514], [783, 509], [776, 506]] },
      // Khutwanda (core gate, not named on our map): a buffer finger runs up under
      // it from the south-west to a lobe between its towers (405–422, 579–597).
      { cls: "core", box: [383, 578, 434, 629] },
      { cls: "buffer", poly: [[383, 600], [404, 600], [405, 584], [409, 579], [416, 580], [421, 587], [422, 597], [401, 630], [383, 630]] },
      // Moharli (core gate) over Junona: the core line comes straight down at
      // x ≈ 437, then diagonally through both to (486, 800).
      { cls: "buffer", box: [412, 724, 464, 771] },
      { cls: "buffer", box: [434, 753, 486, 802] },
      { cls: "core", poly: [[437, 722], [437, 742], [462, 770], [474, 779], [487, 800], [489, 803], [489, 722]] },
      // Pangadi (core gate) over Pangadi Aswal Chuha: the core line comes down at
      // x ≈ 808, bends east under the icons to (830, 789) and leaves the base at (845, 815).
      { cls: "buffer", box: [822, 754, 871, 802] },
      { cls: "buffer", box: [798, 768, 849, 815] },
      { cls: "core", poly: [[798, 768], [808, 768], [809, 776], [814, 783], [821, 786], [830, 789], [846, 816], [798, 816]] },
      // Zari (core gate): the core line runs along the foot of its base (y ≈ 933),
      // with a narrow core tongue below it to (750, 952) that the fill keeps.
      { cls: "core", box: [730, 889, 783, 931] },
      // Keslaghat, on the outer boundary: (848, 1072) up through its arch to (900, 1039).
      { cls: "buffer", box: [848, 1025, 900, 1073] },
      { cls: "outside", poly: [[848, 1072], [866, 1046], [901, 1039], [901, 1074], [848, 1074]] },
    ],
  },
  regions: {
    // Thresholds on the flattened greys (outside 255, buffer 128, core 0), halfway
    // between neighbours. The park takes the core in by construction (core ⊆ park),
    // and the build asserts the traced paths keep it so.
    park: { test: ([r]) => r < 192, dilate: 2, turdSize: 1000 },
    core: { test: ([r]) => r < 64, dilate: 2, turdSize: 1000 },
  },
  // No `roads`: nothing is drawn as a line on this map (client, 21 Dec 2026:
  // "remove the golden lines they are adding clutter"; the highway is "Name it at
  // the map edge"). SH 261, Kolara–Madnapur, Navegaon–Alizanza, Moharli–
  // Chandrapur and NH 353E's own line were all drawn here until then.
  /**
   * Where a highway leaves the frame, computed from the frame the build chose:
   * the point on the straight line `from` → `toward` that lies `insetUnits`
   * below the top edge — the tail of the exit label's arrow, whose 14-unit
   * shaft then ends 3 units short of the edge. NH 353E runs north from Chimur to
   * Umred and on to Nagpur, so its exit is almost straight above Chimur.
   */
  edges: {
    "NH 353E": { from: CHIMUR, toward: UMRED, insetUnits: 17 },
  },
  /**
   * The thin white lines that divide the drawing's core into its zones, traced as
   * open centre-lines (scripts/lib/zones.mjs has the method) and drawn by the
   * component as a stroke in the page's own cream — the client, 24 Dec 2026: "The
   * reference map has core zones marked as well with their respective
   * boundaries so we need to be on our map".
   *
   * `line` reads the RAW drawing, not the flattened one (`clean` paints every
   * line out as ink): the lines' cores are ~(242, 255, 228), ~2 px wide, their
   * edges blending into the core's (105, 138, 83); this keeps the core and its
   * brightest fringe. Only where `clean` says core (`within`): the buffer's own
   * white range lines are not zone lines and drop out.
   *
   * `bridges` are MEASURED, like `clean`'s patches (source pixels, 24 Dec 2026):
   * each carries a line across something the drawing paints over it, along the
   * course the drawing shows either side. Every other free end is carried on
   * along its own course to the traced core's edge by the build (at most
   * `maxExtendUnits`, else it throws — a line stopping inside the core is a gap
   * that needs a bridge), because the white lines stop at the orange core line's
   * inner edge and the traced edge runs down its middle.
   *
   * `parts` is what the lines must divide the core into — the build throws
   * unless the traced core, minus the lines thickened by `cutUnits` either side,
   * falls apart into exactly these, each holding exactly its listed names, and
   * lib/map-art.test.ts checks the generated artwork the same way.
   */
  zones: {
    line: ([, g, b]) => b >= 145 && g >= 175,
    within: "core",
    // Each runs on along the line's own last few pixels of course and ends a few
    // pixels past the orange core line, in the buffer, so clipping to the traced
    // core — not the bridge — decides where the line stops.
    bridges: [
      // Tadoba | Kolara, at its north end: the line stops at the foot of the
      // orange "NAVEGAON GATE (Core)" icon (346, 351), running straight down; the
      // core line crosses under the icon level at y ≈ 335 (`clean`'s patch).
      { line: [[346.5, 357], [346.5, 331]] },
      // The same line under the orange Khutwanda icon's right tower: it runs down
      // the buffer lobe's north-east side to (422, 587) and comes out from behind
      // the tower at (431, 593), on one straight course.
      { line: [[420.5, 586], [432, 594]] },
      // ... and ON that lobe: the drawing runs the line along the lobe's own
      // outline from (417, 579) to (422, 587), but the traced lobe comes out a
      // pixel short of it, which would leave a sliver of core between them. A tick
      // from the line into the lobe's middle closes it as drawn; clipped to the
      // traced core, it is under a unit long.
      { line: [[419.5, 583], [412, 588]] },
      // Kolara | Moharli and Moharli | Karwa, where the core line pinches between
      // Kolara and Karwa: the first stops at the pinch's west side (530, 585), the
      // second starts below it (538, 591); the buffer's tip between them comes
      // down to (538, 582). Both are carried into the tip, well past where the
      // traced tip (rounder than the drawn one) begins.
      { line: [[528, 585.5], [535, 584.5], [546, 572]] },
      { line: [[538.5, 593], [538.5, 586], [546, 572]] },
      // Tadoba | Moharli, at its west end: it stops on the core line at (400, 654),
      // running up and west.
      { line: [[404, 658], [395, 649]] },
      // Karwa | Kolsa, at its east end: it stops at the left tower of the orange
      // "PANGADI GATE (Core)" icon (800, 777), running east and a little south;
      // the core line runs down behind the tower at x ≈ 810 (`clean`'s patch).
      { line: [[797, 776.5], [815, 779.5]] },
      // Moharli | Kolsa, at its south end: it runs straight down to (641, 919),
      // into the corner where the core line turns from south-east to due south
      // (the buffer reaching x 639 at y 920) — so it is carried into that corner,
      // not on down beside the line.
      { line: [[641.5, 913], [641.5, 919], [638, 923]] },
    ],
    minSpurPx: 6,
    smoothPx: 2,
    simplifyUnits: 0.15,
    maxExtendUnits: 1,
    cutUnits: 0.5,
    /**
     * SIX pieces of core for five zones, as drawn. The orange Khutwanda icon sits
     * on a finger of buffer that reaches up from the west into the core to the
     * lobe between its towers, and the Tadoba | Kolara line runs down onto that
     * lobe and on east, then back south and west to the core's edge as Tadoba |
     * Moharli. The pocket that encloses — 10.2 km² below the icon (the five named
     * zones are 105–173 km² each), with no name on the drawing — lies on
     * Tadoba's side of both lines, cut off from
     * the rest of Tadoba only by the buffer finger (the gate's own approach): read
     * here as Tadoba's, unnamed on our map as on theirs. Its point is a source
     * pixel in its middle (`partPoints`), held only by this check.
     */
    parts: [
      ["Tadoba zone"],
      ["Kolara zone"],
      ["Moharli zone"],
      ["Karwa zone"],
      ["Kolsa zone"],
      ["Tadoba, south of the Khutwanda buffer finger"],
    ],
    partPoints: { "Tadoba, south of the Khutwanda buffer finger": [440, 630] },
  },
  /**
   * Points read off the team's drawing (24 Dec 2026), for the gate marks and the
   * zone names the Mahua team asked for: "simply mark the gates the same way it is
   * marked on the reference map", and "simply write the name of the zone inside
   * the zone boundary".
   *
   * GATES — nineteen, every gate icon the drawing carries except Khutwanda (core)
   * and the Chouradeo buffer gate beside Kolara, which the client removed. Each
   * is the centre of its icon's bounding box, measured exactly as `anchors` are.
   * The eight gates that are also anchors do not repeat their pixel: they read it
   * from `TOLA_ANCHORS` by name (`tolaAnchorPx`, which throws on a name no anchor
   * carries), so re-measuring an anchor moves the fit and that gate's mark
   * together. Their boxes are recorded beside the anchors. The five orange icons
   * are core gates (a square on our map), the rest buffer gates (a triangle).
   * Boxes [x0, y0, x1, y1], inclusive source pixels.
   *
   * At 1440 px wide every pair of marks clears 2 px with no nudge (8-unit core
   * squares and 9-unit buffer triangles, apex up, centred on their centroids;
   * nearest pair: Pangadi's square and Pangadi Aswal Chuha's triangle) — unlike
   * Vann's Jamtara and Karmajhiri, nothing here is moved off its icon.
   *
   * ZONES — the five names the drawing prints inside its core, each at the centre
   * of its word's black ink box ("Moharli Core" is two words on two lines: the
   * centre of the pair). Only the core's zones: the buffer's range names
   * (Shioni, Mul, Chandrapur …) are not zones of the core and are not read.
   */
  measure: {
    // Core gates.
    "Navegaon Gate": [342.5, 331.5], // [319, 309, 366, 354] — the orange icon, not an anchor
    "Kolara Gate": tolaAnchorPx("Kolara Gate"),
    "Moharli Gate": tolaAnchorPx("Moharli Gate"),
    "Pangadi Gate": tolaAnchorPx("Pangadi Gate"),
    "Zari Gate": tolaAnchorPx("Zari Gate"),
    // Buffer gates.
    "Navegaon & Ramdegi Gate": tolaAnchorPx("Navegaon & Ramdegi Gate"),
    "Nimdhale Gate": [225, 340.5], // [201, 320, 249, 361]
    "Alizanza Gate": tolaAnchorPx("Alizanza Gate"),
    "Madnapur Gate": tolaAnchorPx("Madnapur Gate"), // the drawing's "Madhapur"
    "Belara Gate": [630.5, 423], // [606, 401, 655, 445]
    "Palasgaon Gate": [674.5, 456], // [650, 434, 699, 478]
    "Shirkada Gate": [767, 527.5], // [743, 506, 791, 549]
    "Pangadi Aswal Chuha Gate": [847, 778], // [824, 756, 870, 800], behind Pangadi's
    "Samanth Gate": [974.5, 913], // [950, 891, 999, 935]
    "Keslaghat Gate": [874, 1049], // [850, 1027, 898, 1071]
    "Peth Zari Gate": [746.5, 970], // [722, 949, 771, 991]
    "Mamla Gate": [545, 1041], // [520, 1019, 570, 1063]
    // The drawing's full name for the pair; one icon pair, one pin, one anchor.
    "Agarzari & Dewada Adegaon Gate": tolaAnchorPx("Agarzari · Devada Gate"),
    "Junona Gate": [460, 777.5], // [436, 755, 484, 800], under Moharli's
    // Zone names, the core's five.
    "Tadoba zone": [314.5, 476], // "Tadoba" [273, 467, 355, 484]
    "Kolara zone": [446, 455], // "Kolara" [410, 446, 481, 463]
    "Moharli zone": [475, 691.5], // "Moharli" over "Core" [435, 672, 514, 710]
    "Karwa zone": [659.5, 691], // "Karwa" [624, 682, 694, 699]
    "Kolsa zone": [714, 852], // "Kolsa" [685, 843, 742, 860]
  },
};

const MAPS = [VANN, TOLA];

const sameRgb = (a) => (b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const isUnknown = sameRgb(UNKNOWN_RGB);

/**
 * A true morphological close: dilate by `dilateRadius`, then erode by
 * `erodeRadius` (defaults to the same value, which is what makes it a real
 * close rather than a dilation — see below). The dilate step's threshold
 * (40, low) and the erode step's threshold (215, high) are symmetric around
 * 127.5, so with equal radii the boundary lands back where it started while
 * the holes stay filled. `blur().threshold(low)` alone, with no erode step,
 * is a dilation only, and leaves every region permanently fatter than the
 * geography.
 *
 * `.toColourspace("b-w")` before every `raw().toBuffer()` below is not
 * decorative: this sharp build silently promotes a single-channel `b-w` raw
 * source to 3-channel sRGB the moment `.blur()` or `.threshold()` touches it,
 * so the buffer handed back is three times the length the next step's
 * `{ raw: { channels: 1 } }` reconstruction assumes. Without forcing it back
 * to one channel here, that reconstruction reads real pixels off the wrong
 * offsets — it does not throw, it just produces a mask that traces as
 * garbage or nothing (this is exactly how the Pench "core" region first
 * traced to 0 chars: not an empty mask, a misread one).
 *
 * `blur` and `threshold` are also materialised as two SEPARATE pipelines
 * below, each ending its own `raw().toBuffer()`, rather than chained in one
 * `.blur(radius).threshold(n)` call. This is NOT because chaining "drops"
 * the threshold — it doesn't. sharp's own pipeline (src/pipeline.cc) always
 * runs threshold *before* blur within a single pipeline regardless of call
 * order ("Threshold - must happen before blurring, due to the utility of
 * blurring after thresholding"). So `.blur(r).threshold(40)` chained in one
 * pipeline actually runs threshold(40) FIRST — a no-op on the still-binary
 * 0/255 mask — and blurs SECOND, with nothing downstream to re-binarise the
 * result. That is why the chained version came out as continuous grey
 * rather than a clean dilation: not a dropped call, a reordered one. Forcing
 * each stage through its own `raw().toBuffer()` is what makes blur, then
 * threshold, actually run in THAT order — which is the order the intended
 * asymmetric dilate(40)/erode(215) close depends on.
 *
 * `erodeRadius` can be smaller than `dilateRadius`. That is a deliberate,
 * *im*perfect close: the erode step no longer fully undoes the dilate, so
 * the region ends up very slightly larger than the true geography — the
 * price of asking the dilate step to bridge a wider gap than the erode step
 * would, on its own, be safe to shrink back down from without eroding a
 * thin feature away entirely. See the Vann road's `roadClose` in `MAPS` for
 * why this is worth paying there and nowhere else on the page.
 */
async function close(mask, { width, height }, dilateRadius, erodeRadius = dilateRadius) {
  const blurredForDilate = await sharp(mask, { raw: { width, height, channels: 1 } })
    .blur(dilateRadius)
    .toColourspace("b-w")
    .raw()
    .toBuffer();
  const dilated = await sharp(blurredForDilate, { raw: { width, height, channels: 1 } })
    .threshold(40)
    .toColourspace("b-w")
    .raw()
    .toBuffer();
  const blurredForErode = await sharp(dilated, { raw: { width, height, channels: 1 } })
    .blur(erodeRadius)
    .toColourspace("b-w")
    .raw()
    .toBuffer();
  return sharp(blurredForErode, { raw: { width, height, channels: 1 } })
    .threshold(215)
    .toColourspace("b-w")
    .negate() // potrace fills the dark; the region must be black on white.
    .png()
    .toBuffer();
}

/**
 * `turdSize: 1000` filters out connected components below that pixel area
 * before potrace ever traces a contour — this is what keeps every icon glyph
 * (gate squares, forest-rest-house triangles, village dots, zone-number
 * badges, the small flower emblem) that happens to fall inside `mapRight`
 * from tracing as its own stray fleck of "dirt" next to the real geography.
 *
 * It was raised from 40, and 1000 is not a guess: swept in steps against
 * both maps' `park` region (the worst offender — up to 9 stray subpaths at
 * 40), every real speck died by turdSize=1000 while the largest surviving
 * fleck at turdSize=800 was still there. The floor for real content sits far
 * above that: Vann's `core` region has a genuine second lobe of the dark
 * core zone (not a speck — confirmed against the source artwork) that
 * survives untouched even at turdSize=3000, and both maps' `water` and
 * `road` main shapes are an order of magnitude larger still. 1000 sits with
 * headroom on both sides. Re-run `scripts/build_map.mjs` after touching this
 * and look at the previews (Step 7) — a value that is merely "high enough"
 * on today's artwork is not a promise it stays high enough on different art.
 */
function trace(png, turdSize = 1000) {
  return new Promise((res, rej) =>
    potrace.trace(png, { turdSize, optCurve: true, alphaMax: 1, threshold: 128 }, (e, svg) =>
      e ? rej(e) : res(/ d="([^"]*)"/.exec(svg)?.[1] ?? /d="([^"]*)"/.exec(svg)?.[1] ?? ""),
    ),
  );
}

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
  // One map may carry its own ceiling, and only with its reason written beside
  // it (see TOLA.maxResidualKm).
  const ceiling = map.maxResidualKm ?? MAX_RESIDUAL_KM;
  if (worst > ceiling) {
    throw new Error(
      `${map.name}: an anchor misfits by ${worst} km (ceiling ${ceiling}). Residuals: ${JSON.stringify(residualsKm)}. ` +
        (map.maxResidualKm === undefined
          ? `Spec §6: stop and report — a thin-plate-spline warp is the decided fallback, not a looser ceiling.`
          : `This map carries its own ceiling, ${ceiling} km (its \`maxResidualKm\`), with the reason beside it: ` +
            `stop and report — re-measure the anchors, never raise the ceiling to pass.`),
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
  for (const px of map.framePx ?? []) pts.push(fit.toGeo(px));
  for (const px of Object.values(map.measure ?? {})) pts.push(fit.toGeo(px));
  // `height` set: a fixed viewBox, content centred (Tola). Unset: as tall as it needs (Vann).
  return frameFor(pts, { marginKm: map.marginKm, width: map.width, height: map.height });
}

/**
 * Each `edges` entry: the point where the straight line `from` → `toward`
 * crosses `insetUnits` below the frame's top edge, as a latitude/longitude, so a
 * label can be placed there by name exactly like a measured point.
 */
function edgesOf(map, frame) {
  return Object.fromEntries(
    Object.entries(map.edges ?? {}).map(([name, e]) => {
      const a = project(frame.geo, e.from);
      const b = project(frame.geo, e.toward);
      if (!(b.y < e.insetUnits && e.insetUnits < a.y)) {
        throw new Error(`${map.name}: edge "${name}" does not cross ${e.insetUnits} units below the top edge between its two ends`);
      }
      const t = (e.insetUnits - a.y) / (b.y - a.y);
      const g = unproject(frame.geo, { x: a.x + t * (b.x - a.x), y: e.insetUnits });
      return [name, { lat: +g.lat.toFixed(5), lon: +g.lon.toFixed(5) }];
    }),
  );
}

/** The bounding box of SVG path data's coordinates (potrace's are absolute x y pairs). */
function pathBox(d) {
  const n = (d.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number);
  const xs = n.filter((_, i) => i % 2 === 0);
  const ys = n.filter((_, i) => i % 2 === 1);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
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
  if (!map.roads) return null;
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

/**
 * A drawn map's zone lines (`map.zones`; the method is scripts/lib/zones.mjs):
 * the white-line pixels of the RAW drawing where the flattened one says core,
 * the measured bridges painted in, thinned to a skeleton and walked into
 * polylines in source pixels; each vertex then goes through this map's own fit
 * and projection (exactly as the regions' raster did), and the lines are
 * simplified, clipped to the TRACED core and carried on to its edge. Returns
 * the path data, the lines and what was done to them, for the record — and
 * throws unless they divide the traced core into exactly `zones.parts`.
 */
async function zoneLinesOf(map, raw, cls, fit, frame, coreD, measured) {
  const z = map.zones;
  const { width, height, channels } = raw;
  const within = map.clean.classes.findIndex((k) => k.name === z.within);
  const mask = new Uint8Array(width * height);
  for (let p = 0; p < width * height; p++) {
    const o = p * channels;
    if (cls[p] === within && z.line([raw.data[o], raw.data[o + 1], raw.data[o + 2]])) mask[p] = 1;
  }
  const white = mask.slice();
  // A measured point names a pixel; its centre is (x + 0.5, y + 0.5).
  for (const b of z.bridges) paintLine(mask, width, height, b.line.map(([x, y]) => [x + 0.5, y + 0.5]), b.radiusPx ?? 1);
  const skel = thin(mask, width, height);
  const pxLines = skeletonLines(skel, width, height, { minSpur: z.minSpurPx });
  const toUnits = (px) => {
    const { x, y } = project(frame.geo, fit.toGeo(px));
    return [x, y];
  };
  const traced = pxLines.map((l) => simplifyLine(smoothLine(l, z.smoothPx).map(toUnits), z.simplifyUnits));
  const core = fillPolygons(pathToPolylines(coreD), frame.viewBox, 8);
  // Short pieces are kept: a bridge carried into the buffer leaves only its last
  // fraction of a unit inside the core, and that stub IS the seal against the edge.
  const clipped = clipLines(traced, core, { minLength: 0.05 });
  await writeZonesDebug(map, raw, white, mask, pxLines);
  const toPx = ([x, y]) => fit.toPx(unproject(frame.geo, { x, y })).map((v) => +v.toFixed(1));
  const describe = (q) => `(${q.map((v) => v.toFixed(1)).join(", ")}) units, source pixel (${toPx(q).join(", ")})`;
  const { lines, extensions } = extendToEdge(clipped, core, { max: z.maxExtendUnits, describe });
  const d = linesToPath(lines);

  const points = Object.fromEntries(
    z.parts.flat().map((name) => {
      const g = measured[name] ?? (z.partPoints?.[name] && fit.toGeo(z.partPoints[name]));
      if (!g) throw new Error(`${map.name}: zone part "${name}" has no measured point`);
      const { x, y } = project(frame.geo, g);
      return [name, [x, y]];
    }),
  );
  const partition = partitionZones({ core: coreD, zones: d, viewBox: frame.viewBox, points, halfWidth: z.cutUnits });
  await writePartsPicture(map, partition, points);
  const got = partition.parts.map((p) => p.names.slice().sort().join(" + "));
  const want = z.parts.map((names) => names.slice().sort().join(" + "));
  const ok = partition.unplaced.length === 0 && got.length === want.length && want.every((w) => got.includes(w));
  // Not thrown here: build() draws the preview first (with --preview), so a
  // failure can be read.
  const failure = ok
    ? null
    : `${map.name}: the zone lines divide the traced core into ${got.length} part(s), not the ${want.length} expected. ` +
      `Parts, largest first: ${JSON.stringify(partition.parts.map((p) => ({ area: p.area, names: p.names })))}; ` +
      `unplaced: ${JSON.stringify(partition.unplaced)}. A gap in a line the eye reads as closed needs a measured ` +
      `bridge; a drawing that shows a different number of zones needs a ruling, not a forced count.`;
  return { d, lines, extensions, partition, failure };
}

/** What the zone lines divide the core into, each part its own colour, every zone name at its point — for a human to read. */
async function writePartsPicture(map, partition, points) {
  if (!PREVIEW_DIR) return;
  const { label, width, height, scale, parts } = partition;
  const palette = [[230, 120, 40], [60, 140, 220], [200, 60, 160], [90, 180, 80], [230, 200, 40], [140, 90, 220], [40, 200, 200], [220, 60, 60]];
  const rank = new Map(parts.map((p, i) => [p.id, i]));
  const rgb = Buffer.alloc(width * height * 3, 255);
  for (let p = 0; p < width * height; p++)
    if (label[p] >= 0) rgb.set(palette[rank.get(label[p]) % palette.length], p * 3);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${Object.entries(points)
    .map(
      ([name, [x, y]]) =>
        `<circle cx="${x * scale}" cy="${y * scale}" r="6" fill="#000"/><text x="${x * scale + 10}" y="${y * scale + 8}" font-size="28" font-family="sans-serif">${name}</text>`,
    )
    .join("")}</svg>`;
  await mkdir(PREVIEW_DIR, { recursive: true });
  await sharp(rgb, { raw: { width, height, channels: 3 } })
    .composite([{ input: Buffer.from(svg) }])
    .png()
    .toFile(path.join(PREVIEW_DIR, `zones-parts-${map.name}.png`));
}

/** The raw drawing with the zone-line mask, its bridges and its skeleton over it, in source pixels — for measuring bridges. */
async function writeZonesDebug(map, raw, white, mask, pxLines) {
  if (!PREVIEW_DIR) return;
  const { width, height, channels } = raw;
  const rgb = Buffer.alloc(width * height * 3);
  for (let p = 0; p < width * height; p++) {
    const o = p * channels;
    const [r, g, b] = [raw.data[o], raw.data[o + 1], raw.data[o + 2]];
    if (white[p]) rgb.set([255, 0, 255], p * 3);
    else if (mask[p]) rgb.set([0, 220, 255], p * 3);
    else rgb.set([r, g, b], p * 3);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${pxLines
    .map((l) => `<polyline points="${l.map((q) => q.join(",")).join(" ")}" fill="none" stroke="#f00" stroke-width="0.6"/>`)
    .join("")}</svg>`;
  await mkdir(PREVIEW_DIR, { recursive: true });
  await sharp(rgb, { raw: { width, height, channels: 3 } })
    .composite([{ input: Buffer.from(svg) }])
    .png()
    .toFile(path.join(PREVIEW_DIR, `zones-${map.name}.png`));
}

/**
 * The warped source with the traced regions, anchors and measured points drawn
 * over it — for a human to read. Returns the file written, or null without
 * --preview.
 */
async function writePreview(map, raster, frame, regions, fit, measured, zoneLines) {
  if (!PREVIEW_DIR) return null;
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
    <path d="${roadsOf(map, fit, frame)?.highway ?? ""}"/>
  </g>
  <g transform="scale(${s})" fill="none" stroke="#ff00ff" stroke-width="0.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="${zoneLines ?? ""}"/>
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

async function build(map) {
  const { data, info } = await sharp(path.join(ROOT, map.src)).raw().toBuffer({ resolveWithObject: true });
  const raw = { data, width: info.width, height: info.height, channels: info.channels };
  let src = raw;
  let cleaned = null;
  if (map.clean) {
    // A drawn map: flatten it to its fills first (scripts/lib/clean.mjs), and
    // (with --preview) save what the tracer will see, to read against the source.
    cleaned = cleanSource(src, map.clean);
    src = cleaned.image;
    if (PREVIEW_DIR) {
      await mkdir(PREVIEW_DIR, { recursive: true });
      await sharp(src.data, { raw: { width: src.width, height: src.height, channels: 3 } })
        .png()
        .toFile(path.join(PREVIEW_DIR, `cleaned-${map.name}.png`));
    }
  }
  const fit = georeference(map);
  const frame = frameOf(map, fit);
  const raster = rasterise(map, src, fit, frame);

  const regions = {};
  const masks = {};
  for (const [name, spec] of Object.entries(map.regions)) {
    const mask = classMask(raster, spec.test, { bridge: spec.bridge });
    // Opt-in: labels and icons printed on a region perforate its colour mask, and
    // those holes are too large for close() to bridge. Never set on a region whose
    // holes are real (Vann's park has grey village enclaves).
    if (spec.fillHoles) fillHoles(mask, raster.width, raster.height);
    masks[name] = mask;
    let png = await close(mask, raster, spec.dilate, spec.erode ?? spec.dilate);
    if (spec.fillHoles) {
      // close() can seal a ring that had a thin gap, enclosing a hole the raw mask
      // did not have — so fill again on its result (negated: region is black).
      const { data: inv } = await sharp(png).toColourspace("b-w").raw().toBuffer({ resolveWithObject: true });
      const closed = Buffer.from(inv.map((v) => 255 - v));
      fillHoles(closed, raster.width, raster.height);
      png = await sharp(Buffer.from(closed.map((v) => 255 - v)), { raw: { width: raster.width, height: raster.height, channels: 1 } })
        .png()
        .toBuffer();
    }
    const d = await trace(png, spec.turdSize);
    if (!d || d.length < 200) {
      throw new Error(
        `${map.name}: "${name}" traced to ${d?.length ?? 0} chars. A region that fails to trace must fail ` +
          `the build loudly, not render an empty cream rectangle.`,
      );
    }
    regions[name] = scalePathData(d, 1 / RASTER_SCALE);
    if (map.insideFrame) {
      const b = pathBox(regions[name]);
      const { width: W, height: H } = frame.viewBox;
      if (b.x0 <= 0.5 || b.y0 <= 0.5 || b.x1 >= W - 0.5 || b.y1 >= H - 0.5) {
        throw new Error(
          `${map.name}: "${name}" reaches the frame's edge (box ${JSON.stringify(b)} in ${W}×${H}) — ` +
            `the frame is cutting it off. Widen framePx/framePoints, don't crop the geography.`,
        );
      }
    }
  }

  if (regions.core && regions.park) {
    const stray = await pixelsOutside(regions.core, regions.park, frame.viewBox);
    if (stray > 0) {
      throw new Error(`${map.name}: ${stray} px of the traced core fall outside the traced reserve — the core must lie inside it.`);
    }
  }

  const roads = roadsOf(map, fit, frame);
  const measured = { ...measuredOf(map, fit), ...edgesOf(map, frame) };
  let zones = null;
  if (map.zones) {
    zones = await zoneLinesOf(map, raw, cleaned.cls, fit, frame, regions.core, measured);
    if (zones.failure) {
      const preview = await writePreview(map, raster, frame, regions, fit, measured, zones.d);
      throw new Error(
        `${zones.failure}\n  ${preview ? `preview ${path.relative(ROOT, preview)}` : "re-run with --preview DIR to see it"}`,
      );
    }
  }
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
    ...(roads ? { roads } : {}),
    ...(zones ? { lines: { zones: zones.d } } : {}),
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

  const preview = await writePreview(map, raster, frame, regions, fit, measured, zones?.d);
  console.log(
    `${map.name}: viewBox ${frame.viewBox.width}×${frame.viewBox.height}, ` +
      `${unitsPerKm(g).toFixed(2)} units/km; residuals km ${JSON.stringify(fit.residualsKm)}; ` +
      `scale bar ${fit.scaleBarRatio ?? "n/a"}; regions ${Object.entries(regions)
        .map(([k, d]) => `${k} ${d.length}c`)
        .join(", ")}\n  -> ${map.out}${preview ? `\n  preview ${path.relative(ROOT, preview)}` : ""}`,
  );

  if (zones) {
    const km2 = (a) => +(a / unitsPerKm(g) ** 2).toFixed(1);
    console.log(
      `  zone lines: ${zones.lines.length}, ${zones.lines.reduce((n, l) => n + l.length, 0)} vertices; ` +
        `ends carried to the core's edge (units): ${JSON.stringify(zones.extensions.map((e) => e.units))}\n` +
        `  zone parts (km²): ${zones.partition.parts.map((p) => `${p.names.join(" + ") || "(none)"} ${km2(p.area)}`).join("; ")}`,
    );
  }

  if (map.name === "tola") {
    // A gate is an entry into the reserve — a core gate onto the core, a buffer
    // gate onto the buffer — so its OFFICIAL pin should sit on or near one of the
    // traced edges. A gate kilometres from both means the team's drawing and the
    // official pins disagree there: report it to the client, never move the pin.
    const where = (g) => {
      const reserve = edgeDistanceKm(masks.park, raster, frame, g);
      const core = edgeDistanceKm(masks.core, raster, frame, g);
      const km = (r) => (r.km === Infinity ? ">3" : r.km);
      const zone = core.inside ? "in the core" : reserve.inside ? "in the buffer" : "outside the reserve";
      return `${zone}; ${km(reserve)} km from the reserve's edge, ${km(core)} km from the core's`;
    };
    for (const [key, gt] of Object.entries(TADOBA_GATES)) console.log(`  ${key}: ${where(gt)}`);
    console.log(`  the lodge: ${where(MAHUA_TOLA)}`);
  }
}

/**
 * Pixels of `inner` that fall outside `outer`, both SVG path data in a
 * `viewBox`, rendered without anti-aliasing at RASTER_SCALE. The core must lie
 * inside the park: the flattened greys make it so before tracing, and this holds
 * the traced curves to it.
 */
async function pixelsOutside(inner, outer, viewBox) {
  const render = async (d) => {
    const w = viewBox.width * RASTER_SCALE;
    const h = viewBox.height * RASTER_SCALE;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${viewBox.width} ${viewBox.height}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
    return sharp(Buffer.from(svg)).toColourspace("b-w").raw().toBuffer();
  };
  const a = await render(inner);
  const b = await render(outer);
  let n = 0;
  for (let p = 0; p < a.length; p++) if (a[p] < 128 && b[p] >= 128) n++;
  return n;
}

for (const map of MAPS) await build(map);
