import { profiles, personalRoute, PersonalEngine } from "./providers.js";
import { createWorkspace } from "./workspace.js";
import { linesOf, sum } from "./engine/checks.js";
import { intent, safeAnswer } from "./guard.js";
const serverAI = await fetch("/api/chat/completions")
  .then((r) => r.json())
  .then((d) => d.enabled)
  .catch(() => false);
let automatic = serverAI && sessionStorage.getItem("mode") !== "rules";
let specialist = "",
  lastModel = "",
  paused = false;
const live = () => Boolean(engine.byokKey || (automatic && !paused));
function stage(value) {
  if (document.querySelector("#stage"))
    document.querySelector("#stage").textContent = value;
}
import { Engine } from "./runtime/engine.js";
import { filterSlyData, allowedDownstreamSly } from "./runtime/kernel.js";
import { consumeRemoteBudget } from "./runtime/runner.js";
import { page } from "./site-actions.js";
import { check, parseInvoice, verifyPack } from "./engine/checks.js";
const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const icon = (id) =>
  '<svg aria-hidden="true"><use href="assets/icons.svg#' + id + '"/></svg>';
const flag = (c) =>
  '<span class="flag ' + esc(c) + '" aria-label="' + esc(c) + '"></span>';
const button = (id, label, css = "border") =>
  '<button class="' + css + '" data-do="' + id + '">' + label + "</button>";
const link = (href, label) =>
  '<a target="_blank" rel="noopener noreferrer" href="' +
  esc(href) +
  '">' +
  esc(label) +
  icon("arrow-up-right") +
  "</a>";
const countries = new Intl.DisplayNames(["en"], { type: "region" });
const json = async (path) => (await fetch(path)).json();
const [samples, peers] = await Promise.all([
  json("fixtures/samples.json"),
  json("peers.json"),
]);
const bundled = peers.length > 0 && peers.every((p) => p.bundled);
const events = [],
  modal = $("#modal");
const log = (name, text = "") =>
  events.unshift({ name, text, time: new Date().toLocaleTimeString() });
let engine,
  sample,
  filter,
  busy = false,
  pending,
  answer = "",
  job,
  locked = false;
const question = "Describe coverage only.";
const names = {
  AGREES: "Matches",
  DIFFERS: "Differs",
  NOT_CHECKED: "Not checked",
  REFUSED: "Refused",
  STALE: "Stale",
};
const notice = (message) => ($("#notice").textContent = message);
const money = (n) =>
  n == null || n === ""
    ? "Unknown"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: page.invoice.currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 4,
      }).format(n);
const fmt = (value, r) =>
  value == null
    ? "—"
    : ["tax", "line_total", "subtotal", "total"].includes(r.field)
      ? money(value)
      : r.field === "rate"
        ? value + "%"
        : String(value);
