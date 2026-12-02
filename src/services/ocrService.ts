import type { ExtractionResult, OcrWord } from '../types/ocr';

let activeWorker: any = null;

/**
 * Dynamically resolves Tesseract.js instance with CDN fallback.
 */
async function getTesseractLib(): Promise<any> {
  try {
    const local = await import('tesseract.js');
    if (typeof local.createWorker === 'function') {
      return local;
    }
  } catch (err) {
    console.info('Local tesseract.js import fallback to CDN:', err);
  }

  try {
    const cdnUrl = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/+esm';
    const cdn = await import(/* @vite-ignore */ cdnUrl);
    return cdn.createWorker ? cdn : cdn.default;
  } catch (cdnErr) {
    throw new Error(
      `Unable to initialize Tesseract OCR engine: ${cdnErr instanceof Error ? cdnErr.message : String(cdnErr)}`
    );
  }
}

/**
 * Terminates the currently executing OCR worker if running.
 */
export async function terminateOcrWorker(): Promise<void> {
  if (activeWorker) {
    try {
      await activeWorker.terminate();
    } catch (err) {
      console.warn('Notice while terminating OCR worker:', err);
    } finally {
      activeWorker = null;
    }
  }
}

/**
 * Performs genuine optical character recognition using Tesseract.js.
 * Reports real-time OCR progress: engine loading, model download, text recognition.
 */
export async function performOcr(
  imageSource: HTMLCanvasElement | Blob | string,
  onProgress?: (status: string, percent: number) => void
): Promise<ExtractionResult> {
  // Cancel previous worker if still running
  await terminateOcrWorker();

  const Tesseract = await getTesseractLib();

  const worker = await Tesseract.createWorker('eng', 1, {
    logger: (m: { status: string; progress: number }) => {
      if (onProgress && m && typeof m.progress === 'number') {
        const percent = Math.round(m.progress * 100);
        let humanLabel = m.status;
        if (m.status === 'loading tesseract core') humanLabel = 'Loading OCR WebAssembly core...';
        else if (m.status === 'initializing tesseract') humanLabel = 'Initializing OCR engine...';
        else if (m.status === 'loading language traineddata') humanLabel = 'Loading English medical dictionary...';
        else if (m.status === 'initializing api') humanLabel = 'Configuring recognition pipeline...';
        else if (m.status === 'recognizing text') humanLabel = `Scanning & recognizing characters (${percent}%)...`;

        onProgress(humanLabel, percent);
      }
    },
  });

  activeWorker = worker;

  try {
    // Configure whitelist / PSM for medical laboratory tabular reports
    // PSM 6 = Assume a single uniform block of text / table
    await worker.setParameters({
      tessedit_pageseg_mode: '6' as any,
      preserve_interword_spaces: '1',
    });

    const ret = await worker.recognize(imageSource);
    const data = ret.data;

    const rawText: string = data.text || '';
    const avgConfidence: number = Math.round(data.confidence || 0);

    const lines: string[] = (data.lines || [])
      .map((l: any) => l.text.trim())
      .filter((t: string) => t.length > 0);

    // If lines array was empty, split by newline
    const finalLines = lines.length > 0 ? lines : rawText.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);

    const words: OcrWord[] = (data.words || []).map((w: any, idx: number) => ({
      text: w.text || '',
      confidence: Math.round(w.confidence || 0),
      bbox: w.bbox
        ? {
            x0: w.bbox.x0,
            y0: w.bbox.y0,
            x1: w.bbox.x1,
            y1: w.bbox.y1,
          }
        : undefined,
      line: w.line_number || idx,
    }));

    return {
      text: rawText,
      averageConfidence: avgConfidence,
      lines: finalLines,
      words,
      engine: 'tesseract_ocr',
      pagesCount: 1,
    };
  } finally {
    await terminateOcrWorker();
  }
}
