// Serves the static export (out/) the way IIS does — a folder serves its
// index.html, with or without the trailing slash — so the browser rigs run on
// Evolve-Dev, where `next start` refuses an `output: "export"` build.
//   npm run build && node scripts/serve_out.mjs [--port 3100]
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "out");
const i = process.argv.indexOf("--port");
const PORT = Number(i === -1 ? 3100 : process.argv[i + 1]);
const TYPES = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json",
  ".avif": "image/avif", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png",
  ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp4": "video/mp4", ".txt": "text/plain", ".svg": "image/svg+xml",
};

createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  let file = join(ROOT, pathname);
  // Inside out/ or refused. A prefix test is not enough: a sibling folder such
  // as out-old/ starts with the same characters as out/.
  const inside = relative(ROOT, file);
  if (inside === ".." || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
    res.writeHead(403).end();
    return;
  }
  try {
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
  } catch {
    // not found: fall through to the 404 below
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/html" });
    res.end(await readFile(join(ROOT, "404.html")).catch(() => "404"));
  }
}).listen(PORT, () => console.log(`serving out/ on http://localhost:${PORT}`));
