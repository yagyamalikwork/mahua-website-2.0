import { describe, expect, it } from "vitest";
import { media } from "@/lib/media";
import { placePoint } from "@/components/sections/PropertyMap";
import { TOLA_MAP_ART } from "@/lib/tola-map-art";
import {
  findRepeatedShape,
  PROPERTY_FULL_BLEED_SHAPES,
  PROPERTY_IMAGE_LED_SHAPES,
  type PropertyShape,
} from "./property-chapters";
import { VANN_COPY } from "./mahua-vann";
import { TOLA_CHAPTERS, TOLA_COPY } from "./mahua-tola";

const MIN_MEDIA = {
  fullBleed: 1,
  column: 0,
  map: 0,
  showcase: 1,
  // 2 until 26 Aug 2026, when `pair` (`ExperiencePair`, any even count from 2
  // up) became `strip` (`ExperienceStrip`, the home page's own six-card
  // import, always exactly six) — mirrors `content/chapters.test.ts`'s own
  // `MIN_MEDIA.experienceStrip: 6` for the home page's identical shape.
  strip: 6,
  press: 0,
  invitation: 1,
} satisfies Record<PropertyShape, number>;

describe("TOLA_CHAPTERS", () => {
  it("opens on the hero and closes on the invitation", () => {
    expect(TOLA_CHAPTERS[0].shape).toBe("fullBleed");
    expect(TOLA_CHAPTERS[0].id).toBe("tola-hero");
    expect(TOLA_CHAPTERS[TOLA_CHAPTERS.length - 1].shape).toBe("invitation");
  });

  it("has unique ids", () => {
    expect(new Set(TOLA_CHAPTERS.map((c) => c.id)).size).toBe(TOLA_CHAPTERS.length);
  });

  it("never runs two moments of the same shape back to back", () => {
    // As of 26 Aug 2026 this page's spine matches Vann's own shape sequence
    // exactly (hero -> column -> map -> showcase -> strip -> press ->
    // invitation) — the two fullBleed bands that used to set it apart
    // (tola-guest-word, tola-table) are gone and tola-press has landed. This
    // test is what proves no two adjacent moments share a shape regardless.
    const repeat = findRepeatedShape(TOLA_CHAPTERS);
    expect(
      repeat && `"${repeat.first}" and "${repeat.second}" are both ${repeat.shape}`,
    ).toBeUndefined();
  });

  it("never runs two quiet screens back to back", () => {
    // Independent of the rule above and equally binding: `column` and `press`
    // are this page's two quiet shapes, same as Vann's since tola-press
    // landed (26 Aug 2026), and neither sits next to the other — each is
    // flanked by image-led moments.
    for (let i = 0; i < TOLA_CHAPTERS.length - 1; i++) {
      const a = PROPERTY_IMAGE_LED_SHAPES.includes(TOLA_CHAPTERS[i].shape);
      const b = PROPERTY_IMAGE_LED_SHAPES.includes(TOLA_CHAPTERS[i + 1].shape);
      expect(a || b, `"${TOLA_CHAPTERS[i].id}" and "${TOLA_CHAPTERS[i + 1].id}" are both quiet`).toBe(true);
    }
  });

  it("carries enough photographs in each chapter for its layout", () => {
    for (const c of TOLA_CHAPTERS) {
      expect(c.media.length, `"${c.id}" is a ${c.shape} with ${c.media.length} image(s)`).toBeGreaterThanOrEqual(
        MIN_MEDIA[c.shape],
      );
    }
  });

  it("only uses full-bleed-safe images where the layout is full-bleed", () => {
    // Task 12's own brief was tripped by exactly this rule (a 1163px
    // photograph assigned to a fullBleed slot) — this is the mechanical
    // guard against repeating it. tola-hero, tola-guest-word and tola-table
    // all render edge-to-edge and all check out at 1440px.
    for (const c of TOLA_CHAPTERS) {
      if (!PROPERTY_FULL_BLEED_SHAPES.includes(c.shape)) continue;
      for (const id of c.media) {
        const m = media(id);
        expect(m.fullBleedSafe, `${id} is only ${m.width}px wide`).toBe(true);
      }
    }
  });

  it("references only real images", () => {
    for (const c of TOLA_CHAPTERS) for (const id of c.media) expect(() => media(id)).not.toThrow();
  });

  it("numbers its chapters 01, 02, 03 … with no gaps or repeats", () => {
    const numbered = TOLA_CHAPTERS.filter((c) => c.number);
    expect(numbered.map((c) => Number(c.number))).toEqual(numbered.map((_, i) => i + 1));
  });

  it("never shows the same photograph twice", () => {
    // Mirrors content/chapters.test.ts's own rule; scoped to this page, so
    // vann-hero (used cross-page as this page's own invitation sibling, the
    // same move Vann's own invitation makes with tola-candlelit-dinner) is
    // allowed, and a second use of it *here* is not.
    const seen = new Map<string, string>();
    for (const c of TOLA_CHAPTERS) {
      for (const id of c.media) {
        expect(seen.get(id), `${id} appears in both "${seen.get(id)}" and "${c.id}"`).toBeUndefined();
        seen.set(id, c.id);
      }
    }
  });

  it("keeps every chapter's copy joined to the spine it renders under", () => {
    // The dial and the spine are two files that must agree: the spine's
    // `media` is what the density and rhythm rules are argued against, and
    // the copy's `mediaId`s are what the components actually draw. A photo
    // added to one but not the other would ship a page whose measured
    // composition is not its rendered one, with every other test green.
    for (const c of TOLA_CHAPTERS) {
      switch (c.shape) {
        case "fullBleed":
          if (c.id === "tola-hero") {
            expect(TOLA_COPY.heroCopy, `"${c.id}" has no hero copy`).toBeDefined();
          } else {
            expect(TOLA_COPY.quoteCopy?.[c.id], `"${c.id}" has no quote copy`).toBeDefined();
          }
          break;
        case "column":
          expect(TOLA_COPY.columnCopy?.[c.id], `"${c.id}" has no column copy`).toBeDefined();
          break;
        case "map":
          expect(TOLA_COPY.mapCopy?.[c.id], `"${c.id}" has no map copy`).toBeDefined();
          break;
        case "showcase": {
          const rooms = TOLA_COPY.showcaseCopy?.[c.id]?.rooms;
          expect(rooms, `"${c.id}" has no showcase copy`).toBeDefined();
          expect(rooms?.map((r) => r.mediaId)).toEqual([...c.media]);
          break;
        }
        case "strip": {
          const experiences = TOLA_COPY.stripCopy?.[c.id]?.experiences;
          expect(experiences, `"${c.id}" has no strip copy`).toBeDefined();
          expect(experiences?.map((e) => e.mediaId)).toEqual([...c.media]);
          break;
        }
        case "press":
          expect(TOLA_COPY.pressCopy?.[c.id], `"${c.id}" has no press copy`).toBeDefined();
          break;
        case "invitation": {
          const invitation = TOLA_COPY.invitationCopy?.[c.id];
          expect(invitation, `"${c.id}" has no invitation copy`).toBeDefined();
          expect([invitation?.sibling.mediaId]).toEqual([...c.media]);
          break;
        }
      }
    }
  });

  it("marks every shared room photograph with a note saying what is shown", () => {
    // Vacuous on this page by construction — the showcase's four rows each
    // use their own distinct photograph (Super Deluxe Cottage, which shares
    // the Suite's styling, is named in the intro paragraph rather than given
    // a row, since it has no interior photograph of its own to share a row
    // with without repeating a media id within the chapter). Kept as a guard
    // against the regression the pre-redesign file shipped with.
    for (const showcase of Object.values(TOLA_COPY.showcaseCopy ?? {})) {
      const byMedia = new Map<string, number>();
      for (const room of showcase.rooms) byMedia.set(room.mediaId, (byMedia.get(room.mediaId) ?? 0) + 1);
      for (const room of showcase.rooms) {
        if ((byMedia.get(room.mediaId) ?? 0) > 1) {
          expect(room.note, `"${room.mediaId}" is shared by more than one room type silently`).toBeDefined();
        }
      }
    }
  });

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

  // Was eight gates, at latitude/longitude pins, until 24 Dec 2026: the Mahua
  // team asked for every gate on their own map, less the two the client removed.
  it("marks the nineteen gates of the Mahua team's map, less Khutwanda and Chouradeo (24 Dec 2026)", () => {
    const map = TOLA_COPY.mapCopy?.["tola-where"];
    const gates = map!.labels.filter((l) => l.kind === "gate");
    expect(gates.map((l) => l.text).sort()).toEqual(
      [
        "Agarzari & Dewada Adegaon Gate",
        "Alizanza Gate",
        "Belara Gate",
        "Keslaghat Gate",
        "Kolara Gate",
        "Madnapur Gate",
        "Mamla Gate",
        "Moharli Gate",
        "Navegaon & Ramdegi Gate",
        "Navegaon Gate",
        "Nimdhale Gate",
        "Palasgaon Gate",
        "Pangadi Aswal Chuha Gate",
        "Pangadi Gate",
        "Peth Zari Gate",
        "Samanth Gate",
        "Shirkada Gate",
        "Junona Gate",
        "Zari Gate",
      ].sort(),
    );
    // Each at the point measured off the team's own gate icon, under its own
    // name, not at a pin: `at` and nothing else.
    for (const l of gates) {
      const where = l as { at?: string; lat?: number; lon?: number };
      expect(where.at, l.text).toBe(l.text);
      expect(where.lat, l.text).toBeUndefined();
      expect(where.lon, l.text).toBeUndefined();
    }
    // The client: "only remove the gates I have mentioned to you do not
    // remove anything else". Pangadi Aswal Chuha, beside Pangadi, stays.
    expect(map!.labels.some((l) => /Khutwanda|Chouradeo/i.test(l.text))).toBe(false);
    expect(gates.some((l) => l.text === "Pangadi Aswal Chuha Gate")).toBe(true);
  });

  it("stands every gate's name off its mark on a leader line, as the team's map does (24 Dec 2026)", () => {
    // "mark the gates the same way it is marked on the reference map, with gate
    // location-pin followed by line connected/pointed to its respective name".
    const gates = TOLA_COPY.mapCopy!["tola-where"].labels.filter((l) => l.kind === "gate");
    for (const l of gates) expect(l.callout, l.text).toBeDefined();
  });

  it("names the five core gates and Madnapur on a phone, nine more from a tablet up, and the last four from lg up", () => {
    // Below lg nineteen names cannot fit at a phone's type size. Every mark
    // shows at every width (scripts/check_maps.mjs); these are the names. A
    // tablet's nine are the buffer names measured to fit at 640 px (sm), where
    // the type is largest; the four left are measured not to (24 Dec 2026).
    const gates = TOLA_COPY.mapCopy!["tola-where"].labels.filter((l) => l.kind === "gate");
    expect(gates.filter((l) => !l.desktopOnly && !l.fromTablet).map((l) => l.text).sort()).toEqual(
      ["Kolara Gate", "Madnapur Gate", "Moharli Gate", "Navegaon Gate", "Pangadi Gate", "Zari Gate"],
    );
    expect(gates.filter((l) => l.fromTablet).map((l) => l.text).sort()).toEqual(
      [
        "Alizanza Gate",
        "Junona Gate",
        "Keslaghat Gate",
        "Mamla Gate",
        "Nimdhale Gate",
        "Palasgaon Gate",
        "Peth Zari Gate",
        "Samanth Gate",
        "Shirkada Gate",
      ],
    );
    expect(gates.filter((l) => l.desktopOnly).map((l) => l.text).sort()).toEqual(
      ["Agarzari & Dewada Adegaon Gate", "Belara Gate", "Navegaon & Ramdegi Gate", "Pangadi Aswal Chuha Gate"],
    );
    // Every tablet name is a buffer gate's, on its leader line.
    for (const l of gates.filter((g) => g.fromTablet)) {
      expect(l.gate, l.text).toBe("buffer");
      expect(l.callout, l.text).toBeDefined();
    }
  });

  it("gives every name shown below lg its short form in the copy, and only those", () => {
    // Below lg a name reads without " Gate", the copy says how (`short`), and
    // the rest of the name shows from lg up. No component carries the word.
    const gates = TOLA_COPY.mapCopy!["tola-where"].labels.filter((l) => l.kind === "gate");
    for (const l of gates) {
      if (l.desktopOnly) {
        expect(l.short, l.text).toBeUndefined();
        continue;
      }
      expect(l.short, l.text).toBe(l.text.replace(/ Gate$/, ""));
      expect(l.text.startsWith(l.short!), l.text).toBe(true);
    }
  });

  it("names only the highway, at the map's edge, with no road line or road key (client, 21 Dec 2026)", () => {
    const map = TOLA_COPY.mapCopy?.["tola-where"];
    if (!map) throw new Error("no tola-where map copy");
    expect(map.labels.some((l) => l.kind === "road")).toBe(false);
    const exits = map.labels.filter((l) => l.kind === "exit");
    expect(exits.map((l) => [l.text, l.toward])).toEqual([["NH 353E · To Umred, Nagpur", "north"]]);
    expect(exits[0]).toMatchObject({ at: "NH 353E" });
    expect(map.legend.some((e) => e.swatch === "road" || e.swatch === "highway")).toBe(false);
  });

  // Was "keys one reserve tint, like Pench — no core, no buffer (client, 21 Dec
  // 2026)". The Mahua team's 24 Dec request superseded it: the core darker over
  // a lighter buffer, as their own map draws them, and no water.
  it("keys the core and the buffer, and no water (the Mahua team, 24 Dec 2026)", () => {
    const map = TOLA_COPY.mapCopy?.["tola-where"];
    if (!map) throw new Error("no tola-where map copy");
    expect(map.legend.map((e) => [e.swatch, e.text])).toEqual([
      ["core", "Core zone"],
      ["park", "Buffer zone"],
      ["coreGate", "Core zone gate"],
      ["bufferGate", "Buffer zone gate"],
      ["town", "Town"],
    ]);
    expect(map.scale).toEqual({ km: 10, label: "10 km" });
  });

  it("titles the map 'Our Coordinates', capital C (the Mahua team, 24 Dec 2026)", () => {
    expect(TOLA_COPY.mapCopy?.["tola-where"]?.heading).toEqual({ text: "Our Coordinates", dim: "Coordinates" });
  });

  // The team's map marks five gates "Tourism Gate Core" (orange) and the rest
  // "Tourism Gate Buffer" (green); the key says which by the mark, a square or
  // a triangle, so no name says "Core" or "Buffer".
  it("tiers every gate as the team's map does, and no gate's name says which (the Mahua team, 24 Dec 2026)", () => {
    const gates = TOLA_COPY.mapCopy!["tola-where"].labels.filter((l) => l.kind === "gate");
    const names = (tier: string) => gates.filter((l) => l.gate === tier).map((l) => l.text).sort();
    expect(names("core")).toEqual(["Kolara Gate", "Moharli Gate", "Navegaon Gate", "Pangadi Gate", "Zari Gate"]);
    expect(names("buffer")).toHaveLength(14);
    expect(names("core").length + names("buffer").length).toBe(gates.length);
    for (const l of gates) expect(l.text, l.text).not.toMatch(/core|buffer/i);
  });

  it("names Madnapur Gate in the map's 'From the gate' row (the client, 24 Dec 2026)", () => {
    // His words: "only change the line in the Tola map details to 'Five
    // kilometers from Madnapur Gate.'" Set in British spelling, with no full
    // stop, like every other row. The five kilometres are his figure, by road.
    const rows = TOLA_COPY.mapCopy?.["tola-where"]?.gettingThere ?? [];
    expect(rows.filter((r) => r.label === "From the gate")).toEqual([
      { label: "From the gate", value: "Five kilometres from Madnapur Gate" },
    ]);
  });

  it("puts Madnapur first among its map labels, because that row names it", () => {
    // Array order is phone priority (`declutterMobile` in PropertyMap.tsx):
    // the gate the page's getting-there row names leads, as Turia does on Vann.
    const labels = TOLA_COPY.mapCopy?.["tola-where"]?.labels ?? [];
    expect(labels[0]?.text).toBe("Madnapur Gate");
    expect(labels.find((l) => l.kind === "gate")?.text).toBe("Madnapur Gate");
  });

  it("keeps Kolara in the page's four other mentions — the client ruled 'Only the map details' (24 Dec 2026)", () => {
    // The hero's sub-line, chapter 01's opening paragraph and the invitation's
    // line (the fourth, the meta description, lives in app/mahua-tola/page.tsx)
    // keep "seven kilometres from Kolara Gate" on purpose. A later edit made
    // for "consistency" with the map's Madnapur row must not change them quietly.
    expect(TOLA_COPY.heroCopy?.sub).toContain("seven kilometres from Kolara Gate");
    expect(TOLA_COPY.columnCopy?.["tola-reserve"]?.body.join(" ")).toContain("Kolara Gate");
    expect(TOLA_COPY.invitationCopy?.["tola-invitation"]?.line).toContain("Kolara Gate is seven kilometres away");
    for (const s of [
      TOLA_COPY.heroCopy?.sub ?? "",
      ...(TOLA_COPY.columnCopy?.["tola-reserve"]?.body ?? []),
      TOLA_COPY.invitationCopy?.["tola-invitation"]?.line ?? "",
    ]) {
      expect(s, s).not.toMatch(/Madnapur/);
    }
  });

  // Was "names no zone, no village and no local road on its map" until 24 Dec
  // 2026, when the Mahua team asked for the core's zones by name (below). No
  // label is ever called a "Zone": a zone's name is the place's own.
  it("names no village and no local road on its map, and no label says 'Zone'", () => {
    const map = TOLA_COPY.mapCopy?.["tola-where"];
    if (!map) throw new Error("no tola-where map copy");
    const texts = map.labels.map((l) => l.text);
    expect(texts.filter((t) => /Zone|Chandrapur|Agarzari$|SH /i.test(t))).toEqual([]);
    expect(map.labels.filter((l) => l.kind === "town").map((l) => l.text)).toEqual(["Chimur"]);
    // No water since 24 Dec 2026: the Irai backwaters at the Mahua team's
    // request, Tadoba Lake by the client's ruling the same day.
    expect(map.labels.filter((l) => l.kind === "water")).toEqual([]);
  });

  it("names the core's five zones inside them, and not the unnamed sixth piece (the Mahua team, 24 Dec 2026)", () => {
    // "no need to for markings just simply write the name of the zone inside
    // the zone boundary". The zone lines enclose six pieces; the team's map
    // names five, so this one does. Inside-the-zone is measured in a browser
    // by scripts/check_maps.mjs; here, the five names, their points, and that
    // no zone name moves off its point by more than a kilometre (7.4 units).
    const zones = TOLA_COPY.mapCopy!["tola-where"].labels.filter((l) => l.kind === "zone");
    expect(zones.map((l) => [l.text, (l as { at?: string }).at])).toEqual([
      ["Tadoba", "Tadoba zone"],
      ["Kolara", "Kolara zone"],
      ["Moharli", "Moharli zone"],
      ["Karwa", "Karwa zone"],
      ["Kolsa", "Kolsa zone"],
    ]);
    for (const z of zones) {
      expect(z.gate, z.text).toBeUndefined();
      expect(z.callout?.phone, z.text).toBeUndefined();
      expect(Math.hypot(z.callout?.dx ?? 0, z.callout?.dy ?? 0), z.text).toBeLessThan(7.4);
    }
    // No zone is wide enough for its name at a phone's type size. From a
    // tablet up (sm, 640 px, where the type is largest below lg) Karwa and
    // Kolsa hold theirs with room to spare; Tadoba, Kolara and Moharli hold
    // theirs nowhere within a kilometre of their points until lg (measured
    // in a browser, 24 Dec 2026).
    expect(zones.filter((z) => z.fromTablet).map((z) => z.text)).toEqual(["Karwa", "Kolsa"]);
    expect(zones.filter((z) => z.desktopOnly).map((z) => z.text)).toEqual(["Tadoba", "Kolara", "Moharli"]);
  });

  it("sets the lodge in a box off the park, and keeps its pin (the client, 24 Dec 2026: 'Yes, box with an arrow')", () => {
    const lodge = TOLA_COPY.mapCopy!["tola-where"].lodge;
    expect(lodge.callout).toBeDefined();
    // The spot the arrow points to is still the client's own pin.
    expect([lodge.lat, lodge.lon]).toEqual([20.399008, 79.429495]);
    // Inside the frame (660 x 484); off the park is measured in a browser.
    expect(lodge.callout!.x).toBeGreaterThanOrEqual(0);
    expect(lodge.callout!.y).toBeGreaterThanOrEqual(0);
    expect(lodge.callout!.x).toBeLessThan(TOLA_MAP_ART.viewBox.width);
    expect(lodge.callout!.y).toBeLessThan(TOLA_MAP_ART.viewBox.height);
  });

  // **"keeps an even number of quiet experiences between each hero" was
  // here until 26 August 2026** — see the identical removal note in
  // `content/mahua-vann.test.ts`. `ExperiencePair`'s two-column `hero`/
  // `quiet` grid is gone with the component; `ExperienceStrip`'s cards carry
  // no `weight` at all.

  it("runs the home page's card strip at 03 · The Experience, not the old pair", () => {
    // The client's own words, 26 Aug 2026: "replace it with the exact same
    // copy-pasted activities carousel from our homepage … for now just
    // place the entire carousel as it is."
    const day = TOLA_CHAPTERS.find((c) => c.id === "tola-day");
    expect(day?.shape).toBe("strip");
    // `pairCopy` no longer exists on `PropertyPageCopy` at all — cast rather
    // than access directly, mirroring `content/home.test.ts`'s own guard for
    // this shape of check (a field removed from the type, not merely unset).
    expect((TOLA_COPY as Record<string, unknown>).pairCopy).toBeUndefined();
    expect(TOLA_COPY.stripCopy?.["tola-day"].experiences).toHaveLength(6);
  });

  it("keeps its own words above the strip — the client's ruling, cards only", () => {
    // Cards only, not the whole section — his ruling when asked, because
    // three pages opening on identical sentences is the "very wordpress and
    // templaty" verdict that started this redesign. Tola's own heading and
    // intro survive the swap untouched.
    expect(TOLA_COPY.stripCopy?.["tola-day"].heading.text).toBe("The day at Tola");
  });

  it("dims a word that is actually in its heading, exactly once", () => {
    // Mirrors content/home.test.ts's own guard and content/mahua-vann.test.ts's
    // copy of it. Collected structurally: any object anywhere in TOLA_COPY
    // with a string `text` and a string `dim` is a TwoTone — nothing else in
    // this file's copy shapes combines those two keys.
    const found: { text: string; dim: string }[] = [];
    const walk = (value: unknown) => {
      if (!value || typeof value !== "object") return;
      const obj = value as Record<string, unknown>;
      if (typeof obj.text === "string" && typeof obj.dim === "string") {
        found.push({ text: obj.text, dim: obj.dim });
      }
      for (const v of Object.values(obj)) walk(v);
    };
    walk(TOLA_COPY);

    expect(found.length, "found no TwoTone headings in TOLA_COPY at all").toBeGreaterThan(0);
    for (const { text, dim } of found) {
      const occurrences = text.split(dim).length - 1;
      expect(occurrences, `"${dim}" appears ${occurrences}× in "${text}"`).toBe(1);
    }
  });

  it("does not reuse Mahua Vann's opening headline, invitation line, or chapter-01 opening sentence", () => {
    // Both pages shipped on 9 Aug with "Five kilometres from the gate" as
    // chapter 01. Nothing tells a visitor they are reading a template faster
    // than two properties introducing themselves in the same words.
    expect(TOLA_COPY.columnCopy?.["tola-reserve"]?.heading.text).not.toBe(
      VANN_COPY.columnCopy?.["vann-forest"]?.heading.text,
    );

    // Widened in the whole-branch review's fix wave (10 Aug 2026): the
    // headline guard above shipped alone, and two more sentences sat right
    // below it byte-identical bar a gate name — the closing invitation's
    // line (the last sentence a visitor reads on either page) and chapter
    // 01's own opening clause. A plain `.not.toBe` would not have caught
    // either: "The forest is five kilometres from Turia Gate…" and "…from
    // Kolara Gate…" are technically unequal strings while reading as one
    // description with the nouns swapped, which is the exact complaint this
    // whole redesign exists to answer ("very wordpress and templaty").
    // `stripGateNames` closes that loophole by normalising the known gate
    // names to one token before comparing, so a rewrite that only swaps the
    // gate back in cannot silently pass this test again. Madnapur Gate joined
    // them on 24 Dec 2026, when this page's map row began naming it: a rewrite
    // that swapped Madnapur in would otherwise slip through the same gap.
    const stripGateNames = (s: string) => s.replace(/(Turia|Kolara|Madnapur) Gate/g, "GATE");

    const vannLine = VANN_COPY.invitationCopy?.["vann-invitation"]?.line;
    const tolaLine = TOLA_COPY.invitationCopy?.["tola-invitation"]?.line;
    expect(vannLine, "Mahua Vann has no invitation line").toBeDefined();
    expect(tolaLine, "Mahua Tola has no invitation line").toBeDefined();
    expect(tolaLine, "invitation lines are byte-identical").not.toBe(vannLine);
    expect(
      stripGateNames(tolaLine!),
      "invitation lines differ only by the gate name",
    ).not.toBe(stripGateNames(vannLine!));

    const vannOpener = VANN_COPY.columnCopy?.["vann-forest"]?.body[0];
    const tolaOpener = TOLA_COPY.columnCopy?.["tola-reserve"]?.body[0];
    expect(vannOpener, "Mahua Vann has no chapter 01 opening paragraph").toBeDefined();
    expect(tolaOpener, "Mahua Tola has no chapter 01 opening paragraph").toBeDefined();
    expect(tolaOpener, "chapter 01 openers are byte-identical").not.toBe(vannOpener);
    expect(
      stripGateNames(tolaOpener!),
      "chapter 01 openers differ only by the gate name",
    ).not.toBe(stripGateNames(vannOpener!));
  });

  /*
   * **"reuses its guest quote byte-identical to the attributed original in
   * content/home.ts" was here until 26 August 2026, and it is retired rather
   * than repaired.** It cross-checked `TOLA_COPY.quoteCopy["tola-guest-word"]`
   * against `HOME.chapters.invitation.quotes` — Vedant, 2019, Tripadvisor — so
   * an edit to one without the other could not silently ship unattributed
   * words.
   *
   * **The original it checked against no longer exists.** Task 2 of the 26 Aug
   * restructure deleted `invitation.quotes` outright: the client's own Elfsight
   * widget replaced the curated three-quote set, and there is nothing left in
   * `content/home.ts` for this page's `tola-guest-word` to stay byte-identical
   * WITH. This is not this page's change — `content/mahua-tola.ts` itself is
   * untouched here, on that task's own ruling, because `tola-guest-word` is
   * scheduled to be deleted outright in Task 5 of the same restructure
   * (`docs/superpowers/plans/2026-08-26-restructure-and-reviews.md` §3.1). A
   * guard with nothing left to compare would either fail on a defect that
   * belongs to a different task's copy or be quietly weakened to pass, and
   * either is worse than removing it here and letting Task 5 finish the job.
   */

  it("has the client's 26 Aug spine — two fewer full-bleed bands, an unheaded map, renumbered chapters, and Written About", () => {
    // Restored to the FULL spine (Task 8): this assertion was deliberately
    // split by Task 5 because `tola-press` did not exist yet, and the split
    // comment there said explicitly to restore it here once it did. The
    // chapter list now matches Vann's own shape sequence exactly, hero
    // through invitation, and `numbered` carries Vann's own fourth entry too —
    // "04 Written About" is `tola-press`'s own number/label.
    const ids = TOLA_CHAPTERS.map((c) => c.id);
    expect(ids).toEqual([
      "tola-hero", "tola-reserve", "tola-where", "tola-rooms", "tola-day", "tola-press", "tola-invitation",
    ]);
    const numbered = TOLA_CHAPTERS.filter((c) => c.number).map((c) => `${c.number} ${c.label}`);
    expect(numbered).toEqual([
      "01 The Reserve", "02 The Rooms", "03 The Experience", "04 Written About",
    ]);
  });

  it("gives the map no heading — it is an extension of 01, by the client's ruling", () => {
    const map = TOLA_CHAPTERS.find((c) => c.id === "tola-where");
    expect(map?.number).toBeUndefined();
    expect(map?.label).toBeUndefined();
  });

  it("carries no full-bleed quote copy — both bands went on 26 Aug 2026", () => {
    expect(TOLA_COPY.quoteCopy).toBeUndefined();
  });
});
