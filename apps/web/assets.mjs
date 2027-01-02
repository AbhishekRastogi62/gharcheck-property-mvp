import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const resolve = createRequire(import.meta.url).resolve;
mkdirSync("public/ocr", { recursive: true });
for (const file of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "tesseract.js-core/LICENSE",
]) {
  copyFileSync(resolve(file), "public/ocr/" + file.split("/").pop());
}
copyFileSync("../api/eng.traineddata", "public/ocr/eng.traineddata");
