// What the hosting partner pastes into their ASP.NET views to update the two
// maps on mahuaresorts.com, which is THEIR re-implementation of our pages, not
// our static export (spec §7). Reads the built pages in out/, and checks every
// CSS class the markup uses against the live site's own stylesheet — new markup
// must not need a stylesheet they do not have.
//   npm run build && node scripts/export_map_drop_ins.mjs --out DIR [--stylesheet FILE]
// (`--help` prints the same. `--out` is required: the folder is what gets sent,
// and a default one is how a run once overwrote another's evidence.)
// --stylesheet checks against a saved copy of the live stylesheet instead of
// fetching it (e.g. `curl -o style.css <LIVE_CSS>` first), so the check can be
// re-run, and recorded, against exactly the file it was run against.
//
// The README it writes also lists the plain-text edits the partner makes on the
// Tola page OUTSIDE the map section (TOLA_TEXT_EDITS). Each pair is checked
// against the build before anything is written: the new wording must be on the
// built page and the old wording must not, so the list cannot drift from the
// page it describes.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const USAGE = `usage: node scripts/export_map_drop_ins.mjs --out DIR [--stylesheet FILE]
  Writes the two map sections, as built in out/ (run npm run build first),
  and a README.txt for the hosting partner, into DIR.
  --out DIR          required: the folder to write the drop-in files to
  --stylesheet FILE  check classes against this saved copy of the live
                     stylesheet (default: fetch it from mahuaresorts.com)
  --help             this text
Exits 0 only if every class is in the stylesheet and the README's text edits
match the build.`;
/** Stop before anything is written: a usage error must never read as a finished export. */
const usageError = (message) => {
  console.error(`export_map_drop_ins: ${message}\n\n${USAGE}`);
  process.exit(2);
};
const args = process.argv.slice(2);
if (args.includes("--help")) {
  console.log(USAGE);
  process.exit(0);
}
const VALUE_FLAGS = ["out", "stylesheet"];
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
const OUT = given.out;
const STYLESHEET = given.stylesheet;
const LIVE_CSS = "https://mahuaresorts.com/_next/static/chunks/style.css";

// The Tola page's text outside its map section that changed with the maps:
// the client's ruling of 21 Dec 2026 that Mahua Tola is SEVEN kilometres from
// Kolara Gate, not five. `find` is the wording the partner was sent (the built
// site on Evolve-Dev-static, Sept 2026); `replace` is the wording now in
// content/mahua-tola.ts and app/mahua-tola/page.tsx. The map section itself
// carries its own figures and needs no edit beyond being replaced whole.
const TOLA_TEXT_EDITS = [
  {
    where: "the page's meta description (in <head>)",
    find: "Mahua Tola: five kilometres from Kolara Gate at Tadoba-Andhari Tiger Reserve. Rooms, dining, safaris and how to reach us.",
    replace: "Mahua Tola: seven kilometres from Kolara Gate at Tadoba-Andhari Tiger Reserve. Rooms, dining, safaris and how to reach us.",
  },
  {
    where: "the opening photograph: the line under its headline",
    find: "Mahua Tola — on the Hattinala river, five kilometres from Kolara Gate.",
    replace: "Mahua Tola — on the Hattinala river, seven kilometres from Kolara Gate.",
  },
  {
    where: "chapter 01, The Reserve: the first sentence of its text",
    find: "Mahua Tola sits at the edge of the Tadoba-Andhari Tiger Reserve, a five-kilometre run from Kolara Gate that puts its jeeps at the front of the queue when the barrier lifts.",
    replace: "Mahua Tola sits at the edge of the Tadoba-Andhari Tiger Reserve, a seven-kilometre run from Kolara Gate that puts its jeeps at the front of the queue when the barrier lifts.",
  },
  {
    where: "the closing invitation: the line under its heading, above the booking button",
    find: "Kolara Gate is five kilometres away, close enough that the tigers of Tadoba are almost part of the address.",
    replace: "Kolara Gate is seven kilometres away, close enough that the tigers of Tadoba are almost part of the address.",
  },
];

/** The whole <section id="…">…</section>; map sections contain no nested <section>. */
function sectionOf(html, id) {
  const start = html.indexOf(`<section id="${id}"`);
  if (start === -1) throw new Error(`no section #${id}`);
  const end = html.indexOf("</section>", start);
  return html.slice(start, end + "</section>".length);
}

