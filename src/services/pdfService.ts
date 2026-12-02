import type { PdfTextItem } from '../types/ocr';

let pdfjsLibInstance: any = null;

/**
 * Dynamically loads PDF.js with fallback to verified CDN ESM build.
 */
export async function getPdfJsLib(): Promise<any> {
  if (pdfjsLibInstance) return pdfjsLibInstance;

  try {
    // Attempt local package import
    const localLib = await import('pdfjs-dist');
    if (typeof localLib.getDocument === 'function') {
      pdfjsLibInstance = localLib;
      if (pdfjsLibInstance.GlobalWorkerOptions) {
        pdfjsLibInstance.GlobalWorkerOptions.workerSrc =
          'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
      }
      return pdfjsLibInstance;
    }
  } catch (err) {
    console.info('Local pdfjs-dist import fallback to CDN:', err);
  }

  // CDN ESM Fallback
  try {
    const cdnUrl = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/+esm';
    const cdnLib = await import(/* @vite-ignore */ cdnUrl);
    pdfjsLibInstance = cdnLib.getDocument ? cdnLib : cdnLib.default;
    if (pdfjsLibInstance && pdfjsLibInstance.GlobalWorkerOptions) {
      pdfjsLibInstance.GlobalWorkerOptions.workerSrc =
        'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
    }
    return pdfjsLibInstance;
  } catch (cdnErr) {
    throw new Error(
      `Unable to initialize PDF.js engine: ${cdnErr instanceof Error ? cdnErr.message : String(cdnErr)}`
    );
  }
}

export interface LoadedPdfDoc {
  rawDoc: any;
  numPages: number;
  fingerprint: string;
}

/**
 * Loads a PDF from a File, Blob, or ArrayBuffer.
 */
export async function loadPdfDocument(source: File | Blob | ArrayBuffer): Promise<LoadedPdfDoc> {
  const pdfjs = await getPdfJsLib();

  let data: ArrayBuffer;
  if (source instanceof ArrayBuffer) {
    data = source;
  } else if (source instanceof Blob) {
    data = await source.arrayBuffer();
  } else {
    throw new Error('Unsupported source format for PDF loading.');
  }

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(data),
    useSystemFonts: true,
    cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/',
    cMapPacked: true,
  });

  const rawDoc = await loadingTask.promise;
  return {
    rawDoc,
    numPages: rawDoc.numPages || 1,
    fingerprint: rawDoc.fingerprint || `pdf-${Date.now()}`,
  };
}

const activeRenderTasks = new WeakMap<HTMLCanvasElement, any>();

/**
 * Returns the unscaled (scale=1.0) dimensions of a PDF page for Fit-to-Width / Fit-to-Page calculations.
 */
export async function getPdfPageDimensions(
  doc: LoadedPdfDoc,
  pageNumber: number
): Promise<{ width: number; height: number }> {
  const page = await doc.rawDoc.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 1.0 });
  return { width: viewport.width, height: viewport.height };
}

/**
 * Renders a specified page of a PDF document to an HTML5 Canvas with HiDPI support
 * and automatic cancellation of overlapping render tasks on the same canvas.
 */
export async function renderPdfPageToCanvas(
  doc: LoadedPdfDoc,
  pageNumber: number,
  scale = 1.5,
  targetCanvas?: HTMLCanvasElement
): Promise<HTMLCanvasElement> {
  const page = await doc.rawDoc.getPage(pageNumber);
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const cssViewport = page.getViewport({ scale });
  const renderViewport = page.getViewport({ scale: scale * dpr });

  const canvas = targetCanvas || document.createElement('canvas');

  // Cancel any in-progress render on this canvas to prevent PDF.js canvas conflicts
  const previousTask = activeRenderTasks.get(canvas);
  if (previousTask && typeof previousTask.cancel === 'function') {
    try {
      previousTask.cancel();
    } catch {
      // Ignore cancellation errors
    }
  }

  canvas.width = Math.max(1, Math.floor(renderViewport.width));
  canvas.height = Math.max(1, Math.floor(renderViewport.height));
  canvas.style.width = `${Math.round(cssViewport.width)}px`;
  canvas.style.height = `${Math.round(cssViewport.height)}px`;

  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    throw new Error('Canvas 2D context unavailable for PDF rendering.');
  }

  // Clear background
  context.fillStyle = '#FFFFFF';
  context.fillRect(0, 0, canvas.width, canvas.height);

  const renderContext = {
    canvasContext: context,
    viewport: renderViewport,
  };

  const renderTask = page.render(renderContext);
  activeRenderTasks.set(canvas, renderTask);
  try {
    await renderTask.promise;
  } catch (err: any) {
    if (err?.name === 'RenderingCancelledException') {
      return canvas;
    }
    throw err;
  } finally {
    if (activeRenderTasks.get(canvas) === renderTask) {
      activeRenderTasks.delete(canvas);
    }
  }
  return canvas;
}

