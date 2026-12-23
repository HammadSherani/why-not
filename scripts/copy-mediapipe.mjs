// Copies MediaPipe's vision Wasm runtime from node_modules into public/, so the KYC face check
// loads it from our own domain (no third-party CDN). Runs after `npm install`; the output is gitignored.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const from = join("node_modules", "@mediapipe", "tasks-vision", "wasm");
const to = join("public", "mediapipe");
const files = ["vision_wasm_internal.js", "vision_wasm_internal.wasm"];

if (!existsSync(from)) {
  console.warn("[copy-mediapipe] @mediapipe/tasks-vision is not installed; skipping.");
  process.exit(0);
}
mkdirSync(to, { recursive: true });
for (const file of files) copyFileSync(join(from, file), join(to, file));
console.log(`[copy-mediapipe] copied ${files.length} files to ${to}`);
