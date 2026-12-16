const countries = new Intl.DisplayNames(["en"], { type: "region" });
const codes = [
  "DE",
  "IN",
  "US",
  "GB",
  "AU",
  "CA",
  "FR",
  "ES",
  "IT",
  "CH",
  "NL",
  "IE",
  "JP",
  "CN",
  "SG",
  "AE",
  "BR",
  "PL",
  "MX",
  "TR",
  "PK",
  "ZA",
  "NZ",
  "PT",
  "SE",
  "AT",
  "BE",
  "DK",
  "TH",
  "MY",
  "ID",
  "PH",
  "BD",
  "SA",
  "QA",
  "OM",
  "KW",
  "EG",
  "LK",
  "VN",
  "IL",
  "NO",
  "GR",
  "FI",
  "NG",
  "KR",
  "AR",
  "KE",
  "RO",
  "HU",
  "LU",
  "TW",
  "HK",
  "UA",
  "CZ",
  "BH",
  "NP",
  "BG",
  "HR",
  "SK",
  "EE",
  "LT",
  "CY",
  "MT",
  "LV",
  "MA",
  "CL",
  "CO",
  "PE",
  "UG",
  "IS",
  "RS",
  "TN",
  "GH",
  "TZ",
  "ET",
  "KH",
  "CR",
  "JO",
  "JM",
  "IR",
  "IQ",
  "AL",
  "AZ",
  "MD",
  "BA",
  "GE",
  "DZ",
  "AD",
  "AF",
  "AO",
  "AG",
  "AM",
  "BS",
  "BB",
  "BY",
  "BZ",
  "BJ",
  "BT",
  "BO",
  "BW",
  "BN",
  "BF",
  "BI",
  "CV",
  "CM",
  "CF",
  "TD",
  "KM",
  "CG",
  "CD",
  "CU",
  "DJ",
  "DM",
  "DO",
  "EC",
  "SV",
  "GQ",
  "ER",
  "SZ",
  "FJ",
  "GA",
  "GM",
  "GD",
  "GT",
  "GN",
  "GW",
  "GY",
  "HT",
  "HN",
  "CI",
  "KZ",
  "KI",
  "KG",
  "LA",
  "LB",
  "LS",
  "LR",
  "LY",
  "LI",
  "MG",
  "MW",
  "MV",
  "ML",
  "MH",
  "MR",
  "MU",
  "FM",
  "MC",
  "MN",
  "ME",
  "MZ",
  "MM",
  "NA",
  "NR",
  "NI",
  "NE",
  "KP",
  "MK",
  "PW",
  "PS",
  "PA",
  "PG",
  "PY",
  "RW",
  "KN",
  "LC",
  "VC",
  "WS",
  "SM",
  "ST",
  "SN",
  "SC",
  "SL",
  "SB",
  "SO",
  "SS",
  "SD",
  "SR",
  "SY",
  "TJ",
  "TL",
  "TG",
  "TO",
  "TT",
  "TM",
  "TV",
  "UY",
  "UZ",
  "VU",
  "VA",
  "VE",
  "YE",
  "ZM",
  "ZW",
];
export const regions = [...new Set(codes)]
  .map((code) => [code, countries.of(code)])
  .sort((a, b) => a[1].localeCompare(b[1]));
