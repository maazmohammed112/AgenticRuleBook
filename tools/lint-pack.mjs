import { readFileSync } from "node:fs";
import { validatePack } from "../sites/rulebook/engine/checks.js";
for (const file of process.argv.slice(2)) {
  const pack = validatePack(JSON.parse(readFileSync(file, "utf8")));
  console.log(file, pack.pack_version, "OK");
}