/** A built page as the words a visitor (or a search engine) reads: scripts out, entities decoded. */
function readable(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Does the stylesheet define `.cls`, escaped the way Tailwind writes it? */
function hasClass(css, cls) {
  const needle = "." + cls.replace(/([^a-zA-Z0-9_-])/g, "\\$1");
  let at = css.indexOf(needle);
  while (at !== -1) {
    const next = css[at + needle.length];
    if (next === undefined || " {:,.>~+[)\n\r\t".includes(next)) return true;
    at = css.indexOf(needle, at + 1);
  }
  return false;
}

// The README's text edits, held to the build before anything is written.
const tolaPage = readable(await readFile("out/mahua-tola/index.html", "utf8"));
const homePage = readable(await readFile("out/index.html", "utf8"));
let drift = 0;
for (const { where, find, replace } of TOLA_TEXT_EDITS) {
  if (!tolaPage.includes(replace)) {
    console.log(`TEXT EDIT DRIFT  ${where}: the new wording is not on the built Tola page\n  "${replace}"`);
    drift++;
  }
  if (tolaPage.includes(find)) {
    console.log(`TEXT EDIT DRIFT  ${where}: the old wording is still on the built Tola page\n  "${find}"`);
    drift++;
  }
}
// The README says the home page needs nothing: its lodge cards, which carry a
// "kilometres from Kolara Gate" line in content/home.ts, are not on any route.
if (homePage.includes("Kolara Gate")) {
  console.log('TEXT EDIT DRIFT  the home page now names Kolara Gate — the README\'s "the home page needs nothing" is no longer true');
  drift++;
}
if (drift) {
  console.log(`\n${drift} text edit(s) no longer match the build — fix TOLA_TEXT_EDITS before sending; nothing written`);
  process.exit(1);
}
console.log(`text edits: ${TOLA_TEXT_EDITS.length} on the Tola page, each matches the build`);

const css = STYLESHEET ? await readFile(STYLESHEET, "utf8") : await (await fetch(LIVE_CSS)).text();
if (css.length < 1000) throw new Error(`the stylesheet (${STYLESHEET ?? LIVE_CSS}) is ${css.length} chars — not a stylesheet`);
console.log(`checking against ${STYLESHEET ?? LIVE_CSS} (${css.length} chars)`);
await mkdir(OUT, { recursive: true });
let missing = 0;
for (const [page, id] of [
  ["out/mahua-vann/index.html", "vann-where"],
  ["out/mahua-tola/index.html", "tola-where"],
]) {
  const section = sectionOf(await readFile(page, "utf8"), id);
  await writeFile(path.join(OUT, `${id}.section.html`), section, "utf8");
  const classes = new Set([...section.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/).filter(Boolean)));
  const absent = [...classes].filter((c) => !hasClass(css, c));
  missing += absent.length;
  console.log(`${id}: ${section.length} chars, ${classes.size} classes, ${absent.length} missing from the live stylesheet`);
  for (const c of absent) console.log(`  MISSING  ${c}`);
}
await writeFile(
  path.join(OUT, "README.txt"),
  [
    "Mahua Resorts — updated park maps (December 2026)",
    "",
    "1. THE TWO MAPS",
    "",
    "Two files, one per property page. Each is the complete <section> for the map.",
    "",
    "  vann-where.section.html  ->  the Mahua Vann page: replace the existing <section id=\"vann-where\"> … </section>",
    "  tola-where.section.html  ->  the Mahua Tola page: replace the existing <section id=\"tola-where\"> … </section>",
    "",
    "They use only CSS classes your copy of our stylesheet already defines, plus inline styles.",
    "The flower image they reference is /brand/emblem-120.webp, which you already serve.",
    "No JavaScript is required for the map.",
    "",
    "2. FOUR TEXT EDITS ON THE MAHUA TOLA PAGE, OUTSIDE THE MAP",
    "",
    "Mahua Tola is now described as seven kilometres from Kolara Gate, not five.",
    "Four lines on the Tola page say so outside the map section. Find each line",
    "exactly as written below and replace it with the line under it, wherever",
    "it appears.",
    "",
    ...TOLA_TEXT_EDITS.flatMap(({ where, find, replace }, i) => [
      `  ${String.fromCharCode(97 + i)}) ${where}`,
      `     Find:    ${find}`,
      `     Replace: ${replace}`,
      "",
    ]),
    "3. NOTHING ELSE",
    "",
    "The Mahua Vann page needs nothing beyond its map section, and the home page",
    "needs nothing at all.",
    "",
  ].join("\n"),
  "utf8",
);
console.log(missing ? `\n${missing} class(es) missing — fix before sending` : "\nall classes present in the live stylesheet");
process.exit(missing ? 1 : 0);
