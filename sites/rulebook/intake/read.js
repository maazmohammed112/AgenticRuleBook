import { fromText } from "./parse.js";
const base = new URL("../vendor/", import.meta.url).href;
function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  return ctx;
}
function preview(source, width) {
  const scale = Math.min(width / source.width, 1);
  const ctx = canvas(source.width * scale, source.height * scale);
  ctx.drawImage(source, 0, 0, ctx.canvas.width, ctx.canvas.height);
  return ctx.canvas.toDataURL("image/jpeg", 0.83);
}
// Find compact colored marks in the page header. Avoid treating an entire
// letterhead or a block of black text as a company logo.
function logoCandidate(source) {
  const w = source.width,
    h = Math.floor(Math.min(w * 0.24, source.height * 0.24));
  if (w < 100 || h < 15) return "";
  const pixels = source.getContext("2d").getImageData(0, 0, w, h).data;
  for (const start of [0, 0.68]) {
    let x0 = w,
      y0 = h,
      x1 = 0,
      y1 = 0,
      n = 0;
    for (let y = 0; y < h; y++)
      for (
        let x = Math.floor(w * start);
        x < Math.floor(w * (start + 0.32));
        x++
      ) {
        const i = 4 * (x + y * w),
          r = pixels[i],
          g = pixels[i + 1],
          b = pixels[i + 2];
        if (Math.max(r, g, b) - Math.min(r, g, b) < 65) continue;
        n++;
        x0 = Math.min(x, x0);
        x1 = Math.max(x, x1);
        y0 = Math.min(y, y0);
        y1 = Math.max(y, y1);
      }
    if (
      n < 80 ||
      x1 - x0 > w * 0.29 ||
      y1 - y0 < 14 ||
      n < 0.08 * (x1 - x0) * (y1 - y0)
    )
      continue;
    const ctx = canvas(x1 - x0 + 9, y1 - y0 + 9);
    ctx.drawImage(source, 4 - x0, 4 - y0);
    return preview(ctx.canvas, 210);
  }
  return "";
}
function pdfText(items) {
  const rows = [];
  const parts = items
    .filter((t) => t.str?.trim())
    .sort((a, b) => b.transform[5] - a.transform[5]);
  for (const t of parts) {
    const y = t.transform[5];
    if (
      !rows.length ||
      Math.abs(rows.at(-1).y - y) > Math.max(2, t.height * 0.36)
    )
      rows.push({ y, parts: [] });
    rows.at(-1).parts.push(t);
  }
  return rows
    .map((row) => {
      let end = null;
      return row.parts
        .sort((a, b) => a.transform[4] - b.transform[4])
        .map((t) => {
          const gap = end == null ? 0 : t.transform[4] - end;
          end = t.transform[4] + t.width;
          return (gap > 16 ? "    " : gap > 1 ? " " : "") + t.str;
        })
        .join("");
    })
    .join("\n");
}
async function raster(page) {
  const unscaled = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({
    scale: Math.min(2.6, 2100 / Math.max(unscaled.width, unscaled.height)),
  });
  const ctx = canvas(viewport.width, viewport.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  return ctx.canvas;
}
export async function readDocument(file, progress) {
  if (!file.size || file.size > 25 * 1024 * 1024)
    throw Error("Choose a nonempty document up to 25 MB.");
  const name = file.name.toLowerCase();
  if (/\.(?:txt|json)$/.test(name)) {
    const text = await file.text();
    return { text, fields: fromText(text), file };
  }
  let worker,
    loader,
    pdf,
    logo = "",
    image = "",
    ocr = false;
  const pages = [];
  const scan = async (source) => {
    ocr = true;
    progress("Reading scanned text…");
    if (!worker) {
      const { default: T } = await import("../vendor/tesseract.esm.min.js");
      worker = await T.createWorker("eng", 1, {
        workerPath: base + "worker.min.js",
        workerBlobURL: false,
        corePath: base + "tesseract-core-lstm.wasm.js",
        langPath: base,
        logger: (e) => {
          if (e.status === "recognizing text")
            progress("Reading text · " + Math.round(e.progress * 100) + "%");
        },
      });
    }
    return (await worker.recognize(source)).data.text;
  };
  const capture = (c) => {
    logo = logoCandidate(c);
    image = preview(c, 1050);
  };
  try {
    if (name.endsWith(".pdf")) {
      const lib = await import("../vendor/pdf.min.mjs");
      lib.GlobalWorkerOptions.workerSrc = base + "pdf.worker.min.mjs";
      loader = lib.getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
        isEvalSupported: false,
        enableXfa: false,
        maxImageSize: 20000000,
        standardFontDataUrl: base + "standard_fonts/",
        cMapUrl: base + "cmaps/",
        cMapPacked: true,
        wasmUrl: base + "wasm/",
      });
      pdf = await loader.promise;
      if (pdf.numPages > 20)
        throw Error("Split the document into at most 20 pages.");
      for (let n = 1; n <= pdf.numPages; n++) {
        progress("Reading page " + n + " of " + pdf.numPages);
        const page = await pdf.getPage(n);
        let text = pdfText((await page.getTextContent()).items);
        const needsScan =
          text.replace(/\s/g, "").length < 30 || !/[0-9]/.test(text);
        if (n === 1 || needsScan) {
          const source = await raster(page);
          if (n === 1) capture(source);
          if (needsScan) text = await scan(source);
          source.width = 1;
        }
        pages.push(text);
        page.cleanup();
      }
    } else if (/\.(png|jpe?g|webp)$/.test(name)) {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1.8, 2200 / Math.max(bitmap.width, bitmap.height));
      const ctx = canvas(bitmap.width * scale, bitmap.height * scale);
      ctx.drawImage(bitmap, 0, 0, ctx.canvas.width, ctx.canvas.height);
      bitmap.close();
      capture(ctx.canvas);
      pages.push(await scan(ctx.canvas));
    } else throw Error("Choose a PDF, PNG, JPEG, WebP, text or JSON file.");
    const text = pages.join("\n");
    return {
      text,
      fields: text.trim() ? fromText(text) : {},
      logo,
      image,
      file,
      ocr,
    };
  } finally {
    await worker?.terminate();
    await loader?.destroy();
  }
}
