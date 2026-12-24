# Property maps — accuracy rebuild (Mahua Vann / Pench, Mahua Tola / Tadoba)

**Status:** **final, approved by the client on 25 Dec 2026** (*"the maps are final and the Mahua team loved
them"*), and committed that day on `Evolve-Dev`. **Its Tola design is SUPERSEDED.** The portrait, true-scale
Tola map described below was rejected on 21 Dec. What shipped is the live 660 × 484 frame, drawn over the
Mahua team's own core-and-buffer map from 24 Dec. The Vann half and the method (rectify, then trace) stand.
Read `docs/DECISIONS.md` §24 for what shipped and why; this document is kept as written, for its reasoning.

*Original status line:* design approved by the client, 21 Dec 2026. Not committed until he declares the maps
final.

## 1. Why

The site is live on **mahuaresorts.com**. Reviewing it with the Mahua team, the client found both property
maps "slightly inaccurate". They are: both are traced from the *old WordPress site's* schematic drawings
(`reference/wp-media/property-pages/Mahua-website_Vann-pench-map.jpg`, `…_Tola-tadoba-map2.jpg`), which are
not to scale. Tola's highway is drawn as a loop around the park; Vann shows 3 of the reserve's 8 gates; one
Tola label runs off the right edge ("Nagpur to Gadch…").

## 2. The client's requirements, verbatim

1. Mark the main highway with where it leads to.
2. Mark all the forest gates accurately.
3. Place the Mahua emblem on the location of Mahua Resorts.
4. Make sure the map scale and markings are accurate.
5. Keep the same colour scheme and topography style.

Plus his rulings during design (21 Dec 2026):

- **Approach A**: re-trace from the official maps, pinned to real coordinates.
- **Pench**: the Madhya Pradesh side in full, with a pointer south to the Maharashtra side.
- **Tadoba**: cover **only the area and gates of his simple Tadoba map** (`5.jpg`, same as `4.jpg`), with
  better markings; take the shapes from his detailed Tadoba map (`3.jpg`).
- **Khutwanda Gate is excluded** — the Mahua team: *"It's not very important."*
- Nothing committed or pushed until he says final; previews first.

## 3. Sources

Copy each into `reference/client-art/maps/` (local only until final) under a descriptive name.

| Use | Source | Notes |
|---|---|---|
| Vann geography + its 8 gates | `2.jpg` — Pench MP "Tourism Road" signboard, photographed, 1600×900 | **Official.** 1:90,000 scale bar in miles. A photo: keystone, a glare streak, and a **blue decorative stripe crossing the eastern (Rukhad) side that is the signboard, not a river**. Core and buffer share one yellow fill; core is told apart only by its boundary line |
| Pench Maharashtra side (pointer only) | `1.jpg` — "Pench Tiger Reserve, Maharashtra tourism map", 1536×1086 | Gate names for the pointer: Khursapar, Sillari, Chorbahuli, Koltimara, Surewani, Khubala |
| Tola geography | `3.jpg` — detailed Tadoba map, 878×698 | Core outline (Tadoba + Andhari), Irai backwaters, Tadoba Lake, roads. No scale, no buffer boundary |
| Tola area + which gates | `4.jpg` / `5.jpg` — simple Tadoba map, 770×400 | Defines the frame and the gate set. Its small green dot east of Madnapur sits where Mahua Tola's own pin is |
| Tola gate coordinates | `mytadoba.mahaforest.gov.in` — the reserve's own site, one Google Maps link per gate | Resolved 21 Dec 2026 |
| Lodge coordinates | The client's own Google Maps links | See §4 |

## 4. Fixed coordinates

| Point | Lat | Lon | Source |
|---|---|---|---|
| **Mahua Vann** | 21.7303201 | 79.3806655 | client's Google Maps link |
| **Mahua Tola** | 20.399008 | 79.429495 | client's Google Maps link |
| Navegaon Gate (core) | 20.4836633 | 79.2828617 | official TATR pin (shared with Ramdegi) |
| Kolara Gate (core) | 20.3946906 | 79.3628361 | official TATR pin (shared with Chouradeo) |
| Madnapur Gate | 20.3877757 | 79.4119514 | official TATR pin |
| Alizanza Gate | 20.4295997 | 79.3218059 | official TATR pin ("Alizanja") |
| Moharli Gate (core) | 20.1919499 | 79.3349375 | official TATR pin |
| Pangadi Gate (core) | 20.1835709 | 79.5578884 | official TATR pin |
| Zari Gate (core) | 20.1016476 | 79.5096975 | official TATR pin |
| Agarzari & Devada Gates | 20.1380369 | 79.3276422 | one official pin for both (OSM agrees: 30 m apart) |

Sanity checks already passed: Mahua Vann is **4.6 km** from Turia Gate (site copy: "five kilometres");
Mahua Tola sits 1.6 km from Adegaon village, matching its postal address.

Pench MP has no official coordinate list online. **The signboard is the authority for its 8 gates**: their
positions come from the georeferenced signboard (§6), cross-checked against independent coordinates where
they exist (Turia Gate is in OpenStreetMap at 21.7391, 79.3368).

## 5. What each map shows

### Mahua Vann (Pench, MP side)

- **Geography:** reserve outline, core vs buffer, Pench river and Totladoh reservoir — traced from the signboard.
- **Gates (8):** Turia, Karmajhiri, Jamtara, Tikadi, Rukhad, Masurnala, Khawasa, Teliya.
- **Highway:** NH 44, labelled **"NH 44"**; north end **"Seoni · Jabalpur"**, south end **"Nagpur"**. Towns on
  it: **Khawasa**, **Kurai**.
- **Pointer** at NH 44's south end: **"Pench, Maharashtra side"** with Khursapar, Sillari, Chorbahuli,
  Koltimara, Surewani, Khubala.
- **Emblem** at Mahua Vann's pin.
- **Removed:** seven of the old map's eight villages (Halal, Tikari, Ghumtara, Chindia, Alhatta, Payorthadi,
  Pulpuldoh) — nothing official places them. The eighth, Kurai, stays as a town on NH 44.
