// Scalar comparisons only. A pack cannot supply code or regular expressions.
const ops = {
  eq: (a, b) => a === b,
  ne: (a, b) => a !== b,
  in: (a, b) => b.includes(a),
  not_in: (a, b) => !b.includes(a),
  lt: (a, b) => a < b,
  lte: (a, b) => a <= b,
  gt: (a, b) => a > b,
  gte: (a, b) => a >= b,
  exists: (a) => !blank(a),
  missing: (a) => blank(a),
};
const blank = (v) => v == null || v === "";
const scalar = (v) =>
  ["string", "boolean"].includes(typeof v) || Number.isFinite(v);
const field = (k) =>
  typeof k === "string" &&
  /^[a-z][a-z_0-9]{0,60}$/.test(k) &&
  !(k in Object.prototype);
const validDate = (d) =>
  typeof d === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d);
function requireValid(test, name) {
  if (!test) throw Error("Invalid " + name);
}
const lists = [
  "id_formats",
  "required_fields",
  "tax_codes",
  "treatment",
  "rounding",
  "thresholds",
];
const rules = (p, k) =>
  k === "treatment"
    ? [...p.treatment.rules, ...(p.split || [])]
    : k === "rounding"
      ? p.rounding
        ? [p.rounding]
        : []
      : p[k];
