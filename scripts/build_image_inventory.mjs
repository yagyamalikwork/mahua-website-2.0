/**
 * Every photograph on the website, as a folder a human can browse and a sheet
 * they can mark up.
 *
 * Written for the client's own review: Mahua Resorts' team wants to look at
 * what is currently on the site and say which photographs should be replaced.
 * That is a question about *placement*, not about files — "the third picture in
 * The Lodges" means nothing to someone holding `public/media/`, which is 659
 * files of eight derivatives per photograph under ids only this repository
 * uses.
 *
 * **Placement is read off the rendered page, not out of `content/*.ts`.** The
 * pages put their own eyebrow and heading on screen, so the DOM already knows
 * what the client calls each section, in the order they scroll past it. Parsing
 * the content files would reconstruct the same thing worse, and would miss
 * anything a component composes for itself.
 *
 * It walks the built export rather than a dev server (CLAUDE.md: measure a
 * production build), serving `out/` itself over a loopback port so there is no
 * second process to start and no stale server to measure by mistake.
 *
 *   node scripts/build_image_inventory.mjs            # after `npm run build`
 *   node scripts/build_image_inventory.mjs --out DIR  # default: ./Mahua-Website-Images
 *
 * Writes `<out>/inventory.json`, which `build_image_inventory_xlsx.py` turns
 * into the spreadsheet. Re-run both after any change to the photographs.
 */

import { createServer } from "node:http";
import { readFile, mkdir, copyFile, rm, writeFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, extname, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const args = process.argv.slice(2);
const argOf = (name, fallback) => {
  const i = args.indexOf(name);
  return i === -1 ? fallback : args[i + 1];
};

const OUT_DIR = resolve(ROOT, argOf("--out", "Mahua-Website-Images"));
const EXPORT_DIR = join(ROOT, "out");
const PORT = Number(argOf("--port", 4190));

/** The live demo, so the sheet can carry a link anyone can open. */
const LIVE_BASE = argOf("--live", "https://mahua-resorts.vercel.app");

/**
 * The three routes, in the order the client thinks of them, with the folder
 * name each gets. A number prefix keeps the folders in page order in Explorer
 * and Finder, which sort alphabetically and would otherwise put Tola first.
 */
const ROUTES = [
  { path: "/", page: "Home", folder: "1 - Home page" },
  { path: "/mahua-vann/", page: "Mahua Vann", folder: "2 - Mahua Vann" },
  { path: "/mahua-tola/", page: "Mahua Tola", folder: "3 - Mahua Tola" },
];

const TYPES = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".avif": "image/avif", ".webp": "image/webp", ".jpg": "image/jpeg",
  ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2",
  ".mp4": "video/mp4", ".txt": "text/plain", ".json": "application/json",
};

function serveExport(root, port) {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(req.url.split("?")[0]);
    let file = join(root, path);
    if (path.endsWith("/")) file = join(file, "index.html");
    try {
      const body = await readFile(file);
      res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404).end("not found");
    }
  });
  return new Promise((ok) => server.listen(port, () => ok(server)));
}

/**
 * What to call a section in the sheet: the number and label the page itself
 * prints ("05 · Experiences"), falling back to its heading where there is no
 * eyebrow — which on these pages means the hero.
 */
/**
 * The eyebrow is set in CSS small-caps, so `innerText` returns it shouting.
 * `content/chapters.ts` holds it as "The Lodges", which is what a folder listing
 * wants.
 */
