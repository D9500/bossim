// The one text reader of the page (Tesseract.js, loaded from a CDN the first
// time it is needed: a few MB, then cached by the browser). The map's name
// and the players' names are read by it in turns. Nothing is uploaded: the
// pictures are read on this computer. Browser only.
const OCR_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js";

let ready = null, line = Promise.resolve();
function worker() {
  ready ??= import(OCR_URL)
    .then((mod) => (mod.createWorker ?? mod.default.createWorker)("eng"))
    .catch((err) => { ready = null; throw err; });
  return ready;
}

/** Whether the reader has been asked for already. */
export const ocrStarted = () => ready !== null;

/** Runs `work(worker)` when nobody else is reading. */
export function withReader(work) {
  const turn = line.then(async () => work(await worker()));
  line = turn.catch(() => {});
  return turn;
}

const canvas = () => document.createElement("canvas");
let small = null, big = null;

/**
 * Reads one name: the line of white letters in `tag` ({ x, y, w, h }) of an
 * RGBA picture. Returns { text, sure } (sure: 0..100).
 */
export function readName(img, tag, unit = 1) {
  const pad = 3 * unit, x = Math.max(0, Math.round(tag.x - pad)), y = Math.max(0, Math.round(tag.y - pad));
  const w = Math.min(img.width - x, Math.round(tag.w + 2 * pad)), h = Math.min(img.height - y, Math.round(tag.h + 2 * pad));
  if (w < 4 || h < 4) return Promise.resolve({ text: "", sure: 0 });
  small ??= canvas(); big ??= canvas();
  const cut = new ImageData(w, h);
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) { // dark letters on white, keeping their soft edges
    const p = ((yy + y) * img.width + xx + x) * 4, q = (yy * w + xx) * 4;
    const low = Math.min(img.data[p], img.data[p + 1], img.data[p + 2]);
    cut.data[q] = cut.data[q + 1] = cut.data[q + 2] = 255 - Math.max(0, Math.min(255, (low - 90) * 1.7));
    cut.data[q + 3] = 255;
  }
  Object.assign(small, { width: w, height: h });
  small.getContext("2d").putImageData(cut, 0, 0);
  const zoom = 40 / h; // the height at which small letters read best
  Object.assign(big, { width: Math.round(w * zoom) + 24, height: 40 + 24 });
  const ctx = big.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, big.width, big.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(small, 12, 12, big.width - 24, 40);
  const picture = big.toDataURL("image/png"); // a copy: the next one may be cut while this one waits its turn
  return withReader(async (reader) => {
    await reader.setParameters({ tessedit_pageseg_mode: "7" }); // one line
    const { data } = await reader.recognize(picture);
    return { text: data.text ?? "", sure: data.confidence ?? 0 };
  });
}