export function validatePack(p) {
  requireValid(
    p?.contract === "open-invoice-pack/1" &&
      /^[A-Z]{2}$/.test(p.jurisdiction) &&
      typeof p.title === "string" &&
      typeof p.pack_version === "string" &&
      p.pack_version,
    "pack header",
  );
  requireValid(
    validDate(p.effective_from) &&
      (p.effective_to === null ||
        (validDate(p.effective_to) && p.effective_to >= p.effective_from)),
    "coverage dates",
  );
  requireValid(
    Array.isArray(p.not_covered) &&
      p.not_covered.every((x) => typeof x === "string") &&
      Array.isArray(p.sources),
    "pack metadata",
  );
  const refs = new Set();
  for (const { id, label, url } of p.sources) {
    requireValid(
      field(id) &&
        !refs.has(id) &&
        typeof label === "string" &&
        (url === "./pack.json" || new URL(url).protocol === "https:"),
      "source",
    );
    refs.add(id);
  }
  requireValid(
    Array.isArray(p.treatment?.rules) &&
      (p.split === null || Array.isArray(p.split)),
    "treatment",
  );
  for (const k of lists) {
    const rs = rules(p, k);
    requireValid(Array.isArray(rs), "rule list");
    for (const r of rs) {
      requireValid(refs.has(r.source), "source reference");
      if (k === "rounding") {
        requireValid(
          r.method === "half_up" &&
            r.per === "line" &&
            Number.isInteger(r.decimals) &&
            r.decimals >= 0 &&
            r.decimals <= 4,
          "rounding",
        );
        continue;
      }
      requireValid(
        field(r.field) &&
          typeof r.label === "string" &&
          typeof r.help === "string" &&
          Array.isArray(r.when),
        "rule",
      );
      if (k === "id_formats")
        requireValid(
          /^[A-Z]{0,8}$/.test(r.prefix) &&
            Number.isInteger(r.digits) &&
            r.digits > 0 &&
            r.digits < 32,
          "identifier",
        );
      if (k === "tax_codes")
        requireValid(
          typeof r.code === "string" && Number.isFinite(r.expect),
          "code",
        );
      if (["treatment", "thresholds"].includes(k))
        requireValid(scalar(r.expect), "expectation");
      for (const { field: key, op, value } of r.when) {
        requireValid(field(key) && Object.hasOwn(ops, op), "condition");
        if (["exists", "missing"].includes(op)) continue;
        requireValid(
          ["in", "not_in"].includes(op)
            ? Array.isArray(value) && value.every(scalar)
            : ["lt", "lte", "gt", "gte"].includes(op)
              ? Number.isFinite(value)
              : scalar(value),
          "condition operand",
        );
      }
    }
  }
  return p;
}
export function parseInvoice(s) {
  const i = typeof s === "string" ? JSON.parse(s) : s;
  requireValid(
    i &&
      typeof i === "object" &&
      !Array.isArray(i) &&
      Object.entries(i).every(([k, v]) =>
        k === "more"
          ? Array.isArray(v) &&
            v.length <= 79 &&
            v.every(
              (line) =>
                line &&
                typeof line === "object" &&
                Object.entries(line).every(
                  ([key, val]) =>
                    [
                      "service",
                      "quantity",
                      "unit_price",
                      "line_total",
                      "rate",
                      "code",
                    ].includes(key) &&
                    (val === null ||
                      (scalar(val) && String(val).length <= 200)),
                ),
            )
          : field(k) && (v === null || (scalar(v) && String(v).length <= 200)),
      ),
    "invoice fields",
  );
  requireValid(
    validDate(i.date) &&
      /^[A-Z]{3}$/.test(i.currency) &&
      [i.supplier_country, i.customer_country].every((x) =>
        /^[A-Z]{2}$/.test(x),
      ),
    "date, currency or country",
  );
  for (const k of ["supplier", "customer", "number", "service"])
    requireValid(typeof i[k] === "string" && i[k].trim(), k);
  if (i.due_date) requireValid(validDate(i.due_date), "due date");
  if (i.more?.length)
    for (const line of i.more) {
      requireValid(
        typeof line.service === "string" &&
          line.service.trim() &&
          ["quantity", "unit_price", "line_total"].every((k) =>
            Object.hasOwn(line, k),
          ),
        "line item",
      );
      parseInvoice({ ...i, ...line, more: [] });
    }
  for (const k of [
    "unit_price",
    "quantity",
    "line_total",
    "tax",
    "rate",
    "subtotal",
    "total",
    "discount",
    "shipping",
  ])
    if (!blank(i[k]))
      requireValid(
        Number.isFinite(i[k]) &&
          i[k] >= 0 &&
          i[k] <= 1e9 &&
          /^\d+(\.\d{1,4})?$/.test(String(i[k])),
        k,
      );
  requireValid(
    !Number.isFinite(i.quantity) ||
      !Number.isFinite(i.unit_price) ||
      i.quantity * i.unit_price <= 1e9,
    "line value",
  );
  return i;
}
function applicable(r, i) {
  return r.when.every(({ field, op, value }) => {
    const a = i[field];
    if (["exists", "missing"].includes(op)) return ops[op](a);
    return (
      !blank(a) &&
      (Array.isArray(value) || typeof a === typeof value) &&
      ops[op](a, value)
    );
  });
}
// Round a product once, with integer decimal arithmetic.
function multiply(a, b, n, divisor = 1n) {
  const units = (x) => BigInt(Math.round(x * 10000));
  const scale = divisor * 10n ** BigInt(8 - n);
  const out = (units(a) * units(b) + scale / 2n) / scale;
  return out <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(out) / 10 ** n : null;
}
const labels = [
  "ID format",
  "Required fields",
  "Code and rate",
  "Tax treatment",
  "Line arithmetic",
  "Thresholds",
];
function single(invoice, entries) {
  const i = parseInvoice(invoice),
    results = [];
  for (const entry of entries) {
    const { pack: p, country, origin, reason } = entry;
    const add = (idx, verdict, extra = {}) =>
      results.push({
        id: "r-" + (results.length + 1),
        country,
        origin,
        check: "CK" + (idx + 1),
        label: labels[idx],
        printed: null,
        expected: null,
        source_id: null,
        pack_version: p?.pack_version ?? null,
        verdict,
        ...extra,
      });
    if (!p) {
      for (let j = 0; j < 6; j++)
        add(j, entry.unsupported ? "NOT_CHECKED" : "REFUSED", { help: reason });
      continue;
    }
    validatePack(p);
    requireValid(p.jurisdiction === country, "jurisdiction");
    const stale = p.effective_to && i.date > p.effective_to;
    lists.forEach((k, j) => {
      const found = rules(p, k).filter(
        (r) =>
          k === "rounding" ||
          (applicable(r, i) && (k !== "tax_codes" || r.code === i.code)),
      );
      if (!found.length || i.date < p.effective_from) {
        add(j, "NOT_CHECKED", {
          help:
            i.date < p.effective_from
              ? "Invoice predates this pack."
              : "No matching rule or insufficient input.",
        });
        return;
      }
      for (const r of found) {
        let printed = i[r.field],
          expected = r.expect,
          match,
          help = r.help,
          label = r.label;
        if (j === 0) {
          expected = r.prefix + " + " + r.digits + " digits";
          match =
            typeof printed === "string" &&
            printed.startsWith(r.prefix) &&
            new RegExp("^[0-9]{" + r.digits + "}$").test(
              printed.slice(r.prefix.length),
            );
        } else if (j === 1) {
          expected = "Present";
          match = typeof printed === "string" && !!printed.trim();
          printed = blank(printed)
            ? "Missing"
            : typeof printed === "string"
              ? match
                ? "Present"
                : "Missing"
              : null;
        } else if (j === 4) {
          printed = i.line_total;
          expected = [i.quantity, i.unit_price].every(Number.isFinite)
            ? multiply(i.quantity, i.unit_price, r.decimals)
            : null;
          label = "Line total";
          help =
            "Multiply quantity by unit price and round once using the pack precision.";
        }
        const unknown =
          blank(printed) ||
          blank(expected) ||
          (match === undefined && typeof printed !== typeof expected);
        const verdict = unknown
          ? "NOT_CHECKED"
          : stale
            ? "STALE"
            : (match ?? printed === expected)
              ? "AGREES"
              : "DIFFERS";
        add(j, verdict, {
          printed: printed ?? null,
          expected: expected ?? null,
          source_id: r.source,
          label,
          help,
          field: r.field || "line_total",
        });
      }
    });
  }
  return results;
}
export const linesOf = (i) => [i, ...(i.more || [])];
export function sum(values) {
  if (!values.length || !values.every(Number.isFinite)) return null;
  return (
    Number(values.reduce((n, x) => n + BigInt(Math.round(x * 10000)), 0n)) /
    10000
  );
}
export function duplicate(a, b) {
  const same = (x, y) => x.trim().toLowerCase() === y.trim().toLowerCase();
  return (
    same(a.number, b.number) &&
    same(a.supplier, b.supplier) &&
    a.supplier_country === b.supplier_country
  );
}
export function check(invoice, entries, { duplicates = 0, today } = {}) {
  const i = parseInvoice(invoice);
  const lines = linesOf(i);
  const results = single(i, entries);
  for (const row of results)
    if (lines.length > 1 && ["CK3", "CK5"].includes(row.check))
      row.label = "Line 1 · " + row.label;
  function add(check, label, field, printed, expected, help, verdict) {
    results.push({
      check,
      label,
      field,
      country: i.supplier_country,
      printed,
      expected,
      help,
      source_id: "invoice",
      pack_version: null,
      verdict:
        verdict ||
        (blank(printed) || blank(expected)
          ? "NOT_CHECKED"
          : printed === expected
            ? "AGREES"
            : "DIFFERS"),
    });
  }
  if (i.more) {
    const decimals = new Intl.NumberFormat("en", {
      style: "currency",
      currency: i.currency,
    }).resolvedOptions().maximumFractionDigits;
    lines.forEach((line, index) => {
      if (index > 0) {
        const extra = single(
          {
            ...i,
            ...line,
            code: line.code || "",
            rate: line.rate ?? null,
            more: [],
          },
          entries,
        ).filter((r) => ["CK3", "CK5"].includes(r.check) && r.source_id);
        for (const row of extra)
          results.push({
            ...row,
            label: "Line " + (index + 1) + " · " + row.label,
          });
      }
      if (
        !results.some(
          (r) =>
            r.check === "CK5" &&
            ["DIFFERS", "AGREES"].includes(r.verdict) &&
            (lines.length === 1 ||
              r.label.startsWith("Line " + (index + 1) + " · ")),
        )
      ) {
        const expected = [line.quantity, line.unit_price].every(Number.isFinite)
          ? multiply(line.quantity, line.unit_price, decimals)
          : null;
        add(
          "DOC1",
          "Line " + (index + 1) + " · Line total",
          "line_total",
          line.line_total,
          expected,
          "Quantity × unit price at currency precision. Check line discounts and rounding separately.",
        );
      }
    });
    const subtotal = sum(lines.map((l) => l.line_total));
    add(
      "DOC2",
      "Subtotal",
      "subtotal",
      i.subtotal,
      subtotal,
      "Compare the printed subtotal with the sum of all captured line amounts.",
    );
    const total = sum([
      i.subtotal ?? subtotal,
      i.tax,
      i.shipping ?? 0,
      -(i.discount ?? 0),
    ]);
    add(
      "DOC3",
      "Invoice total",
      "total",
      i.total,
      total,
      "Subtotal plus tax and shipping, less discount. Blank tax is unknown. This comparison assumes tax-exclusive prices and no other adjustments.",
    );
    if (lines.some((l) => Number.isFinite(l.rate))) {
      const expectedTax =
        i.discount || i.shipping
          ? null
          : sum(
              lines.map((l) =>
                [l.rate, l.line_total].every(Number.isFinite)
                  ? multiply(l.rate, l.line_total, decimals, 100n)
                  : null,
              ),
            );
      add(
        "DOC7",
        "Tax calculation",
        "tax",
        i.tax,
        expectedTax,
        "Uses the printed rate and tax-exclusive amount on each line. Does not choose a legal rate. Skipped for missing rates, discounts or shipping.",
      );
    }
    add(
      "DOC4",
      "Due date",
      "due_date",
      i.due_date || null,
      "On or after issue",
      "Review the issue date and agreed payment terms.",
      !i.due_date ? "NOT_CHECKED" : i.due_date < i.date ? "DIFFERS" : "AGREES",
    );
    if (duplicates)
      add(
        "DOC5",
        "Duplicate invoice",
        "duplicate",
        duplicates + " other saved",
        "Unique reference",
        "Another invoice has the same supplier, country and reference. Check before paying or sending.",
        "DIFFERS",
      );
    if (today && i.due_date && i.due_date < today && i.payment === "Open")
      add(
        "DOC6",
        "Payment status",
        "payment",
        "Past due",
        "Follow up",
        "This invoice is marked open and the due date has passed. Confirm receipt with the customer.",
        "DIFFERS",
      );
  }
  return results.map((r, index) => ({ ...r, id: "r-" + (index + 1) }));
}
export async function verifyPack(bytes, digest, country) {
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
  requireValid(hash === digest, "SHA-256 digest");
  const p = validatePack(JSON.parse(new TextDecoder().decode(bytes)));
  requireValid(p.jurisdiction === country, "pack jurisdiction");
  return p;
}
