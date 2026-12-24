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
 * Mahua Vann's spine, in the redesign's shape vocabulary. **Seven moments as
 * of 26 August 2026** (was eight — see the removal comment on the deleted
 * `vann-table` chapter below), no two adjacent alike (`findRepeatedShape` is
 * unit-tested generically in `content/property-chapters.test.ts`; the test
 * watched failing against *this* file's actual spine lives in
 * `content/mahua-vann.test.ts` — see its own note), and `column` / `press` —
 * the two quiet shapes — are each flanked by image-led ones so the older
 * rhythm rule (CLAUDE.md non-negotiable #10) holds too.
 *
 * `vann-hero`, `vann-where` and `vann-invitation` carry no number/label.
 * `vann-hero`/`vann-invitation` never did; `vann-where` (the map) lost its
 * "02 · Where It Is" heading on 26 Aug 2026 — see the doc comment on that
 * chapter below. The numbered run is now 01–04, `vann-forest` /
 * `vann-rooms` / `vann-day` / `vann-press`, renumbered down from 01/03/05/06
 * the same day.
 */
export const VANN_CHAPTERS: readonly PropertyChapter[] = [
  { id: "vann-hero", shape: "fullBleed", media: ["vann-hero"] },
  {
    id: "vann-forest",
    number: "01",
    label: "The Forest",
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
    id: "vann-where",
    shape: "map",
    media: [],
  },
  {
    // Each room now has its own photograph — Task 11 curated
    // vann-room-cottage-plain from the live page's own "Cottages without
    // Deck" tab, so the "Shown: Cottage with Deck" note the old file carried
    // no longer applies to either cottage type.
    id: "vann-rooms",
    number: "02",
    label: "The Rooms",
    shape: "showcase",
    media: ["vann-room-deluxe", "vann-room-cottage-plain", "suite-tiger-painting"],
  },
  /*
   * **`vann-table` ("04 · The Table") was here until 26 August 2026.** Client:
   * *"Remove the section that comes just above 05-The Day that has a wide image
   * and text in the center"*, naming its copy — "Chulai ki bhaaji, Mahua kheer
   * and…".
   *
   * `lawn-picnic-golden-hour` is released and is now curated-but-unused. **It is
   * not to be parked in another chapter to keep a density figure up** —
   * `measure_density.mjs` scores what is painted, and a chapter that needs
   * imagery needs a composition. See `docs/DECISIONS.md` §22.
   */
  /*
   * **`shape: "pair"` and six Vann-specific photographs until 26 August 2026.**
   * The client asked for the home page's own card strip here instead — "the
   * exact same … activities carousel … place the entire carousel as it is" —
   * so `media` below is now `HOME_EXPERIENCES`' own six ids, in its own order,
   * not this lodge's. `vann-tiger`, `vann-kohka-lake`, `vann-bird-watching`,
   * `vann-dining` and `forest-trail-canopy` are released and now
   * curated-but-unused — not parked in another chapter to keep a density
   * figure up, per this project's own standing rule. See `docs/DECISIONS.md`
   * §22. **`vann-potters-village` is NOT one of these, corrected in the 27 Aug
   * 2026 fix wave** — it is still rendered by the home page's own `rooted`
   * chapter (`content/chapters.ts`, `media` array), a fact this comment got
   * wrong for a day; acting on the old wording would have deleted a
   * photograph the home page still draws.
   */
  {
    id: "vann-day",
    number: "03",
    label: "The Experience",
    shape: "strip",
    media: HOME_EXPERIENCES.map((e) => e.mediaId),
  },
  {
    id: "vann-press",
    number: "04",
    label: "Written About",
    shape: "press",
    media: [],
  },
  {
    // The sibling banner carries Mahua Tola's own candlelit poolside dinner —
    // a photograph of the *other* lodge, which is the point (see
    // PropertyInvitation's own doc comment). Cross-page use, not a
    // within-page repeat.
    id: "vann-invitation",
    shape: "invitation",
    media: ["tola-candlelit-dinner"],
  },
] as const satisfies readonly PropertyChapter[];

/**
 * The lodge's own contact details. One definition, used both by the closing
 * invitation and by `PropertyBar`, so the phone number can never disagree
 * with itself. `href` is the digits with no spaces — a `tel:` with spaces in
 * it fails silently on some Android dialers, which is precisely the failure
 * mode this replaced a form to avoid.
 */
export const VANN_CONTACT: PropertyContactCopy = {
  phone: { label: "Speak to us", value: "+91 87448 67278", href: "tel:+918744867278" },
  email: { label: "Write", value: "sales@mahuaresorts.com", href: "mailto:sales@mahuaresorts.com" },
  address: {
    label: "Find us",
    value: "Village Kuppitola, Khawasa, Madhya Pradesh 480881",
  },
};

/**
 * Mahua Vann's copy. Adapted from `reference/site-copy.md`'s Mahua Vann
 * section, `reference/wp-pages/resorts_mahua-vann.html` (the three press
 * articles, verbatim) and `../Mahua_Resorts_Master_Brand_Record.md`, in the
 * established brand voice — British spelling, specificity over adjectives.
 *
 * Nagpur's *distance* is deliberately omitted — the live site says 80 km, the
 * brand record 104-112 km, and neither is trusted (docs/copy-provenance.md) —
 * but Nagpur itself is uncontested and is the fact a traveller needs, so the
 * getting-there row names the city and claims no figure.
 */
export const VANN_COPY: PropertyPageCopy = {
  heroCopy: {
    headline: "Pench, at the hour the forest wakes",
    sub: "Mahua Vann — five kilometres from Turia Gate, among the first vehicles through it at dawn.",
    scrollCue: "Discover the lodge",
  } satisfies HeroCopy,

  columnCopy: {
    "vann-forest": {
      // Heading changed from the old file's "Five kilometres from the gate" —
      // that line moved to vann-where (the map), below, because using it
      // twice on one page would read as a mistake rather than an echo. The
      // map dropped it too on 24 Dec 2026 ("Our coordinates"); the distance
      // now lives in the hero's sub-line and the map's "From the gate" row.
      heading: { text: "The forest of the Jungle Book", dim: "Jungle" },
      body: [
        // Carried over verbatim from the pre-redesign file — the words
        // already worked.
        "Mahua Vann sits in the heart of Pench National Park, close enough to Turia Gate to be " +
          "among the first vehicles through it. Mornings begin on a jeep safari through forest " +
          "Kipling wrote into the Jungle Book without ever visiting; afternoons slow down at " +
          "Kohka Lake, where the birds come to the water and the day comes down with them.",
        "A short drive away, more than a hundred Kumhar families in the village of Pachdhar have " +
          "kept the potter's wheel turning for generations. Guests are welcome to sit down at one.",
      ],
    } satisfies OpeningColumnCopy,
  },

  mapCopy: {
    "vann-where": {
      // 24 Dec 2026, the Mahua team via the client: both maps are titled "Our
      // coordinates" (it was "Five kilometres from the gate"), then the same day
      // "the 'C' in 'Our coordinates' need to be a capital 'C'". The distance is
      // still on the page — the hero's sub-line and "From the gate" below.
      heading: { text: "Our Coordinates", dim: "Coordinates" },
      art: "vann",
      // Rebuilt 21 Dec 2026 from the forest department's own "Tourism Road"
      // signboard (reference/client-art/maps/pench-mp-tourism-road-signboard.jpg),
      // pinned to real coordinates by scripts/build_map.mjs — see
      // docs/superpowers/specs/2026-12-21-property-maps-accuracy-design.md. The
      // old map's villages are gone: nothing official places them.
      //
      // ORDER IS PRIORITY ON A PHONE: declutterMobile keeps the first of two
      // colliding labels, so Turia — the gate this page names — leads.
      //
      // GATE TIERS (24 Dec 2026, the Mahua team): Turia, Karmajhiri and Jamtara
      // are CORE gates, drawn as squares; the rest are BUFFER gates, triangles.
      // The legend says which is which, so no name carries "Core" or "Buffer".
      //
      // SIDES, tuned in a browser (21 Dec 2026, check_maps.mjs): Turia's words
      // run left, or they run through the lodge's flower just east of it.
      // Jamtara and Karmajhiri run left as the signboard itself sets them
      // (Tikadi, whose icon touched Karmajhiri's and so ran right, was removed
      // on 24 Dec 2026 — nothing else changed side). Teliya runs left: running
      // right, its words crossed NH 44.
      labels: [
        { text: "Turia Gate", at: "Turia Gate", kind: "gate", gate: "core", side: "left" },
        { text: "Karmajhiri Gate", at: "Karmajhiri Gate", kind: "gate", gate: "core", side: "left" },
        { text: "Jamtara Gate", at: "Jamtara Gate", kind: "gate", gate: "core", side: "left" },
        { text: "Teliya Gate", at: "Teliya Gate", kind: "gate", gate: "buffer", side: "left" },
        // Khawasa runs left since 24 Dec 2026, when its mark moved off NH 44 (see
        // build_map.mjs): running right, the highway, which now passes ~9 units
        // east of the mark, would cut through the first letters of its name.
        { text: "Khawasa Gate", at: "Khawasa Gate", kind: "gate", gate: "buffer", side: "left" },
        { text: "Masurnala Gate", at: "Masurnala Gate", kind: "gate", gate: "buffer" },
        { text: "Rukhad Gate", at: "Rukhad Gate", kind: "gate", gate: "buffer" },
        // NH 44, and where it leads. Both southern labels sit right of the road,
        // stacked, as "To Seoni · Jabalpur" does at the top: the pointer's gate
        // list fits only on that side. (~390 map units long as the six-name,
        // 65-character list it was until 24 Dec 2026, measured then; it is 32
        // characters now, so it fits with room and was not re-measured.)
        { text: "To Seoni · Jabalpur", at: "To Seoni · Jabalpur", kind: "road" },
        { text: "NH 44", at: "NH 44", kind: "road" },
        { text: "To Nagpur", at: "To Nagpur", kind: "road" },
        {
          text: "Pench, Maharashtra side",
          at: "Pench, Maharashtra side",
          kind: "road",
          // 24 Dec 2026: the client, "Remove Koltimara, Surewani and Khubala from
          // the 'Pench, Maharashtra Side' section"; the team, "It's just the
          // first three". The pointer named six gates before.
          detail: "Khursapar · Sillari · Chorbahuli",
        },
        // Kurai, the town on NH 44 north of the lodge (OpenStreetMap village
        // area, 0.7 km from the highway). Khawasa is NOT repeated as a town:
        // Khawasa Gate stands at the town (on the signboard its icon sits on
        // NH 44; the Mahua team had it moved 0.76 km off the highway, into the
        // park, on 24 Dec 2026), and two labels saying "Khawasa" a few pixels
        // apart would be one name twice.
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
        // The key says what the shapes mean (24 Dec 2026), so a gate's name needs
        // neither "Core" nor "Buffer". It was one "Park entry gate" square.
        { swatch: "coreGate", text: "Core zone gate" },
        { swatch: "bufferGate", text: "Buffer zone gate" },
        { swatch: "town", text: "Town" },
      ],
      gettingThere: [
        { label: "By air or train", value: "Nagpur, then by road to Khawasa" },
        { label: "By road", value: "Khawasa Bus Stop, 8 km" },
        { label: "From the gate", value: "Five kilometres from Turia Gate" },
      ],
      scale: { km: 10, label: "10 km" },
    } satisfies PropertyMapCopy,
  },

  showcaseCopy: {
    "vann-rooms": {
      heading: { text: "Twenty-six rooms, three shapes", dim: "shapes" },
      intro:
        "Deluxe rooms, cottages without a deck and cottages with one over the seasonal river — all " +
        "handmade in mud and local wood, with air conditioning, a tea and coffee maker and a " +
        "private vanity area.",
      rooms: [
        {
          mediaId: "vann-room-deluxe",
          name: "Deluxe",
          line: "Handmade in mud and local wood, with a queen bed and views that open from the garden into the jungle beyond.",
          facts: ["225 sq ft", "Queen bed", "Garden and jungle view"],
        },
        {
          mediaId: "vann-room-cottage-plain",
          name: "Cottage without Deck",
          // Re-read 14 Aug 2026 against the shipped crop (`left: 0`,
          // scripts/build_images.mjs) — flagged rather than silently fixed,
          // the same way that file's own comment on this entry flags it.
          // This line's opening clause names the cane sit-out and its
          // chair; the crop that ships today shows neither. The pipeline
          // chose a bed-first, `left: 0` window over the sit-out because
          // the card's one job is to sell the room, not one amenity in it
          // — the source is 1931px wide with the bed and the sit-out chair
          // ~1740px apart, and no 1184px window can hold both. The room
          // itself still has a private sit-out under cane; it is real and
          // still named two lines below, in this room's own `facts`
          // ("King bed, private sit-out") — so nothing false is claimed
          // about the ROOM, only about what this specific PHOTOGRAPH now
          // shows. Left deliberately untouched: whether to lead with the
          // bed instead is a copy decision, and the client reviews every
          // line — a controller does not rewrite it unilaterally. Open
          // item awaiting the client: docs/DECISIONS.md §5.
          line: "A private sit-out under cane, and the forest close enough to touch through the glass doors.",
          facts: ["324 sq ft", "King bed, private sit-out", "Jungle view"],
        },
        {
          mediaId: "suite-tiger-painting",
          name: "Cottage with Deck",
          line: "A king bed, a private deck over the seasonal river, and the forest holding it on every side.",
          facts: ["324 sq ft", "King bed, private sit-out", "Jungle and seasonal river view"],
        },
      ],
    } satisfies RoomShowcaseCopy,
  },

  /*
   * **`quoteCopy` was here until 26 August 2026** — one entry, `"vann-table"`,
   * the copy this chapter carried ("Chulai ki Bhaaji, Mahua Kheer, and
   * whatever the season gives — under the open sky."). Deleted whole with the
   * chapter it belonged to; see the removal comment on `VANN_CHAPTERS` above
   * for the client's own words and what happened to the photograph.
   *
   * **`vann-dining` (which this comment used to say "is untouched and still
   * appears once on this page, in `pairCopy` below, as 'Candlelight Bush
   * Dinner'") is released too, the same day and for a different reason** —
   * see the removal comment on the `vann-day` chapter above: `pairCopy`
   * itself is gone, replaced by the home page's own six-activity strip, and
   * `vann-dining` went with it. It is not shown anywhere on this page any
   * more.
   */

  /*
   * **`pairCopy` (`ExperiencePairCopy`, six of this lodge's own photographs at
   * two weights) was here until 26 August 2026.** The client asked for the
   * home page's own card strip instead — see the removal comment on
   * `VANN_CHAPTERS` above for his words and where the six Vann-specific
   * photographs went. `stripCopy` below keeps this page's own heading and
   * intro (his ruling when asked: cards only, not the whole section, because
   * three pages opening on identical sentences is the "very wordpress and
   * templaty" verdict this whole redesign answers) and imports `experiences`
   * from `content/home.ts` rather than restating it.
   *
   * **`alsoLine` does not survive the move, and it is a deferred item, not a
   * deletion.** It named cycling, swimming, table tennis, carrom, karaoke and
   * the conference hall — the client's own 9 Aug ruling to name honestly what
   * does not carry the brand rather than promote or hide it — and `StripCopy`
   * has no slot for a line like it. Told this and that the six activities
   * will change later anyway, he chose to drop it for now and revisit once
   * that later work decides where it lives (26 Aug 2026). The string itself
   * is kept below, commented at its own site, per this project's rule that a
   * decision to revisit is not a decision to discard. See
   * `docs/DECISIONS.md` §22 and `docs/PROJECT-STATE.md`'s owed list.
   */
  stripCopy: {
    "vann-day": {
      heading: { text: "The day at Vann", dim: "day" },
      body: [
        "Morning and evening game drives, birdwatching in the lodge's own private eco park, " +
          "and a quieter afternoon at Kohka Lake or the Pachdhar potters' wheel.",
      ],
      experiences: HOME_EXPERIENCES,
      // alsoLine (dropped for now, revisit later — client's ruling, 26 Aug 2026,
      // see the long comment above `stripCopy`):
      // "Also: cycling the estate's trails, swimming, table tennis and carrom,
      // karaoke, and a conference hall."
    } satisfies StripCopy,
  },

  pressCopy: {
    "vann-press": {
      heading: { text: "Written about", dim: "about" },
      articles: [
        {
          publication: "Condé Nast Traveller",
          headline: "Where to stay in Pench",
          standfirst: "From outdoor machans to luxury tents, the best properties to explore the wilderness.",
          href: "https://www.cntraveller.in/story/where-to-stay-in-pench-national-park-baghvan-taj-safari-jamatara-top-hotels-to-book-in-pench/",
          linkLabel: "Read the article",
        },
        {
          // The live page's own logo image has no legible publication name
          // in its markup; the domain (travelandleisureasia.com) confirms
          // this is the regional edition, not the US site, so it is named
          // as such rather than as the brief's shorthand "Travel + Leisure".
          publication: "Travel + Leisure Asia",
          headline: "Feel Bliss At These Jungle Lodges And Resorts In Pench National Park",
          standfirst:
            "Looking forward to your next wildlife outing sometime soon? Reconnect with nature at these lodges and resorts in Pench National Park.",
          href: "https://www.travelandleisureasia.com/in/hotels/india-hotels/jungle-lodges-and-resorts-in-pench-national-park/",
          linkLabel: "Read the article",
        },
        {
          publication: "The Guardian",
          headline: "India: five gorgeous getaways",
          standfirst:
            "From a remote desert camp in Rajasthan to cottages right on the sand in Kerala, these five exclusive Indian pads are the perfect antidote to winter",
          href: "https://www.theguardian.com/travel/blog/2012/nov/21/india-luxury-logdes-cottages-rajasthan",
          linkLabel: "Read the article",
        },
      ],
    } satisfies PressBandCopy,
  },

  invitationCopy: {
    "vann-invitation": {
      heading: { text: "Stay at Mahua Vann", dim: "Vann" },
      // Rewritten in the whole-branch review's fix wave (10 Aug 2026): this
      // line was byte-identical to Mahua Tola's own, bar the gate name — the
      // last sentence a visitor reads on either page, saying the same thing
      // twice. Kipling is Vann's own texture (already established in
      // columnCopy above), not Tola's, and belongs in its close too. See
      // content/mahua-tola.test.ts's widened "does not reuse Mahua Vann's
      // opening headline" test, which now checks this field as well.
      line: "Turia Gate is five kilometres up the road, and the forest Kipling wrote about is waiting on the other side of it. Write to us, or call — we will do the rest.",
      bookLabel: "Book Mahua Vann",
      contact: VANN_CONTACT,
      sibling: {
        mediaId: "tola-candlelit-dinner",
        label: "Looking for Tadoba instead? Mahua Tola →",
      },
    } satisfies PropertyInvitationCopy,
  },
};

export const VANN_BAR = {
  name: "Mahua Vann · Pench",
  bookLabel: "Book",
};