const titleCase = (s) =>
  s === s.toUpperCase()
    ? s.toLowerCase().replace(/(^|[\s(])(\w)/g, (_, b, c) => b + c.toUpperCase())
    : s;

function sectionName(s) {
  const n = s.sectionNumber ?? s.number;
  const l = titleCase(s.sectionLabel ?? s.label ?? "");
  if (n) return l ? `${n} · ${l}` : n;
  return (s.sectionHeading ?? s.heading ?? "") || s.sectionId || s.id || "";
}

/** Windows forbids \ / : * ? " < > | and silently drops a trailing dot. */
const safeName = (s) =>
  s.replace(/[\\/:*?"<>|]/g, "").replace(/\.+$/, "").slice(0, 70).trim();

/**
 * One folder name per section, assigned for a whole page at once.
 *
 * The prefix is the chapter's own number where the page prints one, so the
 * folders read the way the client refers to the site. The hero takes 00, and a
 * closing section that carries no number sorts after the highest one that does.
 * Assigning per page rather than per image is what makes the uniqueness check
 * possible at all: Mahua Vann prints 03 on The Experience and nothing on the
 * closing band, and both landed on "03" when each was named in isolation.
 */
function folderNames(sections, order) {
  const numbers = sections.map((s) => Number(s.number)).filter(Boolean);
  let nextFree = (numbers.length ? Math.max(...numbers) : order.length) + 1;
  const taken = new Set();
  const names = new Map();

  for (const id of order) {
    const s = sections.find((x) => x.id === id) ?? { id };
    const label = titleCase(s.label ?? "") || s.heading || id;
    let prefix;
    if (s.number) prefix = String(s.number).padStart(2, "0");
    else if (order.indexOf(id) === 0) prefix = "00";
    else prefix = String(nextFree++).padStart(2, "0");

    while (taken.has(prefix)) prefix = String(Number(prefix) + 1).padStart(2, "0");
    taken.add(prefix);
    names.set(id, safeName(`${prefix} - ${label}`));
  }
  return names;
}

/** `/media/forest-trail-canopy-1440.avif` -> `forest-trail-canopy`. */
function mediaIdFrom(url) {
  const file = url.split("/").pop() ?? "";
  const m = file.match(/^(.*)-\d+\.[a-z0-9]+$/i);
  return m ? m[1] : file.replace(/\.[a-z0-9]+$/i, "");
}

/** The manifest, read as data rather than imported — this is a .mjs, that a .ts. */
async function readManifest() {
  const src = await readFile(join(ROOT, "lib/media-manifest.ts"), "utf8");
  const entries = new Map();
  const blocks = src.split(/\n  \{\n/).slice(1);
  for (const block of blocks) {
    const get = (key) => block.match(new RegExp(`^    ${key}: "([^"]*)"`, "m"))?.[1];
    const num = (key) => Number(block.match(new RegExp(`^    ${key}: (\\d+)`, "m"))?.[1]);
    const id = get("id");
    if (!id) continue;
    entries.set(id, {
      id,
      alt: get("alt") ?? "",
      width: num("width"),
      height: num("height"),
      jpg: get("jpg") ?? "",
      category: get("category") ?? "",
      orientation: get("orientation") ?? "",
    });
  }
  return entries;
}

/**
 * What the page shows, in document order.
 *
 * Runs in the browser. `currentSrc` is the derivative the browser actually
 * chose at this viewport; the id is recovered from its filename, so the width
 * picked here does not matter to the identity of the photograph.
 */
const COLLECT = () => {
  /**
   * What a chapter calls itself on screen.
   *
   * Each one prints an eyebrow above its heading as two short paragraphs — "05",
   * a rule, then "Experiences" — and that number-and-label pair is how the
   * client refers to every section ("remove the tiger from The Experience").
   * The `<h2>` beneath it is a full sentence of display copy, which is accurate
   * but useless as a folder name, so the eyebrow is preferred and the heading
   * is the fallback.
   */
  const describe = (section) => {
    const heading = section.querySelector("h1, h2");
    const headingText = heading ? heading.innerText.replace(/\s+/g, " ").trim() : "";
    let number = "";
    let label = "";
    if (heading) {
      const before = [...section.querySelectorAll("p")]
        .filter((p) => p.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING)
        .map((p) => p.innerText.replace(/\s+/g, " ").trim())
        .filter((t) => t && t.length < 40);
      if (/^\d{1,2}$/.test(before[0] ?? "")) {
        number = before[0];
        label = before[1] ?? "";
      }
    }
    return { id: section.id, number, label, heading: headingText };
  };

  const sectionOf = (el) => {
    const section = el.closest("section[id]");
    if (!section) return { id: "(site chrome)", number: "", label: "", heading: "" };
    return describe(section);
  };

  const images = [];
  document.querySelectorAll("img, video").forEach((el, i) => {
    const r = el.getBoundingClientRect();
    const s = sectionOf(el);
    const raw = el.currentSrc || el.src || el.querySelector("source")?.src || "";
    images.push({
      order: i,
      tag: el.tagName.toLowerCase(),
      // The DOM gives an absolute URL against the local server. Every consumer
      // downstream wants the site-relative path, so convert once, here.
      src: raw.startsWith("http") ? new URL(raw).pathname : raw,
      alt: el.getAttribute("alt") ?? "",
      sectionId: s.id,
      sectionNumber: s.number,
      sectionLabel: s.label,
      sectionHeading: s.heading,
      renderedWidth: Math.round(r.width),
      renderedHeight: Math.round(r.height),
      hidden: r.width === 0 && r.height === 0,
    });
  });

  // Every chapter, whether or not it carries a photograph. A section with none
  // is a real answer to "what is on the site" — the park map is a drawing, the
  // forest chapters are type, and Written About is the reviews widget — and
  // without this they would simply be absent from the inventory.
  const sections = [...document.querySelectorAll("section[id]")].map((s) => ({
    ...describe(s),
    photographs: s.querySelectorAll('img[src*="/media/"], img[srcset*="/media/"]').length,
    hasSvg: Boolean(s.querySelector("svg")),
  }));

  return { images, sections };
};

async function walk(page, url) {
  await page.goto(url, { waitUntil: "load" });

  // Lazy images only fetch once they are approached, so go down the page in
  // steps rather than jumping to the foot — a single jump skips everything in
  // between and leaves half the page with no `currentSrc`.
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.8;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 180));
    }
    window.scrollTo(0, document.body.scrollHeight);
    await new Promise((r) => setTimeout(r, 1200));
  });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);

  const { images: inFlow, sections } = await page.evaluate(COLLECT);

  // The two lodge tiles are the largest photographs on the site after the hero
  // and are not in the document until the menu has been opened once
  // (CLAUDE.md "Where things are", §2 #39). Without this they are missing from
  // every route.
  let menu = [];
  const button = page.locator('button[aria-label*="enu" i], header button').first();
  if (await button.count()) {
    await button.click().catch(() => {});
    await page.waitForTimeout(900);
    const seen = new Set(inFlow.map((f) => f.src));
    menu = (await page.evaluate(COLLECT)).images.filter((m) => !seen.has(m.src));
    await page.keyboard.press("Escape").catch(() => {});
  }
  return { inFlow, menu, sections };
}

