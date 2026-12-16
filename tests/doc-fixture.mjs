import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { mkdirSync, writeFileSync } from "node:fs";
const pdf = await PDFDocument.create();
const page = pdf.addPage([612, 792]);
const font = await pdf.embedFont(StandardFonts.Helvetica);
const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
page.drawRectangle({
  x: 48,
  y: 701,
  width: 49,
  height: 49,
  color: rgb(0.18, 0.48, 0.84),
});
page.drawText("N", {
  x: 60,
  y: 714,
  size: 31,
  font: bold,
  color: rgb(1, 1, 1),
});
const lines = [
  "Invoice No: RB-7042",
  "Invoice Date: 2026-12-12",
  "Due Date: 2027-01-12",
  "From: North Studio",
  "Delhi, India",
  "Bill to: Alpine GmbH",
  "Berlin, Germany",
  "Customer VAT ID: DE123456789",
  "Description               Qty      Unit Price       Amount",
  "Consulting                     4        200.00          800.00",
  "Design                           2        100.00          200.00",
  "Subtotal: USD 1,000.00",
  "Tax: USD 0.00",
  "Total: USD 1,000.00",
];
lines.forEach((line, i) =>
  page.drawText(line, {
    x: 48,
    y: 660 - i * 37,
    size: 16,
    font: i === 0 || i === 13 ? bold : font,
  }),
);
mkdirSync(".test-output", { recursive: true });
writeFileSync(".test-output/invoice.pdf", await pdf.save());
