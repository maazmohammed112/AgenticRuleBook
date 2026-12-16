import { release } from "../tools/release.mjs";
import { sites } from "../tools/sites.mjs";
import { mkdtempSync, mkdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync(".test-output", { recursive: true });
const out = mkdtempSync(".test-output/vercel-");
const origins = {
  RULEBOOK_ORIGIN: "https://review.example.org",
  INDIA_ORIGIN: "https://india.example.org",
  GERMANY_ORIGIN: "https://germany.example.org",
  US_ORIGIN: "https://us.example.org",
};
for (const s of sites) {
  const dir = out + "/" + s.dir;
  release({ ...origins, RULEBOOK_SITE: s.dir }, dir);
  for (const f of [
    "index.html",
    "agent-manifest.json",
    "bridge/bridge-actions.js",
    s.name + ".network.json",
  ]) {
    const text = readFileSync(dir + "/" + f, "utf8");
    assert.doesNotMatch(
      text,
      /localhost:418|127\.0\.0\.1:418|mstrl_|(?:AQ\.|AIza)[\w-]{30,}/,
    );
    if (f === "index.html") assert.match(text, /Content-Security-Policy/);
  }
}
assert.throws(() =>
  release(
    { ...origins, INDIA_ORIGIN: origins.US_ORIGIN, RULEBOOK_SITE: "rulebook" },
    out + "/bad",
  ),
);

// Exercise the actual release files under four simulated HTTPS origins.
// No connection goes to a third-party host or a model provider.
if (process.argv.includes("--browser")) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    const config = JSON.parse(readFileSync("vercel.json"));
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(10000);
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      const site = sites[Object.values(origins).indexOf(url.origin)];
      if (!site || url.pathname.includes("..")) {
        errors.push("Unexpected host or path");
        return route.abort();
      }
      if (url.pathname === "/api/chat/completions")
        return route.fulfill({ json: { enabled: false } });
      const headers = {};
      for (const group of config.headers) {
        if (group.source === "/(.*)" || group.source === url.pathname) {
          for (const { key, value } of group.headers) headers[key] = value;
        }
      }
      const path =
        out +
        "/" +
        site.dir +
        (url.pathname === "/" ? "/index.html" : url.pathname);
      await route.fulfill({ path, headers });
    });
    await page.goto(origins.RULEBOOK_ORIGIN);
    await page.waitForSelector(".invoice");
    await page.click("#run");
    for (let i = 0; i < 2; i++) await page.click("[data-do=yes]");
    await page.locator(".resulthead").filter({ hasText: "5 items" }).waitFor();
    await page.goto(origins.GERMANY_ORIGIN);
    await page.click("#sample");
    await page.locator("#response").filter({ hasText: "DIFFERS" }).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "Release domains, CSP, CORS, consent and reverse bridge passed",
    );
  } finally {
    await browser.close();
  }
}
