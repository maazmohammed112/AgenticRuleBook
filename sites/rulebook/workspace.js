import { library } from "./intake/store.js";
import { regions, fromText } from "./intake/parse.js";
import { readDocument } from "./intake/read.js";
import { parseInvoice, duplicate, linesOf } from "./engine/checks.js";
const $ = (s) => document.querySelector(s);
const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
const numeric = [
  "quantity",
  "line_total",
  "unit_price",
  "rate",
  "tax",
  "subtotal",
  "total",
  "discount",
  "shipping",
];
const fields = {
  number: "Invoice number",
  date: "Issue date",
  due_date: "Due date",
  currency: "Currency code",
  payment: "Payment status",
  supplier: "Supplier",
  customer: "Customer",
  supplier_country: "Supplier country",
  customer_country: "Customer country",
  supplier_city: "Supplier city",
  customer_city: "Customer city",
  supplier_tax_id: "Supplier tax ID",
  customer_tax_id: "Customer tax ID",
  service: "Description",
  quantity: "Quantity",
  unit_price: "Unit price",
  line_total: "Line total",
  rate: "Tax rate (%)",
  tax: "Tax amount",
  subtotal: "Subtotal",
  total: "Invoice total",
  discount: "Discount",
  shipping: "Shipping",
  code: "Service code",
  lut: "Export under LUT",
  recipient_liable_13b2: "Recipient liable under §13b(2)",
  export_note: "Export endorsement",
  reverse_charge_note: "Reverse charge notice",
};
const required = [
  "number",
  "date",
  "currency",
  "supplier",
  "customer",
  "supplier_country",
  "customer_country",
  "service",
];
export function createWorkspace({
  page,
  esc,
  display,
  button,
  icon,
  reset,
  notice,
  results,
  busy,
}) {
  let current = null,
    attachment = null,
    draft = null,
    original = "",
    selection = "",
    records = [];
  const modal = $("#modal");
  const download = (blob, name) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  const error = (e) => {
    const el = $("#error");
    const message =
      e?.name === "QuotaExceededError"
        ? "Storage is full. Delete older documents before saving."
        : e.message || "Could not complete this operation.";
    if (el && modal.open) {
      el.textContent = message;
      el.scrollIntoView({ block: "nearest" });
    } else notice(message);
  };
  const field = (k, data, extra = "") => {
    const v = data[k] ?? "";
    const props = ' data-field="' + k + '" ' + extra;
    const label = fields[k] + (required.includes(k) ? " *" : "");
    let input;
    if (
      k.endsWith("_country") ||
      ["payment", "lut", "recipient_liable_13b2"].includes(k)
    ) {
      const options =
        k === "payment"
          ? [
              ["", "Unconfirmed"],
              ["Open", "Open"],
              ["Paid", "Paid"],
            ]
          : k.endsWith("_country")
            ? [["", "Select country"], ...regions]
            : [
                ["false", "No"],
                ["true", "Yes"],
              ];
      input =
        "<select" +
        props +
        ">" +
        options
          .map(
            ([val, name]) =>
              '<option value="' +
              val +
              '" ' +
              (val === String(v) ? "selected" : "") +
              ">" +
              esc(name) +
              "</option>",
          )
          .join("") +
        "</select>";
    } else
      input =
        "<input" +
        props +
        ' type="' +
        (numeric.includes(k)
          ? "number"
          : k === "date" || k === "due_date"
            ? "date"
            : "text") +
        '" ' +
        (numeric.includes(k) ? 'min="0" step="0.0001"' : 'maxlength="200"') +
        ' value="' +
        esc(v) +
        '">';
    return "<label>" + label + input + "</label>";
  };
  const item = (data = {}, n = 0) =>
    '<div class="item"><div class="line"><b>Line item</b>' +
    (n ? button("remove-line", icon("trash-2") + "Remove", "sub") : "") +
    '</div><div class="itemfields">' +
    ["service", "quantity", "unit_price", "line_total", "code", "rate"]
      .map((k) => field(k, data))
      .join("") +
    "</div></div>";
  function editor(data = {}, doc = null, id = "") {
    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data) ||
      (data.more &&
        (!Array.isArray(data.more) ||
          data.more.length > 79 ||
          data.more.some((l) => !l || typeof l !== "object")))
    )
      throw Error("Provide one invoice with at most 80 valid line items.");
    draft = doc;
    selection = id;
    const group = (keys) =>
      '<div class="grid">' +
      keys.map((k) => field(k, data)).join("") +
      "</div>";
    const origin = doc?.image
      ? '<details class="document" open><summary>Original · page one</summary><img src="' +
        doc.image +
        '" alt="Document preview"></details>'
      : "";
    const raw = doc?.text
      ? "<details><summary>Extracted text</summary><pre>" +
        esc(doc.text) +
        "</pre></details>"
      : "";
    const logo = doc?.logo
      ? '<label class="pair logoCheck"><input type="checkbox" id="keepLogo" ' +
        (!id || current?.logo ? "checked" : "") +
        '><img src="' +
        doc.logo +
        '" alt="Possible logo">Use detected logo</label>'
      : "";
    const body =
      '<div class="builder"><div class="hint">' +
      icon("scan-line") +
      "<span>" +
      (doc
        ? "Check every field against the original. Scans, columns and dates can be misread."
        : "Enter the printed amounts so discrepancies can be detected.") +
      " Required fields have an asterisk.</span></div>" +
      logo +
      "<h3>Invoice details</h3>" +
      group(["number", "currency", "date", "due_date", "payment"]) +
      "<h3>Parties</h3>" +
      group([
        "supplier",
        "customer",
        "supplier_country",
        "customer_country",
        "supplier_city",
        "customer_city",
        "supplier_tax_id",
        "customer_tax_id",
      ]) +
      '<h3>Items</h3><div id="items">' +
      linesOf(data).map(item).join("") +
      "</div>" +
      button("add-line", icon("plus") + "Add line") +
      "<h3>Amounts</h3>" +
      group(["subtotal", "tax", "shipping", "discount", "total"]) +
      "<details><summary>Tax declarations and notices</summary>" +
      group([
        "lut",
        "recipient_liable_13b2",
        "export_note",
        "reverse_charge_note",
      ]) +
      "</details>" +
      '<p id="error" class="problem" role="alert"></p><div class="editorbar">' +
      button("close", "Cancel") +
      button("apply", id ? "Save changes" : "Save invoice", "primary") +
      "</div></div>";
    display(
      id ? "Edit invoice" : doc ? "Review extracted invoice" : "New invoice",
      '<div class="editorlayout ' +
        (origin ? "split" : "") +
        '">' +
        (origin || raw ? "<div>" + origin + raw + "</div>" : "") +
        body +
        "</div>",
    );
    original = {
      category: typeof data.category === "string" ? data.category : "",
      code: data.code,
    };
    modal.scrollTop = 0;
  }
  function collect() {
    function values(els) {
      const obj = {};
      for (const el of els) {
        const k = el.dataset.field,
          v = el.value.trim();
        if (
          el.validity.badInput ||
          !el.validity.valid ||
          (required.includes(k) && !v)
        ) {
          el.focus();
          throw Error("Check " + fields[k].toLowerCase() + ".");
        }
        obj[k] = numeric.includes(k)
          ? v === ""
            ? null
            : Number(v)
          : ["lut", "recipient_liable_13b2"].includes(k)
            ? v === "true"
            : v;
      }
      return obj;
    }
    const data = values(
      [...document.querySelectorAll(".builder [data-field]")].filter(
        (el) => !el.closest(".item"),
      ),
    );
    const items = [...document.querySelectorAll(".item")].map((el) =>
      values(el.querySelectorAll("[data-field]")),
    );
    Object.assign(data, items.shift());
    data.more = items;
    data.currency = data.currency.toUpperCase();
    if (!Intl.supportedValuesOf("currency").includes(data.currency))
      throw Error("Enter an ISO currency code such as INR, USD or EUR.");
    if (original.category && data.code === original.code)
      data.category = original.category;
    return parseInvoice(data);
  }
  async function open(id) {
    const record = await library.get(id);
    if (!record) throw Error("Invoice no longer available.");
    current = record;
    attachment = await library.file(id);
    reset(record.data, "");
    localStorage.setItem("activeInvoice", id);
    if (record.review) {
      page.entries = record.review.entries;
      page.rows = record.review.rows;
      notice(
        "Saved review · " +
          new Date(record.review.time).toLocaleString() +
          ". Run again for current results.",
      );
    }
  }
  async function save() {
    const data = collect();
    const all = await library.list();
    const dup = all.some((r) => r.id !== selection && duplicate(r.data, data));
    const id = selection || crypto.randomUUID();
    if (selection && !all.some((r) => r.id === id))
      throw Error("This invoice has been deleted.");
    if (selection && current?.updated !== all.find((r) => r.id === id)?.updated)
      throw Error(
        "The saved invoice changed in another tab. Reopen it before editing.",
      );
    const record = {
      id,
      data,
      logo: $("#keepLogo")?.checked ? draft?.logo : "",
      filename: draft?.file?.name || "",
    };
    await library.save(record, draft);
    await open(id);
    modal.close();
    notice(
      dup
        ? "Possible duplicate. A saved invoice has the same supplier and number."
        : "Invoice saved. Ready for review.",
    );
  }
  async function importFile(file) {
    if (!file || busy()) return;
    const attempt = crypto.randomUUID();
    display(
      "Import invoice",
      '<div class="loader" id="progress" data-id="' +
        attempt +
        '">Reading document…</div><p>No file is sent to an AI provider.</p>',
    );
    const active = () => modal.open && $("#progress")?.dataset.id === attempt;
    try {
      const doc = await readDocument(file, (message) => {
        if (active()) $("#progress").textContent = message;
      });
      if (active()) editor(doc.fields, doc);
    } catch (e) {
      if (active())
        display(
          "Could not read this document",
          "<p>" +
            esc(
              e.name === "PasswordException"
                ? "Use an unlocked PDF."
                : e.message,
            ) +
            "</p>" +
            button("new", "Enter manually", "primary"),
        );
    }
  }
  function listing() {
    const q = $("#find").value.toLowerCase().trim();
    const list = records.filter((r) =>
      [r.data.number, r.data.supplier, r.data.customer, r.data.currency]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
    $("#records").innerHTML =
      list
        .map(
          (r) =>
            '<div class="saved">' +
            button(
              "open-" + r.id,
              '<span class="filemark">' +
                icon("file-text") +
                "</span><span><b>" +
                esc(r.data.number) +
                "</b><small>" +
                esc(r.data.supplier + " → " + r.data.customer) +
                "</small><small>" +
                esc(r.data.date) +
                " · " +
                (r.review
                  ? r.review.rows.filter((x) => x.verdict === "DIFFERS")
                      .length + " differences"
                  : "Awaiting check") +
                "</small></span>",
              "load",
            ) +
            button("delete-" + r.id, icon("trash-2") + "Delete", "sub") +
            "</div>",
        )
        .join("") ||
      "<p>" +
        (q
          ? "No matching invoices."
          : "No saved invoices yet. Add a document or create an invoice to get started.") +
        "</p>";
  }
  async function showList() {
    records = await library.list();
    display(
      "Invoices",
      '<div class="tools">' +
        button("new", icon("plus") + "New invoice") +
        button("upload", icon("upload") + "Import") +
        '</div><input id="find" type="search" aria-label="Search saved invoices" placeholder="Search by number, supplier or customer"><div id="records"></div><p id="error"></p>',
    );
    $("#find").oninput = listing;
    listing();
  }
  $("#file").onchange = (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    importFile(file);
  };
  document.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (!modal.open && !busy()) document.body.classList.add("dragging");
  });
  document.addEventListener("dragleave", (e) => {
    if (!e.relatedTarget) document.body.classList.remove("dragging");
  });
  document.addEventListener("drop", (e) => {
    e.preventDefault();
    document.body.classList.remove("dragging");
    if (!modal.open) importFile(e.dataTransfer.files[0]);
  });
  return {
    record: () => current,
    clear() {
      current = null;
      attachment = null;
      draft = null;
      localStorage.removeItem("activeInvoice");
    },
    async restore() {
      try {
        const id = localStorage.getItem("activeInvoice");
        if (id) await open(id);
      } catch {
        notice("Saved invoices could not be opened in this browser.");
      }
    },
    async context() {
      const all = await library.list();
      return {
        today: today(),
        duplicates: all.filter(
          (r) => r.id !== current?.id && duplicate(page.invoice, r.data),
        ).length,
      };
    },
    async reviewed() {
      if (!current) return;
      const saved = await library.get(current.id);
      if (!saved || saved.updated !== current.updated) {
        notice(
          "This invoice changed in another tab. Reopen it before saving a review.",
        );
        return;
      }
      const review = {
        rows: page.rows,
        entries: page.entries,
        time: Date.now(),
      };
      await library.save({ ...current, review });
      current = await library.get(current.id);
    },
    async handle(id, el) {
      try {
        if (id === "invoices") await showList();
        else if (id === "new") editor({ date: today() });
        else if (id === "upload") $("#file").click();
        else if (id === "edit") editor(page.invoice, attachment, current?.id);
        else if (id === "add-line") {
          if (document.querySelectorAll(".item").length >= 80)
            throw Error("Review up to 80 items per invoice.");
          $("#items").insertAdjacentHTML("beforeend", item({}, 1));
          $("#items .item:last-child input").focus();
        } else if (id === "remove-line") el.closest(".item").remove();
        else if (id === "apply") {
          el.disabled = true;
          try {
            await save();
          } finally {
            el.disabled = false;
          }
        } else if (id === "paste")
          display(
            "Paste invoice",
            '<p>Paste invoice text or Rulebook JSON to populate the form.</p><textarea id="paste" maxlength="200000" aria-label="Invoice text" placeholder="Invoice No: …"></textarea><p id="error" class="problem"></p>' +
              button("parse", "Extract fields", "primary"),
          );
        else if (id === "parse") {
          const text = $("#paste").value;
          const data = fromText(text);
          if (data.more && !Array.isArray(data.more))
            throw Error("Invalid items.");
          editor(data, { text });
        } else if (id.startsWith("open-")) {
          await open(id.slice(5));
          modal.close();
        } else if (id.startsWith("delete-")) {
          const key = id.slice(7),
            r = records.find((r) => r.id === key);
          display(
            "Delete invoice?",
            "<p>Remove " +
              esc(r.data.number) +
              ' and its original document and review permanently?</p><div class="line">' +
              button("invoices", "Keep invoice") +
              button("erase-" + key, "Delete permanently", "danger") +
              "</div>",
          );
        } else if (id.startsWith("erase-")) {
          const key = id.slice(6);
          await library.remove(key);
          if (current?.id === key) {
            this.clear();
            reset(null, "export");
          }
          await showList();
        } else if (id === "json")
          download(
            new Blob([JSON.stringify(page.invoice, null, 2)], {
              type: "application/json",
            }),
            "invoice.json",
          );
        else if (id === "original" && attachment?.file)
          download(attachment.file, attachment.file.name);
        else if (id === "saved-results" && current?.review) {
          page.entries = current.review.entries;
          page.rows = current.review.rows;
          results();
        } else return false;
      } catch (e) {
        error(e);
      }
      return true;
    },
  };
}
