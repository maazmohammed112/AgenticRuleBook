import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync as read } from "node:fs";
import {
  check,
  validatePack,
  parseInvoice,
  verifyPack,
} from "../sites/rulebook/engine/checks.js";
import { validatePanel } from "../sites/rulebook/panel/validate.js";
const doc = (file) => JSON.parse(read("sites/" + file));
const data = doc("rulebook/fixtures/samples.json");
const peers = doc("rulebook/peers.json").map((p) => ({
  ...p,
  pack: doc(p.dir + "/pack.json"),
}));
const run = (i = data.export) =>
  check(
    i,
    peers.filter((p) =>
      [i.supplier_country, i.customer_country].includes(p.country),
    ),
  );
const rows = run();
test("Five discrepancies with traceable rules, stable without a model", () => {
  assert.equal(rows.filter((r) => r.verdict === "DIFFERS").length, 5);
  assert.deepEqual(run(), rows);
  assert.ok(
    rows
      .filter((r) => r.verdict === "DIFFERS")
      .every((r) => r.source_id && r.pack_version),
  );
  assert.equal(
    run(data.domestic).find((r) => r.check === "CK3").verdict,
    "DIFFERS",
  );
  assert.equal(
    run(data.us).find((r) => r.check === "CK3").verdict,
    "NOT_CHECKED",
  );
});
test("Unknown fields and assumed recipient liability", () => {
  const rs = run({
    ...data.export,
    tax: null,
    recipient_liable_13b2: null,
    customer_tax_id: "",
  });
  assert.ok(
    rs
      .filter((r) => r.check === "CK4" || r.country === "DE")
      .every((r) => r.verdict === "NOT_CHECKED"),
  );
});
test("Window, refusal and arithmetic", () => {
  assert.ok(
    run({ ...data.export, date: "2028-02-01" }).some(
      (r) => r.verdict === "STALE",
    ),
  );
  assert.ok(
    check(data.export, [{ country: "IN", reason: "Declined" }]).every(
      (r) => r.verdict === "REFUSED",
    ),
  );
  assert.equal(
    run({ ...data.us, unit_price: 1.005, quantity: 1, line_total: 1.01 }).find(
      (r) => r.check === "CK5",
    ).verdict,
    "AGREES",
  );
  assert.throws(() => parseInvoice({ ...data.export, date: "2026-02-30" }));
});
test("Conditional thresholds and split rules are data", () => {
  const p = structuredClone(peers[2]);
  const rule = {
    source: "math",
    label: "Test",
    help: "Test only",
    when: [{ field: "quantity", op: "lte", value: 45 }],
    field: "rate",
    expect: 0,
  };
  p.pack.thresholds = [rule];
  p.pack.split = [rule];
  assert.ok(
    check(data.us, [p])
      .filter((r) => ["CK6", "CK4"].includes(r.check))
      .every((r) => r.verdict === "AGREES"),
  );
  rule.when[0].op = "evaluate";
  assert.throws(() => validatePack(p.pack));
});
test("Refuse digest tampering or wrong publisher", async () => {
  const p = peers[1],
    bytes = read("sites/de-vat/pack.json");
  assert.deepEqual(await verifyPack(bytes, p.sha256, p.country), p.pack);
  await assert.rejects(verifyPack(bytes, "bad", p.country));
  await assert.rejects(verifyPack(bytes, p.sha256, "XX"));
});
test("Layout is a permutation of checked results only", () => {
  const valid = { panel: "findings", rows: rows.map((r) => r.id).reverse() };
  assert.deepEqual(validatePanel(valid, rows), [...rows].reverse());
  for (const invalid of [
    { ...valid, html: "<b>" },
    { ...valid, rows: ["no"] },
    { ...valid, rows: valid.rows.map(() => rows[0].id) },
  ])
    assert.throws(() => validatePanel(invalid, rows));
});
