import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface RenderedSheetImage {
  sheetLabel: string;
  pageNumber: number | null;
  totalPages: number | null;
  imageDataUrl: string;
  mimeType: 'image/png' | 'image/jpeg';
  width: number;
  height: number;
}

const MAX_IMAGE_DIMENSION = 6000;
const MIN_PDF_LONG_SIDE = 4000;
const MAX_PDF_LONG_SIDE = 6000;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error(`Unable to read ${file.name}.`));
      }
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image file could not be decoded.'));
    img.src = src;
  });
}

export async function processImageFile(file: File): Promise<RenderedSheetImage> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadHtmlImage(rawDataUrl);

  const longestSide = Math.max(img.naturalWidth, img.naturalHeight);
  const needsDownscale = longestSide > MAX_IMAGE_DIMENSION;
  const targetMime: 'image/png' | 'image/jpeg' =
    file.type === 'image/png' && file.size < 12_000_000 && !needsDownscale
      ? 'image/png'
      : 'image/jpeg';

  if (!needsDownscale && file.size < 12_000_000 && (file.type === 'image/png' || file.type === 'image/jpeg')) {
    return {
      sheetLabel: file.name,
      pageNumber: null,
      totalPages: null,
      imageDataUrl: rawDataUrl,
      mimeType: file.type === 'image/png' ? 'image/png' : 'image/jpeg',
      width: img.naturalWidth,
      height: img.naturalHeight,
    };
  }

  const scale = needsDownscale ? MAX_IMAGE_DIMENSION / longestSide : 1;
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas for image preparation.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const outputUrl =
    targetMime === 'image/png'
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', 0.9);

  return {
    sheetLabel: file.name,
    pageNumber: null,
    totalPages: null,
    imageDataUrl: outputUrl,
    mimeType: targetMime,
    width,
    height,
  };
}

export async function renderPdfToSheetImages(
  file: File,
  onProgress?: (currentPage: number, totalPages: number) => void,
  pageWord = 'Page'
): Promise<RenderedSheetImage[]> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const totalPages = pdf.numPages;
  const results: RenderedSheetImage[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    onProgress?.(pageNum, totalPages);
    const page = await pdf.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const longestBase = Math.max(baseViewport.width, baseViewport.height);
    const targetLongSide = Math.min(
      MAX_PDF_LONG_SIDE,
      Math.max(MIN_PDF_LONG_SIDE, Math.round(longestBase * 2))
    );
    const desiredScale = targetLongSide / longestBase;
    const viewport = page.getViewport({ scale: desiredScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error(`Could not render page ${pageNum} of ${file.name}.`);
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    const imageDataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const baseName = file.name.replace(/\.pdf$/i, '');

    results.push({
      sheetLabel: totalPages > 1 ? `${baseName} — ${pageWord} ${pageNum}` : baseName,
      pageNumber: pageNum,
      totalPages,
      imageDataUrl,
      mimeType: 'image/jpeg',
      width: canvas.width,
      height: canvas.height,
    });
  }

  return results;
}

/**
 * Crop of the bottom-right corner (where Brazilian title blocks sit), sent as a second image so the
 * model gets more pixels per millimetre on the small title-block text.
 */
export async function makeTitleBlockCrop(dataUrl: string, width: number, height: number): Promise<string | null> {
  try {
    const img = await loadHtmlImage(dataUrl);
    const cw = Math.round(width * 0.42);
    const ch = Math.round(height * 0.42);
    const scale = Math.min(1, 2400 / Math.max(cw, ch));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(cw * scale);
    canvas.height = Math.round(ch * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, width - cw, height - ch, cw, ch, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.92);
  } catch {
    return null;
  }
}
