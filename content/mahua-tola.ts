import type { OpeningColumnCopy } from "@/components/sections/OpeningColumn";
import type { PropertyMapCopy } from "@/components/sections/PropertyMap";
import type { RoomShowcaseCopy } from "@/components/sections/RoomShowcase.types";
import type { StripCopy } from "@/components/sections/ExperienceStrip";
import type { PressBandCopy } from "@/components/sections/PressBand";
import type { HeroCopy } from "@/components/sections/Hero";
import type { PropertyPageCopy } from "@/components/property/PropertyPage";
import type { PropertyInvitationCopy } from "@/components/property/PropertyInvitation";
import type { PropertyContactCopy } from "@/components/property/PropertyContact";
/*
 * **The home page's six activities, imported rather than copied.** Client,
 * 26 Aug 2026: *"replace it with the exact same copy-pasted activities
 * carousel from our homepage … for now just place the entire carousel as it
 * is."*
 *
 * An import rather than a paste because "the activities will be changed
 * later" — and when they are, three copies would drift. The day they are
 * meant to differ per property, this becomes three arrays on purpose rather
 * than by accident.
 */
import { HOME_EXPERIENCES } from "@/content/home";
import type { PropertyChapter } from "./property-chapters";

/**
 * Mahua Tola's spine, in the redesign's shape vocabulary. **Seven moments as
 * of 26 August 2026** (was eight — two `fullBleed` bands, `tola-guest-word`
 * and `tola-table`, removed the same day on the client's own ruling; see
 * their removal comments below — then `tola-press` (Task 8, same day) put the
 * count back to seven): hero → column → map → showcase → strip → press →
 * invitation.
 *
 * This page no longer diverges from Vann's own shape sequence the way it did
 * before 26 Aug — both of the extra `fullBleed` moments that used to set it
 * apart (the guest's word, the table) are gone, and `tola-press` is what
 * makes the two pages' spines match exactly, hero through invitation.
 *
 * No two adjacent moments share a shape (`findRepeatedShape`,
 * `content/mahua-tola.test.ts`). `column` and `press` are this page's two
 * quiet shapes now, same as Vann's, and neither sits adjacent to the other:
 * `column` is flanked by `tola-hero`/`tola-where` (both image-led), and
 * `press` is flanked by `tola-day`/`tola-invitation` (`strip` is image-led;
 * `invitation` carries the sister lodge's photograph for exactly this reason
 * — see `PROPERTY_IMAGE_LED_SHAPES`'s own comment in `content/property-chapters.ts`).
 * CLAUDE.md's older rhythm rule (non-negotiable #10) holds under the same
 * reasoning.
 *
 * Numbered chapters are 01–04 (`tola-reserve` through `tola-press`) — `tola-where`
 * (the map) carries no number, same reasoning as Vann's own map, below.
 */
