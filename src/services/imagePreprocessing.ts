import type { ImagePreprocessingOptions, PreprocessedImageResult } from '../types/ocr';

/**
 * Loads a File, Blob, or Data URL into an HTMLImageElement asynchronously.
 */
export function loadImageElement(source: File | Blob | string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    let objectUrl: string | null = null;
    if (typeof source === 'string') {
      img.src = source;
    } else {
      objectUrl = URL.createObjectURL(source);
      img.src = objectUrl;
    }

    img.onload = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      resolve(img);
    };

    img.onerror = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image element for document processing.'));
    };
  });
}

/**
 * Calculates optimal scale and target dimensions for OCR image processing.
 * Medical reports with small font sizes benefit from high DPI (minimum 1400px width/height).
 */
function calculateTargetDimensions(
  origWidth: number,
  origHeight: number,
  targetDpi = 300
): { width: number; height: number; scale: number } {
  const maxDimension = 2400;
  const minDimension = 1400;

  let scale = 1.0;
  const maxOrig = Math.max(origWidth, origHeight);

  if (maxOrig < minDimension) {
    scale = minDimension / maxOrig;
  } else if (maxOrig > maxDimension) {
    scale = maxDimension / maxOrig;
  }

  // Adjust for target DPI if small
  if (origWidth < 1000 && targetDpi >= 300) {
    scale = Math.max(scale, 2.0);
  }

  const width = Math.round(origWidth * scale);
  const height = Math.round(origHeight * scale);

  return { width, height, scale };
}

/**
 * Computes Otsu's optimal binarization threshold based on grayscale histogram.
 */
function computeOtsuThreshold(grayData: Uint8Array): number {
  const histogram = new Array<number>(256).fill(0);
  const total = grayData.length;

  for (let i = 0; i < total; i++) {
    histogram[grayData[i]]++;
  }

  let sum = 0;
  for (let t = 0; t < 256; t++) {
    sum += t * histogram[t];
  }

  let sumB = 0;
  let weightB = 0;
  let weightF = 0;
  let maxVariance = 0;
  let optimalThreshold = 128;

  for (let t = 0; t < 256; t++) {
    weightB += histogram[t];
    if (weightB === 0) continue;

    weightF = total - weightB;
    if (weightF === 0) break;

    sumB += t * histogram[t];
    const meanB = sumB / weightB;
    const meanF = (sum - sumB) / weightF;

    // Between-class variance
    const variance = weightB * weightF * Math.pow(meanB - meanF, 2);
    if (variance > maxVariance) {
      maxVariance = variance;
      optimalThreshold = t;
    }
  }

  // Protect against overly aggressive thresholding
  return Math.min(Math.max(optimalThreshold, 85), 200);
}

/**
 * Applies a 3x3 median filter to eliminate pepper noise and scan dust
 * while maintaining sharp letter boundaries for OCR.
 */
function applyMedianFilter(
  gray: Uint8Array,
  width: number,
  height: number
): Uint8Array {
  const output = new Uint8Array(gray.length);
  const neighborhood = new Uint8Array(9);

  for (let y = 1; y < height - 1; y++) {
    const rowOffset = y * width;
    for (let x = 1; x < width - 1; x++) {
      let k = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const neighborOffset = (y + dy) * width;
        for (let dx = -1; dx <= 1; dx++) {
          neighborhood[k++] = gray[neighborOffset + (x + dx)];
        }
      }

      // Insertion sort on 9 elements
      for (let i = 1; i < 9; i++) {
        const val = neighborhood[i];
        let j = i - 1;
        while (j >= 0 && neighborhood[j] > val) {
          neighborhood[j + 1] = neighborhood[j];
          j--;
        }
        neighborhood[j + 1] = val;
      }

      output[rowOffset + x] = neighborhood[4]; // Median element
    }
  }

  // Copy borders
  for (let x = 0; x < width; x++) {
    output[x] = gray[x];
    output[(height - 1) * width + x] = gray[(height - 1) * width + x];
  }
  for (let y = 0; y < height; y++) {
    output[y * width] = gray[y * width];
    output[y * width + (width - 1)] = gray[y * width + (width - 1)];
  }

  return output;
}

/**
 * Genuine client-side medical document image preprocessor.
 * Applies:
 *  1. Orientation correction (0, 90, 180, 270 degrees)
 *  2. Scaling / resizing to target clinical DPI
 *  3. Luminance Grayscale conversion
 *  4. Contrast enhancement (stretching histogram)
 *  5. 3x3 Median noise reduction
 *  6. Adaptive Otsu binarization
 */
export async function preprocessMedicalImage(
  imageSource: HTMLImageElement | HTMLCanvasElement,
  options: ImagePreprocessingOptions = {}
): Promise<PreprocessedImageResult> {
  const {
    contrast = 35,
    grayscale = true,
    noiseReduction = true,
    binarize = true,
    targetDpi = 300,
    rotation = 0,
  } = options;

  const rawWidth = imageSource.width;
  const rawHeight = imageSource.height;

  // Determine rotated canvas dimensions
  const isRotated90or270 = rotation === 90 || rotation === 270;
  const orientWidth = isRotated90or270 ? rawHeight : rawWidth;
  const orientHeight = isRotated90or270 ? rawWidth : rawHeight;

  // 1. Resizing
  const { width, height } = calculateTargetDimensions(
    orientWidth,
    orientHeight,
    targetDpi
  );

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable for image preprocessing.');
  }

  // 2. Orientation transformation
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  ctx.translate(width / 2, height / 2);
  if (rotation !== 0) {
    ctx.rotate((rotation * Math.PI) / 180);
  }
  const drawWidth = isRotated90or270 ? height : width;
  const drawHeight = isRotated90or270 ? width : height;
  ctx.drawImage(imageSource, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
  ctx.restore();

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const pixelCount = width * height;

  // 3. Grayscale conversion
  const gray = new Uint8Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    // Standard NTSC/Rec. 601 luminance coefficients
    gray[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }

  // 4. Contrast enhancement
  if (contrast !== 0) {
    const factor = (259 * (contrast + 255)) / (255 * (259 - contrast));
    for (let i = 0; i < pixelCount; i++) {
      const val = factor * (gray[i] - 128) + 128;
      gray[i] = Math.min(255, Math.max(0, Math.round(val)));
    }
  }

  // 5. Noise reduction
  let processedGray: Uint8Array = gray;
  if (noiseReduction && width > 100 && height > 100) {
    processedGray = applyMedianFilter(gray, width, height);
  }

  // 6. Adaptive binarization (Otsu threshold)
  if (binarize) {
    const threshold = computeOtsuThreshold(processedGray);
    for (let i = 0; i < pixelCount; i++) {
      const binarizedVal = processedGray[i] < threshold ? 0 : 255;
      data[i * 4] = binarizedVal;
      data[i * 4 + 1] = binarizedVal;
      data[i * 4 + 2] = binarizedVal;
      data[i * 4 + 3] = 255;
    }
  } else if (grayscale) {
    for (let i = 0; i < pixelCount; i++) {
      const val = processedGray[i];
      data[i * 4] = val;
      data[i * 4 + 1] = val;
      data[i * 4 + 2] = val;
      data[i * 4 + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to convert preprocessed canvas to blob.'));
    }, 'image/png');
  });

  return {
    canvas,
    dataUrl,
    blob,
    width,
    height,
    orientationApplied: rotation,
  };
}
