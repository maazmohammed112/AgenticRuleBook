import { existsSync } from "node:fs";
import { assets } from "./assets.mjs";
if (
  !existsSync("sites/rulebook/vendor/eng.traineddata.gz") ||
  !existsSync("sites/rulebook/vendor/pdf.worker.min.mjs")
)
  await assets();