const display = (title, html) => {
  $("#title").textContent = title;
  $("#body").innerHTML = html;
  if (!modal.open) modal.showModal();
};
function decide(title, html, yes, no = "Decline") {
  return new Promise((resolve) => {
    display(
      title,
      html +
        '<div class="line">' +
        button("close", no) +
        button("yes", yes) +
        "</div>",
    );
    modal.returnValue = "";
    modal.addEventListener(
      "close",
      () => resolve(modal.returnValue === "yes"),
      { once: true },
    );
  });
}
function showSettings() {
  const active = engine.byokKey;
  display(
    "AI model settings",
    '<div class="box"><b>' +
      (active
        ? "Personal provider · " + esc(new URL(engine.endpoint).hostname)
        : automatic
          ? "Automatic · Gemini"
          : "Rules only") +
      "</b>" +
      (active
        ? esc(engine.order.join(" → "))
        : "Automatic mode uses Gemini. Google may use free-tier requests to improve products.") +
      (lastModel
        ? "<small>Last response · " + esc(lastModel) + "</small>"
        : "") +
      "</div>" +
      '<details class="provider"><summary>Use a personal key</summary>' +
      "<p>Your key goes directly from this tab to your selected provider. Rulebook never receives or stores it on its server. Reload or clear it to disconnect.</p>" +
      '<label>Provider<select id="router">' +
      profiles
        .map(([name], i) => '<option value="' + i + '">' + name + "</option>")
        .join("") +
      "</select></label>" +
      '<label>Provider base URL<input id="endpoint" type="url" autocomplete="off" placeholder="https://provider.example/v1"></label>' +
      '<label>Models in priority order<input id="model" autocomplete="off" placeholder="model-a, model-b"></label>' +
      "<small>On rate limits or temporary outages, try the next listed model with this provider. Each model may incur charges. Remove any you do not want to use.</small>" +
      '<label>API key<input data-agent-check="key" type="password" autocomplete="off" id="key" placeholder="Cleared on reload" required></label>' +
      '<small id="recipient"></small><div id="providerError" role="alert"></div>' +
      '<button class="primary" data-agent-check="key-save" data-do="connect">Use personal key</button></details>' +
      "<small>Model requests include invoice topics, tool definitions and results. Original documents and private invoice fields stay in this browser. Use a restricted API key with a spending limit.</small>" +
      (serverAI ? button("auto", "Use automatic Gemini", "border") : "") +
      button("forget", "Clear key & use rules only"),
  );
  const update = () => {
    $("#key").value = "";
    $("#recipient").textContent =
      "Allow invoice review requests to " +
      ($("#endpoint").value || "the HTTPS provider above") +
      " when you run a check.";
  };
  $("#endpoint").oninput = update;
  $("#router").onchange = () => {
    const [, endpoint, models] = profiles[Number($("#router").value)];
    $("#endpoint").value = endpoint;
    $("#endpoint").readOnly = Boolean(endpoint);
    $("#model").value = models;
    update();
  };
  $("#router").onchange();
}
function install(options = {}) {
  lastModel = "";
  const fresh = options.byokKey
    ? new PersonalEngine(options, (model, status) => {
        log("Model skipped", model + " · HTTP " + status);
        stage("Checking the next available model");
      })
    : new Engine(options);
  fresh.onConsent = async (info) => {
    const peer = peers.find(
      (p) => p.origin && new URL(p.origin).host === info.peerOrigin,
    );
    if (!peer || info.requestText !== question) {
      log("Request blocked", "Outside approved scope");
      return "decline";
    }
    const yes = await decide(
      "Connect to " + peer.title + "?",
      '<div class="box"><b>' +
        esc(peer.origin) +
        "</b>Network · " +
        peer.name +
        '</div><p>Load the public agent network and its rule pack, then verify the digest in this browser.</p><div class="box"><b>Public request</b>' +
        esc(question) +
        "<small>Private fields shared · none</small></div><p>" +
        (fresh.byokKey || (automatic && !paused)
          ? fresh.byokKey
            ? "The steward will use your selected provider at " +
              esc(fresh.endpoint) +
              "."
            : "The steward will use Gemini. Google may use free-tier requests to improve its products."
          : "Use the public coverage tool without model calls.") +
        "</p>",
      "Allow once",
    );
    log(yes ? "Approved" : "Declined", peer.origin);
    return yes ? "allow" : "decline";
  };
  fresh.onActionConfirm = async () =>
    page.rows.length > 0 &&
    !locked &&
    (await decide(
      "Download this report?",
      '<p>Save invoice-findings.json to your device. It contains the printed values, findings and public sources.</p><div class="box">Destination · ' +
        esc(location.origin) +
        " → Downloads<br>Action · save_report({})</div>",
      "Download JSON",
      "Cancel",
    ));
  fresh.trace.addEventListener("event", ({ detail: e }) => {
    if (e.kind === "agent_result" && e.agent === "checker") specialist = e.text;
    if (e.phase === "end" && e.kind === "model_call" && e.respModel) {
      lastModel = e.respModel;
      log("Model responded", lastModel);
    }
    if (e.phase === "start" && e.kind === "tool")
      stage(
        {
          checker: "Delegating to the invoice checker",
          website_run_checks: "Checking invoice details",
          website_propose_panel: "Organizing the findings",
          website_coverage: "Reviewing rule coverage",
        }[e.tool] || "Reviewing the evidence",
      );
    if (e.kind === "model_call" && e.phase === "end" && e.status === "error")
      log("Model request failed", "Inference unavailable");
    if (e.phase === "start" && e.kind === "remote_call")
      log("Peer input · " + e.network, JSON.stringify(e.requestPayload));
    if (e.phase === "start" && e.kind === "model_call")
      log("Model call", e.model + " · " + e.routerHost);
    if (e.phase === "start" && e.kind === "agent")
      log("Agent started", e.agent);
    if (e.phase === "start" && e.kind === "tool") log("Tool call", e.tool);
  });
  engine = fresh;
  $("#mode").textContent = options.byokKey
    ? "Personal model"
    : automatic
      ? "Auto · Gemini"
      : "Model settings";
  $("#asktext").textContent = live()
    ? "Suggested questions and answers"
    : "Explore invoice findings";
  pending = fresh.loadTop().then(
    () => {
      log(
        "Runtime loaded",
        "front_desk → checker · " + fresh.userRouter.baseUrl,
      );
      return true;
    },
    () => {
      notice("Runtime unavailable. Reload to try again.");
      return false;
    },
  );
}
function reset(data, key = "") {
  $("#message").value = "";
  $("#chatStatus").textContent =
    "Only the review topic and language are taken from your question.";
  const parsed = parseInvoice(data || samples[key]);
  for (const k of ["lut", "recipient_liable_13b2"])
    if (parsed[k] != null && typeof parsed[k] !== "boolean")
      throw Error("Use true or false for " + k);
  for (const k of [
    "supplier_city",
    "customer_city",
    "customer_tax_id",
    "export_note",
    "reverse_charge_note",
    "code",
    "category",
  ])
    if (parsed[k] != null && typeof parsed[k] !== "string")
      throw Error("Enter text for " + k);
  page.invoice = parsed;
  sample = key;
  page.entries = [];
  page.rows = [];
  page.proposal = null;
  answer = "";
  locked = false;
  job = null;
  engine.resetHistory();
  engine.slyData = { invoice: page.invoice };
  filter = "";
  notice("");
  draw();
}
function draw() {
  const i = page.invoice;
  const person = (who, caption) =>
    '<div><div class="caption">' +
    caption +
    "</div><b>" +
    esc(i[who]) +
    '</b><div class="pair muted">' +
    flag(i[who + "_country"]) +
    esc(
      [i[who + "_city"], countries.of(i[who + "_country"])]
        .filter(Boolean)
        .join(", "),
    ) +
    "</div></div>";
  const line = (key, val) =>
    '<div class="line">' + key + "<b>" + esc(val) + "</b></div>";
  const details = (key, val) =>
    "<div><span>" + key + "</span>" + esc(val) + "</div>";
  const title = sample
    ? '<span class="tag">Synthetic sample</span>'
    : '<span class="tag edited">Saved</span>';
  const record = workspace.record();
  const bodyRows = linesOf(i)
    .map(
      (line) =>
        "<tr><td>" +
        esc(line.service) +
        (line.code
          ? "<small>Service code " + esc(line.code) + "</small>"
          : "") +
        "</td><td>" +
        esc(line.quantity ?? "—") +
        "</td><td>" +
        money(line.unit_price) +
        "</td><td>" +
        money(line.line_total) +
        "</td></tr>",
    )
    .join("");
  const subtotal = i.subtotal ?? sum(linesOf(i).map((x) => x.line_total));
  const computed = sum([subtotal, i.tax, i.shipping ?? 0, -(i.discount ?? 0)]);
  const logo = record?.logo
    ? '<img class="companylogo" src="' + record.logo + '" alt="Company logo">'
    : sample
      ? '<span class="orbit"></span>'
      : '<span class="initial">' +
        esc(i.supplier.charAt(0).toUpperCase()) +
        "</span>";

  $("#paper").innerHTML =
    '<div class="heading"><h2>' +
    icon("file-text") +
    "Invoice preview " +
    title +
    "</h2>" +
    button("edit", icon("pencil") + "Edit invoice", "sub") +
    '</div><div class="invoice"><div class="line"><div class="firm pair">' +
    logo +
    esc(i.supplier) +
    '</div><div class="right"><div class="number">' +
    esc(i.number) +
    "</div><small>" +
    new Date(i.date).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }) +
    '</small></div></div><div class="parties">' +
    person("supplier", "From") +
    person("customer", "Bill to") +
    "</div>" +
    "<table><thead><tr><th>Description</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead><tbody>" +
    bodyRows +
    '</tbody></table><div class="totals">' +
    line("Subtotal", money(subtotal)) +
    (i.discount ? line("Discount", money(i.discount)) : "") +
    (i.shipping ? line("Shipping", money(i.shipping)) : "") +
    line(
      (i.lut ? "IGST" : "Tax") +
        (Number.isFinite(i.rate) ? " (" + i.rate + "%)" : ""),
      money(i.tax),
    ) +
    '<div class="line amount">Total <strong>' +
    money(i.total ?? computed) +
    "</strong></div></div>" +
    '<div class="note">' +
    details("Currency", i.currency) +
    (i.due_date ? details("Due date", i.due_date) : "") +
    (i.payment ? details("Payment", i.payment) : "") +
    (i.lut ? details("Tax treatment", "Export under LUT") : "") +
    (i.customer_tax_id ? details("Customer VAT ID", i.customer_tax_id) : "") +
    (i.recipient_liable_13b2 ? details("Recipient liability", "Assumed") : "") +
    "</div>" +
    (record
      ? '<div class="docactions">' +
        button("json", icon("download") + "Invoice JSON", "sub") +
        (record.filename
          ? button("original", icon("file-text") + "Original", "sub")
          : "") +
        (record.review
          ? button("saved-results", icon("history") + "Last review", "sub")
          : "") +
        button("invoices", icon("folder-open") + "Invoices", "sub") +
        "</div>"
      : "") +
    "</div>";
  drawNet();
}
function drawNet() {
  $("#insight").hidden = !answer || busy || !page.rows.length;
  $("#summary").textContent = answer;
  $("#attribution").textContent = lastModel || "Gemini";
  const selected = page.selection(),
    s = selected[0],
    d = selected[1] || s;
  $("#route").innerHTML =
    '<div class="pin">' +
    flag(s.country) +
    '</div><div class="wire"></div><div class="hub">' +
    icon("bot") +
    '</div><div class="wire"></div><div class="pin">' +
    flag(d.country) +
    "</div>";
  $("#agents").innerHTML = selected
    .map((p, k) => {
      const entry = page.entries.find((e) => e.country === p.country);
      return (
        '<div class="row">' +
        flag(p.country) +
        "<div><b>" +
        esc(p.title) +
        "</b><small>" +
        (selected.length === 1
          ? "Supplier & customer"
          : k
            ? "Customer"
            : "Supplier") +
        (p.bundled ? " · bundled rules" : " rule pack") +
        '</small></div><span class="state ' +
        (entry?.pack ? "AGREES" : entry ? "REFUSED" : "") +
        '">' +
        (entry?.pack
          ? "Verified"
          : entry
            ? entry.unsupported
              ? "No pack"
              : "Refused"
            : p.bundled
              ? "Included"
              : p.url
                ? "Pending"
                : "No pack") +
        "</span></div>"
      );
    })
    .join("");
  $("#status").textContent = busy
    ? "Working"
    : page.entries.some((e) => !e.pack)
      ? "Incomplete"
      : page.rows.length
        ? "Reviewed"
        : "Ready";
  $("#run").disabled = busy;
  $("#run").innerHTML = busy
    ? "Checking…"
    : page.rows.length
      ? "Check again " + icon("rotate-ccw")
      : "Check invoice " + icon("arrow-right");
}
function results() {
  const rows = page.proposal || page.rows;
  const count = (v) => rows.filter((r) => r.verdict === v).length;
  const chips = ["", ...Object.keys(names)].filter((v) => !v || count(v));
  if (!chips.includes(filter)) filter = "";
  const title =
    count("NOT_CHECKED") === rows.length
      ? "No applicable rules"
      : count("DIFFERS")
        ? count("DIFFERS") +
          " " +
          (count("DIFFERS") === 1 ? "item needs" : "items need") +
          " attention"
        : count("REFUSED") || count("STALE")
          ? "Review incomplete"
          : "No differences on checked items";
  $("#paper").innerHTML =
    '<div class="heading"><h2>' +
    icon("file-check-2") +
    "Findings</h2>" +
    button("preview", icon("arrow-left") + "Invoice preview", "sub") +
    '</div><div class="results"><div class="resulthead">' +
    title +
    "</div><small>" +
    esc(page.invoice.number) +
    " · " +
    (page.proposal ? "Agent-ordered" : "Code-built") +
    ' table · Select a row to inspect the source.</small><div class="chips" style="margin:18px 0 6px">' +
    chips
      .map((v) =>
        button(
          "filter-" + v,
          (names[v] || "All") + " " + (v ? count(v) : rows.length),
          filter === v ? "active" : "",
        ),
      )
      .join("") +
    "</div>" +
    rows
      .filter((r) => !filter || r.verdict === filter)
      .map((r) =>
        button(
          "row-" + r.id,
          flag(r.country) +
            "<span>" +
            esc(r.label) +
            "<small>" +
            esc(
              r.expected == null
                ? r.help
                : fmt(r.printed, r) + " → " + fmt(r.expected, r),
            ) +
            '</small></span><span class="state ' +
            r.verdict +
            '">' +
            names[r.verdict] +
            "</span>" +
            icon("chevron-right"),
          "finding",
        ),
      )
      .join("") +
    '<div class="tools">' +
    button("edit", icon("pencil") + "Edit invoice") +
    button("download", icon("download") + "Save report") +
    "</div></div>";
  drawNet();
}
function source(id) {
  const pendingRows = (page.proposal || page.rows).filter(
    (row) => row.verdict === "DIFFERS",
  );
  const position = pendingRows.findIndex((row) => row.id === id);
  const next = pendingRows[position + 1];
  const r = page.rows.find((r) => r.id === id),
    entry = page.entries.find((x) => x.country === r.country),
    p = r.source_id === "invoice" ? null : entry?.pack;
  const sources =
    p?.sources.filter(
      (s) =>
        s.id === r.source_id ||
        (s.id === "liability" && r.source_id === "notice"),
    ) || [];
  display(
    r.label,
    '<span class="state ' +
      r.verdict +
      '">' +
      r.check +
      " · " +
      r.verdict +
      "</span><p>" +
      esc(r.help) +
      "</p>" +
      (r.expected == null
        ? ""
        : '<div class="grid"><div class="box"><b>Printed</b>' +
          esc(fmt(r.printed, r)) +
          '</div><div class="box"><b>Expected</b>' +
          esc(fmt(r.expected, r)) +
          "</div></div>") +
      (r.source_id === "invoice"
        ? '<div class="box"><b>Invoice evidence</b>' +
          esc(page.invoice.number) +
          " · " +
          esc(page.invoice.date) +
          "</div>"
        : "") +
      (p
        ? '<div class="box"><b>' +
          esc(p.title + " · " + p.pack_version) +
          "</b>Rule window · " +
          esc(p.effective_from + " to " + p.effective_to) +
          "<br>" +
          sources
            .map((s) => link(new URL(s.url, entry.origin).href, s.label))
            .join("<br>") +
          (!sources.length ? esc(p.not_covered.join(" · ")) : "") +
          "</div>"
        : "") +
      (position < 0
        ? ""
        : '<div class="line"><small>Difference ' +
          (position + 1) +
          " of " +
          pendingRows.length +
          "</small>" +
          (next
            ? button(
                "row-" + next.id,
                "Next difference " + icon("chevron-right"),
                "sub",
              )
            : button("close", "Back to findings", "sub")) +
          "</div>") +
      button("edit", "Edit invoice", "primary"),
  );
}
const timeout = (p, ms = 20000) =>
  Promise.race([
    p,
    new Promise((_, reject) =>
      setTimeout(() => reject(Error("Request timed out")), ms),
    ),
  ]);
