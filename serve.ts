// serve.ts — small development server (Node standard library only).
// Serves game/ at http://localhost:8080 so the game can be played and
// screenshotted in a desktop browser. Usage: node serve.ts [port]

import * as http from "node:http";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.dirname(fileURLToPath(import.meta.url));
const gameDir = path.join(repoRoot, "game");
const port = Number(process.argv[2] ?? 8080);

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]);
  const safePath = path.normalize(path.join(gameDir, urlPath === "/" ? "index.html" : urlPath));
  if (!safePath.startsWith(gameDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  fs.readFile(safePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(safePath)] ?? "application/octet-stream" });
    res.end(data);
  });
});

server.listen(port, () => {
  console.log(`Starfall Salvage served at http://localhost:${port}/`);
  console.log(`Screenshot presets: ?shot=1 title · ?shot=2 mining · ?shot=3 selling · ?shot=4 derelict`);
});
