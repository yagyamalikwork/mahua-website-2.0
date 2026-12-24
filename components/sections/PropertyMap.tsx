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

/**
 * What a mark on the map is, which decides how it is drawn and set. An `exit`
 * names a highway where it leaves the map, with a small arrow pointing the way
 * it goes and no line drawn on the map at all — Mahua Tola's NH 353E (client,
 * 21 Dec 2026: "Name it at the map edge").
 */
export type MapLabelKind = "gate" | "town" | "water" | "road" | "exit" | "zone";

/**
 * Which side of its mark the words sit: "right" (the default), or "left" for a
 * mark near the map's right edge. With a `callout`, the side is taken from the
 * end of the leader line instead of from the mark.
 */
export type MapLabelSide = "left" | "right";

/**
 * Where a label's words stand away from its mark, joined to it by a leader line
 * (the Mahua team, 24 Dec 2026: "gate location-pin followed by line
 * connected/pointed to its respective name", as their own Tadoba map sets its
 * gates). `dx`/`dy` run from the gate's point to the END of the leader, in
 * viewBox units, at `lg`'s type size; the words then sit on the label's `side`
 * of that end, a hair clear of it. It is layout, tuned in a browser against
 * scripts/check_maps.mjs, so it lives with the label in the copy.
 *
 * `phone` is the same offset at the phone's (base tier) type size, for a label
 * shown below `lg`, where the words are about twice as big in map units and
 * need different room. One `<text>` carries both: the end of the leader moves
 * in proportion to the type size, so it is exactly `dx`/`dy` at `lg`, exactly
 * `phone` at the base size, and on the line between them at `sm` and `md`
 * (see `calloutAt`). Left out, the leader ends in the same place at every size.
 * A `fromTablet` label is never drawn at the phone's size, so its `phone` is
 * never seen: it only sets the line the leader's end moves along, and with it
 * where the words land at `sm` and `md`.
 *
 * A `zone` name has no mark and draws no leader: its `callout` only moves the
 * name off its measured point, where the zone is too narrow there to hold it.
 */
export type MapCallout = {
  readonly dx: number;
  readonly dy: number;
  readonly phone?: { readonly dx: number; readonly dy: number };
};

/** The way an `exit` label's arrow points: off the map's top edge, or its bottom. */
export type MapExitToward = "north" | "south";

/**
 * Where a label sits: a real latitude/longitude, or (`at`) the name of a point
 * `scripts/build_map.mjs` measured off the official source map and recorded in
 * the artwork's `measured` table. Mahua Vann's gates use `at`: their only
 * authority is the forest department's signboard, so their positions are what
 * the build measured there — never numbers retyped here to drift from it.
 */
export type MapWhere = { readonly lat: number; readonly lon: number } | { readonly at: string };

/**
 * Which zone a park gate enters by, which decides its mark: a **core** gate is a
 * square and a **buffer** gate a triangle (the Mahua team, 24 Dec 2026: "we
 * represent the Core Gates with a square and buffer gates with Triangles"). The
 * legend says so, so a gate's name carries neither word.
 */
export type GateTier = "core" | "buffer";

type MapLabelFields = MapWhere & {
  readonly text: string;
  /** Which side of its mark the words sit — see `MapLabelSide`. Ignored by an `exit`. */
  readonly side?: MapLabelSide;
  /** A second line under the first — the Maharashtra pointer's list of gates. */
  readonly detail?: string;
  /** An `exit` label's arrow: which way the highway leaves the map. Its anchor is the arrow's tail. */
  readonly toward?: MapExitToward;
  /**
   * Drawn from `lg` up only, exactly as a town is — named in the copy rather
   * than left to `declutterMobile`. That pass models a word's width at
   * `AVG_CHAR_WIDTH_EM`, tuned on Mahua Vann and kept as it is so Vann's phone
   * map does not change; on Mahua Tola the real words are about twice that wide,
   * and Tadoba's northern gates sit 15–20 px apart at 390 px — closer than their
   * words are tall — so the pass keeps words that `scripts/check_maps.mjs`, which
   * measures the real ones, finds colliding (21 Dec 2026).
   */
  readonly desktopOnly?: true;
  /**
   * A label on a leader line (`callout`), or a zone's name, only: its words
   * (and leader) are drawn from the live stylesheet's `sm` (640 px) up, hidden
   * on a phone; a gate's mark shows at every width, as every gate's does. The
   * stylesheet carries `sm:inline-block`, and any display but `none` draws an
   * SVG `<g>`, so a tablet can show names a phone has no room for (Mahua Tola's
   * buffer gates in the cream margins, and its core's zones, 24 Dec 2026).
   * Checked at the `sm` type size, its largest from 640 px up, by
   * scripts/check_maps.mjs.
   */
  readonly fromTablet?: true;
  /**
   * A label on a leader line (`callout`) only: the name as it reads below `lg`,
   * the start of `text` — "Kolara" for "Kolara Gate". The rest of `text` shows
   * from `lg` up. Below `lg` the words are about twice their size in map units,
   * and the key already says which marks are gates.
   */
  readonly short?: string;
  /** The words away from the mark, on a leader line — see `MapCallout`. */
  readonly callout?: MapCallout;
  /**
   * A gate only, below `lg` only: how far its MARK stands off its point at the
   * phone's type size, in viewBox units, shrinking in proportion as the type
   * steps down to `lg` and gone from `lg` up, where every mark sits exactly on
   * its point. Below `lg` the marks are drawn twice their `lg` size in map units
   * (see `GateMark`), and on Mahua Tola some gates sit closer together than
   * that: Pangadi and its buffer gate 6 px apart at 390 px, Moharli and Junona
   * 8 px, Madnapur 3 px from the lodge's spot. Moving a mark a few pixels apart
   * on a phone is the cartographer's displacement; shrinking it would make a
   * square and a triangle one dot again (24 Dec 2026).
   */
  readonly markShift?: { readonly dx: number; readonly dy: number };
};

/**
 * A label is a gate (and then it says which zone it enters by — `gate` is
 * required, so a gate label cannot be written without a tier), or it is
 * anything else (and then it cannot carry one). A union rather than an optional
 * field: the compiler, not a test, is what makes a tierless gate impossible.
 */
export type MapLabelCopy = MapLabelFields &
  (
    | { readonly kind: "gate"; readonly gate: GateTier }
    | { readonly kind: Exclude<MapLabelKind, "gate">; readonly gate?: never }
  );

/** A label projected into the artwork's own box, as fractions 0–1 — what `declutterMobile` measures. */
export type PlacedLabel = {
  readonly text: string;
  readonly kind: MapLabelKind;
  /** A gate's tier. Absent on every other kind, and on the lodge as `declutterMobile` models it. */
  readonly gate?: GateTier;
  readonly x: number;
  readonly y: number;
  readonly side?: MapLabelSide;
  readonly detail?: string;
  readonly toward?: MapExitToward;
  readonly desktopOnly?: true;
  readonly fromTablet?: true;
  readonly short?: string;
  readonly callout?: MapCallout;
  readonly markShift?: { readonly dx: number; readonly dy: number };
};

export type MapLegendEntryCopy = {
  readonly swatch: "core" | "park" | "water" | "highway" | "road" | "coreGate" | "bufferGate" | "town";
  readonly text: string;
};