const main = async () => {
  if (!existsSync(EXPORT_DIR)) {
    console.error("No out/ — run `npm run build` first.");
    process.exit(1);
  }

  const manifest = await readManifest();
  const server = await serveExport(EXPORT_DIR, PORT);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  // Clear the contents, not the folder. Removing the root fails with EBUSY the
  // moment anything holds a handle on it — a shell sitting in it, Explorer
  // showing it, an antivirus scan — and on Windows that is the normal case, not
  // the exception.
  if (existsSync(OUT_DIR)) {
    for (const entry of await readdir(OUT_DIR)) {
      await rm(join(OUT_DIR, entry), { recursive: true, force: true });
    }
  }
  await mkdir(OUT_DIR, { recursive: true });

  const rows = [];
  const emptySections = [];
  const copied = new Set();
  const sharedSeen = new Set();

  const SHARED = "4 - On every page";
  const ART = "5 - Logos and drawings (not photographs)";

  const place = async (sourcePath, group, subFolder, fileName) => {
    const destDir = join(OUT_DIR, group, subFolder);
    const dest = join(destDir, fileName);
    const from = join(EXPORT_DIR, sourcePath.replace(/^\//, ""));
    if (existsSync(from) && !copied.has(dest)) {
      await mkdir(destDir, { recursive: true });
      await copyFile(from, dest);
      copied.add(dest);
    }
    return join(group, subFolder, fileName);
  };

  for (const route of ROUTES) {
    const { inFlow, menu, sections } = await walk(page, `http://localhost:${PORT}${route.path}`);

    for (const s of sections) {
      if (s.photographs === 0) {
        emptySections.push({
          page: route.page,
          sectionId: s.id,
          section: sectionName(s),
          heading: s.heading,
          note: s.hasSvg
            ? "No photograph — this section is the hand-drawn park map, which is a drawing, plus type."
            : "No photograph — type only, or the Tripadvisor reviews widget.",
        });
      }
    }

    const found = [
      ...inFlow.map((e) => ({ ...e, where: "On the page" })),
      ...menu.map((e) => ({ ...e, where: "In the pop-out menu" })),
    ];

    // Section order as the visitor meets it, counting only the sections that
    // actually carry a photograph — otherwise the first folder is numbered 02,
    // because the site chrome took 01.
    const sectionOrder = [];
    for (const e of found) {
      if (e.sectionId !== "(site chrome)" && !sectionOrder.includes(e.sectionId)) {
        sectionOrder.push(e.sectionId);
      }
    }

    // Each room type has ONE photograph, and the click-to-expand gallery shows
    // that same file again at a larger size — so the second, zero-sized copy is
    // not another photograph. Fold it into the visible row and say so, rather
    // than listing the same picture twice for the client to review twice.
    const byPlace = new Map();
    for (const e of found) {
      if (!e.src || e.src.startsWith("data:")) continue;
      const key = `${e.sectionId}::${mediaIdFrom(e.src)}`;
      const prev = byPlace.get(key);
      if (!prev) byPlace.set(key, { ...e, repeats: 1 });
      else {
        prev.repeats += 1;
        if (prev.hidden && !e.hidden) byPlace.set(key, { ...e, repeats: prev.repeats });
      }
    }

    const sectionFolders = folderNames(sections, sectionOrder);

    let n = 0;
    for (const e of byPlace.values()) {
      const id = mediaIdFrom(e.src);
      const entry = manifest.get(id);
      const isPhoto = Boolean(entry);
      const isBrand = e.src.includes("/brand/");
      if (!isPhoto && !isBrand) continue;

      // Full size, as JPEG: these are opened in Windows Photos and Preview,
      // where .avif and .webp are still awkward, and the client is judging the
      // photograph rather than the encode.
      const sourcePath = isPhoto ? entry.jpg : e.src;
      const ext = extname(sourcePath) || ".webp";

      // The brand marks and the menu's lodge tiles are identical on all three
      // routes. Catalogue them once, under their own heading, so the client is
      // not asked the same question three times.
      const shared = isBrand || e.where === "In the pop-out menu";
      if (shared) {
        if (sharedSeen.has(id)) continue;
        sharedSeen.add(id);
        const group = isBrand ? ART : SHARED;
        const fileName = `${id}${ext}`;
        const file = await place(sourcePath, group, "", fileName);
        rows.push({
          page: "Every page",
          sectionId: isBrand ? "(brand mark)" : "(menu)",
          section: isBrand ? "Logo, emblem and drawings" : "The pop-out menu",
          sectionOrder: 99,
          positionOnPage: 0,
          kind: isPhoto ? "Photograph" : "Logo / drawing",
          id,
          file,
          description: e.alt || entry?.alt || "",
          fullWidth: entry?.width ?? null,
          fullHeight: entry?.height ?? null,
          shownWidth: e.renderedWidth,
          shownHeight: e.renderedHeight,
          where: e.where,
          alsoOpensLarger: false,
          liveUrl: `${LIVE_BASE}${sourcePath}`,
          pageUrl: LIVE_BASE + "/",
        });
        continue;
      }

      n += 1;
      const sectionIdx = sectionOrder.indexOf(e.sectionId) + 1;
      const sectionFolder = sectionFolders.get(e.sectionId) ?? safeName(e.sectionId);
      const fileName = `${String(n).padStart(2, "0")} - ${id}${ext}`;
      const file = await place(sourcePath, route.folder, sectionFolder, fileName);

      rows.push({
        page: route.page,
        sectionId: e.sectionId,
        section: sectionName(e),
        heading: e.sectionHeading,
        sectionOrder: sectionIdx,
        positionOnPage: n,
        kind: "Photograph",
        id,
        file,
        description: e.alt || entry?.alt || "",
        fullWidth: entry?.width ?? null,
        fullHeight: entry?.height ?? null,
        shownWidth: e.renderedWidth,
        shownHeight: e.renderedHeight,
        where: e.where,
        alsoOpensLarger: e.repeats > 1,
        liveUrl: `${LIVE_BASE}${sourcePath}`,
        pageUrl: `${LIVE_BASE}${route.path}#${e.sectionId}`,
      });
    }
    const onThisPage = rows.filter((r) => r.page === route.page).length;
    console.log(`${route.page}: ${found.length} elements seen, ${onThisPage} photographs catalogued`);
  }

  await browser.close();
  server.close();

  // Curated, encoded and sitting in public/media, but not placed on any of the
  // three pages. The client is choosing replacements, so the pool he already
  // owns is the first place to look.
  const used = new Set(rows.map((r) => r.id));
  const unused = [...manifest.values()]
    .filter((m) => !used.has(m.id))
    .map((m) => ({
      id: m.id,
      description: m.alt,
      fullWidth: m.width,
      fullHeight: m.height,
      orientation: m.orientation,
      category: m.category,
      jpg: m.jpg,
      liveUrl: `${LIVE_BASE}${m.jpg}`,
      file: "",
    }));

  for (const u of unused) {
    u.file = await place(u.jpg, "6 - Not currently used on the site", "", `${u.id}.jpg`);
  }

  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(
    join(OUT_DIR, "inventory.json"),
    JSON.stringify(
      { generated: new Date().toISOString(), liveBase: LIVE_BASE, rows, emptySections, unused },
      null,
      2,
    ),
  );

  const photos = rows.filter((r) => r.kind === "Photograph");
  console.log(`\n${photos.length} photograph placements, ${new Set(photos.map((r) => r.id)).size} distinct photographs`);
  console.log(`${rows.length - photos.length} logos/drawings, ${unused.length} curated but unused`);
  console.log(`${emptySections.length} sections carry no photograph`);
  console.log(`Folder: ${OUT_DIR}`);
};

main();
