import { execFileSync } from "node:child_process";
import { sites, skill } from "./sites.mjs";
for (const s of sites.slice(1))
  for (const [a, b] of [
    [sites[0], s],
    [s, sites[0]],
  ]) {
    execFileSync(
      process.execPath,
      [
        skill + "/scripts/check_partner.mjs",
        b.origin + "/" + b.name,
        "--origin",
        a.origin,
      ],
      { stdio: "inherit" },
    );
  }
