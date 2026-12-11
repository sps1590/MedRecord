/**
 * Browser-only image helpers: load photos the right way up, scale them, and
 * clean them up for OCR (grayscale, contrast stretch, adaptive threshold).
 */

export function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

export function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("This browser cannot process images (no 2D canvas).");
  return ctx;
}

/** Frees the memory behind a canvas straight away (helps on phones). */
export function releaseCanvas(canvas: HTMLCanvasElement | null | undefined): void {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}

/** Decodes an image file, applying the camera's EXIF rotation. */
export async function loadBitmap(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This image could not be opened. Use a JPEG, PNG or WebP file.");
  }
}

/** Draws an image onto a white canvas, scaled so its long side fits `maxLong` (and reaches `minLong` if small). */
export function drawScaled(
  source: CanvasImageSource & { width: number; height: number },
  maxLong: number,
  minLong = 0,
): HTMLCanvasElement {
  const long = Math.max(source.width, source.height);
  let scale = long > maxLong ? maxLong / long : 1;
  if (long * scale < minLong) scale = Math.min(minLong / long, 2.5);
  const canvas = makeCanvas(source.width * scale, source.height * scale);
  const ctx = context2d(canvas);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = "image/jpeg", quality = 0.8): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not encode the image."))), type, quality);
  });
}

function grayscale(data: Uint8ClampedArray, count: number): Uint8Array {
  const gray = new Uint8Array(count);
  for (let i = 0, p = 0; i < count; i++, p += 4) {
    // Rec. 601 luma; transparent pixels count as white paper.
    const a = data[p + 3] / 255;
    const luma = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    gray[i] = Math.round(luma * a + 255 * (1 - a));
  }
  return gray;
}

/** Stretches the darkest 1% to black and the lightest 1% to white. */
function stretchContrast(gray: Uint8Array): void {
  const hist = new Uint32Array(256);
  for (const v of gray) hist[v]++;
  const cut = gray.length * 0.01;
  let lo = 0;
  for (let acc = 0; lo < 255 && acc + hist[lo] <= cut; lo++) acc += hist[lo];
  let hi = 255;
  for (let acc = 0; hi > 0 && acc + hist[hi] <= cut; hi--) acc += hist[hi];
  if (hi - lo < 32) return; // flat image: leave it alone
  const span = hi - lo;
  for (let i = 0; i < gray.length; i++) {
    const v = ((gray[i] - lo) * 255) / span;
    gray[i] = v < 0 ? 0 : v > 255 ? 255 : v;
  }
}

/**
 * Bradley–Roth adaptive threshold: a pixel is ink when it is clearly darker
 * than the average of its neighbourhood. Copes with shadows and uneven light
 * in phone photos far better than one global threshold.
 */
function adaptiveThreshold(gray: Uint8Array, width: number, height: number): Uint8Array {
  const w1 = width + 1;
  const integral = new Uint32Array(w1 * (height + 1));
  for (let y = 1; y <= height; y++) {
    let rowSum = 0;
    for (let x = 1; x <= width; x++) {
      rowSum += gray[(y - 1) * width + (x - 1)];
      integral[y * w1 + x] = integral[(y - 1) * w1 + x] + rowSum;
    }
  }
  const half = Math.max(7, Math.round(Math.max(width, height) / 32));
  const t = 0.15;
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - half);
    const y1 = Math.min(height - 1, y + half);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - half);
      const x1 = Math.min(width - 1, x + half);
      const count = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[(y1 + 1) * w1 + (x1 + 1)] - integral[y0 * w1 + (x1 + 1)] - integral[(y1 + 1) * w1 + x0] + integral[y0 * w1 + x0];
      out[y * width + x] = gray[y * width + x] * count <= sum * (1 - t) ? 0 : 255;
    }
  }
  return out;
}

/**
 * Removes specks: ink pixels with at most two ink neighbours. Text strokes at OCR size are several
 * pixels thick, so they keep their shape, while dust, paper grain and camera noise disappear.
 */
function despeckle(bin: Uint8Array, width: number, height: number): Uint8Array {
  const out = bin.slice();
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (bin[i] !== 0) continue;
      let ink = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const row = i + dy * width;
        for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && bin[row + dx] === 0) ink++;
      }
      if (ink <= 2) out[i] = 255;
    }
  }
  return out;
}

function writeGray(canvas: HTMLCanvasElement, values: Uint8Array): void {
  const ctx = context2d(canvas);
  const img = ctx.createImageData(canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0, p = 0; i < values.length; i++, p += 4) {
    d[p] = d[p + 1] = d[p + 2] = values[i];
    d[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

export interface PreparedImage {
  /** Contrast-stretched grayscale. */
  gray: HTMLCanvasElement;
  /** Black-and-white version for OCR. */
  binary: HTMLCanvasElement;
}

/** Produces OCR-ready versions of a page image. The input canvas is not changed. */
export function prepareForOcr(source: HTMLCanvasElement): PreparedImage {
  const { width, height } = source;
  const pixels = context2d(source).getImageData(0, 0, width, height).data;
  const gray = grayscale(pixels, width * height);
  stretchContrast(gray);

  const grayCanvas = makeCanvas(width, height);
  writeGray(grayCanvas, gray);
  const binaryCanvas = makeCanvas(width, height);
  writeGray(binaryCanvas, despeckle(adaptiveThreshold(gray, width, height), width, height));
  return { gray: grayCanvas, binary: binaryCanvas };
}