- **Water labels:** "Pench River" and "Totladoh Reservoir" (the brand record's spelling; the old artwork's
  "Totlah Doh" was a transcription of that drawing, not a source).

### Mahua Tola (Tadoba)

- **Frame:** the simple map's — Navegaon and Kolara to the north, Agarzari/Devada and Zari to the south, the
  Irai backwaters to the west, Pangadi to the east — set from the coordinates in §4 plus a margin, so the
  lodge, Chimur and every gate fit.
- **Geography:** core outline (one core tint, Tadoba and Andhari not split), Irai backwaters, Tadoba Lake —
  traced from the detailed map.
- **Buffer:** no source draws its boundary, so it is a **soft surround** filling the frame, as the simple map
  draws it — never an invented edge.
- **Gates (9):** Navegaon, Kolara, Madnapur, Alizanza, Moharli, Pangadi, Zari, and **Agarzari · Devada as
  one mark with both names** (one entry point). **Not Khutwanda.**
- **Roads:** the simple map's — Navegaon–Alizanza, Kolara–Madnapur, and the road south from Moharli — plus
  **Chimur** at the top edge with **"Umred · Nagpur" (NH 353E)** and the south end reading **"Chandrapur"**.
- **Emblem** at Mahua Tola's pin.
- **Removed:** safari zone badges 1–4; Pandharpauni, Jamni and Teliya lakes; the gates outside the simple
  map (Nimdela, Ramdegi, Shirkheda, Junona, Aswal Chuha, Mamala).

### Both

Same palette and style: `REGION` fills, gold road, square gate marks, the flower emblem at its current size,
the hairline north arrow. **New: a km scale bar.** Legend entries follow what is actually drawn (add
"Town"/"National highway" as needed, drop "Safari zone" and "Village" where unused).

## 6. Method

**Rectify, then trace.** For each map, build a target **viewBox in a local equirectangular projection**
(x ∝ longitude × cos(reference latitude), y ∝ −latitude, north up, true scale), then **warp the source raster
into that projection** and run the existing trace pipeline (`scripts/build_map.mjs`: the morphological
close, potrace, `turdSize`) on the warped raster. Every region then comes out already in true-scale map
space; nothing downstream needs to know a photo was involved.

- **Vann:** a homography from the signboard's four frame corners removes the keystone; then a least-squares
  fit from ≥3 anchor points (features on the signboard with independently verified coordinates — Turia Gate,
  Khawasa, others found during implementation) gives source → lat/lon. Mask the blue stripe and glare before
  tracing and bridge the outline under the stripe; record exactly where it was bridged. Trace **core** by
  flood-filling inside its boundary line.
- **Tola:** the detailed map is a drawing, so no homography — a least-squares fit from the official gate pins
  visible on it (Navegaon, Moharli, Pangadi, Zari at minimum).