const aliases = {
  USA: "US",
  "U.S.A.": "US",
  UK: "GB",
  "United States of America": "US",
  UAE: "AE",
  Deutschland: "DE",
  England: "GB",
  Bharat: "IN",
  España: "ES",
};
function country(s) {
  if (!s) return "";
  const parts = s
    .split(/[,|\n]/)
    .map((t) => t.trim().replace(/^(?:country|address)\s*:?\s*/i, ""))
    .reverse();
  for (const value of parts) {
    if (Object.hasOwn(aliases, value)) return aliases[value];
    if (codes.includes(value)) return value;
    const match = regions.find(
      ([, name]) =>
        value.toLowerCase() === name.toLowerCase() ||
        value.toLowerCase().endsWith(" " + name.toLowerCase()),
    );
    if (match) return match[0];
  }
  return "";
}
export function amount(value) {
  if (value == null || value === "") return null;
  let s = String(value).replace(/[^\d.,-]/g, "");
  if (!s || s.startsWith("-")) return null;
  const decimal = Math.max(s.lastIndexOf(","), s.lastIndexOf("."));
  if (decimal >= 0) {
    const tail = s.length - decimal - 1;
    const fraction =
      tail === 1 ||
      tail === 2 ||
      tail === 4 ||
      (tail === 3 && s[decimal] === "." && !s.includes(","));
    s = fraction
      ? s.slice(0, decimal).replace(/[.,]/g, "") + "." + s.slice(decimal + 1)
      : s.replace(/[.,]/g, "");
  }
  return Number.isFinite(Number(s)) ? Number(s) : null;
}
function parseDate(v) {
  if (!v) return "";
  const iso = v.match(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  const numeric = v.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\b/);
  const named = v.match(
    /\b(?:(\d{1,2})[ -])?([a-z]{3,9})[ ,-]+(?:(\d{1,2})[, -]+)?(\d{4})\b/i,
  );
  let d, m, y;
  if (iso) [, y, m, d] = iso;
  else if (numeric) {
    [, d, m, y] = numeric;
    if (+m > 12) [m, d] = [d, m];
    else if (+d <= 12 && +m !== +d) return "";
  } else if (named) {
    y = named[4];
    d = named[1] || named[3];
    m =
      "jan feb mar apr may jun jul aug sep oct nov dec"
        .split(" ")
        .indexOf(named[2].slice(0, 3).toLowerCase()) + 1;
  }
  if (!d || !m || !y) return "";
  const value = [
    y,
    String(m).padStart(2, "0"),
    String(d).padStart(2, "0"),
  ].join("-");
  return Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value)
    ? value
    : "";
}
const numeric =
  /(?:[$€£₹¥]|\b(?:USD|INR|EUR|GBP|AED|CAD|AUD))?\s*-?\d[\d,.]*/gi;
