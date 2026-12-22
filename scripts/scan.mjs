// Separate, time-limited process. No user-selected paths or language downloads.
import { createWorker, OEM } from "tesseract.js";
import eng from "@tesseract.js-data/eng";
import sharp from "sharp";
import { resolve } from "node:path";

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const input = Buffer.concat(chunks);
let image = input;
let text = "";
if (input.subarray(0, 5).toString() === "%PDF-") {
  const { createCanvas } = await import("@napi-rs/canvas");
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await getDocument({
    data: new Uint8Array(input),
    isEvalSupported: false,
    useSystemFonts: true,
    verbosity: 0,
    maxImageSize: 16000000,
  }).promise;
  const page = await doc.getPage(1);
  const items = (await page.getTextContent()).items;
  text = items
    .map((i) =>
      typeof i.str === "string" ? i.str + (i.hasEOL ? "\n" : " ") : "",
    )
    .join("");
  if (text.trim().length < 20 || !/[0-9]/.test(text)) {
    const size = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({
      scale: Math.min(3, 2400 / Math.max(size.width, size.height)),
    });
    const canvas = createCanvas(
      Math.ceil(viewport.width),
      Math.ceil(viewport.height),
    );
    await page.render({
      canvas,
      canvasContext: canvas.getContext("2d"),
      viewport,
    }).promise;
    image = canvas.toBuffer("image/png");
    text = "";
  }
  await doc.destroy();
}
if (!text) {
  const source = sharp(image, { limitInputPixels: 32000000 });
  const info = await source.metadata();
  if (!["jpeg", "png"].includes(info.format)) throw Error("Unsupported format");
  const buffer = await source
    .rotate()
    .flatten({ background: "white" })
    .resize({ width: 2000, height: 2500, fit: "inside" })
    .greyscale()
    .normalize()
    .png()
    .toBuffer();
  const worker = await createWorker("eng", OEM.LSTM_ONLY, {
    langPath: resolve(eng.langPath, "../4.0.0_best_int"),
    cacheMethod: "none",
    gzip: true,
  });
  try {
    text = (await worker.recognize(buffer)).data.text;
  } finally {
    await worker.terminate();
  }
}
process.stdout.write(JSON.stringify(text.slice(0, 12000)));
