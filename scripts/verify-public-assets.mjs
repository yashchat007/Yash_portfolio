import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const index = readFileSync(join(root, "index.html"), "utf8");
const mediaDir = join(root, "public", "media");

const mediaFiles = readdirSync(mediaDir).filter((name) => !name.startsWith("."));
const missing = mediaFiles.filter((name) => !index.includes(`/media/${name}`));

if (missing.length) {
  console.error("public/media files not referenced in index.html:");
  for (const name of missing) console.error(`  - ${name}`);
  process.exit(1);
}

const extras = [...index.matchAll(/\/media\/([\w.-]+)/g)].map((m) => m[1]);
const unknown = [...new Set(extras)].filter((name) => !mediaFiles.includes(name));
if (unknown.length) {
  console.error("index.html references missing public/media files:");
  for (const name of unknown) console.error(`  - ${name}`);
  process.exit(1);
}

console.log(`verify-public-assets: ${mediaFiles.length} project media files referenced OK`);