export const TOLA_CHAPTERS: readonly PropertyChapter[] = [
  { id: "tola-hero", shape: "fullBleed", media: ["tola-hero"] },
  {
    // Heading is deliberately NOT "Five kilometres from the gate" — see the
    // long comment on TOLA_COPY.columnCopy below. Both pages shipped with
    // that exact sentence as chapter 01 on 9 Aug, and it is the clearest
    // evidence a visitor could have that they are reading a template. Vann's
    // rewrite (Task 12) moved its own copy of the line to its map section;
    // Tola's map does the same, below — in the "From the gate" row only since
    // 24 Dec 2026, when both map headings became "Our coordinates".
    id: "tola-reserve",
    number: "01",
    label: "The Reserve",
    shape: "column",
    media: [],
  },
  /*
   * **No `number` and no `label` since 26 August 2026.** Client: *"the map is an
   * extention to the first sections on both the pages 01-The Forest and 01-The
   * Reserve respectively."*
   *
   * "Extension of" has a defined meaning on this site — the client's own 19 Aug
   * ruling on `04 · Mahua Philosophy` — and it is two things, not one: the same
   * cream, and no band of cream between. Dropping the heading is this half;
   * `PropertyPage.tsx`'s `continues` is the other. Both are needed or the map
   * reads as an unlabelled orphan rather than as part of 01.
   */
  {
    id: "tola-where",
    shape: "map",
    media: [],
  },
  /*
   * **`tola-guest-word` (the guest's word, a bare `fullBleed` quote) was here
   * until 26 August 2026.** Client: *"Remove the section that comes just above
   * 05-The Day that has a wide image and text in the center"*, naming its
   * copy — "One of the best forests for seeing tigers…".
   *
   * `tola-guest-word` (the photograph, same id as the chapter it backed) is
   * released and is now curated-but-unused. **It is not to be parked in
   * another chapter to keep a density figure up** — `measure_density.mjs`
   * scores what is painted, and a chapter that needs imagery needs a
   * composition. See `docs/DECISIONS.md` §22.
   */
  {
    id: "tola-rooms",
    number: "02",
    label: "The Rooms",
    shape: "showcase",
    media: ["tola-room-deluxe", "tola-room-suite", "tola-room-super-deluxe", "tola-room-family"],
  },
  /*
   * **`tola-table` ("04 · The Table") was here until 26 August 2026.** Client:
   * *"Remove the section that comes just above 05-The Day that has a wide image
   * and text in the center"*, naming its copy — "Maharashtrian specialities and
   * whatever the day brings fresh…".
   *
   * `tola-dining` is released and is now curated-but-unused. **It is not to be
   * parked in another chapter to keep a density figure up** —
   * `measure_density.mjs` scores what is painted, and a chapter that needs
   * imagery needs a composition. See `docs/DECISIONS.md` §22.
   */
  /*
   * **`shape: "pair"` and six Tola-specific photographs until 26 August 2026.**
   * The client asked for the home page's own card strip here instead — "the
   * exact same … activities carousel … place the entire carousel as it is" —
   * so `media` below is now `HOME_EXPERIENCES`' own six ids, in its own order,
   * not this lodge's. `tola-tiger-safari`, `tola-river-walk`,
   * `bonfire-circle-night`, `tola-swimming` and `tola-experiences` are
   * released and now curated-but-unused — not parked in another chapter to
   * keep a density figure up, per this project's own standing rule. See
   * `docs/DECISIONS.md` §22. **`tola-candlelit-dinner` is NOT one of these,
   * corrected in the 27 Aug 2026 fix wave** — it is still rendered by Mahua
   * Vann's own closing invitation (`content/mahua-vann.ts`, `vann-invitation`'s
   * `sibling.mediaId` — a cross-page photograph of the *other* lodge, by
   * design; see `PropertyInvitation`'s own doc comment). This comment got
   * that wrong for a day; acting on the old wording would have deleted a
   * photograph Mahua Vann's page still draws.
   */
  {
    id: "tola-day",
    number: "03",
    label: "The Experience",
    shape: "strip",
    media: HOME_EXPERIENCES.map((e) => e.mediaId),
  },
  /*
   * **New on 26 August 2026, and it exists to carry the reviews widget.**
   * Client: *"I just saw that you have not created a 'Written About' section
   * for Mahua Tola, do that and simply copy paste the widget as you'll be doing
   * for the Mahua Vann page."*
   *
   * **It has no articles, and that is not an omission.** There are no press
   * mentions of Mahua Tola; the section was deliberately left off this page for
   * that reason (see the note at the head of this file), and three invented ones
   * are what non-negotiable "verify hard numbers, do not trust the sources"
   * forbids. He was offered a heading covering press and reviews together and
   * chose to keep "Written About" on both pages. Recorded as a ruling.
   */
  {
    id: "tola-press",
    number: "04",
    label: "Written About",
    shape: "press",
    media: [],
  },
  {
    // vann-hero, the same cross-page move Vann's own invitation makes with
    // tola-candlelit-dinner (a photograph of the *other* lodge, which is the
    // point — see PropertyInvitation's own doc comment). Not a within-page
    // repeat: content/mahua-tola.test.ts's "never shows the same photograph
    // twice" is scoped to TOLA_CHAPTERS alone, same as Vann's own test.
    id: "tola-invitation",
    shape: "invitation",
    media: ["vann-hero"],
  },
] as const satisfies readonly PropertyChapter[];

/**
 * The lodge's own contact details. Same phone and email as
 * `VANN_CONTACT` — the brand publishes one of each, for both properties —
 * and Tola's own address, transcribed verbatim from the live site's "Find
 * Us" field and from `reference/site-copy.md`. Kept as its own literal
 * record rather than importing `VANN_CONTACT` and overriding `address`:
 * the other cross-page fact this page still carries (the invitation's
 * sibling photograph) is bound to its source by a test that fails if the
 * two ever diverge, not by a shared import, and this follows the same
 * pattern. (The guest quote used to be a second example here; it was one
 * of the two `quoteCopy` entries deleted on 26 Aug 2026 — see that
 * removal comment below.)
 */
export const TOLA_CONTACT: PropertyContactCopy = {
  phone: { label: "Speak to us", value: "+91 87448 67278", href: "tel:+918744867278" },
  email: { label: "Write", value: "sales@mahuaresorts.com", href: "mailto:sales@mahuaresorts.com" },
  address: {
    label: "Find us",
    value: "Village – Adegaon Tehsil – Chimur TATR, Maharashtra 442904",
  },
};