/**
 * Extracts raw digital embedded text items from a PDF page with spatial coordinates.
 */
export async function extractPdfPageText(
  doc: LoadedPdfDoc,
  pageNumber: number
): Promise<{ text: string; items: PdfTextItem[]; lines: string[] }> {
  const page = await doc.rawDoc.getPage(pageNumber);
  const textContent = await page.getTextContent();
  const viewport = page.getViewport({ scale: 1.0 });

  const items: PdfTextItem[] = [];
  const lineMap = new Map<number, { text: string; x: number }[]>();

  for (const item of textContent.items) {
    if (!item.str || typeof item.str !== 'string') continue;
    const trimmed = item.str;
    if (!trimmed && trimmed !== ' ') continue;

    const tx = item.transform; // [scaleX, skewY, skewX, scaleY, transX, transY]
    const x = Math.round(tx[4]);
    const y = Math.round(viewport.height - tx[5]); // Invert Y coordinate

    items.push({
      str: trimmed,
      page: pageNumber,
      x,
      y,
      width: Math.round(item.width || 0),
      height: Math.round(item.height || 0),
    });

    // Group items into lines by Y position (within a 4px tolerance)
    const roundedY = Math.round(y / 4) * 4;
    if (!lineMap.has(roundedY)) {
      lineMap.set(roundedY, []);
    }
    lineMap.get(roundedY)!.push({ text: trimmed, x });
  }

  // Sort lines top-to-bottom
  const sortedY = Array.from(lineMap.keys()).sort((a, b) => a - b);
  const lines: string[] = [];

  for (const y of sortedY) {
    // Sort words left-to-right within line
    const words = lineMap.get(y)!.sort((a, b) => a.x - b.x);
    const lineText = words.map((w) => w.text).join(' ').trim();
    if (lineText.length > 0) {
      lines.push(lineText);
    }
  }

  const text = lines.join('\n');
  return { text, items, lines };
}

/**
 * Checks whether the PDF contains genuine embedded digital text,
 * or if it is a scanned document requiring OCR recognition.
 */
export async function checkEmbeddedTextAvailability(
  doc: LoadedPdfDoc
): Promise<{ hasEmbeddedText: boolean; totalExtractedChars: number; sampleText: string }> {
  let totalChars = 0;
  const sampleLines: string[] = [];

  const pagesToCheck = Math.min(doc.numPages, 3);
  for (let p = 1; p <= pagesToCheck; p++) {
    const { text } = await extractPdfPageText(doc, p);
    const cleanChars = text.replace(/\s+/g, '');
    totalChars += cleanChars.length;
    if (sampleLines.length < 5 && text.trim().length > 0) {
      sampleLines.push(text.slice(0, 200));
    }
  }

  // Scanned documents typically have < 40 total characters of embedded text
  const hasEmbeddedText = totalChars >= 50;

  return {
    hasEmbeddedText,
    totalExtractedChars: totalChars,
    sampleText: sampleLines.join('\n'),
  };
}

/**
 * Extracts embedded digital text across all pages in a PDF.
 */
export async function extractAllPdfPagesText(
  doc: LoadedPdfDoc
): Promise<{ text: string; allLines: string[]; items: PdfTextItem[] }> {
  const allLines: string[] = [];
  const allItems: PdfTextItem[] = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const { lines, items } = await extractPdfPageText(doc, p);
    if (lines.length > 0) {
      allLines.push(`--- Page ${p} ---`);
      allLines.push(...lines);
      allItems.push(...items);
    }
  }

  return {
    text: allLines.join('\n'),
    allLines,
    items: allItems,
  };
}
