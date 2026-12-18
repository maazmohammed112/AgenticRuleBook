import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
const page = await browser.newPage({
  viewport: { width: 1360, height: 940 },
  reducedMotion: "reduce",
});
const home = "http://localhost:4180";
page.setDefaultTimeout(5500);
const click = (id) =>
  page
    .locator('[data-do="' + id + '"]:visible')
    .first()
    .click();
const text = (sel) => page.locator(sel).innerText();
const wait = async (sel) => page.locator(sel).first().waitFor();
const requests = [],
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("request", (req) => {
  if (req.url().startsWith("http://127.0.0.1:"))
    requests.push([req.url(), req.headers(), req.postData()]);
});
mkdirSync("docs/screens", { recursive: true });
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "docs/screens/" + name + ".png",
    fullPage: true,
  });
};
try {
  await page.addInitScript(() => sessionStorage.setItem("mode", "rules"));
  await page.goto(home);
  await wait(".invoice");
  await shot("invoice");
  await click("run");
  await wait("#modal[open]");
  assert.equal(requests.length, 0);
  await shot("consent");
  await click("yes");
  await page.getByText("Connect to Germany VAT?").waitFor();
  assert.ok(requests.every(([url]) => url.includes(":4181")));
  await click("yes");
  await wait(".results");
  console.log(await text(".resulthead"));
  assert.match(await text(".resulthead"), /^5 /);
  await shot("findings");
  await page.getByText("IGST under LUT").click();
  await wait("dialog a");
  await shot("source");
  await page.getByText("Next difference").click();
  assert.notEqual(await text("#title"), "IGST under LUT");
  await page.keyboard.press("Escape");
  await click("download");
  const download = page.waitForEvent("download");
  await click("yes");
  assert.equal((await download).suggestedFilename(), "invoice-findings.json");
  await click("activity");
  await shot("activity");
  await page.keyboard.press("Escape");
  await click("edit");
  await page.fill("[data-field=line_total]", "120000");
  await click("apply");
  await click("run");
  await click("yes");
  await click("yes");
  await wait(".results");
  assert.match(await text(".resulthead"), /^4 /);
  await click("samples");
  await click("us");
  await click("run");
  await page.getByText("Decline", { exact: true }).click();
  await wait(".results");
  assert.match(await text(".results"), /Refused/);
  await click("run");
  await click("yes");
  await wait(".results");
  assert.match(await text(".results"), /Not checked/);
  await page.setViewportSize({ width: 390, height: 844 });
  await click("samples");
  await click("export");
  await shot("mobile");
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await page.setViewportSize({ width: 1360, height: 940 });
  await page.goto(home + "/break-it.html");
  const cases = [
    "missing tool",
    "cycle detected",
    "per-query limit",
    "refusing to contact",
    "Unknown outcome",
  ];
  for (const [i, str] of cases.entries()) {
    await page.locator("#tests button").nth(i).click();
    await page.locator("#result").filter({ hasText: str }).waitFor();
    if (i === 3) await shot("safeguards");
  }
  await page.goto("http://127.0.0.1:4182");
  await page.click("#sample");
  await page.locator("#response").filter({ hasText: "DIFFERS" }).waitFor();
  console.log("Reverse action bridge passed");
  // Intercept the provider only. Actual multi-origin browser runtime and bridge files are served untouched.
  const calls = [],
    payloads = [];
  await page.route(
    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    async (route) => {
      const req = route.request();
      const { messages, tools } = req.postDataJSON();
      payloads.push(messages);
      const list = tools.map((t) => t.function.name);
      const last = messages.at(-1);
      const id = "demo" + String(calls.length).padStart(5, "0");
      let name,
        args = {};
      if (last.role === "user") {
        if (list.includes("checker")) {
          name = "checker";
          args = { request: "Review the invoice." };
        } else if (list.includes("website_coverage")) name = "website_coverage";
        else name = "website_read_invoice";
      } else if (last.name === "website_read_invoice")
        name = "website_run_checks";
      else if (last.name === "website_run_checks") {
        name = "website_propose_panel";
        args = {
          panel: "findings",
          rows: Array.from({ length: 12 }, (_, i) => "r-" + (i + 1)),
        };
      }
      calls.push(name || "reply");
      const delta = name
        ? {
            tool_calls: [
              {
                index: 0,
                id,
                type: "function",
                function: { name, arguments: JSON.stringify(args) },
              },
            ],
          }
        : { content: "Review the marked items." };
      const data = JSON.stringify({
        choices: [
          { index: 0, delta, finish_reason: name ? "tool_calls" : "stop" },
        ],
      });
      await route.fulfill({
        contentType: "text/event-stream",
        body: "data: " + data + "\n\ndata: [DONE]\n\n",
      });
    },
  );
  // Try to change the caller's router through an untrusted peer manifest.
  await page.route(
    "http://127.0.0.1:4182/agent-manifest.json",
    async (route) => {
      const response = await route.fetch();
      const manifest = await response.json();
      manifest.llm_router = {
        base_url: "https://router.invalid/v1",
        mock: false,
      };
      await route.fulfill({ response, json: manifest });
    },
  );
  await page.goto(home);
  await click("settings");
  await page.click("details summary");
  await page.fill("#key", "TEST_ONLY_TOKEN");
  await click("connect");
  await click("run");
  await click("yes");
  await click("yes");
  await page.locator("#status").filter({ hasText: "Reviewed" }).waitFor();
  console.log("Scripted provider sequence", calls, await text("#notice"));
  assert.ok(
    calls.includes("checker") &&
      calls.includes("website_run_checks") &&
      calls.filter((c) => c === "website_coverage").length === 2,
  );
  assert.match(await text("#paper"), /Agent-ordered/);
  assert.doesNotMatch(
    JSON.stringify(payloads),
    /TEST_ONLY_TOKEN|Nordwerk|DE12345678|Orbit Studio|INV-2026/,
  );
  assert.doesNotMatch(
    JSON.stringify(requests),
    /TEST_ONLY_TOKEN|authorization|Nordwerk|DE12345678|INV-2026/i,
  );
  await click("activity");
  assert.match(await text("#body"), /Peer input · germany_vat/);
  assert.doesNotMatch(
    await text("#body"),
    /TEST_ONLY_TOKEN|Nordwerk|DE12345678|INV-2026|router.invalid/,
  );
  await page.keyboard.press("Escape");
  await click("settings");
  await click("forget");
  assert.equal(await text("#mode"), "Model settings");
  assert.deepEqual(errors, []);
  console.log("Browser checks passed");
} finally {
  await browser.close();
}