export type PropertyMapCopy = {
  readonly heading: TwoTone;
  readonly art: keyof typeof ART;
  readonly labels: readonly MapLabelCopy[];
  /**
   * The lodge itself — drawn as the brand's flower at the client's own Google
   * Maps pin, its name beside it.
   *
   * With a `callout`, the flower and the name move into a small box off the
   * park, at that point (the box's top-left corner, in viewBox units), and a
   * hairline arrow runs from the box to a ring on the pin, which does not move.
   * The Mahua team, 24 Dec 2026, for Mahua Tola, whose park is now drawn with
   * every gate: "write Mahua Tola with our logo somewhere outside the frame of
   * the park … a box and then with an arrow saying this is where we are". The
   * box grows right and down from its corner as the type does below `lg`.
   */
  readonly lodge: {
    readonly text: string;
    readonly lat: number;
    readonly lon: number;
    readonly callout?: { readonly x: number; readonly y: number };
  };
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

/**
 * A gate label's tier. The type already makes a tierless gate impossible; this
 * is the same rule for copy that got past it (an `as`, a JSON import) — failing
 * loudly rather than drawing a square for a gate nobody classified.
 */
function tierOf(l: { text: string; gate?: GateTier }): GateTier {
  if (l.gate !== "core" && l.gate !== "buffer") {
    throw new Error(`Gate "${l.text}" has no tier: say whether it is a core or a buffer gate.`);
  }
  return l.gate;
}

/**
 * `short` is drawn by a label on a leader line only, `fromTablet` by one of
 * those or a zone's name, and `short` must be the start of the name. Copy that
 * breaks either fails loudly here rather than drawing a label that silently
 * ignores them — a gate drawn any other way hides its mark with its words.
 */
function checkPhoneForms(l: MapLabelCopy): void {
  if (l.fromTablet && !l.callout && l.kind !== "zone")
    throw new Error(`"${l.text}": fromTablet is for a label on a leader line (callout) or a zone's name only.`);
  if (l.short !== undefined && (!l.callout || l.kind === "zone"))
    throw new Error(`"${l.text}": short is for a label on a leader line (callout) only.`);
  if (l.fromTablet && l.desktopOnly) throw new Error(`"${l.text}": fromTablet and desktopOnly contradict each other.`);
  if (l.short !== undefined && (!l.short || !l.text.startsWith(l.short) || l.short === l.text))
    throw new Error(`"${l.text}": its short form "${l.short}" must be a shorter start of its name.`);
}

export function placeLabels(labels: readonly MapLabelCopy[], art: MapArt): PlacedLabel[] {
  return labels.map((l) => {
    checkPhoneForms(l);
    return {
      text: l.text,
      kind: l.kind,
      ...(l.kind === "gate" ? { gate: tierOf(l) } : {}),
      side: l.side,
      detail: l.detail,
      ...(l.toward ? { toward: l.toward } : {}),
      ...(l.desktopOnly ? { desktopOnly: l.desktopOnly } : {}),
      ...(l.fromTablet ? { fromTablet: l.fromTablet } : {}),
      ...(l.short !== undefined ? { short: l.short } : {}),
      ...(l.callout ? { callout: l.callout } : {}),
      ...(l.markShift ? { markShift: l.markShift } : {}),
      ...placePoint(l, art),
    };
  });
}

/**
 * Region fills, in the cream palette. A map draws only the regions its artwork carries.
 *
 * `core` is drawn ON TOP of `park` (a core zone is inside its reserve), so what a
 * visitor sees there is the two tints stacked: 1 − (1 − 0.1)(1 − 0.27) ≈ 0.34 —
 * the same depth the water tint has always had, which is why `SWATCH.core` below,
 * drawn alone on cream, is 0.34 and not 0.27. Darkened 24 Dec 2026 at the Mahua
 * team's request ("the core should be in dark grey", their reference map drawing
 * it as dark green over a light buffer); it was 0.2 when it last shipped. Mahua
 * Vann's artwork has no `core`, so this changes nothing on that map.
 */
const REGION = [
  { key: "park", fill: "var(--text)", opacity: 0.1 },
  { key: "core", fill: "var(--text)", opacity: 0.27 },
  { key: "water", fill: "var(--text)", opacity: 0.34 },
] as const;

/**
 * Road line widths in px ON SCREEN, whatever size the map renders at
 * (`vector-effect: non-scaling-stroke`). The old maps drew the road as a traced
 * filled shape; it is a line now because it is drawn through waypoints.
 */
const ROAD = { highway: 5, local: 2 } as const;

/**
 * The zone lines' width in px ON SCREEN (`vector-effect: non-scaling-stroke`),
 * where an artwork carries `lines.zones` — Mahua Tola's core, divided as the
 * Mahua team's own map divides it (24 Dec 2026). Drawn in the page's cream,
 * as that map draws them in white over its dark core: a hairline the core's
 * tint shows through either side of, under every mark and label.
 */
const ZONE_LINE = 1.25;

/**
 * A gate's mark, by tier, in the units of the map's own `lg`-and-up drawing: a
 * core gate is a square 8 units a side (what every gate was before 24 Dec 2026),
 * a buffer gate an equilateral triangle 9 a side, point up. The triangle is the
 * lesser mark — about half the square's area (35 against 64) — as the Mahua
 * team called buffer gates "the smaller gates", but it is wider (9 against 8)
 * and keeps three corners at any size, so it cannot be read as a dot. Both are
 * centred on the gate's point by their CENTROID, so a mark never moves the gate
 * it names: the square's centre is the point, and so is the triangle's.
 */
export const GATE_MARK_SIDE = { core: 8, buffer: 9 } as const;

/** Half the mark's width (its widest extent from the gate's point), in the same units. */
export const gateMarkHalfWidth = (tier: GateTier) => GATE_MARK_SIDE[tier] / 2;

/**
 * THE one place a gate's mark is drawn — the map's marks and the legend's
 * figures both come from here, so a legend can never show a shape the map does
 * not. `unit` scales the `GATE_MARK_SIDE` figures: 1 for the legend (a pixel is
 * a unit there) and `1 / LG_FONT_PX.gate` for the map, whose marks are sized in
 * em of the label's own type (see `GateMark`). Centred on the origin.
 */
function GateShape({ tier, unit }: { tier: GateTier; unit: number }) {
  const side = GATE_MARK_SIDE[tier] * unit;
  if (tier === "core") {
    return <rect x={-side / 2} y={-side / 2} width={side} height={side} fill="var(--accent)" />;
  }
  const r = (v: number) => +v.toFixed(5);
  const height = (side * Math.sqrt(3)) / 2;
  // Apex two thirds of the height above the centroid, base one third below it.
  const points = [
    [0, (-2 * height) / 3],
    [side / 2, height / 3],
    [-side / 2, height / 3],
  ]
    .map(([x, y]) => `${r(x)},${r(y)}`)
    .join(" ");
  return <polygon points={points} fill="var(--accent)" />;
}

/**
 * A gate's mark ON THE MAP, sized in em of the label's own type rather than in
 * viewBox units.
 *
 * Why: the drawing is scaled by (rendered width ÷ viewBox width), and on a phone
 * that is 0.43 on Mahua Vann, so a mark fixed at 8 units rendered 3.4 px (4.1 px
 * on Tola) — too small for a square and a triangle to be told apart. The
 * labels' type already steps up below `lg` to hold ITS rendered size
 * (`LABEL_TEXT_SIZE`), so the mark rides the same classes: a nested `<svg>`
 * carrying the label's own size class, `1em` square, its content drawn in em.
 * From `lg` up the type is 11 units and the mark is 8 / 11 em = exactly 8 units,
 * as it always was; below it the mark grows with the type (7.5 px at 390 px on
 * Vann, 9.0 px on Tola). Only classes the label already carries, so nothing
 * here needs a rule the live site's stylesheet lacks.
 *
 * `data-gate` names the tier, for the rig and the tests.
 *
 * The mark's size is tied to the `emphasis` class whatever tier its label's
 * WORDS are set in (since 24 Dec 2026 a Mahua Tola core gate's words are set a
 * size up, and a buffer gate's a size down): a square stays 8 units and a
 * triangle 9 from `lg` up on every map.
 *
 * A `shift` (`MapLabelCopy.markShift`) moves the mark below `lg` only: its
 * nested viewport moves by `a` em while a wrapper moves it back by `a` em at
 * `lg`'s own type size, so the two cancel from `lg` up and the mark stands
 * `a × (size − 11)` units off its point below it — `shift` at the phone's 24.
 */
function GateMark({ tier, shift }: { tier: GateTier; shift?: { dx: number; dy: number } }) {
  const span = MOBILE_FONT_PX.gate - LG_FONT_PX.gate;
  const a = shift ? { x: shift.dx / span, y: shift.dy / span } : { x: 0, y: 0 };
  const mark = (
    <svg
      data-gate={tier}
      className={LABEL_TEXT_SIZE.emphasis}
      x={`${-0.5 + a.x}em`}
      y={`${-0.5 + a.y}em`}
      width="1em"
      height="1em"
      viewBox="-0.5 -0.5 1 1"
      aria-hidden="true"
    >
      <GateShape tier={tier} unit={1 / LG_FONT_PX.gate} />
    </svg>
  );
  if (!shift) return mark;
  return <g transform={`translate(${-a.x * LG_FONT_PX.gate} ${-a.y * LG_FONT_PX.gate})`}>{mark}</g>;
}

/**
 * What each legend key draws, and how — not just a fill and an opacity.
 *
 * **Until 10 Aug 2026 (the whole-branch review's fix wave) every swatch
 * rendered as the same `rounded-full` dot**, regardless of what it named: a
 * region tint (an area, not a point), a road (a line, not a point) and a
 * park gate all drew one indistinguishable circle, `gate` and `road` were
 * *the same colour at the same opacity* so "Main road" and "Park entry
 * gate" were one mark in the key twice, and `zone` had no entry at all —
 * Tola's four numbered safari zones were unkeyed. `mark` now says which
 * shape `LegendMark` below actually draws, so the key reads as what is on
 * the artwork rather than as a row of identical dots.
 *
 * Dec 2026: `zone` and `village` retired with the old maps; `highway`, `road` and `town` added.
 */
const SWATCH: Record<
  MapLegendEntryCopy["swatch"],
  { fill: string; opacity: number; mark: "region" | "highway" | "road" | "gate" | "town"; tier?: GateTier }
> = {
  park: { fill: "var(--text)", opacity: 0.1, mark: "region" },
  // The core's ON-MAP depth, not its own fill: on the map it sits over the
  // park's 0.1 (see `REGION`), and a legend swatch sits on bare cream.
  core: { fill: "var(--text)", opacity: 0.34, mark: "region" },
  water: { fill: "var(--text)", opacity: 0.34, mark: "region" },
  highway: { fill: "var(--accent)", opacity: 0.95, mark: "highway" },
  road: { fill: "var(--accent)", opacity: 0.9, mark: "road" },
  // Solid, small, filled — each matches its gate's marker on the map exactly,
  // because both are drawn by the one `GateShape` below.
  coreGate: { fill: "var(--accent)", opacity: 1, mark: "gate", tier: "core" },
  bufferGate: { fill: "var(--accent)", opacity: 1, mark: "gate", tier: "buffer" },
  // Matches the town marker drawn below exactly — `<circle r="3"
  // fill="var(--text)" />` with no `fillOpacity`, i.e. full opacity.
  town: { fill: "var(--text)", opacity: 1, mark: "town" },
};

/**
 * Draws the legend key's own small figure of what a swatch means — a
 * square for a core gate, a triangle for a buffer gate (both from `GateShape`,
 * the map's own), a thick line for the highway, a thin one for a road,
 * a circle for a town, a filled block for a region tint. A
 * plain inline `<svg>` rather than a styled `<span>`, because a road and a
 * region tint cannot both be expressed as a background colour on a
 * rounded box: one is a line, the other an area.
 */
function LegendMark({ swatch }: { swatch: MapLegendEntryCopy["swatch"] }) {
  const s = SWATCH[swatch];
  return (
    <svg aria-hidden="true" width="16" height="12" className="block shrink-0" viewBox="0 0 16 12">
      {s.mark === "region" && (
        <rect
          x="1"
          y="2"
          width="14"
          height="8"
          fill={s.fill}
          fillOpacity={s.opacity}
          {...(swatch === "water" ? { stroke: "var(--text)", strokeOpacity: 0.5, strokeWidth: 1 } : {})}
        />
      )}
      {s.mark === "highway" && <line x1="1" y1="6" x2="15" y2="6" stroke={s.fill} strokeOpacity={s.opacity} strokeWidth="3.5" />}
      {s.mark === "road" && <line x1="1" y1="6" x2="15" y2="6" stroke={s.fill} strokeOpacity={s.opacity} strokeWidth="1.5" />}
      {s.mark === "gate" && s.tier && (
        // The key's own figure, 1:1 with the map's marks at `lg` and up (one unit
        // is a pixel here, as it is a viewBox unit there), centred in the swatch.
        <g transform="translate(8 6)">
          <GateShape tier={s.tier} unit={1} />
        </g>
      )}
      {s.mark === "town" && <circle cx="8" cy="6" r="3" fill={s.fill} fillOpacity={s.opacity} />}
    </svg>
  );
}

/**
 * Label type sizes, in the artwork's own viewBox user-units — **not** CSS
 * pixels. A `font-size` set on an SVG `<text>` (whether the JSX `fontSize`
 * attribute or a CSS rule from a class) is resolved inside the coordinate
 * system the ancestor `<svg viewBox>` establishes, exactly like `x`, `y` or
 * `r`: the whole subtree is scaled by (rendered width ÷ viewBox width), so
 * a fixed `fontSize={10}` looks fine wherever that ratio is near 1 and
 * shrinks in lock-step everywhere it is not.
 *
 * **That ratio was never near 1 on a phone.** `PropertyMap`'s `<svg>` is
 * `w-full` over a fixed `viewBox`, and below `lg` it fills the single
 * content column at whatever width the viewport leaves it — 342px of 800
 * viewBox units on Mahua Vann at 390px wide (a ×0.43 scale), 342px of 660
 * on Mahua Tola (×0.52). A `fontSize={10}` label rendered at ~4.3px and
 * ~5.2px respectively: legible nowhere, confirmed by opening the review's
 * own screenshots rather than assumed from the arithmetic alone.
 *
 * The fix is the same shape as the artwork's own coordinates: numbers
 * relative to what is actually rendered, not a single constant. Four tiers
 * matching Tailwind's own breakpoints hold the *rendered* size roughly
 * constant across the widths the map is actually shown at — bigger raw
 * numbers below `lg`, where the drawing itself is smaller, tapering back to
 * the original 10/11/12 from `lg` up, where the drawing was already close
 * to or above its native size and the original numbers already read well.
 * Checked against real screenshots at 390/768/1440 for both properties, not
 * decided by this arithmetic alone — see the task's final fix report.
 */
export const LABEL_TEXT_SIZE = {
  /** `gate` — the busiest mark on either map, sized a step above the rest. */
  emphasis: "text-[24px] sm:text-[17px] md:text-[13px] lg:text-[11px]",
  /** `water`, `town`, `road`, the scale and the compass `N`. */
  normal: "text-[22px] sm:text-[16px] md:text-[12px] lg:text-[10px]",
  /** The lodge's own name — the map's single most important word. */
  lodge: "text-[26px] sm:text-[18px] md:text-[14px] lg:text-[12px]",
} as const;

export type LabelTier = keyof typeof LABEL_TEXT_SIZE;

/**
 * Each tier's size at the phone's base tier and at `lg`, in viewBox units — the
 * numbers `LABEL_TEXT_SIZE`'s class strings set, as plain numbers, because
 * Tailwind's scanner needs the strings literal. `PropertyMap.test.tsx` holds
 * the two in step.
 */
export const TIER_PX = {
  emphasis: { phone: 24, lg: 11 },
  normal: { phone: 22, lg: 10 },
  lodge: { phone: 26, lg: 12 },
} as const satisfies Record<LabelTier, { phone: number; lg: number }>;

/**
 * THE one place a label's type size is decided, from its kind and its gate's
 * tier — what the drawing sets it in, and what `labelSpanPx` and
 * `declutterMobile` measure it at.
 *
 * A gate's words are the `emphasis` tier, a step above the rest. A gate whose
 * words stand off on a leader line (`callout`, Mahua Tola since 24 Dec 2026) is
 * set by its tier instead, as the Mahua team asked — "smaller font for Buffer
 * Gates and slightly bigger font for the Core gates to create importance": a
 * core gate a step up, at the lodge's own size, and a buffer gate a step down,
 * at the `normal` size (10 units from `lg` up, where all but one of Tola's
 * buffer names show, and the same size wherever one shows below it). Mahua
 * Vann's gates carry no `callout`, so its words keep the one size they had.
 * Everything else, a zone's name included, is `normal`.
 */
export function labelTier(l: { kind: MapLabelKind; gate?: GateTier; callout?: MapCallout }): LabelTier {
  if (l.kind !== "gate") return "normal";
  if (!l.callout) return "emphasis";
  return l.gate === "core" ? "lodge" : "normal";
}

/**
 * The park, drawn in the page's own ink.
 *
 * It answers "five kilometres from Turia Gate" the way the sentence cannot,
 * and it is the strongest thing distinguishing the two property pages from
 * each other — two different forests, drawn.
 *
 * **Static by construction.** No animation, so nothing to disable under
 * `prefers-reduced-motion`, and it renders identically with scripting off.
 * The region paths come from `lib/*-map-art.ts`, generated from the client's
 * artwork; every word on it comes from `content/`.
 *
 * **`tight` + a wider map column, Task 15 (9/10 Aug 2026).** At 0.79/0.89 of
 * a 900px screen, both maps are shorter than one, so `measure_density.mjs`
 * scores each on the single window centred over it — `vann-where` measured
 * 56.9% empty (`tola-where` 44.5%, inside the ceiling but close enough to
 * benefit from the same fix). `ChapterSurface`'s `tight` rhythm takes back
 * padding the same way `OpeningColumn`'s does. The map's own column widens
 * from `lg:col-span-8` to `lg:col-span-10` (the facts/legend column narrows
 * 4→2) — the drawn regions scale with it since the `<svg>` is `w-full` over
 * a fixed `viewBox`, so this is real artwork covering more of the screen, not
 * a wider box around the same drawing. A first pass at `lg:col-span-9`
 * (measured, not assumed) only brought `vann-where` to 46.9%, still just over
 * the ceiling, so the column widened again rather than declared close
 * enough.
 *
 * **Legible below `lg`, whole-branch review fix wave (10 Aug 2026).** The
 * density fix above made both maps bigger on a wide screen; it did nothing
 * for a phone, where the same `<svg>` scales *down* to fit a single narrow
 * column and both the type (`LABEL_TEXT_SIZE`) and the label count
 * (`declutterMobile`, below) had never been checked against that. See both
 * comments for the mechanism and the task's final fix report for what the
 * result looks like at 390/768/1440.
 */

/**
 * The 390px column the review's own screenshots are judged against — see
 * `LABEL_TEXT_SIZE`'s comment for where the number comes from (a 390px
 * viewport less the section's own `px-6` padding).
 */
const MOBILE_COLUMN_PX = 342;

/**
 * Base-tier mobile font sizes, in viewBox user-units — the same "24"/"22"
 * `LABEL_TEXT_SIZE` sets for `<lg` in its own Tailwind class strings.
 * Duplicated as plain numbers rather than read out of that object because
 * Tailwind's build-time scanner needs the class strings themselves to stay
 * literal; `PropertyMap.test.tsx` holds the two in step so they cannot
 * drift apart silently.
 */
export const MOBILE_FONT_PX = { gate: TIER_PX.emphasis.phone, other: TIER_PX.normal.phone } as const;

/**
 * The same sizes at `LABEL_TEXT_SIZE`'s `lg` tier, plain numbers for the same
 * reason. A gate's mark and the gap to its words are set in em of exactly this
 * size (`GateMark`, `GATE_WORD_OFFSET`), so that from `lg` up they come out at
 * their drawn size in viewBox units; the two must not drift apart, and
 * `PropertyMap.test.tsx` holds them in step too (24 Dec 2026).
 */
export const LG_FONT_PX = { gate: TIER_PX.emphasis.lg, other: TIER_PX.normal.lg } as const;

/**
 * A leader line's end, as a function of the type size: `c + t × size`, in
 * viewBox units from the gate's point. It is exactly `callout.dx/dy` at `lg`'s
 * size and exactly `callout.phone` at the phone's (see `MapCallout`); `t` is
 * what makes the drawing do that with no class the live stylesheet lacks — an
 * offset of `t` em moves with whatever size the label's class sets.
 */
export function calloutAt(callout: MapCallout, tier: LabelTier): { c: { x: number; y: number }; t: { x: number; y: number } } {
  const { phone, lg } = TIER_PX[tier];
  const p = callout.phone ?? callout;
  const t = { x: (p.dx - callout.dx) / (phone - lg), y: (p.dy - callout.dy) / (phone - lg) };
  return { c: { x: callout.dx - t.x * lg, y: callout.dy - t.y * lg }, t };
}

/**
 * How a callout's words sit off the end of their leader, in em of their own
 * size: a hair of air (`gap`) on their side, and their caps centred on it
 * (`centre`, their baseline that far below it). Cinzel's capitals stand ~0.7
 * em; its small capitals lower.
 */
const CALLOUT_WORDS = { gap: 0.28, centre: 0.33 } as const;

/** A leader line: ink, a hairline in px on screen, under the words' cream halo. */
const LEADER = { opacity: 0.55, width: 0.85 } as const;

/**
 * The lodge's box (`PropertyMapCopy.lodge.callout`), in em of the `lodge` tier:
 * the flower, then the name, inside a hairline border. `width` holds "Mahua
 * Tola" or "Mahua Vann" at the name's 0.14 em letter-spacing (7.8 em, measured
 * in Cinzel), with `pad` either side.
 */
const LODGE_BOX = { pad: 0.35, flower: 1.3, gap: 0.3, width: 10, height: 1.9, baseline: 1.31 } as const;

/**
 * The lodge's spot and the arrow to it, in em of the `emphasis` tier — the
 * gates' own class, so the ring grows below `lg` exactly as a gate's mark
 * does: `ring` its radius, `dot` the centre's, `head`/`halfHead` the arrow's
 * head (the north arrow's shape, smaller).
 */
const LODGE_SPOT = { ring: 0.32, dot: 0.1, head: 0.32, halfHead: 0.2 } as const;

/**
 * Where an `exit` label's words start under (or, for one leaving south, over)
 * its arrow's tail, which sits on the anchor: `EXIT_GAP` viewBox units past it,
 * then, under the arrow, hanging `EXIT_DY_EM` of their own size — so the words
 * stand further off on a phone, where the type is twice its desktop size in
 * map units.
 */
const EXIT_GAP = 3;
const EXIT_DY_EM = 1;

/** An exit arrow (a highway leaving the map): its length and head, viewBox units. */
const EXIT_ARROW = { length: 14, head: 4, headLength: 5 } as const;

/**
 * A rough average character advance for this label font, in em — enough to
 * tell a short name from a long one for decluttering purposes, not a
 * typographically exact figure. It was picked in August 2026 against two pairs
 * on the screenshots of the maps of the time: low enough that "Jamtara Gate"
 * and "Karmajhiri Gate" (Mahua Vann, genuinely fine side by side) did not
 * collide, high enough that Tola's "Irai Dam Backwaters" and "Moharli"
 * (genuinely overlapping) did. The backwaters left the map on 24 Dec 2026 and
 * Tola's gates moved onto leader lines, which `declutterMobile` leaves alone;
 * the figure is kept as calibrated so Vann's phone map does not change (see
 * `desktopOnly`).
 */
const AVG_CHAR_WIDTH_EM = 0.27;

/** A label drawn beside a mark of its own (a gate's square or triangle, a town's dot). */
const isMarked = (kind: MapLabelKind) => kind === "gate" || kind === "town";

/**
 * How far from a gate's point its words start, beside it, in the units of the
 * `lg`-and-up drawing (a core square reaches 4, so 4 of air). The gate's words
 * are set in EM of their own size — 8 / `LG_FONT_PX.gate` — so below `lg`,
 * where the type and the mark both grow (see `GateMark`), the gap grows with
 * them and a label never sits on its own mark. A town's dot keeps the plain 8.
 */
const GATE_WORD_OFFSET = 8;

/** What `units` of the `lg` drawing become at the phone's type size — a gate's mark and word offset scale as one. */
const atPhoneType = (units: number) => (units / LG_FONT_PX.gate) * MOBILE_FONT_PX.gate;

/** A label whose words are CENTRED on its anchor: an exit's, under (or over) its arrow. */
const isCentred = (l: { kind: MapLabelKind }) => l.kind === "exit";

/**
 * How far a label's own text actually reaches from its anchor, rendered at
 * `MOBILE_COLUMN_PX` — rightward for the default "start" anchor, leftward for a
 * `side: "left"` label's "end". (An exit's centred words are measured by
 * `labelSpanPx` directly.) A point-radius check treats every label as the
 * same small dot; two labels sitting on the same row but 50px apart never
 * collide by that measure, however long the first one's *name* runs — as
 * Tola's twenty-character "Irai Dam Backwaters" once ran straight through
 * "Moharli" a couple of gate-widths to its right (August 2026).
 */
export function labelReachPx(l: PlacedLabel, scale: number): number {
  const fontPx = TIER_PX[labelTier(l)].phone * scale;
  // A tiered gate's words start `GATE_WORD_OFFSET` em-scaled past its point. The
  // untiered `kind: "gate"` entry is the lodge as `declutterMobile` models it,
  // whose own mark and words did not change: it keeps the plain 8.
  const markerGap = l.gate ? atPhoneType(GATE_WORD_OFFSET) * scale : isMarked(l.kind) ? 8 * scale : 0;
  // `detail` is not counted: it only renders from `lg` up (see the label's
  // <tspan>), and this pass only decides what a PHONE shows.
  return markerGap + l.text.length * AVG_CHAR_WIDTH_EM * fontPx;
}

/**
 * The horizontal stretch a label's words cover at phone width, in rendered px,
 * and its row. A left-side label's words run LEFT from its mark — the old pass
 * assumed every label ran right, which a right-edge gate set to "left" breaks.
 * An exit's words span both ways from its anchor, and their row is where they
 * hang — under (north) or over (south) the exit's arrow — not the anchor's own
 * row.
 */
export function labelSpanPx(
  l: PlacedLabel,
  scale: number,
  width: number,
  height: number,
): { x0: number; x1: number; y: number } {
  const px = l.x * width * scale;
  const y = l.y * height * scale;
  if (isCentred(l)) {
    const fontPx = TIER_PX[labelTier(l)].phone * scale;
    const half = (l.text.length * AVG_CHAR_WIDTH_EM * fontPx) / 2;
    // The words' middle: past the gap, then about half their own height.
    const drop = EXIT_GAP * scale + 0.5 * EXIT_DY_EM * fontPx;
    return { x0: px - half, x1: px + half, y: l.toward === "south" ? y - drop : y + drop };
  }
  const reach = labelReachPx(l, scale);
  // The mark's own half-width on the row: a tiered gate's, at phone type size.
  const mark = l.gate ? atPhoneType(gateMarkHalfWidth(l.gate)) * scale : isMarked(l.kind) ? 4 * scale : 0;
  return l.side === "left" ? { x0: px - reach, x1: px + mark, y } : { x0: px - mark, x1: px + reach, y };
}

/**
 * Which labels to drop below `lg`, where a phone has no room for them all — on
 * top of every `town` and `desktopOnly` label, hidden there by name. Gates,
 * roads, water and an `exit` take part; a `fromTablet` label and a label on a
 * leader line (`callout`) do not (see the walk below).
 *
 * A plain greedy pass, deterministic and free of client JS (this component is
 * a server component; the drop set is baked into the HTML): walk `labels` in
 * the order they are declared, and keep a label unless the span its words
 * cover at `MOBILE_COLUMN_PX`, the narrowest width the map is shown at
 * (`labelSpanPx`: right from its mark, left for a `side: "left"` label, both
 * ways for an exit's), overlaps the span of one already kept on the same row.
 * Two labels of different kinds get a smaller vertical allowance than two of
 * the same kind: a gate and a water name already look different (a mark
 * beside upright type, against dim italic with no mark), and an early version
 * that gave every kind the same allowance suppressed every water name near a
 * gate, which are exactly the names that orient a visitor.
 *
 * That makes **array order the priority** — whichever of two colliding labels
 * is declared first survives — so the content files declare first among their
 * gates the one each page's getting-there row names: Turia on Mahua Vann,
 * Madnapur on Mahua Tola (Kolara until 24 Dec 2026). A cluster that has to
 * lose labels loses the least important ones in it, not whichever a mechanical
 * pass happened to reach first.
 *
 * **The lodge is priority zero** (27 Aug 2026). It is not a `MapLabelCopy`, and
 * until then the pass never saw it: at 390 px on Mahua Vann, "Turia Gate" ran
 * straight through "Mahua Vann" on the same row — the same failure family as
 * the 4.3 px labels of 9 August (`DECISIONS.md` §2 #29), a mark the pass had
 * never been taught to declutter against. It now seeds `kept` before the walk
 * begins, modelled as what it looks like, an upright name beside a mark (this
 * function adds `kind: "gate"` for the span and row formulas). With a
 * `callout` (Mahua Tola, 24 Dec 2026) its name is in a box off the park, and
 * the box itself is what a label may not run into. Only labels are ever
 * dropped, never the lodge: it is the one mark the page is about.
 *
 * What it drops today, read off the built pages (25 Dec 2026): on Mahua Vann,
 * "Jamtara Gate" and "Khawasa Gate"; on Mahua Tola, nothing. Every Tola gate
 * stands on a leader line and every zone name is `desktopOnly` or
 * `fromTablet`, so the one Tola label the pass still weighs is NH 353E's exit,
 * and scripts/check_maps.mjs, not this estimate, judges the rest.
 *
 * History. Growing the type (`LABEL_TEXT_SIZE`) fixed the August 2026 Vann map
 * outright and made that Tola map worse: sixteen gates, four zones and five
 * water features, several within a few dozen rendered pixels of each other,
 * where bigger type collides harder than small type does. An earlier version
 * compared the average of two labels' reach rather than their spans, and so
 * flagged "Jamtara Gate" and "Karmajhiri Gate" on Vann as a false collision:
 * two long names on one row, neither reaching the other's anchor.
 *
 * Exported for the test only — not a public API of this module.
 */
export function declutterMobile(
  labels: readonly PlacedLabel[],
  width: number,
  height: number,
  /**
   * The lodge, in the shape this pass needs it in — not a label (see the
   * comment above), so a narrower type than that: just the three fields the
   * placed lodge carries. `kind: "gate"` is added inside this function, at the
   * one place it is needed, rather than asked of every caller.
   */
  lodge: {
    readonly text: string;
    readonly x: number;
    readonly y: number;
    /** `PropertyMapCopy.lodge.callout`: the box's corner, in viewBox units. */
    readonly callout?: { readonly x: number; readonly y: number };
  },
): ReadonlySet<PlacedLabel> {
  const scale = MOBILE_COLUMN_PX / width;
  const rowPx = MOBILE_FONT_PX.gate * scale * 1.3; // a generous single line-height
  // With a `callout` (24 Dec 2026) the lodge's name is not beside its spot but
  // in a box off the park, and the box is what a label must not run into: its
  // real extent at the phone's size, not a word's row. It is priority zero in
  // the same way the lodge's name is below.
  const box = lodge.callout && {
    x0: lodge.callout.x * scale,
    y0: lodge.callout.y * scale,
    x1: (lodge.callout.x + LODGE_BOX.width * TIER_PX.lodge.phone) * scale,
    y1: (lodge.callout.y + LODGE_BOX.height * TIER_PX.lodge.phone) * scale,
  };
  // Priority zero: see the comment above. Seeded before the walk below ever
  // starts, so every real label is checked against the lodge from its very
  // first comparison — the lodge can suppress a label, never the reverse.
  const kept: PlacedLabel[] = box ? [] : [{ text: lodge.text, x: lodge.x, y: lodge.y, kind: "gate" }];
  const dropped = new Set<PlacedLabel>();
  for (const l of labels) {
    if (l.kind === "town" || l.desktopOnly) continue; // hidden below lg altogether
    // Hidden on a phone altogether, and shown from a tablet up where
    // scripts/check_maps.mjs, not this phone-sized estimate, is its judge.
    if (l.fromTablet) continue;
    // A label on a leader line (`callout`) was laid out by hand, every width at
    // once, and scripts/check_maps.mjs holds it clear of every other word, mark
    // and line in a real browser — the rig, not this estimate, is its judge.
    // So the pass leaves it out: it is never dropped, and never drops another.
    if (l.callout) continue;
    const a = labelSpanPx(l, scale, width, height);
    const half = (TIER_PX[labelTier(l)].phone * scale) / 2;
    const hitsBox = box && a.x0 < box.x1 && box.x0 < a.x1 && a.y - half < box.y1 && box.y0 < a.y + half;
    const collides =
      hitsBox ||
      kept.some((k) => {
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

/** A length in em, rounded so the markup does not carry float noise. */
const em = (v: number) => `${+v.toFixed(5)}em`;
const units = (v: number) => +v.toFixed(3);

/**
 * A label whose words stand off its mark on a leader line (`MapLabelCopy.callout`,
 * Mahua Tola's gates since 24 Dec 2026). Drawn in three layers in its own `<g>`:
 * the leader, then the gate's mark over the leader's start, then the words, whose
 * cream halo opens a clean gap where the leader meets them.
 *
 * The leader and the words each sit in a nested `<svg>` carrying the label's own
 * size class and offset by `t` em (see `calloutAt`): that offset is what moves
 * the leader's end, and the words with it, as the type steps up below `lg`. The
 * leader runs from `-t` em inside it (the gate's point, at any size) to `c`.
 *
 * Below `lg`, a label shown there reads its `short` name where the copy gives
 * one, the rest of its name in a tspan the live stylesheet's `hidden lg:inline`
 * shows from `lg` up. A `desktopOnly` label is hidden below `lg` with its
 * leader, a `fromTablet` one below `sm`, and its mark stays: every gate is
 * marked at every width.
 */
function CalloutLabel({ l, at, hideBelowLg }: { l: PlacedLabel; at: { x: number; y: number }; hideBelowLg: boolean }) {
  const callout = l.callout as MapCallout;
  const tier = labelTier(l);
  const size = LABEL_TEXT_SIZE[tier];
  const { c, t } = calloutAt(callout, tier);
  const side = l.side ?? "right";
  const { gap, centre } = CALLOUT_WORDS;
  const words = side === "left" ? { x: -gap, y: centre } : { x: gap, y: centre };
  const hide = hideBelowLg ? "hidden lg:inline" : l.fromTablet ? "hidden sm:inline-block" : undefined;
  const short = !hideBelowLg && l.short ? l.short : null;
  return (
    <g transform={`translate(${units(at.x)} ${units(at.y)})`} data-label={l.text}>
      <g className={hide}>
        <svg x={em(t.x)} y={em(t.y)} overflow="visible" className={size} aria-hidden="true">
          <line
            data-leader=""
            x1={em(-t.x)}
            y1={em(-t.y)}
            x2={units(c.x)}
            y2={units(c.y)}
            stroke="var(--text)"
            strokeOpacity={LEADER.opacity}
            strokeWidth={LEADER.width}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </g>
      {l.kind === "gate" && <GateMark tier={tierOf(l)} shift={l.markShift} />}
      <g className={hide}>
        <svg x={em(t.x + words.x)} y={em(t.y + words.y)} overflow="visible" className={size}>
          <text
            x={units(c.x)}
            y={units(c.y)}
            textAnchor={side === "left" ? "end" : "start"}
            className="font-[family-name:var(--font-label)]"
            letterSpacing="0.08em"
            fill="var(--text)"
            stroke="var(--bg)"
            strokeWidth={3}
            strokeLinejoin="round"
            paintOrder="stroke"
            vectorEffect="non-scaling-stroke"
          >
            {short ?? l.text}
            {short && <tspan className="hidden lg:inline">{l.text.slice(short.length)}</tspan>}
          </text>
        </svg>
      </g>
    </g>
  );
}

/**
 * Letter-spacing for a zone's name. One value for all five, so they read as a
 * set: the most the Moharli zone admits, a strip ~52 units across where it is
 * widest, which turns away 0.06 em and up (scripts/check_maps.mjs, 24 Dec 2026).
 * The names read as areas by their ink, their missing mark and leader, and
 * their missing halo, not by being spaced wider than a gate's 0.08 em.
 */
const ZONE_TRACKING = "0.05em";

/**
 * A core zone's name (`kind: "zone"`, Mahua Tola since 24 Dec 2026: "simply
 * write the name of the zone inside the zone boundary"). No mark, no leader,
 * centred on its point — or on the point its `callout` moves it to — in ink,
 * letter-spaced, and with NO cream halo: on the core's tint a halo shows as a
 * pale fringe round every letter. The type is the `normal` tier, no bigger
 * than a buffer gate's name. Ink on the stacked core tint (~0.34 ink over
 * cream) measures above 4.5:1 on the page (scripts/check_maps.mjs). Shown
 * from `lg` up (`desktopOnly`), or from `sm` up (`fromTablet`) where the zone
 * holds the name at the `sm` type size. Mahua Tola names none on a phone,
 * where no zone holds its name at the phone's size.
 */
function ZoneName({ l, at }: { l: PlacedLabel; at: { x: number; y: number } }) {
  const off = l.callout ?? { dx: 0, dy: 0 };
  return (
    <g
      transform={`translate(${units(at.x + off.dx)} ${units(at.y + off.dy)})`}
      className={l.desktopOnly ? "hidden lg:inline" : l.fromTablet ? "hidden sm:inline-block" : undefined}
      data-label={l.text}
      data-zone=""
    >
      <text
        x="0"
        y="0"
        dy={em(CALLOUT_WORDS.centre)}
        textAnchor="middle"
        className={`font-[family-name:var(--font-label)] ${LABEL_TEXT_SIZE.normal}`}
        letterSpacing={ZONE_TRACKING}
        fill="var(--text)"
      >
        {l.text}
      </text>
    </g>
  );
}

/**
 * The lodge off the park (`PropertyMapCopy.lodge.callout`): a box on cream
 * holding the flower and the name, a hairline arrow from the box to the
 * client's pin, and a ring on the pin — an accent ring with a dot, unlike a
 * gate's square or triangle and a town's ink dot.
 *
 * The box is em of the `lodge` tier, anchored at its top-left corner, so it
 * grows right and down with the name below `lg`. The ring and the arrow's
 * head are em of the gates' own `emphasis` class, so the ring grows below `lg`
 * as a gate's mark does. The arrow leaves the `lg` box's edge, on the line
 * from its middle to the pin; it is drawn under the box, which hides however
 * much of it the larger phone box covers, and its tip stops on the ring at
 * every size: its nested `<svg>` sits the ring's own radius in em short of the
 * pin, so the shaft's far end moves into the box by the same amount.
 */
function LodgeCallout({
  text,
  spot,
  box,
}: {
  text: string;
  spot: { x: number; y: number };
  box: { x: number; y: number };
}) {
  const lg = TIER_PX.lodge.lg;
  const [bw, bh] = [LODGE_BOX.width * lg, LODGE_BOX.height * lg];
  const mid = { x: box.x + bw / 2, y: box.y + bh / 2 };
  const v = { x: spot.x - mid.x, y: spot.y - mid.y };
  const k = Math.min(v.x ? Math.abs(bw / 2 / v.x) : Infinity, v.y ? Math.abs(bh / 2 / v.y) : Infinity);
  const start = { x: mid.x + v.x * k, y: mid.y + v.y * k };
  const len = Math.hypot(spot.x - start.x, spot.y - start.y);
  const u = { x: (spot.x - start.x) / len, y: (spot.y - start.y) / len };
  const n = { x: -u.y, y: u.x };
  const { ring, dot, head, halfHead } = LODGE_SPOT;
  const reach = ring + 0.04; // the ring's radius and half its stroke
  const { pad, flower, gap, width: boxW, height: boxH, baseline } = LODGE_BOX;
  return (
    <g data-lodge-callout="">
      <g transform={`translate(${units(spot.x)} ${units(spot.y)})`}>
        <svg
          data-lodge-arrow=""
          x={em(-reach * u.x)}
          y={em(-reach * u.y)}
          overflow="visible"
          className={LABEL_TEXT_SIZE.emphasis}
          stroke="var(--accent)"
          strokeWidth={1.2}
          fill="none"
          aria-hidden="true"
        >
          <line x1={units(start.x - spot.x)} y1={units(start.y - spot.y)} x2="0" y2="0" vectorEffect="non-scaling-stroke" />
          <line x1="0" y1="0" x2={em(-head * u.x + halfHead * n.x)} y2={em(-head * u.y + halfHead * n.y)} vectorEffect="non-scaling-stroke" />
          <line x1="0" y1="0" x2={em(-head * u.x - halfHead * n.x)} y2={em(-head * u.y - halfHead * n.y)} vectorEffect="non-scaling-stroke" />
        </svg>
        <svg data-lodge-spot="" overflow="visible" className={LABEL_TEXT_SIZE.emphasis} aria-hidden="true">
          <circle r={em(ring)} fill="var(--bg)" stroke="var(--accent)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          <circle r={em(dot)} fill="var(--accent)" />
        </svg>
      </g>
      <svg data-lodge-box="" x={units(box.x)} y={units(box.y)} overflow="visible" className={LABEL_TEXT_SIZE.lodge}>
        <rect
          width={em(boxW)}
          height={em(boxH)}
          fill="var(--bg)"
          stroke="var(--accent)"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
        <image
          href="/brand/emblem-120.webp"
          x={em(pad)}
          y={em((boxH - flower) / 2)}
          width={em(flower)}
          height={em(flower)}
          /* The map's own `aria-label` names the lodge, and its name is real
             <text> beside this: a second announcement would read it twice. */
          aria-hidden="true"
        />
        <text
          x={em(pad + flower + gap)}
          y={em(baseline)}
          className="font-[family-name:var(--font-label)]"
          letterSpacing="0.14em"
          fill="var(--text)"
        >
          {text}
        </text>
      </svg>
    </g>
  );
}

export function PropertyMap({
  chapter,
  copy,
  surface = true,
  continues = false,
}: {
  chapter: PropertyChapter;
  copy: PropertyMapCopy;
  surface?: boolean;
  /**
   * This chapter is the second half of the one above it, and the seam between
   * them closes.
   *
   * The client's own words: *"the map is an extention to the first sections on
   * both the pages 01-The Forest and 01-The Reserve respectively"* (26 Aug
   * 2026). "Extension of" already has a defined meaning on this site — his
   * 19 Aug ruling on `04 · Mahua Philosophy` — and it is two things, not one:
   * the same cream, and no band of cream between. `content/mahua-vann.ts` and
   * `content/mahua-tola.ts` already dropped this chapter's heading; that is
   * only half of it. The surface is `PropertyPage`'s to hand down (see its own
   * `surfaces()`), and the seam is this prop: the chapter drops its own top
   * padding and pulls up by the rhythm the chapter above it ends with.
   *
   * **The pull-up and `ChapterSurface`'s own `tight` rhythm are one decision
   * written in two places, exactly as `PinnedCollage`'s own `continues` is.**
   * They cancel, so changing the rhythm there without changing it here leaves
   * a gap or an overlap. `vann-forest` / `tola-reserve` — the only chapters a
   * map ever continues today — both render with `OpeningColumn`'s own
   * `ChapterSurface … tight`, i.e. `py-10 md:py-12 lg:py-14`; the figures below
   * cancel exactly that, not the untight `py-14 md:py-16 lg:py-20` a
   * non-`tight` chapter above would need instead.
   */
  continues?: boolean;
}) {
  const art = ART[copy.art];
  const { width, height } = art.viewBox;
  const placed = placeLabels(copy.labels, art);
  const lodge = placePoint(copy.lodge, art);
  // Both maps are landscape and share one layout: words in 2 columns of 12,
  // the drawing in 10. Mahua Tola was drawn portrait for a day (21 Dec 2026) and
  // the client sent it back to the live site's size and shape — "The size needs
  // to be the one that is live now on mahuaresorts.com" — so Tadoba is drawn to
  // true scale inside that same 660 × 484 frame (scripts/build_map.mjs), and
  // every class here is one the live stylesheet already has.

  // The accessible name for a map role="img" collapses everything inside the
  // SVG to one string — every <text> label (gates, lakes) is otherwise
  // invisible to a screen reader, which is exactly backwards for the element
  // that exists to prove local knowledge. Built from the placed labels grouped
  // by kind and copy.lodge, so it can never say a name the artwork doesn't also
  // draw, and introduces no new user-facing string: it is a minimal, punctuation-only
  // joining of names already supplied as props, not a written sentence.
  //
  // **Towns joined 9/10 Aug 2026 (Task 15, then as villages and zones).** Until
  // then this label named only gates and water, which was backwards for a map
  // whose towns are exactly the kind of local detail a sighted visitor reads
  // off the artwork and a screen reader visitor could not get at all. Same
  // construction as the groups beside it — read off the labels, so it can
  // never announce a name the artwork does not draw.
  //
  // The core's zones joined 24 Dec 2026, when Mahua Tola's map began to name
  // them — read off the labels like every other group.
  const named = (kind: MapLabelKind) => placed.filter((l) => l.kind === kind).map((l) => l.text);
  const mapAriaLabel = `Map of ${copy.lodge.text} and the reserve around it — ${[
    ...named("gate"),
    ...named("town"),
    ...named("water"),
    ...named("exit"),
    ...named("zone"),
    copy.lodge.text,
  ].join(", ")}.`;

  // See declutterMobile's own comment above. Computed once per render, off
  // the same labels the aria-label above reads — a screen reader still
  // hears every name at every width; only the drawn <text> disappears.
  // The lodge seeds the pass's kept set (27 Aug 2026 fix) so a gate label
  // can never render through the lodge's own name — or, with a `callout`,
  // through the box its name is drawn in.
  const mobileDropped = declutterMobile(placed, width, height, {
    text: copy.lodge.text,
    ...lodge,
    ...(copy.lodge.callout ? { callout: copy.lodge.callout } : {}),
  });
  const scaleUnits = unitsPerKm(art.geo) * copy.scale.km;

  return (
    <ChapterSurface
      id={chapter.id}
      surface={surface}
      tight
      // See `continues` above: the top padding goes and the pull-up cancels
      // the `tight` rhythm the chapter above ends with. Both halves are
      // written here so neither can drift from the other.
      className={continues ? "pt-0 md:pt-0 lg:pt-0 -mt-10 md:-mt-12 lg:-mt-14" : undefined}
    >
      <div className="grid grid-cols-1 gap-y-10 lg:grid-cols-12 lg:gap-x-12">
        <div className="lg:col-span-2">
          <Enter>
            <div>
              {chapter.number && chapter.label && (
                <ChapterMark number={chapter.number} label={chapter.label} />
              )}
              <TwoToneHeading heading={copy.heading} className="mt-6 max-w-[14ch]" />
              <dl className="mt-8 space-y-4">
                {copy.gettingThere.map((fact) => (
                  <div key={fact.label} className="border-t pt-3" style={{ borderColor: "var(--accent)" }}>
                    <dt
                      className="font-[family-name:var(--font-label)] text-[0.65rem] uppercase tracking-[0.2em]"
                      style={{ color: "var(--accent-text)" }}
                    >
                      {fact.label}
                    </dt>
                    <dd
                      className="mt-1 font-[family-name:var(--font-body)] text-[1.02rem]"
                      style={{ color: "var(--text)" }}
                    >
                      {fact.value}
                    </dd>
                  </div>
                ))}
              </dl>
              <ul className="mt-8 space-y-2">
                {copy.legend.map((entry) => (
                  <li key={entry.text} className="flex items-center gap-3">
                    <LegendMark swatch={entry.swatch} />
                    <span
                      className="font-[family-name:var(--font-label)] text-[0.62rem] uppercase tracking-[0.18em]"
                      style={{ color: "var(--dim)" }}
                    >
                      {entry.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </Enter>
        </div>

        <div className="lg:col-span-10">
          <Enter delay={ENTER.stagger}>
            <figure>
              <svg viewBox={`0 0 ${width} ${height}`} className="block h-auto w-full" role="img" aria-label={mapAriaLabel}>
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

                {/* The core's zone lines, where the artwork carries them (Mahua
                    Tola only): over the region tints, under every mark and label. */}
                {art.lines?.zones && (
                  <path
                    data-lines="zones"
                    d={art.lines.zones}
                    fill="none"
                    stroke="var(--bg)"
                    strokeWidth={ZONE_LINE}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                )}

                {/* Roads, where the artwork draws any. Mahua Tola's draws none: its
                    one highway is an `exit` label at the map's edge (21 Dec 2026). */}
                {art.roads?.local && (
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
                {art.roads?.highway && (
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
                )}

                {placed.map((l) => {
                  // Towns are the one kind that does not orient a first-time
                  // visitor the way a gate, the lodge, a road or a water feature
                  // does — dropped below `lg` unconditionally. `mobileDropped`
                  // adds any label too close to another to read once both are
                  // big enough to matter (declutterMobile, above). `hidden`
                  // removes them from paint entirely; it does not touch
                  // `mapAriaLabel` above, which is built from the same
                  // labels regardless of viewport, so a screen reader
                  // still hears every name at every width. A `desktopOnly` label
                  // is hidden below `lg` by name, like a town (see its own note).
                  const hideBelowLg = l.kind === "town" || l.desktopOnly === true || mobileDropped.has(l);
                  const at = { x: l.x * width, y: l.y * height };
                  // A zone's name, and a label on a leader line: Mahua Tola since
                  // 24 Dec 2026 (see each). Every other label is drawn below, as
                  // it always was.
                  if (l.kind === "zone") return <ZoneName key={`${l.text}-${l.x}`} l={l} at={at} />;
                  if (l.callout) return <CalloutLabel key={`${l.text}-${l.x}`} l={l} at={at} hideBelowLg={hideBelowLg} />;
                  const marked = isMarked(l.kind);
                  const centred = isCentred(l);
                  const left = !centred && l.side === "left";
                  // A gate's words start `GATE_WORD_OFFSET` from its point at `lg`
                  // and up, set in em so they stand clear of the larger mark below
                  // it; a town's dot keeps its plain 8.
                  const sign = left ? -1 : 1;
                  const tx: number | string =
                    marked && !centred
                      ? l.kind === "gate"
                        ? `${sign * (GATE_WORD_OFFSET / LG_FONT_PX.gate)}em`
                        : sign * 8
                      : 0;
                  // Where the words' baseline sits. Beside a mark: level with it.
                  // An exit's: hanging `EXIT_DY_EM` of their own size under the
                  // arrow's tail — or, for an exit pointing south, standing just
                  // above it.
                  const south = l.kind === "exit" && l.toward === "south";
                  const ty = centred ? (south ? -EXIT_GAP : EXIT_GAP) : marked ? 4 : 0;
                  const tdy = centred && !south ? `${EXIT_DY_EM}em` : undefined;
                  const { length: al, head: ah, headLength: ahl } = EXIT_ARROW;
                  const ad = south ? 1 : -1; // the arrow's direction on screen: up for north
                  return (
                    <g
                      key={`${l.text}-${l.x}`}
                      transform={`translate(${l.x * width} ${l.y * height})`}
                      className={hideBelowLg ? "hidden lg:inline" : undefined}
                    >
                      {l.kind === "town" && <circle data-town="" r="3" fill="var(--text)" />}
                      {l.kind === "gate" && <GateMark tier={tierOf(l)} shift={l.markShift} />}
                      {/* An exit: the north arrow's own hairline and head, smaller,
                          its tail on the anchor and its tip toward the map's edge. */}
                      {l.kind === "exit" && (
                        <g data-exit-arrow="" stroke="var(--accent)" strokeWidth="1.2" fill="none">
                          <line x1="0" y1="0" x2="0" y2={ad * al} />
                          <polyline points={`${-ah},${ad * (al - ahl)} 0,${ad * al} ${ah},${ad * (al - ahl)}`} />
                        </g>
                      )}
                      {/* A cartographic halo: a 3 px stroke in the section's own cream
                          (`--bg`, which ChapterSurface redefines on a second surface),
                          painted UNDER the fill. Invisible on plain cream; where a road,
                          river or tint runs behind a word it opens a gap, so the line
                          never cuts the letters — NH 44 ran through "Mahua Vann". */}
                      <text
                        x={tx}
                        y={ty}
                        dy={tdy}
                        textAnchor={centred ? "middle" : left ? "end" : "start"}
                        className={`font-[family-name:var(--font-label)] ${LABEL_TEXT_SIZE[labelTier(l)]}`}
                        letterSpacing="0.08em"
                        fill={l.kind === "water" ? "var(--dim)" : "var(--text)"}
                        fontStyle={l.kind === "water" ? "italic" : undefined}
                        stroke="var(--bg)"
                        strokeWidth={3}
                        strokeLinejoin="round"
                        paintOrder="stroke"
                        vectorEffect="non-scaling-stroke"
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

                {/* The lodge: the brand's own flower, at exactly the size the two
                    concentric circles it replaces occupied — client request,
                    15 Aug 2026.

                    **This overrides the note that used to sit here**, which said
                    the mark was drawn rather than rastered because "at this size a
                    40px PNG would be the only bitmap on an otherwise
                    resolution-independent drawing". That was a fair call while the
                    marker was two circles; it is not a reason to redraw the
                    client's own emblem by hand, and a redraw is what this project
                    refuses everywhere else (see `ui/BrandMark.tsx`: the flower is
                    his artwork, not an approximation of it).

                    **`emblem-120` is chosen from a measurement, not by eye.** The
                    marker renders 40.5px at 1920 and 36.1px at 1440 — measured on
                    the running page, both routes — and `lib/sizes.ts` caps this
                    project at DPR 2, so the widest real demand is ~81px. 120
                    clears it with room; 160 would be 2.6 KB more for pixels
                    nothing asks for, and 80 would sit a hair under. It is also the
                    tier the header itself loads on a DPR-2 desktop, so this is
                    often a cache hit rather than a request.

                    The box is square while the artwork is 1.0026:1. That is
                    deliberate: SVG's default `preserveAspectRatio` letterboxes
                    rather than stretches, so the mark keeps its own shape here and
                    would keep it again if the emblem were ever rebuilt to a
                    different aspect. Sizing the box off `EMBLEM.aspectRatio`
                    instead would couple this file to a generated module to move a
                    rendered edge by less than a tenth of a pixel.

                    With a `callout` (Mahua Tola, 24 Dec 2026), the flower and the
                    name go into a box off the park instead: `LodgeCallout`. */}
                {copy.lodge.callout ? (
                  <LodgeCallout
                    text={copy.lodge.text}
                    spot={{ x: lodge.x * width, y: lodge.y * height }}
                    box={copy.lodge.callout}
                  />
                ) : (
                  <g transform={`translate(${lodge.x * width} ${lodge.y * height})`}>
                    <image
                      href="/brand/emblem-120.webp"
                      x="-13"
                      y="-13"
                      width="26"
                      height="26"
                      /* The map's own `aria-label` already names the lodge, and the
                         lodge's name is drawn as real <text> beside this. A second
                         announcement here would read the brand twice. */
                      aria-hidden="true"
                    />
                    <text
                      x="19"
                      y="4"
                      className={`font-[family-name:var(--font-label)] ${LABEL_TEXT_SIZE.lodge}`}
                      letterSpacing="0.14em"
                      fill="var(--text)"
                      stroke="var(--bg)"
                      strokeWidth={3}
                      strokeLinejoin="round"
                      paintOrder="stroke"
                      vectorEffect="non-scaling-stroke"
                    >
                      {copy.lodge.text}
                    </text>
                  </g>
                )}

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
                  {/* The same halo as the labels: the bar sits at a fixed corner of
                      every map, and on Tola that corner was the Irai backwaters' tip,
                      where gold-brown type on the water tint was barely legible. The
                      water left Tola's map on 24 Dec 2026; the halo stays, because
                      that corner can fall on any tint a re-trace puts there. */}
                  <text
                    x={scaleUnits / 2}
                    y="-9"
                    textAnchor="middle"
                    className={`font-[family-name:var(--font-label)] ${LABEL_TEXT_SIZE.normal}`}
                    letterSpacing="0.12em"
                    fill="var(--accent-text)"
                    stroke="var(--bg)"
                    strokeWidth={3}
                    strokeLinejoin="round"
                    paintOrder="stroke"
                    vectorEffect="non-scaling-stroke"
                  >
                    {copy.scale.label}
                  </text>
                </g>

                {/* North. A single hairline arrow, not a compass rose.
                    Drawn as a line and a polyline rather than one <path> with
                    a moveto in it. No longer load-bearing for the region
                    count — that test now selects path[data-region], so an
                    unmarked <path> here would sit outside it — but kept this
                    way anyway: it reads the same either way, and it keeps
                    <path> meaning "a traced region" everywhere it appears in
                    this file, with nothing to double-check by counting. */}
                <g transform={`translate(${width - 34} 30)`} stroke="var(--accent)" strokeWidth="1.2" fill="none">
                  <line x1="0" y1="20" x2="0" y2="-8" />
                  <polyline points="-5,-2 0,-8 5,-2" />
                  <text
                    x="0"
                    y="34"
                    textAnchor="middle"
                    className={`font-[family-name:var(--font-label)] ${LABEL_TEXT_SIZE.normal}`}
                    letterSpacing="0.16em"
                    fill="var(--accent-text)"
                    stroke="none"
                  >
                    N
                  </text>
                </g>
              </svg>
            </figure>
          </Enter>
        </div>
      </div>
    </ChapterSurface>
  );
}