/**
 * Mahua Tola's copy. Adapted from `reference/site-copy.md`'s Mahua Tola
 * section, `reference/wp-pages/resorts_mahua-tola.html` and
 * `../Mahua_Resorts_Master_Brand_Record.md`, in the established brand voice —
 * British spelling, specificity over adjectives.
 *
 * **Room count: ELEVEN. Settled 12 Aug 2026, and every source now reconciles.**
 * The client's own booking engine sells 5 Deluxe + 2 Suite + 3 Super Deluxe
 * Cottage + 1 Family Suite — identical across five date ranges spanning nine
 * months, including peak — and the client confirmed the same day that the
 * Camping Hut is retired.
 *
 * That resolves a question this file has carried since the copy-provenance
 * work, where it was recorded as "twelve, not fourteen" and flagged unresolved:
 *
 *   - The live site's **twelve** was eleven plus the Camping Hut. Right when
 *     written; wrong now.
 *   - The brand record's **fourteen** is eleven plus the three river-facing
 *     machaan rooms still under construction. A future number, and the home
 *     page was quoting it in the present tense until this date.
 *
 * So: eleven today, fourteen when the machaan rooms open, and the twelfth has
 * been retired. Neither source was lying; neither had both halves. **Still
 * worth the client's confirmation** — a booking engine reports what is
 * *sellable*, which need not equal what is built.
 * (docs/copy-provenance.md, docs/superpowers/specs/2026-08-08-property-pages-design.md §8.)
 *
 * **Tiger density is stated comparatively, not as the live site's specific
 * count.** The live site says "115 tigers" and "highest Sighting Rating Index
 * in the country" — both numbers that will date, and the home page's own
 * copy already softened this same claim for the same reason. This page
 * follows that precedent rather than reintroducing the harder claim.
 *
 * Nagpur's *distance* is deliberately omitted, same as Vann's own copy — the
 * live site says 100 km by one field and nothing corroborates it
 * (docs/copy-provenance.md) — but Nagpur itself is uncontested and is the
 * fact a traveller needs, so the getting-there row names the city and claims
 * no figure.
 */
