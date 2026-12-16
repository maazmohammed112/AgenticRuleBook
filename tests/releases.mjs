import { release } from "../tools/release.mjs";
import { sites } from "../tools/sites.mjs";
import { mkdtempSync, mkdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { mainOrigin } from "../server/deployment.mjs";
mkdirSync(".test-output", { recursive: true });
const out = mkdtempSync(".test-output/vercel-");
const origins = {
  RULEBOOK_ORIGIN: "https://review.example.org",
  INDIA_ORIGIN: "https://india.example.org",
  GERMANY_ORIGIN: "https://germany.example.org",
  US_ORIGIN: "https://us.example.org",
};
const prod = {
  VERCEL: "1",
  VERCEL_ENV: "production",
  VERCEL_PROJECT_PRODUCTION_URL: "single.example.org",
  VERCEL_URL: "temporary.example.org",
};
assert.equal(mainOrigin(prod), "https://single.example.org");
assert.equal(
  mainOrigin({ ...prod, VERCEL_ENV: "preview" }),
  "https://temporary.example.org",
);
assert.equal(
  mainOrigin({ ...prod, RULEBOOK_ORIGIN: origins.RULEBOOK_ORIGIN }),
  origins.RULEBOOK_ORIGIN,
);
release(prod, out + "/single");
release({}, out + "/noenv");
release(
  {
    ...prod,
    RULEBOOK_SITE: "de-vat",
    RULEBOOK_ORIGIN: origins.RULEBOOK_ORIGIN,
  },
  out + "/partner",
);
assert.throws(
  () =>
    release({ ...prod, INDIA_ORIGIN: origins.INDIA_ORIGIN }, out + "/partial"),
  /GERMANY_ORIGIN/,
);
assert.throws(
  () => release({ ...prod, RULEBOOK_SITE: "wrong" }, out + "/unknown"),
  /RULEBOOK_SITE/,
);
assert.throws(
  () => release({ ...prod, RULEBOOK_SITE: "us-sales" }, out + "/no-main"),
  /RULEBOOK_ORIGIN/,
);
for (const [dir, base] of [
  ["single", mainOrigin(prod)],
  ["noenv", ""],
]) {
  const get = (name) => readFileSync(out + "/" + dir + "/" + name, "utf8");
  const manifest = JSON.parse(get("agent-manifest.json"));
  assert.equal(manifest.llm_router.base_url, base + "/api");
  assert.deepEqual(manifest.allowed_peers, []);
  for (const f of [
    "agent-manifest.json",
    "rulebook.network.json",
    "rulebook.hocon",
    "peers.json",
    "bridge/bridge-actions.js",
    "index.html",
  ])
    assert.doesNotMatch(get(f), /127\.0\.0\.1:418|localhost:418/);
  assert.equal(
    JSON.parse(get("peers.json")).filter((p) => p.bundled).length,
    3,
  );
}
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
    const calls = [];
    const config = JSON.parse(readFileSync("vercel.json"));
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(10000);
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      calls.push(url.origin);
      const site =
        url.origin === mainOrigin(prod)
          ? { dir: "single" }
          : sites[Object.values(origins).indexOf(url.origin)];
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
    await page.goto(mainOrigin(prod));
    await page.waitForSelector(".invoice");
    await page.click("#run");
    await page.locator(".resulthead").filter({ hasText: "5 items" }).waitFor();
    assert.equal(await page.locator("#agents .AGREES").count(), 2);
    assert.deepEqual([...new Set(calls)], [mainOrigin(prod)]);
    await page.click('[data-do="packs"]');
    assert.equal(await page.locator("dialog a[href^='packs/']").count(), 3);
    console.log(
      "Single project verified both packs without contacting other domains",
    );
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