async function load(peer, budget, live) {
  const { country, origin, url, name } = peer;
  const entry = { country, origin };
  if (peer.bundled) {
    const path = new URL(peer.bundled, location.origin);
    if (path.origin !== location.origin || !path.pathname.startsWith("/packs/"))
      throw Error("Invalid pack path");
    const res = await fetch(path, {
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw Error("Bundled pack unavailable");
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength > 128000) throw Error("Oversize pack");
    const pack = await verifyPack(bytes, peer.sha256, country);
    log(
      "Bundled rules verified · " + peer.title,
      pack.pack_version + " · SHA-256 · " + peer.sha256,
    );
    return { country, origin: location.origin, pack };
  }
  if (!url)
    return {
      ...entry,
      unsupported: true,
      reason: "No publisher for this country.",
    };
  const limit = consumeRemoteBudget(budget, url);
  if (limit) return { ...entry, reason: limit };
  if (
    (await engine.requestConsent(
      { peerOrigin: new URL(origin).host, requestText: question },
      budget,
    )) !== "allow"
  )
    return { ...entry, reason: "Permission declined." };
  const chain = [location.origin + "::rulebook"];
  const session = await timeout(
    engine.resolveRemote(url, chain, null, engine.top.manifest),
  );
  const info = session.manifest.invoice_pack;
  if (info?.path !== "./pack.json" || info.sha256 !== peer.sha256)
    throw Error("Pack pin mismatch");
  const res = await fetch(origin + "/pack.json", {
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw Error("Pack unavailable");
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength > 128000) throw Error("Oversize pack");
  entry.pack = await verifyPack(bytes, info.sha256, country);
  const sly = filterSlyData(
    engine.slyData,
    allowedDownstreamSly(engine.top.network.getAgentSpec("checker")) || [],
  );
  if (
    Object.keys(sly).length ||
    session.llm.baseUrl !== engine.userRouter.baseUrl
  )
    throw Error("Peer isolation failure");
  log(
    "Verified · " + name,
    "SHA-256 · " + info.sha256 + " · Router " + session.llm.baseUrl,
  );
  const plan = engine.actions.prepare({
    kind: "action",
    action: url + "#coverage",
    arguments: {},
  });
  const receipts = await timeout(
    engine.actions.execute(
      plan,
      async (items) =>
        items.length === 1 &&
        items[0].effect === "read" &&
        items[0].origin === origin &&
        items[0].action === "coverage",
      crypto.randomUUID(),
    ),
  );
  const receipt = receipts?.[0];
  if (
    receipt?.status !== "succeeded" ||
    receipt.result.version !== entry.pack.pack_version
  )
    throw Error("Coverage unavailable");
  log(
    "Public bridge · " + name,
    "coverage({}) · Private fields [] · " + receipt.result.version,
  );
  if ((engine.byokKey || (automatic && !paused)) && live) {
    try {
      await timeout(
        session.invoke(
          { user_message: { type: 2, text: question }, sly_data: sly },
          { chain, composition: budget },
        ),
        30000,
      );
      log("Steward answered", name);
    } catch {
      log("Live steward unavailable", name);
      notice("A steward could not answer. Verified rules are still shown.");
    }
  }
  return entry;
}
async function review(live = true) {
  if (job) return job;
  job = (async () => {
    const budget = {
      remoteCalls: 0,
      peerCalls: new Map(),
      maxRemoteCalls: 4,
      maxCallsPerPeer: 1,
      agentCalls: 0,
      maxAgentCalls: 24,
      deadline: Date.now() + 90000,
    };
    for (const peer of page.selection()) {
      stage((peer.bundled ? "Verifying " : "Requesting ") + peer.title);
      try {
        page.entries.push(await load(peer, budget, live));
      } catch (e) {
        log("Refused · " + peer.title, e.message);
        page.entries.push({
          country: peer.country,
          origin: peer.origin,
          reason: "Cannot verify this pack. See Activity.",
        });
      }
      drawNet();
    }
    let context = {};
    try {
      context = await workspace.context();
    } catch {
      log("Duplicate check unavailable");
    }
    page.rows = check(page.invoice, page.entries, context).sort(
      (a, b) =>
        Object.keys(names).indexOf(b.verdict) -
        Object.keys(names).indexOf(a.verdict),
    );
    filter = page.rows.some((r) => r.verdict === "DIFFERS") ? "DIFFERS" : "";
    log(
      "Checks completed",
      page.rows.length + " results · deterministic checks",
    );
    try {
      await workspace.reviewed();
    } catch {
      notice("Check complete. Review could not be saved.");
    }
    results();
  })();
  return job;
}
function explainRules(prompt) {
  const pattern = prompt.includes("tax")
    ? /tax|vat|gst|charge|endorsement|rate/i
    : prompt.includes("totals")
      ? /total|arithmetic/i
      : prompt.includes("payment")
        ? /payment|due date/i
        : prompt.includes("duplicates")
          ? /duplicate/i
          : prompt.includes("missing fields")
            ? /required|notice|endorsement|missing/i
            : null;
  const rows = page.rows.filter((r) =>
    pattern
      ? pattern.test(r.label)
      : prompt.includes("coverage")
        ? ["REFUSED", "STALE", "NOT_CHECKED"].includes(r.verdict)
        : r.verdict === "DIFFERS",
  );
  const explanations = rows
    .slice(0, 8)
    .map(
      (r) =>
        '<div class="box"><b>' +
        esc(r.country + " · " + r.label + " · " + names[r.verdict]) +
        "</b>" +
        esc(r.help) +
        "</div>",
    )
    .join("");
  display(
    "Invoice evidence",
    "<small>From the checked rules · AI unavailable or disabled</small>" +
      (explanations ||
        "<p>No specific finding for that topic. Review the coverage gaps before relying on this invoice.</p>"),
  );
}
async function run(prompt, inline = false) {
  if (busy) return;
  const ready = await pending;
  if (!ready || busy) return;
  busy = true;
  notice("");
  document.body.classList.add("busy");
  if (!prompt) {
    engine.resetHistory();
    engine.slyData = { invoice: page.invoice };
    job = null;
    page.entries = [];
    page.rows = [];
    page.proposal = null;
    answer = "";
    locked = false;
    draw();
  }
  drawNet();
  try {
    if (live()) {
      specialist = "";
      engine.resetHistory();
      stage("Front desk is reviewing your request");
      const reply = await engine.run(prompt || "Invoice review in English.", {
        slyData: { invoice: page.invoice },
      });
      if (!page.rows.length) {
        log("No grounded agent review", "Running the local checks instead.");
        await review(false);
        notice(
          lastModel === "rulebook-capacity"
            ? "Gemini quota reached. Use a personal key in AI model settings or continue with standard checks."
            : "Showing standard checks. For an AI explanation, try a different model in settings.",
        );
        return;
      }
      answer = safeAnswer(specialist || reply);
      if (prompt && !inline)
        display(
          "Rulebook explanation",
          '<p id="reply">' +
            esc(answer) +
            "</p><small>AI explanation · Use the source links to confirm.</small>",
        );
      else if (!prompt && !page.proposal)
        notice("Showing findings in their original order.");
    } else {
      await review(false);
      if (prompt) explainRules(prompt);
    }
  } catch (error) {
    const billing = error?.message?.includes("budget");
    if (billing && !engine.byokKey) {
      paused = true;
      $("#mode").textContent = "AI paused";
      $("#asktext").textContent = "Explore verified findings";
    }
    log(
      "Review interrupted",
      billing ? "Provider budget unavailable" : "Provider unavailable",
    );
    if (!page.rows.length && !job) {
      try {
        await review(false);
      } catch {
        log("Local check failed");
      }
    }
    if (prompt && page.rows.length) explainRules(prompt);
    notice(
      engine.byokKey && engine.failure
        ? engine.failure + " Standard invoice checks remain available."
        : billing
          ? "Gemini has no API budget. The invoice checks still work without AI."
          : "AI unavailable. Review the standard checks or use a personal key in model settings.",
    );
  } finally {
    busy = false;
    stage("");
    document.body.classList.remove("busy");
    if (page.rows.length) results();
    else drawNet();
  }
}
function save() {
  if (!page.rows.length || locked)
    return { ok: false, reason: "Report missing or already requested." };
  locked = true;
  const a = document.createElement("a");
  try {
    a.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              invoice: page.invoice.number,
              results: page.rows,
              packs: page.entries,
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    a.download = "invoice-findings.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    notice("Download requested. Check your downloads to confirm.");
    return { requested: true, completion: "unknown" };
  } catch {
    notice("Unknown download outcome. Check Downloads. No automatic retry.");
    throw Error("Unknown download outcome");
  }
}
Object.assign(page, {
  review,
  save,
  log,
  selection: () =>
    [
      ...new Set([
        page.invoice.supplier_country,
        page.invoice.customer_country,
      ]),
    ].map(
      (country) =>
        peers.find((p) => p.country === country) || { country, title: country },
    ),
});
function menu(open) {
  $("#menu").hidden = !open;
  $("[data-do=samples]").setAttribute("aria-expanded", String(open));
}
document.addEventListener("click", async (e) => {
  const id = e.target.closest("[data-do]")?.dataset.do;
  if (id !== "samples") menu(false);
  if (!id) return;
  if (["yes", "close"].includes(id)) {
    if ($("#key")) $("#key").value = "";
    modal.close(id);
    return;
  }
  if (id === "activity" && !modal.open && !busy) {
    display(
      "Network activity",
      "<small>Current tab · Newest first</small>" +
        events
          .map(
            (ev) =>
              '<div class="log"><b>' +
              esc(ev.name) +
              "</b><small>" +
              esc(ev.time + " · " + ev.text) +
              "</small></div>",
          )
          .join(""),
    );
    return;
  }
  if (busy) return;
  if (
    [
      "invoices",
      "new",
      "upload",
      "edit",
      "add-line",
      "remove-line",
      "apply",
      "paste",
      "parse",
      "json",
      "original",
      "saved-results",
    ].includes(id) ||
    /^(open|delete|erase)-/.test(id)
  ) {
    await workspace.handle(id, e.target.closest("[data-do]"));
    return;
  }
  if (Object.hasOwn(samples, id)) {
    workspace.clear();
    reset(samples[id], id);
    return;
  }
  if (id.startsWith("question-")) {
    $("#ask").value = e.target.textContent;
    $("#ask").focus();
    return;
  }
  if (id.startsWith("row-")) {
    source(id.slice(4));
    return;
  }
  if (id.startsWith("filter-")) {
    filter = id.slice(7);
    results();
    return;
  }
  switch (id) {
    case "samples":
      menu($("#menu").hidden);
      break;
    case "preview":
      draw();
      break;
    case "run":
      run();
      break;
    case "settings":
      showSettings();
      break;
    case "auto":
      automatic = true;
      paused = false;
      sessionStorage.removeItem("mode");
      install();
      modal.close();
      reset(page.invoice, sample);
      break;
    case "connect":
      if (!$("#key").value.trim()) {
        $("#key").reportValidity();
        return;
      }
      try {
        install(
          personalRoute(
            $("#endpoint").value,
            $("#model").value,
            $("#key").value.trim(),
            [location.origin, ...peers.map((p) => p.origin)],
          ),
        );
      } catch (error) {
        $("#providerError").textContent = error.message;
        return;
      }
      $("#key").value = "";
      modal.close();
      reset(page.invoice, sample);
      notice("Live mode enabled. Run a check to test your key.");
      break;
    case "forget":
      automatic = false;
      sessionStorage.setItem("mode", "rules");
      $("#key").value = "";
      install();
      modal.close();
      reset(page.invoice, sample);
      notice("Key removed from this tab.");
      break;
    case "download":
      if (locked) {
        notice(
          "Already requested. Check Downloads before starting a new review.",
        );
        break;
      }
      {
        const plan = engine.actions.prepare({
          kind: "action",
          action: location.origin + "/rulebook#save_report",
          arguments: {},
        });
        const receipts = await engine.actions.execute(
          plan,
          engine.onActionConfirm,
          crypto.randomUUID(),
        );
        if (receipts?.[0].status === "unknown") {
          locked = true;
          notice("Unknown outcome. Check Downloads. No automatic retry.");
        }
      }
      break;
    case "packs":
      display(
        "Rule packs",
        (bundled
          ? "<p>This site includes versioned copies of the rule packs. The checker verifies each copy before use. Live publisher connections are off.</p>"
          : "<p>Each rule pack has its own agent network. Opening a publisher contacts that site.</p>") +
          peers
            .map(
              (x) =>
                '<div class="box"><b>' +
                esc(x.title) +
                "</b>" +
                esc(x.bundled ? "Bundled rules" : x.origin) +
                "<br>" +
                link(
                  x.bundled || x.origin,
                  x.bundled ? "View pack" : "Open publisher",
                ) +
                "</div>",
            )
            .join("") +
          link("agent-manifest.json", "Rulebook manifest"),
      );
      break;
    case "help":
      display(
        "How to review an invoice",
        "<p>Upload a document, paste text, create an invoice or start with a sample. Confirm extracted values before saving. Saved invoices are available in this browser. Click Check invoice" +
          (bundled
            ? " to verify the bundled rules."
            : " and approve each publisher individually.") +
          " Select a finding for its source and assumptions.</p><p>Review the scope and assumptions of each rule. Missing coverage never means an invoice is compliant. No filing, registration checks or legal advice.</p>" +
          link("break-it.html", "Test the runtime"),
      );
      break;
    case "ask":
      display(
        "Ask Rulebook",
        '<p id="reply">' +
          esc(
            answer || "Ask about coverage, missing fields or discrepancies.",
          ) +
          '</p><div class="askchoices">' +
          [
            "Explain discrepancies",
            "Check totals",
            "Show coverage gaps",
            "Review payment dates",
            "Find duplicate invoices",
            "Suggest corrections",
            "Explain missing fields",
          ]
            .map((q, i) => button("question-" + i, q))
            .join("") +
          '</div><label>Invoice question<input id="ask" placeholder="Explain the findings in Hindi"></label><small>Do not enter private details. Your question becomes a review topic and language. The provider receives tool results and check labels.</small>' +
          button("send", "Ask about this invoice", "primary"),
      );
      break;
    case "send":
      if ($("#ask").value.trim()) {
        const q = intent($("#ask").value);
        if (!q) {
          $("#reply").textContent =
            "I can only help review this invoice. Try asking about totals, missing fields, taxes or payment dates.";
          return;
        }
        modal.close();
        run(q);
      }
      break;
  }
});
modal.addEventListener("close", () => {
  if ($("#key")) $("#key").value = "";
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.id === "key")
    $("[data-do=connect]").click();
  if (e.key === "Escape") menu(false);
  if (e.key === "Enter" && e.target.id === "ask") $("[data-do=send]").click();
});
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.outerHTML = icon(el.dataset.icon)));
const workspace = createWorkspace({
  page,
  esc,
  display,
  button,
  icon,
  reset,
  notice,
  results,
  busy: () => busy,
});
$("#chat").onsubmit = async (e) => {
  e.preventDefault();
  if (busy) return;
  const q = intent($("#message").value);
  const status = $("#chatStatus");
  if (!q) {
    status.textContent =
      "I can only review invoices. Ask about totals, missing fields, payment or coverage.";
    return;
  }
  $("#message").value = "";
  status.textContent = "Reviewing the invoice…";
  answer = "";
  await run(q, true);
  status.textContent = answer
    ? "Review complete. See the agent response below."
    : "See the findings and review status.";
};
install();
reset(samples.export, "export");
await workspace.restore();