export const TOLA_COPY: PropertyPageCopy = {
  heroCopy: {
    headline: "Tadoba, raw and close to the gate",
    sub: "Mahua Tola — on the Hattinala river, seven kilometres from Kolara Gate.",
    scrollCue: "Discover the lodge",
  } satisfies HeroCopy,

  columnCopy: {
    "tola-reserve": {
      // Heading is NOT "Five kilometres from the gate" — that sentence
      // shipped as BOTH pages' chapter 01 heading on 9 Aug, which is the
      // single clearest evidence a visitor could have that they are reading
      // a template (content/mahua-tola.test.ts's "does not reuse Mahua
      // Vann's opening headline" guards this mechanically). Vann's rewrite
      // (Task 12) moved its own copy of the line down to its map section;
      // this page's map did the same, below, with a Kolara-specific
      // wording of its own rather than Vann's exact sentence — until 24 Dec
      // 2026, when both maps were retitled "Our coordinates". Kolara's seven
      // kilometres now live in the hero's sub-line, this chapter's body and the
      // invitation; the map's "From the gate" row has named Madnapur Gate
      // since 24 Dec 2026, by the client's ruling (see the row, below).
      //
      // This heading opens on Tadoba's tiger density instead — the fact this
      // reserve is actually known for — and the body's second paragraph
      // carries the Hattinala and the villages beyond the boundary, per the
      // brief's own instruction to open on "Tadoba's density and the
      // Hattinala."
      heading: { text: "Where Tadoba runs at its densest", dim: "densest" },
      body: [
        // First sentence rewritten in the whole-branch review's fix wave (10
        // Aug 2026): it shared the clause "close enough to [Gate] to be
        // among the first vehicles through it" verbatim with Mahua Vann's
        // own opening paragraph, bar the gate name. Same fact (seven
        // kilometres, Kolara Gate — as the hero's sub-line has it), put
        // differently, and leading with what actually distinguishes this
        // reserve rather than a sentence shape Vann's file already used. It
        // keeps Kolara on purpose: the map's "From the gate" row moved to
        // Madnapur on 24 Dec 2026 and the client ruled that only that row
        // changes (content/mahua-tola.test.ts guards this sentence's Kolara).
        "Mahua Tola sits at the edge of the Tadoba-Andhari Tiger Reserve, a seven-kilometre run from " +
          "Kolara Gate that puts its jeeps at the front of the queue when the barrier lifts. Tadoba " +
          "carries one of the highest tiger densities anywhere in the country, and the drives here " +
          "are guided by trackers who know this forest's cats by name.",
        "The Hattinala river runs along the property — flowing water, birdsong, and a walk with " +
          "nothing scheduled on it. The villages just beyond the boundary are their own find: a " +
          "warm welcome, and a bamboo crafts market worth the detour.",
      ],
    } satisfies OpeningColumnCopy,
  },

  mapCopy: {
    "tola-where": {
      // 24 Dec 2026, the Mahua team via the client: both maps are titled "Our
      // Coordinates" (the 'C' capitalised the same day, at their request). It was
      // "Seven kilometres from Kolara Gate" — a
      // Kolara-specific wording of the line Vann's map carried. That distance
      // (client ruling, 21 Dec 2026: seven kilometres, straight line from the
      // official Kolara pin to the lodge's pin; Madnapur Gate is nearer at
      // 2.2 km) is still on the page, in the hero's sub-line. "From the gate"
      // below has named Madnapur instead since 24 Dec 2026 (see the row).
      heading: { text: "Our Coordinates", dim: "Coordinates" },
      art: "tola",
      // Rebuilt 21 Dec 2026; reshaped 24 Dec 2026. The SHAPES are the Mahua
      // team's own illustrated core-and-buffer map
      // (reference/client-art/maps/tadoba-core-and-buffer-map.jpg), traced by
      // scripts/build_map.mjs and fitted to the official Tadoba-Andhari Tiger
      // Reserve pins (mytadoba.mahaforest.gov.in). Their map draws the buffer as
      // well as the reserve, so the same 660 × 484 frame holds it at 7.381
      // units/km (8.59 on the reserve-only map of 21 Dec): every gate sits
      // closer to its neighbours than it did.
      //
      // THE GATES, 24 Dec 2026: every gate the team's map draws, at the point
      // scripts/build_map.mjs measured off its own gate icon (`at`, not a
      // latitude/longitude pin), and named as that map names it, less its "Core"
      // or "Buffer": the key says which is which by the mark, a core gate a
      // square and a buffer gate a triangle. The team asked us to "mark the
      // gates the same way it is marked on the reference map, with gate
      // location-pin followed by line connected/pointed to its respective
      // name", so each name stands off its mark on a leader line (`callout`, see
      // PropertyMap.tsx), on the side their map sets it wherever ours has the
      // room, and core names are set a size up and buffer names a size down
      // ("smaller font for Buffer Gates and slightly bigger font for the Core
      // gates to create importance").
      //
      // Removed by the client the same day: Khutwanda, and the Chouradeo buffer
      // gate near Kolara. Neither was measured, so neither can be drawn. "Only
      // remove the gates I have mentioned to you do not remove anything else":
      // Pangadi Aswal Chuha, beside Pangadi, stays.
      //
      // BELOW `lg` (phones and tablets) the words are about twice their desktop
      // size in map units, and nineteen names cannot fit. Every gate's MARK
      // shows at every width. On a phone, the five core gates' names show, and
      // Madnapur's, which the "From the gate" row names. From a tablet up (the
      // live stylesheet's `sm`, 640 px: `fromTablet`), nine buffer names join
      // them, in the cream margins and open buffer: Nimdhale, Alizanza,
      // Palasgaon, Shirkada, Samanth, Keslaghat, Peth Zari, Mamla and Junona.
      // Below `lg` each reads its `short` name, without " Gate". The four buffer
      // names left are desktop only, measured at 640 px, where the type is
      // largest: Navegaon & Ramdegi and Agarzari & Dewada Adegaon run off the
      // map's left edge, Pangadi Aswal Chuha off its right, and Belara meets
      // the lodge's box and Palasgaon's name. Two of the core's five zones are
      // named from a tablet up too, Karwa and Kolsa (see the zones, below).
      // A few marks stand a little off their points on a
      // phone (`markShift`), where they sit closer together than they are big.
      // Every position was set in a browser against scripts/check_maps.mjs,
      // which holds every name, leader line, mark, arrow and the lodge's box
      // clear of one another at 390, 640, 768, 1024, 1280, 1366, 1440 and
      // 1920 px (and was run at 700, 900 and 1023 too).
      //
      // A tablet's name is never drawn at a phone's size, so its `phone` (below)
      // is never seen: it only steers where its words go as the type steps up
      // from `lg` to `sm`, half way there at `sm`, a sixth at `md`, none at `lg`.
      //
      // Madnapur leads the list, as the gate "From the gate" names; the list
      // order is the phone's priority wherever `declutterMobile` decides (it
      // leaves a label on a leader line to the rig, which has the last word).
      labels: [
        // The team's map spells it "Madhapur". The page spells it Madnapur, as
        // the client's own ruling for the "From the gate" row does ("Five
        // kilometres from Madnapur Gate"). Its name runs south of its mark, into
        // open buffer: north-east, where the team's map sets it, is where the
        // lodge's box now sits, and its own arrow runs in from the east.
        {
          text: "Madnapur Gate",
          short: "Madnapur",
          at: "Madnapur Gate",
          kind: "gate",
          gate: "buffer",
          side: "right",
          callout: { dx: -10.7, dy: 74.3, phone: { dx: -10.7, dy: 81.3 } },
          markShift: { dx: -5, dy: 4.5 },
        },
        { text: "Kolara Gate", at: "Kolara Gate", kind: "gate", gate: "core", short: "Kolara", side: "right", callout: { dx: 3.3, dy: -41.1 } },
        // NH 353E, from Chimur north to Umred and Nagpur — the map's one highway,
        // named where it leaves the top edge, with a small arrow pointing the way
        // and no line (client, 21 Dec 2026: "remove the golden lines"; "Name it at
        // the map edge"). `at` is the point scripts/build_map.mjs computed on the
        // straight line Chimur → Umred, 17 units below the frame's top edge.
        { text: "NH 353E · To Umred, Nagpur", at: "NH 353E", kind: "exit", toward: "north" },
        // The team's map sets Navegaon's name north-east of it; there, ours
        // carries Alizanza's and Kolara's, so it runs north-west, into cream.
        {
          text: "Navegaon Gate",
          short: "Navegaon",
          at: "Navegaon Gate",
          kind: "gate",
          gate: "core",
          side: "left",
          callout: { dx: -15, dy: -19.8, phone: { dx: -16, dy: -21.8 } },
        },
        {
          text: "Moharli Gate",
          short: "Moharli",
          at: "Moharli Gate",
          kind: "gate",
          gate: "core",
          side: "left",
          callout: { dx: -48.6, dy: -5.2, phone: { dx: -50.6, dy: -6.2 } },
        },
        {
          text: "Pangadi Gate",
          short: "Pangadi",
          at: "Pangadi Gate",
          kind: "gate",
          gate: "core",
          side: "right",
          callout: { dx: 25.1, dy: 17.8, phone: { dx: 85.1, dy: 7.8 } },
          markShift: { dx: -4, dy: 4 },
        },
        { text: "Zari Gate", at: "Zari Gate", kind: "gate", gate: "core", short: "Zari", side: "right", callout: { dx: 55.6, dy: 24.4 } },
        // The other buffer gates: nine from a tablet up, four desktop only (see
        // above).
        //
        // On a phone its mark would sit under the highway's name, at the park's
        // very tip, so there it stands a little south-east, inside the tip.
        {
          text: "Navegaon & Ramdegi Gate",
          at: "Navegaon & Ramdegi Gate",
          kind: "gate",
          gate: "buffer",
          side: "left",
          callout: { dx: -11.5, dy: -2.6 },
          markShift: { dx: 6, dy: 18 },
          desktopOnly: true,
        },
        // On a phone Navegaon's name runs between the highway's and this mark,
        // with no room to spare, so there the mark stands a little south. On a
        // tablet its words stand a little lower, clear of Navegaon's.
        {
          text: "Nimdhale Gate",
          short: "Nimdhale",
          at: "Nimdhale Gate",
          kind: "gate",
          gate: "buffer",
          side: "left",
          callout: { dx: -15, dy: 0.2, phone: { dx: -15, dy: 12.2 } },
          markShift: { dx: 0, dy: 9.5 },
          fromTablet: true,
        },
        // On a tablet its words stand a little higher, between the highway's
        // name and Kolara's.
        {
          text: "Alizanza Gate",
          short: "Alizanza",
          at: "Alizanza Gate",
          kind: "gate",
          gate: "buffer",
          side: "right",
          callout: { dx: 4.3, dy: -37.8, phone: { dx: 4.3, dy: -45.8 } },
          fromTablet: true,
        },
        { text: "Belara Gate", at: "Belara Gate", kind: "gate", gate: "buffer", side: "right", callout: { dx: 25.1, dy: -0.1 }, desktopOnly: true },
        {
          text: "Palasgaon Gate",
          short: "Palasgaon",
          at: "Palasgaon Gate",
          kind: "gate",
          gate: "buffer",
          side: "right",
          callout: { dx: 26.9, dy: 4.3 },
          fromTablet: true,
        },
        {
          text: "Shirkada Gate",
          short: "Shirkada",
          at: "Shirkada Gate",
          kind: "gate",
          gate: "buffer",
          side: "right",
          callout: { dx: 20.4, dy: -0.5 },
          fromTablet: true,
        },
        {
          text: "Pangadi Aswal Chuha Gate",
          at: "Pangadi Aswal Chuha Gate",
          kind: "gate",
          gate: "buffer",
          side: "right",
          callout: { dx: 24.6, dy: -17.8 },
          markShift: { dx: 8, dy: -8 },
          desktopOnly: true,
        },
        {
          text: "Samanth Gate",
          short: "Samanth",
          at: "Samanth Gate",
          kind: "gate",
          gate: "buffer",
          side: "right",
          callout: { dx: 49.1, dy: 3.8 },
          fromTablet: true,
        },
        {
          text: "Keslaghat Gate",
          short: "Keslaghat",
          at: "Keslaghat Gate",
          kind: "gate",
          gate: "buffer",
          side: "right",
          callout: { dx: 19.5, dy: 27.1 },
          fromTablet: true,
        },
        // On a tablet its words stand a little higher, clear of Mamla's mark.
        {
          text: "Peth Zari Gate",
          short: "Peth Zari",
          at: "Peth Zari Gate",
          kind: "gate",
          gate: "buffer",
          side: "left",
          callout: { dx: -49.6, dy: 14, phone: { dx: -49.6, dy: 6 } },
          fromTablet: true,
        },
        {
          text: "Mamla Gate",
          short: "Mamla",
          at: "Mamla Gate",
          kind: "gate",
          gate: "buffer",
          side: "left",
          callout: { dx: -50, dy: 8.1 },
          fromTablet: true,
        },
        {
          text: "Agarzari & Dewada Adegaon Gate",
          at: "Agarzari & Dewada Adegaon Gate",
          kind: "gate",
          gate: "buffer",
          side: "left",
          callout: { dx: -30.6, dy: 49 },
          desktopOnly: true,
        },
        // On a tablet its words stand a little lower, clear of Moharli's.
        {
          text: "Junona Gate",
          short: "Junona",
          at: "Junona Gate",
          kind: "gate",
          gate: "buffer",
          side: "left",
          callout: { dx: -58.1, dy: 3.3, phone: { dx: -58.1, dy: 17.3 } },
          markShift: { dx: 5, dy: 5 },
          fromTablet: true,
        },
        // THE CORE'S ZONES, 24 Dec 2026: "no need to for markings just simply
        // write the name of the zone inside the zone boundary". Each is centred
        // on the point scripts/build_map.mjs measured off the team's map, or
        // within a kilometre of it (`callout` moves a zone's name, and draws no
        // line), wholly inside its own zone. No zone is wide enough to hold its
        // name at a phone's type size. From a tablet up (`fromTablet`, 640 px,
        // where the type is largest below lg) Karwa and Kolsa hold theirs with
        // room to spare: any point within a kilometre of their own would do,
        // with 5 px round the words at the worst of them and 8 px or more at
        // their own. The other three are desktop only, measured in a browser
        // on every point within a kilometre: none holds Tadoba's name (67
        // units wide at 640 px, 50 at 768) or Moharli's (77 and 58: the strip
        // is ~52) below lg, and Kolara's (65 at 640 px) fits only from 768 px,
        // where the live stylesheet has no reveal. The sixth
        // piece the zone lines enclose, a small pocket of Tadoba south of the
        // team's Khutwanda icon, is unnamed on their map and unnamed here.
        //
        // Tadoba's point sits east of its zone's middle, within a hair of the zone
        // line: its name moves 0.4 km west, centred between the line and the
        // core's edge.
        { text: "Tadoba", at: "Tadoba zone", kind: "zone", callout: { dx: -3.3, dy: 0 }, desktopOnly: true },
        { text: "Kolara", at: "Kolara zone", kind: "zone", desktopOnly: true },
        // Moharli's zone is a narrow strip: its name fits only a little north-west
        // of the measured point (0.8 km), where the strip is widest.
        { text: "Moharli", at: "Moharli zone", kind: "zone", callout: { dx: -4.5, dy: -3.5 }, desktopOnly: true },
        { text: "Karwa", at: "Karwa zone", kind: "zone", fromTablet: true },
        { text: "Kolsa", at: "Kolsa zone", kind: "zone", fromTablet: true },
        { text: "Chimur", lat: 20.49423, lon: 79.37382, kind: "town" },
        // "To Chandrapur" and every road name were here until 21 Dec 2026: the
        // client asked that only highways be named, with where they go.
        //
        // No water, since 24 Dec 2026. "Irai Dam backwaters" went at the Mahua
        // team's request — "it is not that necessary as it is also not shown
        // in the attached map" — and "Tadoba Lake" with it, by the client's
        // ruling the same day: their map does not draw it either, and inside
        // the now-darker core it would barely have read.
      ],
      // The client's own Google Maps pin, 21 Dec 2026. Since 24 Dec 2026 the
      // flower and the name sit in a box off the park, north-east of the pin
      // (`callout`: the box's top-left corner), and an arrow points from it to
      // a ring on the pin — the Mahua team, via the client's ruling "Yes, box
      // with an arrow". The pin itself did not move: it is right beside
      // Madnapur Gate, as the team said ("Here between right next to Madnapur").
      lodge: { text: "Mahua Tola", lat: 20.399008, lon: 79.429495, callout: { x: 395, y: 100 } },
      // Two tints since 24 Dec 2026: the core darker, the buffer lighter, as the
      // Mahua team's own map draws them ("the core should be in dark grey as
      // above dark green"). This supersedes the 21 Dec ruling that drew the
      // reserve as one tint, "Reserve only, like Pench" — Pench's map is
      // unchanged and still one tint. Core first: it is what the eye goes to.
      // No highway swatch: no line is drawn for one. No water swatch: no water
      // is drawn.
      legend: [
        { swatch: "core", text: "Core zone" },
        { swatch: "park", text: "Buffer zone" },
        // The key says what the shapes mean (24 Dec 2026), so no gate's name
        // needs "Core" or "Buffer". It was one "National park entry gate" square.
        { swatch: "coreGate", text: "Core zone gate" },
        { swatch: "bufferGate", text: "Buffer zone gate" },
        { swatch: "town", text: "Town" },
      ],
      gettingThere: [
        { label: "By air or train", value: "Nagpur, then by road to Chimur" },
        { label: "By road", value: "Chimur, 17 km" },
        // Madnapur since 24 Dec 2026, the client's ruling: "Replace 'Seven
        // Kilometer from kolara gate' to '5 kms from Madnapur Gate' on the Mahua
        // Tola map details section", then "only change the line in the Tola map
        // details to 'Five kilometers from Madnapur Gate.'" — set in the site's
        // British spelling, and without a full stop, like every other row.
        //
        // The distance is his. On the official pins, Madnapur Gate (20.3877757,
        // 79.4119514) is 2.2 km from the lodge's pin (20.399008, 79.429495) in a
        // straight line, so "five kilometres" reads as the distance by road. It
        // is not ours to change.
        //
        // Only this row changed. Asked about the page's other four mentions (the
        // hero's sub-line, chapter 01's first paragraph, the invitation's line
        // and the meta description in app/mahua-tola/page.tsx), he ruled "Only
        // the map details": they keep "seven kilometres from Kolara Gate".
        // Kolara is the core safari gate; Madnapur is the nearest gate.
        // content/mahua-tola.test.ts guards both halves.
        { label: "From the gate", value: "Five kilometres from Madnapur Gate" },
      ],
      scale: { km: 10, label: "10 km" },
    } satisfies PropertyMapCopy,
  },

  /*
   * **`quoteCopy` was here until 26 August 2026** — two entries,
   * `"tola-guest-word"` (Vedant, 2019, Tripadvisor: "One of the best forests
   * for seeing tigers and one of the best resorts to stay in Tadoba.") and
   * `"tola-table"` ("Maharashtrian specialities and whatever the day brings
   * fresh, under wicker lamps — or candlelit by the water."). Deleted whole
   * with the two chapters they belonged to; see the removal comments on
   * `TOLA_CHAPTERS` above for the client's own words and what happened to
   * each photograph.
   *
   * Vedant's attribution is not carried anywhere else in this codebase any
   * more — `content/home.ts`'s own copy of it (`guests`/`invitation.quotes`)
   * was already deleted in Task 2 of this same restructure, when the
   * client's Elfsight widget replaced the curated quote set outright (see
   * that file's own removal comment). This deletion is the second and last
   * place the words lived; nothing here is invented to replace it.
   */

  showcaseCopy: {
    "tola-rooms": {
      /*
       * **Eleven, not twelve, since 12 Aug 2026 — and the number is now
       * evidenced rather than inherited.** The client's own booking engine
       * offers exactly Deluxe 5, Suite 2, Super Deluxe Cottages 3, Family Suite
       * 1 — identical across five date ranges spanning nine months, including
       * peak. The retired Camping Hut is the twelfth the old heading counted.
       *
       * This also settles the "12 or 14?" that sat open in `docs/DECISIONS.md`
       * §5 from the copy provenance work: the live site's twelve was right and
       * the brand record's fourteen is wrong, and neither source knew why.
       * Confirm the figure with the client before treating it as final — an
       * engine reports what is *sellable*, which need not equal what is built.
       */
      heading: { text: "Eleven rooms, four shapes", dim: "shapes" },
      intro:
        "Deluxe rooms, suites, super deluxe cottages and one family suite — four shapes, each with " +
        "its own view into the forest.",
      rooms: [
        {
          mediaId: "tola-room-deluxe",
          name: "Deluxe",
          line: "Twin beds and a trunk at the foot of them, with the forest at the window.",
          facts: ["220 sq ft", "Twin beds", "Forest view"],
        },
        {
          mediaId: "tola-room-suite",
          name: "Suite",
          line: "A king bed under bamboo, seen through the glass doors that open onto it.",
          facts: ["270 sq ft", "Queen bed", "Forest view"],
        },
        {
          /*
           * Added 12 Aug 2026, in the retired Camping Hut's place, and ordered
           * by tariff like the three around it (11,440 / 12,650 / 14,300 /
           * 16,500 a night at the breakfast rate).
           *
           * This row was impossible until the client supplied a photograph the
           * same day: the previous note here recorded that no interior shot of
           * a Super Deluxe Cottage existed anywhere in the live site's media,
           * so the room could only be named in the intro. It is three real
           * rooms, on sale every date sampled across nine months, and it had no
           * picture while a retired hut had one.
           *
           * **No square footage, deliberately.** The other three rows carry one
           * and this does not, which looks like an omission and is a refusal:
           * nobody has told us the figure and the booking engine does not
           * publish it. Inventing a plausible number to complete the pattern is
           * exactly how a made-up capacity nearly shipped as a claim about this
           * client's property once already. Ask, then add it.
           */
          mediaId: "tola-room-super-deluxe",
          name: "Super Deluxe Cottage",
          // Re-read 13 Aug 2026 against the SHIPPED frame, which changed under
          // this line twice now. It was written for the original 3:2 ("under
          // timber beams"); the 2.29 stacked crop then cut the ceiling off, so
          // the line was rewritten to "a stone headboard" — true of that crop,
          // false of the source. The beside composition ships the uncropped
          // 1500x1000 today, which restores the ceiling: the timber beams are
          // back in frame, alongside the stone headboard, not instead of it —
          // both are named now rather than the line trading one for the other.
          line: "A king bed against a stone headboard, under a timber-beamed ceiling, with a sitting area by the window and the bamboo close outside it.",
          facts: ["King bed, sitting area", "Up to three adults", "Forest view"],
        },
        {
          mediaId: "tola-room-family",
          name: "Family Suite",
          line: "Two interconnected rooms under a terracotta-beamed roof, a Gond painting over the bed.",
          facts: ["450 sq ft, two interconnected rooms", "Queen and king bed", "Forest view"],
        },
      ],
    } satisfies RoomShowcaseCopy,
  },

  /*
   * **`pairCopy` (`ExperiencePairCopy`, six of this lodge's own photographs at
   * two weights) was here until 26 August 2026.** The client asked for the
   * home page's own card strip instead — see the removal comment on
   * `TOLA_CHAPTERS` above for his words and where the six Tola-specific
   * photographs went (including the note on why `tola-experiences` was
   * captioned "Time in the Bamboo" rather than "Village Walk & Bamboo Crafts
   * Market" — moot now that the card itself is gone, but the Village Walk
   * and Bamboo Crafts Market content is still real and still not dropped: it
   * remains in `TOLA_COPY.columnCopy["tola-reserve"]`'s second paragraph, in
   * prose, where no photograph is required). `stripCopy` below keeps this
   * page's own heading and intro (his ruling when asked: cards only, not the
   * whole section) and imports `experiences` from `content/home.ts` rather
   * than restating it.
   *
   * **`alsoLine` does not survive the move, and it is a deferred item, not a
   * deletion.** It named an evening with the naturalist or a wildlife
   * documentary, and carrom, table tennis and other indoor/outdoor games —
   * the same honest-leftovers treatment Vann's own `alsoLine` gave its own —
   * and `StripCopy` has no slot for a line like it. Told this and that the
   * six activities will change later anyway, the client chose to drop it for
   * now and revisit once that later work decides where it lives (26 Aug
   * 2026, same ruling as Vann's). The string itself is kept below, commented
   * at its own site, per this project's rule that a decision to revisit is
   * not a decision to discard. See `docs/DECISIONS.md` §22 and
   * `docs/PROJECT-STATE.md`'s owed list.
   */
  stripCopy: {
    "tola-day": {
      heading: { text: "The day at Tola", dim: "day" },
      body: [
        "Tiger safaris at dawn and dusk, an afternoon along the Hattinala, a bonfire once the light " +
          "goes, and a pool to come back to between drives.",
      ],
      experiences: HOME_EXPERIENCES,
      // alsoLine (dropped for now, revisit later — client's ruling, 26 Aug 2026,
      // see the long comment above `stripCopy`):
      // "Also: an evening with the in-house naturalist or a wildlife
      // documentary, and carrom, table tennis and other indoor and outdoor
      // games."
    } satisfies StripCopy,
  },

  pressCopy: {
    "tola-press": {
      heading: { text: "Written about", dim: "about" },
      // No `articles` — see the doc comment on TOLA_CHAPTERS' own tola-press
      // entry above, and PressBandCopy.articles' own comment
      // (components/sections/PressBand.tsx) for why a band with none is a
      // supported state rather than an omission on this page.
      //
      // No `reviewsAppId` either, deliberately, as of 27 Aug 2026: this band
      // currently shows Mahua Vann's own reviews (there is only one Elfsight
      // app), and the client ruled to keep it that way until he supplies his
      // own Tola embed — "keep it same for all three pages for now."
      // `reviewsAppId: "<his uuid>"` is the entire fix the day he does;
      // see `PressBandCopy.reviewsAppId`'s own comment and
      // `docs/DECISIONS.md` §22.11.
    } satisfies PressBandCopy,
  },

  invitationCopy: {
    "tola-invitation": {
      heading: { text: "Stay at Mahua Tola", dim: "Tola" },
      // Rewritten in the whole-branch review's fix wave (10 Aug 2026): this
      // line was byte-identical to Mahua Vann's own, bar the gate name — the
      // sharpest evidence the client's "very wordpress and templaty" verdict
      // had, on the last sentence a visitor reads on either page. Tadoba's
      // tiger density is this page's own texture (already established in
      // columnCopy above), not Vann's, and belongs in its close too.
      line: "Kolara Gate is seven kilometres away, close enough that the tigers of Tadoba are almost part of the address. Write to us, or call, and we will take it from there.",
      bookLabel: "Book Mahua Tola",
      contact: TOLA_CONTACT,
      sibling: {
        mediaId: "vann-hero",
        label: "Looking for Pench instead? Mahua Vann →",
      },
    } satisfies PropertyInvitationCopy,
  },
};

export const TOLA_BAR = {
  name: "Mahua Tola · Tadoba",
  bookLabel: "Book",
};
