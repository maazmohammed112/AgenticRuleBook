import { cpSync, mkdirSync } from "node:fs";
import sharp from "sharp";
import { sites } from "./sites.mjs";
export async function assets() {
  const dir = "sites/rulebook/vendor/";
  mkdirSync(dir, { recursive: true });
  const copy = (src, name = src.split("/").pop()) =>
    cpSync("node_modules/" + src, dir + name, { recursive: true });
  for (const name of ["pdf.min.mjs", "pdf.worker.min.mjs"])
    copy("pdfjs-dist/build/" + name);
  for (const name of ["cmaps", "standard_fonts", "wasm"])
    copy("pdfjs-dist/" + name);
  for (const name of [
    "tesseract.esm.min.js",
    "worker.min.js",
    "worker.min.js.LICENSE.txt",
  ])
    copy("tesseract.js/dist/" + name);
  copy("tesseract.js-core/tesseract-core-lstm.wasm.js");
  copy("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz");
  for (const name of ["pdfjs-dist", "tesseract.js", "tesseract.js-core"])
    copy(
      name + (name === "tesseract.js" ? "/LICENSE.md" : "/LICENSE"),
      name + "-LICENSE.txt",
    );
  for (const { dir: site } of sites) {
    const root = "sites/" + site + "/";
    for (const n of [32, 180, 512])
      await sharp("sites/rulebook/assets/brand.svg", { density: 1200 })
        .resize(n, n)
        .png()
        .toFile(root + "icon-" + n + ".png");
  }
}
if (process.argv[1]?.endsWith("assets.mjs")) await assets();
