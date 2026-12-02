import type { AnatomicalSystemId, ParameterStatus } from './medical';

export type SupportedFileFormat = 'pdf' | 'png' | 'jpg' | 'jpeg';

export type SupportedMimeType =
  | 'application/pdf'
  | 'image/png'
  | 'image/jpeg'
  | 'image/jpg';

export type ProcessingStageId =
  | 'idle'
  | 'validating'
  | 'detecting_text'
  | 'preprocessing'
  | 'ocr'
  | 'extracting'
  | 'review'
  | 'error';

export interface StageProgress {
  stage: ProcessingStageId;
  label: string;
  detail?: string;
  percent?: number;
  currentStep: number;
  totalSteps: number;
}

export interface ImagePreprocessingOptions {
  contrast?: number; // -100 to 100, default 30
  grayscale?: boolean;
  noiseReduction?: boolean;
  binarize?: boolean;
  targetDpi?: number; // e.g. 300
  rotation?: 0 | 90 | 180 | 270;
}

export interface PreprocessedImageResult {
  canvas: HTMLCanvasElement;
  dataUrl: string;
  blob: Blob;
  width: number;
  height: number;
  orientationApplied: number;
}

export interface PdfTextItem {
  str: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OcrWord {
  text: string;
  confidence: number;
  bbox?: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  };
  line: number;
}

export interface ExtractionResult {
  text: string;
  averageConfidence: number;
  lines: string[];
  words: OcrWord[];
  engine: 'pdf_embedded' | 'tesseract_ocr';
  pagesCount: number;
}

export interface ExtractedParameterDraft {
  id: string;
  name: string;
  abbreviation?: string;
  value: number | null;
  displayValue: string;
  unit: string;
  referenceRange: string;
  referenceMin?: number | null;
  referenceMax?: number | null;
  status: ParameterStatus;
  system: AnatomicalSystemId;
  organTarget: string;
  clinicalNote: string;
  confidence: number; // 0 - 100
  requiresVerification: boolean;
  sourcePage: number;
  sourceSnippet?: string;
  section?: string;
}

export interface ExtractedReportDraft {
  title: string;
  reportDate: string;
  laboratoryName?: string;
  patientReference?: string;
  patientAge?: string;
  patientSex?: string;
  sourceReportId?: string;
  overallSummary: string;
  sectionsDetected: string[];
  parameters: ExtractedParameterDraft[];
  rawText: string;
  extractionEngine: 'pdf_embedded' | 'tesseract_ocr';
  averageConfidence: number;
  totalCount: number;
  highConfidenceCount: number;
  uncertainCount: number;
}