export function fromText(raw) {
  if (typeof raw !== "string" || !raw.trim() || raw.length > 200000)
    throw Error("Provide up to 200,000 characters of invoice text.");
  if (raw.trim().startsWith("{")) {
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object")
      throw Error("Expected an invoice object.");
    return data;
  }
  const lines = raw
    .replace(/\r/g, "")
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
  // Keep the two address columns apart when a PDF places them on the same row.
  const pair = lines.findIndex((l) =>
    /^(?:from|supplier|vendor|seller)\b.*(?:bill(?:ed)? to|customer|buyer)/i.test(
      l,
    ),
  );
  if (pair >= 0) {
    const right = [];
    for (let n = pair; n < Math.min(pair + 7, lines.length); n++) {
      if (
        /description|invoice date|qty|quantity|^item|^service|subtotal/i.test(
          lines[n],
        )
      )
        break;
      const parts = lines[n].split(/\s{3,}|\t+|\s*\|\s*/);
      if (parts.length < 2) break;
      lines[n] = parts[0];
      right.push(parts.slice(1).join(" "));
    }
    if (right.length) lines.splice(pair + right.length, 0, ...right);
  }
  const text = lines.join("\n");
  const get = (re) => text.match(re)?.[1]?.trim() || "";
  const party = (re) => {
    const at = lines.findIndex((l) => re.test(l));
    if (at < 0) return { name: "", location: "" };
    const block = [lines[at].replace(re, "").trim()];
    for (const l of lines.slice(at + 1, at + 6)) {
      if (
        /^(?:bill|ship|supplier|from|to\b|vendor|buyer|customer|description|item|invoice|due|payment|qty|tax|vat|gst|email|service|subtotal|date)/i.test(
          l,
        )
      )
        break;
      block.push(l);
    }
    const location = block.join("\n");
    const city =
      block
        .find((l) => l.includes(",") && country(l))
        ?.split(",")
        .at(-2)
        ?.trim() || "";
    return {
      name: (block.find(Boolean) || "").split(/,|\s{3,}/)[0].trim(),
      location,
      city,
    };
  };
  const a = party(
      /^(?:supplier|from|issued by|seller|vendor)\b[ \t]*:?[ \t]*/i,
    ),
    b = party(/^(?:bill(?:ed)? to|buyer|customer|client|to)\b[ \t]*:?[ \t]*/i);
  const value = (re) => {
    const line = lines.find((l) => re.test(l));
    const numbers = line?.match(numeric);
    return numbers ? amount(numbers.at(-1)) : null;
  };
  const code = get(
    /\b(USD|INR|EUR|GBP|CAD|AUD|AED|JPY|CHF|NZD|SGD|ZAR|CNY|BRL|SEK|HKD|MXN|SAR|PKR|BDT)\b/i,
  ).toUpperCase();
  const header = lines.findIndex(
    (l) =>
      /\b(?:qty|quantity|units?|hours?)\b/i.test(l) &&
      /\b(?:total|amount|rate|price)\b/i.test(l),
  );
  const items = [];
  for (const line of lines.slice(header < 0 ? 0 : header + 1)) {
    if (
      /^(?:sub\s*total|grand total|tax|total|discount|paid|balance|notes|terms|vat|[ics]?gst)\b/i.test(
        line,
      )
    ) {
      if (items.length) break;
      continue;
    }
    if (
      /(?:invoice|date|account|[0-9]{4}-[0-9]{2}-[0-9]{2})/i.test(line) ||
      line.length > 600
    )
      continue;
    const vals = [...line.matchAll(numeric)];
    if (
      vals.length < 3 ||
      line.slice(vals.at(-1).index + vals.at(-1)[0].length).trim().length > 4
    )
      continue;
    const values = vals.slice(-3);
    const service = line
      .slice(0, values[0].index)
      .replace(/[|:\s]+$/, "")
      .trim();
    if (!/[a-z]/i.test(service) || service.length > 200) continue;
    const [quantity, unit_price, line_total] = values.map((v) => amount(v[0]));
    items.push({ service, quantity, unit_price, line_total });
  }
  const subtotal = value(/^sub[ -]?total|^taxable (?:value|amount)/i);
  const tax = value(
    /^(?:tax(?: amount)?|vat|[ics]?gst|sales tax)(?!\s*(?:id|no|number|registration))\b(?!.*%\s*$)/i,
  );
  const total = value(
    /^(?:grand total|invoice total|total(?: amount)?(?: due)?|amount due|balance due)\b(?!\s*(?:tax|vat|gst|paid))/i,
  );
  const number = get(
    /^(?:tax\s+)?invoice(?:[ \t]*(?:no\.?|number|id|#|ref))?[ \t]*[:#-]?[ \t]*((?=[a-z0-9./_-]*\d)[a-z0-9./_-]+)/im,
  );
  const first = items.shift() || {
    service: get(/^(?:description|service|item)[ \t]*:[ \t]*(.+)$/im),
    quantity: value(/^(?:qty|quantity)\b/i),
    unit_price: value(/^(?:unit price|price|unit rate)\b/i),
    line_total: value(/^line (?:total|amount)/i) ?? subtotal,
  };
  return {
    number,
    date: parseDate(
      get(
        /^(?:invoice date|date(?: of issue)?|issued(?: on)?|issue date)[ \t]*:?[ \t]*(.+)$/im,
      ),
    ),
    due_date: parseDate(
      get(/^(?:due date|payment due|due)[ \t]*:?[ \t]*(.+)$/im),
    ),
    supplier:
      a.name || (!/invoice|date|number/i.test(lines[0]) ? lines[0] : ""),
    customer: b.name,
    supplier_city: a.city || "",
    customer_city: b.city || "",
    supplier_country: country(
      get(/^supplier country\s*:\s*(.+)$/im) || a.location,
    ),
    customer_country: country(
      get(/^customer country\s*:\s*(.+)$/im) || b.location,
    ),
    supplier_tax_id: get(
      /^(?:supplier |seller )?(?:gstin|vat id|tax id)\s*[:#]?\s*([A-Z0-9-]{5,})/im,
    ),
    customer_tax_id: get(
      /^(?:(?:customer|buyer|recipient) (?:vat(?: id)?|gstin|tax id)|VAT ID)\s*[:#]?\s*([A-Z0-9-]{5,})/im,
    ),
    currency:
      code ||
      (text.includes("₹")
        ? "INR"
        : text.includes("€")
          ? "EUR"
          : text.includes("£")
            ? "GBP"
            : ""),
    ...first,
    more: items,
    subtotal,
    tax,
    total,
    discount: value(/^discount\b/i),
    shipping: value(/^(?:shipping|freight)\b/i),
    code: get(/\b(?:sac|hsn|service code)\s*:?\s*(\d+)/i),
    rate: amount(get(/(?:tax|[ics]?gst|vat)[^%\n\d]*(\d+(?:[.,]\d+)?)\s*%/i)),
    lut: /\b(?:LUT|letter of undertaking)\b/i.test(text),
    export_note: get(/^(.*supply meant for export.*)$/im),
    reverse_charge_note: get(
      /^(.*(?:reverse charge|Steuerschuldnerschaft des Leistungsempfängers).*)$/im,
    ),
  };
}
