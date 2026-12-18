import { chromium } from "playwright";
import { profiles, personalRoute } from "../sites/rulebook/providers.js";
import assert from "node:assert/strict";
const home = "http://localhost:4180";
const key = "TEST_ONLY_VISITOR_CREDENTIAL";
for (const url of [
  "http://router.example",
  "https://example.org?token=x",
  "https://a:b@example.org",
  "https://review.example.org/api",
  "https://peer.example.org",
]) {
  assert.throws(() =>
    personalRoute(url, "m", key, [
      "https://review.example.org",
      "https://peer.example.org",
    ]),
  );
}
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(8500);
  const click = (id) => page.click('[data-do="' + id + '"]:visible');
  let expected = "",
    seen = [],
    errors = [],
    redirect = false;
  page.on("pageerror", (e) => errors.push(e.name));
  await page.route("**/*", async (route) => {
    const req = route.request(),
      url = req.url(),
      headers = await req.allHeaders();
    if (JSON.stringify([url, req.postData()]).includes(key))
      errors.push("Credential in URL or body");
    if (headers.authorization) {
      if (
        url !== expected ||
        headers.authorization !== "Bearer " + key ||
        req.method() !== "POST"
      )
        errors.push("Wrong destination");
      seen.push(req.postDataJSON().model);
      if (
        url.includes("api.anthropic.com") &&
        !headers["anthropic-dangerous-direct-browser-access"]
      )
        errors.push("Missing direct access");
      if (redirect)
        return route.fulfill({
          status: 307,
          headers: { location: home + "/redirected" },
        });
      if (seen.length === 1) return route.fulfill({ status: 429, body: "" });
      const payload = req.postDataJSON();
      const delta =
        payload.messages.at(-1).role === "user"
          ? {
              tool_calls: [
                {
                  index: 0,
                  id: "read",
                  type: "function",
                  function: { name: "website_sample_verdict", arguments: "{}" },
                },
              ],
            }
          : { content: "Review the sample." };
      return route.fulfill({
        contentType: "text/event-stream",
        body:
          "data: " +
          JSON.stringify({
            model: "secondary",
            choices: [{ index: 0, delta }],
          }) +
          "\n\ndata: [DONE]\n\n",
      });
    }
    if (url.endsWith("/redirected")) errors.push("Followed redirect");
    if (!url.startsWith(home + "/")) return route.fulfill({ status: 404 });
    if (req.method() === "POST") errors.push("Unexpected proxy request");
    return route.continue();
  });
  for (let i = 0; i <= profiles.length; i++) {
    redirect = i === profiles.length;
    const n = redirect ? 1 : i;
    seen = [];
    await page.goto(home);
    await page.waitForSelector(".invoice");
    assert.notEqual(await page.innerText("#mode"), "Personal model");
    await click("settings");
    await page.click(".provider summary");
    assert.equal(await page.inputValue("#key"), "");
    await page.selectOption("#router", "" + n);
    const base = profiles[n][1] || "https://router.example/v1";
    if (!profiles[n][1]) await page.fill("#endpoint", base);
    expected = base + "/chat/completions";
    await page.fill("#model", "primary, secondary");
    await page.fill("#key", key);
    assert.ok(
      await page.evaluate(
        () =>
          document.querySelector("dialog").scrollWidth <=
          document.querySelector("dialog").clientWidth + 1,
      ),
    );
    await click("connect");
    await click("run");
    for (let j = 0; j < 2; j++) await click("yes");
    await page.waitForSelector("#run:enabled");
    assert.deepEqual(
      seen,
      redirect ? ["primary"] : ["primary", "secondary", "secondary"],
    );
    assert.ok(
      !(
        await page.evaluate(() =>
          JSON.stringify([
            localStorage,
            sessionStorage,
            document.cookie,
            document.body.innerText,
          ]),
        )
      ).includes(key),
    );
    console.log(
      profiles[n][0],
      redirect
        ? "redirect refused"
        : "direct routing, fallback and isolation passed",
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