- **Roads and the highway** are drawn as smooth curves through **verified waypoints** (gates, towns, junctions
  at checked coordinates), not traced: the signboard's NH 44 is a thin red line among red tourism roads, and
  the Tadoba drawings' roads are stylised.
- **Positions are data.** `MapLabelCopy` moves from eyeballed `x`/`y` fractions to **`lat`/`lon`**, each with
  its source in a comment. The generated `lib/*-map-art.ts` exports the projection parameters alongside the
  regions; one small pure function in `lib/` projects lat/lon into the viewBox. The scale bar's length comes
  from the same parameters.

**Fallbacks, decided now:** if a map's anchor fit leaves any residual over **1.5 km**, use a thin-plate-spline
warp instead of an affine one and report the residuals; if Vann's core boundary cannot be traced reliably
from the photo, draw the reserve as one tint and say so in the preview for the client to rule on.

*Settled during planning, 21 Dec 2026, by measurement rather than left to the build:*
- **Vann's core cannot be traced.** At 2× zoom every boundary on the signboard is the same thin black line;
  the core's is indistinguishable from the range and enclave lines. Vann is one reserve tint.
- **Both fits are inside the ceiling.** A dry run of the exact maths gave Vann residuals of 0.08–0.69 km, and
  the signboard's own 14-mile scale bar measured 23.13 km against 22.53 (ratio 1.027) — an independent check
  the anchors did not feed. Tadoba gave 0.41–1.16 km, looser because the source is a drawing.
- **Tadoba is portrait.** Its gates span 42 km north–south and 29 km east–west; the old map and the client's
  simple map both squash it into a landscape box. The component gives a portrait map a wider text column and
  caps its height to the screen.

## 7. Delivery to the live site

mahuaresorts.com is the hosting partner's **ASP.NET MVC re-implementation** of our pages (checked
21 Dec 2026: IIS, jQuery 3.7.1, Google Tag Manager, our stylesheet kept as `/_next/static/chunks/style.css`,
our JS bundles gone, indexing on). A rebuilt `Evolve-Dev-static` alone will **not** change the live site.
So each map also ships as a **drop-in**: the map's whole `<section>` markup, using **only class names already
present in the live stylesheet** (or inline styles and SVG attributes), so the partner can paste it into
their view without a new stylesheet. Verified by checking the live `style.css` for every class the new
markup uses.

*Corrected during planning, 21 Dec 2026:* this section first also promised a standalone SVG per map. Dropped:
outside the page its colours (CSS variables) and type sizes (Tailwind classes) do not apply, so it would need
every one inlined to render at all — work the partner does not need, since what they replace is the section.
That promise was mine, not the client's.

## 8. Verification

- **Build-time assertions** in `build_map.mjs`: every region traces (existing guard); every gate and lodge
  projects inside its viewBox; anchor residuals printed and failing above the §6 threshold.
- **Tests:** projection maths against known distances (Mahua Vann–Turia ≈ 4.6 km, Mahua Tola–Madnapur
  ≈ 2.2 km); every content point inside its viewBox; every drawn kind has a legend entry; Khutwanda absent.
- **Browser:** both routes at 390 / 768 / 1440 / 1920, read by eye; `check_responsive.mjs` re-run, with
  `declutterMobile` keeping the lodge and the most-used gates (Turia; Kolara, Moharli, Madnapur) on phones.
- **Client previews:** PNGs of both maps, desktop and phone, sent before anything is committed.

## 9. Prerequisite

`npm test` does not run on this machine (Vitest fails at `describe()` in every file since Node moved 24.13 →
24.22; CLAUDE.md's Tests row). Fix that first — `npm ci`, then a Node pin if needed — so this change is
tested. Dev environment only; no site change.

## 10. Flags for the client (not decided here)

- **The site says Mahua Tola is "five kilometres from Kolara Gate".** The official pins put Madnapur nearest
  (2.2 km); Kolara is ~7 km in a straight line. A copy question.
- Anything the anchor check finds more than 1 km off on the signboard is listed for him, not silently moved.

## 11. Out of scope

Copy changes; the safari zones; gates outside the client's chosen Tadoba frame; the map-label OS-text-scaling
finding (`docs/DECISIONS.md` §23.8); deploying to mahuaresorts.com (the partner's step); any other part of
the live site's re-implementation.

## 12. After the client says final

Commit and push `Evolve-Dev`; rebuild and push `Evolve-Dev-static`; send the partner the drop-ins (§7); bring
`docs/DECISIONS.md` (new section), `docs/PROJECT-STATE.md` and `CLAUDE.md` current — including that the live
site is the partner's MVC re-implementation, not our static export.
