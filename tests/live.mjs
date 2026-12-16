import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const p = await b.newPage();
  const logs = [];
  p.on("pageerror", (e) =>
    console.log("browser error", e.message.slice(0, 100)),
  );
  p.on("response", async (r) => {
    const u = r.url();
    if (!u.endsWith("/api/chat/completions") || r.request().method() !== "POST")
      return;
    const body = r.request().postDataJSON();
    const m = body.messages.at(-1);
    logs.push([
      m.role,
      m.name || m.content.slice(0, 75),
      r.status(),
      r.headers()["x-rulebook-model"],
    ]);
    console.log(logs.at(-1));
    assert.doesNotMatch(
      JSON.stringify(body),
      /INV-2026|Nordwerk|DE12345678|Orbit Studio|21600|120001/,
    );
  });
  await p.goto("http://localhost:4180");
  await p.waitForSelector("#run");
  await p.waitForSelector(".invoice");
  await p.click("#run");
  for (let i = 0; i < 2; i++)
    await p.click("[data-do=yes]", { timeout: 45000 });
  await p.waitForSelector("#run:enabled", { timeout: 95000 });
  const summary = await p.locator("#summary").innerText();
  assert.match(summary, /[.!?]$/);
  assert.doesNotMatch(summary, /^Use the findings and source links/);
  await p.screenshot({ path: "docs/screens/gemini.png", fullPage: true });
  console.log(await p.locator("#notice").innerText());
  await p.click("[data-do=activity]");
  console.log((await p.locator("#body").innerText()).slice(0, 1600));
  assert.ok(logs.length >= 8 && logs.every((x) => x[2] === 200));
  await p.keyboard.press("Escape");
  await p.click("[data-do=ask]");
  console.log(
    "Explanation:",
    (await p.locator("#reply").innerText()).slice(0, 450),
  );
  assert.match(await p.locator("#paper").innerText(), /Agent-ordered/);
} finally {
  await b.close();
}
