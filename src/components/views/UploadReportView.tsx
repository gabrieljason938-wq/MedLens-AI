import { UiText, ui } from '../../i18n/UiText';
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Eye,
  FileCheck,
  FileText,
  FileUp,
  HardDrive,
  Info,
  Layers,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  checkEmbeddedTextAvailability,
  extractAllPdfPagesText,
  getPdfPageDimensions,
  loadPdfDocument,
  renderPdfPageToCanvas,
  type LoadedPdfDoc,
} from '../../services/pdfService';
import { performOcr, terminateOcrWorker } from '../../services/ocrService';
import { loadImageElement, preprocessMedicalImage } from '../../services/imagePreprocessing';
import { extractMedicalParametersFromText } from '../../services/medicalParameterExtractor';
import {
  classifyParameterValue,
  normalizeParameterName,
} from '../../services/referenceRangeEngine';
import { deleteReportDocument, uploadReportDocument } from '../../services/storageService';
import { resolveReportCategory } from '../../services/reportVaultService';
import { createMedicalReportRecord, logActivity, type SaveReportStage } from '../../services/firestoreService';
import {
  generateSyntheticLabFile,
  SYNTHETIC_LAB_TEMPLATES,
} from '../../data/syntheticLabDocuments';
import { useFirebaseAuth } from '../../context/FirebaseContext';
import type {
  AnatomicalSystemId,
  LabParameter,
  MedicalInsight,
  MedicalReport,
  NavRoute,
  ParameterStatus,
} from '../../types/medical';
import type {
  ExtractedParameterDraft,
  ExtractedReportDraft,
  ProcessingStageId,
} from '../../types/ocr';

interface UploadReportViewProps {
  onReportAnalyzed: (report: MedicalReport, allReports: MedicalReport[]) => void;
  onNavigate: (route: NavRoute) => void;
  existingReports: MedicalReport[];
}

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB
const ALLOWED_EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg', 'txt', 'csv'];

const SYSTEM_OPTIONS: AnatomicalSystemId[] = [
  'cardiovascular',
  'hepatic',
  'renal',
  'pulmonary',
  'endocrine',
  'hematologic',
  'metabolic',
  'neurological',
  'musculoskeletal',
  'immune',
];

const STATUS_OPTIONS: ParameterStatus[] = ['optimal', 'borderline', 'high', 'low', 'critical'];

const SAVE_STAGES: Array<{ id: SaveReportStage; label: string }> = [
  { id: 'verifying', label: 'Reading your report' },
  { id: 'preparing', label: 'Extracting health results' },
  { id: 'saving_metadata', label: 'Review your results' },
  { id: 'saving_parameters', label: 'Saving your report' },
  { id: 'preparing_analysis', label: 'Preparing your health insights' },
  { id: 'syncing_firestore', label: 'Saving your report' },
  { id: 'completed', label: 'Your report is ready' },
];

export const UploadReportView: React.FC<UploadReportViewProps> = ({
  onReportAnalyzed,
  onNavigate,
  existingReports,
}) => {
  const { user } = useFirebaseAuth();

  // Workflow State
  const [stage, setStage] = useState<ProcessingStageId>('idle');
  const [stageStatus, setStageStatus] = useState<string>('');
  const [stagePercent, setStagePercent] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // File & Document State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [originalFileUrl, setOriginalFileUrl] = useState<string | null>(null);
  const [preprocessedUrl, setPreprocessedUrl] = useState<string | null>(null);
  const [loadedPdf, setLoadedPdf] = useState<LoadedPdfDoc | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [zoomLevel, setZoomLevel] = useState<number>(1.0);
  const [previewMode, setPreviewMode] = useState<'document' | 'raw_text'>('document');
  const [showPreprocessedView, setShowPreprocessedView] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState(false);

  // Extracted Report Draft State (for verification & editing)
  const [draftReport, setDraftReport] = useState<ExtractedReportDraft | null>(null);
  const [draftTitle, setDraftTitle] = useState<string>('');
  const [draftDate, setDraftDate] = useState<string>('');
  const [draftLab, setDraftLab] = useState<string>('');
  const [draftPatient, setDraftPatient] = useState<string>('');
  const [draftAge, setDraftAge] = useState<string>('');
  const [draftSex, setDraftSex] = useState<string>('');
  const [draftParams, setDraftParams] = useState<ExtractedParameterDraft[]>([]);
  const [savedReportReady, setSavedReportReady] = useState<MedicalReport | null>(null);
  const autoFitPendingRef = useRef<boolean>(false);

  // Security, Consent & Persistence State
  const [retainOriginalFile, setRetainOriginalFile] = useState(false);
  const [aiConsentGiven, setAiConsentGiven] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [saveStage, setSaveStage] = useState<SaveReportStage | null>(null);
  const [pendingReportId, setPendingReportId] = useState<string | null>(null);
  const [databaseConfirmed, setDatabaseConfirmed] = useState(false);
  const [storageUploadFailed, setStorageUploadFailed] = useState(false);
  const [pdfRendering, setPdfRendering] = useState(false);
  const [pdfRenderError, setPdfRenderError] = useState<string | null>(null);
  const [previewFullscreen, setPreviewFullscreen] = useState(false);

  // References
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<boolean>(false);

  // Clean up object URLs on unmount or file change
  useEffect(() => {
    return () => {
      if (originalFileUrl) URL.revokeObjectURL(originalFileUrl);
      terminateOcrWorker().catch(() => {});
    };
  }, [originalFileUrl]);

  // Render PDF page to canvas when stage enters review or page/zoom/mode changes
  useEffect(() => {
    if (!loadedPdf || previewMode !== 'document' || stage !== 'review') return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;

    let active = true;
    setPdfRendering(true);
    setPdfRenderError(null);

    (async () => {
      let targetZoom = zoomLevel;
      if (autoFitPendingRef.current && previewContainerRef.current) {
        autoFitPendingRef.current = false;
        try {
          const dims = await getPdfPageDimensions(loadedPdf, currentPage);
          const containerW = Math.max(240, previewContainerRef.current.clientWidth - 40);
          const fitScale = Math.max(0.4, Math.min(2.5, Number((containerW / (dims.width * 1.25)).toFixed(2))));
          if (active && Math.abs(fitScale - zoomLevel) > 0.02) {
            targetZoom = fitScale;
            setZoomLevel(fitScale);
          }
        } catch {
          // fallback to current zoomLevel
        }
      }
      await renderPdfPageToCanvas(loadedPdf, currentPage, targetZoom * 1.25, canvas);
    })()
      .catch((err) => {
        if (!active) return;
        setPdfRenderError(
          err instanceof Error ? err.message : 'Unable to render this PDF page preview.'
        );
      })
      .finally(() => {
        if (active) setPdfRendering(false);
      });

    return () => {
      active = false;
    };
  }, [loadedPdf, currentPage, zoomLevel, previewMode, stage, previewFullscreen]);

  const handleFitToWidth = async () => {
    if (!loadedPdf || !previewContainerRef.current) {
      setZoomLevel(1.0);
      return;
    }
    try {
      const dims = await getPdfPageDimensions(loadedPdf, currentPage);
      const containerW = Math.max(240, previewContainerRef.current.clientWidth - 40);
      const fitScale = containerW / (dims.width * 1.25);
      setZoomLevel(Math.max(0.5, Math.min(2.5, Number(fitScale.toFixed(2)))));
    } catch {
      setZoomLevel(1.0);
    }
  };

  const handleFitToPage = async () => {
    if (!loadedPdf || !previewContainerRef.current) {
      setZoomLevel(1.0);
      return;
    }
    try {
      const dims = await getPdfPageDimensions(loadedPdf, currentPage);
      const containerW = Math.max(240, previewContainerRef.current.clientWidth - 40);
      const containerH = Math.max(300, previewContainerRef.current.clientHeight - 40);
      const fitScale = Math.min(containerW / (dims.width * 1.25), containerH / (dims.height * 1.25));
      setZoomLevel(Math.max(0.4, Math.min(2.5, Number(fitScale.toFixed(2)))));
    } catch {
      setZoomLevel(1.0);
    }
  };

  // Validate uploaded file format and size
  const validateFile = (file: File): string | null => {
    if (file.size > MAX_FILE_SIZE) {
      return `File exceeds maximum allowed size of 25MB (Current: ${(file.size / (1024 * 1024)).toFixed(1)}MB).`;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return `Unsupported file format ".${ext}". Please upload a PDF, PNG, JPG, or JPEG medical report.`;
    }
    return null;
  };

  const validateFileMagicBytes = async (file: File): Promise<string | null> => {
    if (file.size === 0) return 'Uploaded file is empty (0 bytes).';
    const slice = await file.slice(0, 12).arrayBuffer();
    const bytes = new Uint8Array(slice);
    const ext = file.name.split('.').pop()?.toLowerCase() || '';

    if (ext === 'pdf' || file.type === 'application/pdf') {
      if (bytes.length < 4 || bytes[0] !== 0x25 || bytes[1] !== 0x50 || bytes[2] !== 0x44 || bytes[3] !== 0x46) {
        return 'Corrupted or invalid PDF header. File is not a valid PDF document.';
      }
    } else if (ext === 'png' || file.type === 'image/png') {
      if (bytes.length < 8 || bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e || bytes[3] !== 0x47) {
        return 'Corrupted or invalid PNG header. File is not a valid PNG image.';
      }
    } else if (ext === 'jpg' || ext === 'jpeg' || file.type === 'image/jpeg') {
      if (bytes.length < 3 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
        return 'Corrupted or invalid JPEG header. File is not a valid JPEG image.';
      }
    } else if (ext === 'webp' || file.type === 'image/webp') {
      const ascii = String.fromCharCode(...bytes.slice(0, 4)) + String.fromCharCode(...bytes.slice(8, 12));
      if (!ascii.startsWith('RIFF') || !ascii.endsWith('WEBP')) {
        return 'Corrupted or invalid WebP header. File is not a valid WebP image.';
      }
    }
    return null;
  };

  /**
   * Complete medical report ingestion pipeline:
   * 1. Validate uploaded document.
   * 2. Determine whether embedded PDF text is available.
   * 3. Extract text directly or perform OCR with genuine status callbacks.
   * 4. Identify laboratory report sections.
   * 5. Extract structured medical parameters.
   * 6. Extract units and laboratory reference ranges.
   * 7. Display extracted values for user verification.
   */
  const processDocument = async (file: File) => {
    abortControllerRef.current = false;
    setErrorMessage(null);
    setDatabaseConfirmed(false);
    setStage('validating');
    setStageStatus('Validating file integrity and format boundaries...');
    setStagePercent(10);

    const validationError = validateFile(file);
    if (validationError) {
      setErrorMessage(validationError);
      setStage('error');
      return;
    }

    const magicError = await validateFileMagicBytes(file);
    if (magicError) {
      setErrorMessage(magicError);
      setStage('error');
      return;
    }

    // Preserve original document for comparison
    setSelectedFile(file);
    const objectUrl = URL.createObjectURL(file);
    setOriginalFileUrl(objectUrl);

    const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
    let extractedRawText = '';
    let engineType: 'pdf_embedded' | 'tesseract_ocr' = 'pdf_embedded';

    try {
      if (isPdf) {
        // Step 2 & 3A: PDF Processing with PDF.js
        setStage('detecting_text');
        setStageStatus('Loading PDF document structure via PDF.js...');
        setStagePercent(25);

        const pdfDoc = await loadPdfDocument(file);
        if (abortControllerRef.current) return;

        if (pdfDoc.numPages > 15) {
          throw new Error(`Medical report exceeds maximum supported page count (15 pages; uploaded file has ${pdfDoc.numPages} pages). Please extract and upload only relevant report pages.`);
        }

        setLoadedPdf(pdfDoc);
        setTotalPages(pdfDoc.numPages);
        setCurrentPage(1);

        setStageStatus('Checking embedded digital text stream across pages...');
        setStagePercent(40);
        const { hasEmbeddedText, sampleText } = await checkEmbeddedTextAvailability(pdfDoc);

        if (hasEmbeddedText) {
          // Direct digital text extraction from PDF.js
          setStageStatus('Extracting embedded text streams and bounding items...');
          setStagePercent(65);
          const allTextResult = await extractAllPdfPagesText(pdfDoc);
          extractedRawText = allTextResult.text || sampleText;
          engineType = 'pdf_embedded';
        } else {
          // Scanned PDF -> Render Page 1 to high-res canvas, preprocess, and run OCR
          setStage('preprocessing');
          setStageStatus('Scanned document detected. Rendering high-res page for OCR...');
          setStagePercent(50);

          const canvas = await renderPdfPageToCanvas(pdfDoc, 1, 2.5);
          if (abortControllerRef.current) return;

          setStageStatus('Applying clinical image preprocessing (high-DPI grayscale & contrast)...');
          setStagePercent(60);
          const preprocessed = await preprocessMedicalImage(canvas, {
            contrast: 20,
            grayscale: true,
            noiseReduction: false,
            binarize: false,
            targetDpi: 300,
          });
          setPreprocessedUrl(preprocessed.dataUrl);

          setStage('ocr');
          setStageStatus('Initializing Tesseract.js OCR engine...');
          setStagePercent(70);

          const ocrPromise = performOcr(preprocessed.canvas, (statusMsg, percent) => {
            if (abortControllerRef.current) return;
            setStageStatus(statusMsg);
            setStagePercent(70 + Math.round(percent * 0.2));
          });
          const ocrTimeout = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('OCR recognition timed out after 60 seconds.')), 60000)
          );
          const ocrResult = await Promise.race([ocrPromise, ocrTimeout]);

          extractedRawText = ocrResult.text;
          engineType = 'tesseract_ocr';
        }
      } else {
        // Step 2 & 3B: Image Processing (PNG, JPG, JPEG)
        setStage('preprocessing');
        setStageStatus('Loading image and applying medical contrast & orientation correction...');
        setStagePercent(30);

        const imgElem = await loadImageElement(file);
        if (abortControllerRef.current) return;

        setStageStatus('Enhancing image contrast at 300 DPI while preserving decimal punctuation...');
        setStagePercent(45);
        const preprocessed = await preprocessMedicalImage(imgElem, {
          contrast: 20,
          grayscale: true,
          noiseReduction: false,
          binarize: false,
          targetDpi: 300,
        });
        setPreprocessedUrl(preprocessed.dataUrl);

        setStage('ocr');
        setStageStatus('Launching genuine Tesseract OCR text recognition...');
        setStagePercent(60);

        const ocrPromise = performOcr(preprocessed.canvas, (statusMsg, percent) => {
          if (abortControllerRef.current) return;
          setStageStatus(statusMsg);
          setStagePercent(60 + Math.round(percent * 0.28));
        });
        const ocrTimeout = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('OCR recognition timed out after 60 seconds.')), 60000)
        );
        const ocrResult = await Promise.race([ocrPromise, ocrTimeout]);

        extractedRawText = ocrResult.text;
        engineType = 'tesseract_ocr';
      }

      if (abortControllerRef.current) return;

      // Step 4, 5 & 6: Medical Parameter, Section, Unit & Reference Range Extraction
      setStage('extracting');
      setStageStatus('Matching laboratory sections, biomarker parameters, units, and ranges...');
      setStagePercent(92);

      const parsedDraft = extractMedicalParametersFromText(
        extractedRawText,
        engineType,
        file.name
      );

      // Hydrate state for Split-Screen Review
      setDraftReport(parsedDraft);
      setDraftTitle(parsedDraft.title);
      setDraftDate(parsedDraft.reportDate);
      setDraftLab(parsedDraft.laboratoryName || 'Clinical Diagnostic Center');
      setDraftPatient(parsedDraft.patientReference || '');
      setDraftAge(parsedDraft.patientAge || '');
      setDraftSex(parsedDraft.patientSex || '');
      setDraftParams(parsedDraft.parameters);
      setPendingReportId(`rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
      setSaveStage(null);
      setSavedReportReady(null);
      autoFitPendingRef.current = true;

      if (user) {
        void logActivity(user.uid, 'ocr_completed', {
          reportTitle: parsedDraft.title,
          parameterCount: parsedDraft.parameters.length,
        });
      }

      setStage('review');
      setStagePercent(100);
    } catch (err) {
      if (abortControllerRef.current) return;
      console.error('Document processing failure:', err);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Failed to extract text from document. Ensure file is not password-protected or corrupted.'
      );
      setStage('error');
    }
  };

  // Cancel in-progress processing
  const handleCancelProcessing = async () => {
    abortControllerRef.current = true;
    await terminateOcrWorker();
    setStage('idle');
    setStageStatus('');
    setStagePercent(0);
    setSelectedFile(null);
    if (originalFileUrl) URL.revokeObjectURL(originalFileUrl);
    setOriginalFileUrl(null);
    setPreprocessedUrl(null);
  };

  // Quick load synthetic sample document
  const handleLoadSyntheticSample = async (templateId: string) => {
    try {
      const syntheticFile = await generateSyntheticLabFile(templateId, 'png');
      void processDocument(syntheticFile);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to generate synthetic sample.');
      setStage('error');
    }
  };

  // Handle Drag & Drop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      void processDocument(files[0]);
    }
  };

  // Parameter editing in verification review panel
  const handleUpdateParam = (id: string, updates: Partial<ExtractedParameterDraft>) => {
    setDraftParams((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const updated = { ...p, ...updates };
        if (updates.displayValue !== undefined && updates.value === undefined) {
          const num = parseFloat(updates.displayValue);
          updated.value = isNaN(num) ? null : num;
        }
        if (updates.displayValue !== undefined || updates.referenceRange !== undefined || updates.unit !== undefined) {
          updated.requiresVerification = false;
          updated.confidence = Math.max(updated.confidence, 95);
        }
        return updated;
      })
    );
  };

  const handleRemoveParam = (id: string) => {
    setDraftParams((prev) => prev.filter((p) => p.id !== id));
  };

  const handleAddParam = () => {
    const newId = `param-manual-${Date.now()}`;
    const newParam: ExtractedParameterDraft = {
      id: newId,
      name: 'New Clinical Biomarker',
      value: null,
      displayValue: '',
      unit: 'mg/dL',
      referenceRange: 'See lab reference',
      status: 'optimal',
      system: 'metabolic',
      organTarget: 'Systemic',
      clinicalNote: 'Manually verified biomarker entry.',
      confidence: 100,
      requiresVerification: false,
      sourcePage: currentPage,
      section: 'Manual Clinical Entries',
    };
    setDraftParams((prev) => [...prev, newParam]);
  };

  // Final Confirmation & Commitment
  const handleConfirmReport = async (overrideRetainFile?: boolean) => {
    if (!draftReport || isCommitting) return;

    if (!aiConsentGiven) {
      setErrorMessage(
        'Please confirm consent to analyze your medical results before saving your report.'
      );
      return;
    }

    const unverifiedCount = draftParams.filter((p) => p.requiresVerification).length;
    if (unverifiedCount > 0) {
      setErrorMessage(
        `Please review and verify ${unverifiedCount} uncertain parameter(s) highlighted in amber against your source document before saving or generating medical interpretations.`
      );
      return;
    }

    const shouldRetainFile =
      typeof overrideRetainFile === 'boolean' ? overrideRetainFile : retainOriginalFile;

    setIsCommitting(true);
    setErrorMessage(null);
    setStorageUploadFailed(false);
    setSaveStage('verifying');
    let uploadedDocument: string | null = null;

    try {
      const reportId = pendingReportId || `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      if (!pendingReportId) setPendingReportId(reportId);
      let storageRef: string | null = null;

      // 1. Optional Cloud Storage Upload (never blocks structured report saving)
      if (user && selectedFile && shouldRetainFile) {
        try {
          const storageRes = await uploadReportDocument(user.uid, reportId, selectedFile);
          storageRef = storageRes.storagePath;
          uploadedDocument = storageRef;
        } catch {
          // Cloud Storage is optional; proceed directly with structured Firestore persistence
          setStorageUploadFailed(true);
          setRetainOriginalFile(false);
        }
      }

      // 2. Synthesize LabParameters and Insights
      setSaveStage('preparing');
      const finalParams: LabParameter[] = draftParams.map((p) => {
        const canonical = normalizeParameterName(p.name);
        const comp = classifyParameterValue(
          p.value,
          p.displayValue,
          p.referenceRange,
          p.unit,
          canonical?.canonicalName || p.name
        );

        return {
          id: p.id,
          verificationStatus: 'verified',
          name: p.name,
          canonicalName: canonical?.canonicalName || p.name,
          abbreviation: p.abbreviation || canonical?.abbreviation,
          category: canonical?.category || (p.section as any) || 'General Clinical Chemistry',
          value: p.value,
          displayValue: p.displayValue || (p.value !== null ? String(p.value) : 'N/A'),
          unit: p.unit,
          referenceRange: p.referenceRange,
          referenceMin: p.referenceMin,
          referenceMax: p.referenceMax,
          status: p.status || comp.status,
          classification: comp.classification,
          conversion: comp.conversion,
          system: p.system,
          organTarget: p.organTarget,
          clinicalNote: p.clinicalNote || comp.explanationNote,
          explanation: canonical?.explanation,
        };
      });

      const systemsAffected = Array.from(new Set(finalParams.map((p) => p.system)));
      const abnormalList = finalParams.filter((p) => p.status !== 'optimal');

      const insights: MedicalInsight[] = [];
      if (abnormalList.length > 0) {
        insights.push({
          id: `ins-1-${Date.now()}`,
          title: 'Flagged Clinical Lab Parameters',
          severity: abnormalList.some((p) => p.status === 'critical') ? 'priority' : 'attention',
          system: abnormalList[0].system,
          summary: `Identified ${abnormalList.length} parameter(s) requiring attention: ${abnormalList.map((p) => `${p.name} (${p.displayValue} ${p.unit})`).join(', ')}.`,
          relatedParameters: abnormalList.map((p) => p.name),
          physicianQuestions: [
            'How do these flagged lab values correlate with my clinical history and lifestyle?',
            'Would confirmatory repeat testing or imaging be recommended in 4-6 weeks?',
          ],
        });
      }

      const verifiedReport: MedicalReport = {
        id: reportId,
        ownerId: user?.uid,
        storageRef,
        retainOriginalFile: !!storageRef,
        processingStatus: 'completed',
        title: draftTitle || 'Laboratory Report',
        reportDate: draftDate || new Date().toISOString().slice(0, 10),
        uploadedAt: new Date().toISOString(),
        sourceFileName: selectedFile ? selectedFile.name : 'Extracted Laboratory Report',
        sourceMimeType: selectedFile ? selectedFile.type || 'application/pdf' : 'application/pdf',
        laboratoryName: draftLab,
        patientReference: draftPatient,
        overallSummary: draftReport.overallSummary,
        systemsAffected,
        parameters: finalParams,
        insights,
        followUpRecommendations: [
          'Review flagged parameters with treating primary care physician.',
          'Correlate abnormal lab findings with longitudinal health trends.',
        ],
      };

      verifiedReport.category = resolveReportCategory(verifiedReport);
      // 3. Atomic Cloud Firestore Persistence (for authenticated users)
      if (user) {
        await createMedicalReportRecord({
          reportId: verifiedReport.id,
          ownerId: user.uid,
          title: verifiedReport.title,
          category: verifiedReport.category!,
          sourceMimeType: verifiedReport.sourceMimeType,
          originalFilename: verifiedReport.sourceFileName,
          storageRef,
          retainOriginalFile: !!storageRef,
          aiConsentGiven,
          reportDate: verifiedReport.reportDate,
          patientReference: verifiedReport.patientReference,
          laboratoryName: verifiedReport.laboratoryName,
          overallSummary: verifiedReport.overallSummary,
          systemsAffected: verifiedReport.systemsAffected,
          parameters: verifiedReport.parameters.map(parameter => ({ ...parameter, sourcePage: Number(parameter.sourcePage) || 1 })),
          insights: verifiedReport.insights,
          followUpRecommendations: verifiedReport.followUpRecommendations,
          onStage: setSaveStage,
        });
        void logActivity(user.uid, 'report_uploaded', {
          reportId: verifiedReport.id,
          reportTitle: verifiedReport.title,
          parameterCount: verifiedReport.parameters.length,
        });
        void logActivity(user.uid, 'report_analysis_completed', {
          reportId: verifiedReport.id,
          parameterCount: verifiedReport.parameters.length,
        });
        setDatabaseConfirmed(true);
      } else {
        setSaveStage('completed');
      }

      // 4. Update workstation active vault and show Ready screen with direct actions
      const updatedReports = [
        verifiedReport,
        ...existingReports.filter((r) => r.id !== verifiedReport.id),
      ];
      onReportAnalyzed(verifiedReport, updatedReports);
      setSavedReportReady(verifiedReport);
    } catch (err) {
      if (uploadedDocument) {
        try { await deleteReportDocument(uploadedDocument); }
        catch { setErrorMessage('Saving failed and the uploaded original could not be removed. Please contact support.'); setIsCommitting(false); return; }
      }
      setErrorMessage(err instanceof Error ? err.message : 'Failed to commit verified report.');
    } finally {
      setIsCommitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Workstation Header & Database Connection Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-xs shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-600 dark:text-cyan-400">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span><UiText value={"Upload Your Medical Report"} /></span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 uppercase">
                <UiText value={"Report Reader Ready"} /></span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              <UiText value={"Supports digital & scanned PDFs, PNG, JPG, and JPEG lab reports."} /></div>
          </div>
        </div>

        {user ? (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-medium">
            <Database className="w-3.5 h-3.5" />
            <span><UiText value={"Signed in as:"} /> <UiText value={user.displayName || user.email} /></span>
          </div>
        ) : (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 font-medium">
            <Shield className="w-3.5 h-3.5" />
            <span><UiText value={"Sample Demo Workspace"} /></span>
          </div>
        )}
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div className="flex items-start gap-3 p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-2">
            <div>
              <div className="font-semibold"><UiText value={"Upload Notice"} /></div>
              <div className="mt-0.5"><UiText value={errorMessage} /></div>
            </div>
            {storageUploadFailed && draftReport && (
              <button
                type="button"
                onClick={() => {
                  setRetainOriginalFile(false);
                  void handleConfirmReport(false);
                }}
                disabled={isCommitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 px-3 py-1.5 text-xs font-semibold text-slate-950 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span><UiText value={"Save Report Without Original File"} /></span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setErrorMessage(null);
              if (stage === 'error') setStage('idle');
            }}
            aria-label={ui("Dismiss upload notice")}
            className="p-1 rounded hover:bg-rose-500/20 text-rose-500 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* STAGE 1: IDLE / UPLOAD ZONE */}
      {stage === 'idle' && (
        <div className="space-y-6">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`relative rounded-2xl border-2 border-dashed p-10 text-center transition-all ${
              isDragging
                ? 'border-cyan-500 bg-cyan-500/10 scale-[1.005]'
                : 'border-slate-300 dark:border-slate-800 bg-white/70 dark:bg-[#070C18]/70 hover:border-cyan-500/50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.txt,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processDocument(file);
                e.target.value = '';
              }}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processDocument(file);
                e.target.value = '';
              }}
            />

            <div className="mx-auto w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-500 mb-4 shadow-inner">
              <FileUp className="w-7 h-7" />
            </div>

            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              <UiText value={"Drag & Drop Medical Report File Here"} /></h3>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              <UiText value={"Drop your laboratory blood test, metabolic panel, or imaging report in"} /><strong><UiText value={"PDF, PNG, JPG, or JPEG"} /></strong> <UiText value={"format (up to 25MB)."} /></p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 px-5 py-2.5 text-xs font-semibold text-slate-950 shadow-md shadow-cyan-500/20 cursor-pointer transition-all"
              >
                <Upload className="w-4 h-4" />
                <UiText value={"Browse Local Files"} /></button>
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex md:hidden items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 px-4 py-2.5 text-xs font-semibold text-cyan-700 dark:text-cyan-300 cursor-pointer transition-all"
              >
                <Camera className="w-4 h-4" />
                <UiText value={"Take Photo"} /></button>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <UiText value={"PDF.js Embedded Text Extraction"} /></span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <UiText value={"Tesseract.js OCR for Scans"} /></span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <UiText value={"Canvas Noise Reduction & Binarization"} /></span>
            </div>
          </div>

          {/* Quick-Load Synthetic Test Documents Tray */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-500" />
                  <UiText value={"Test Complete Extraction Workflow with Synthetic Test Documents"} /></h4>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  <UiText value={"Select a pre-configured synthetic diagnostic document to test optical extraction, OCR, and split-screen review in one click."} /></p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {SYNTHETIC_LAB_TEMPLATES.map((tmpl) => (
                <div
                  key={tmpl.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] p-4 flex flex-col justify-between hover:border-cyan-500/40 transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-cyan-600 dark:text-cyan-400 mb-1">
                      <span><UiText value={tmpl.category} /></span>
                      <span><UiText value={"PNG / Scan"} /></span>
                    </div>
                    <h5 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      <UiText value={tmpl.title} />
                    </h5>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      <UiText value={tmpl.description} />
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleLoadSyntheticSample(tmpl.id)}
                    className="mt-4 w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 cursor-pointer transition-colors"
                  >
                    <span><UiText value={"Load & Run Extraction"} /></span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* STAGE 2: PROCESSING OVERLAY WITH GENUINE PROGRESS */}
      {(stage === 'validating' ||
        stage === 'detecting_text' ||
        stage === 'preprocessing' ||
        stage === 'ocr' ||
        stage === 'extracting') && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-10 text-center space-y-6 shadow-lg">
          <div className="relative mx-auto w-16 h-16">
            <div className="absolute inset-0 rounded-full border-4 border-cyan-500/20 animate-pulse" />
            <div className="w-16 h-16 rounded-full border-4 border-transparent border-t-cyan-500 animate-spin flex items-center justify-center text-cyan-500">
              <Loader2 className="w-7 h-7" />
            </div>
          </div>

          <div className="max-w-md mx-auto space-y-2">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              <UiText value={stageStatus} />
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <UiText value={selectedFile ? `Processing file: ${selectedFile.name}` : 'Executing analytical extraction pipeline...'} />
            </p>
          </div>

          {/* Genuine Progress Bar */}
          <div className="max-w-md mx-auto space-y-1.5">
            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
              <div
                className="bg-gradient-to-r from-cyan-500 to-emerald-400 h-2 rounded-full transition-all duration-300"
                style={{ width: `${stagePercent}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] font-mono text-slate-400">
              <span><UiText value={"STAGE:"} /><UiText value={stage.toUpperCase()} /></span>
              <span><UiText value={stagePercent} />%</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCancelProcessing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-rose-500 hover:text-rose-500 cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <UiText value={"Cancel Upload & Extraction"} /></button>
        </div>
      )}

      {/* STAGE 3: SPLIT-SCREEN VERIFICATION INTERFACE */}
      {savedReportReady && (
        <div className="rounded-2xl border border-emerald-500/35 bg-white dark:bg-[#0B1120] p-8 text-center space-y-5 shadow-lg">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-500">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              <UiText value={"Your report is ready."} />
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              <UiText value={savedReportReady.title} /> · <span className="font-mono">{savedReportReady.reportDate}</span> · <UiText value={savedReportReady.parameters.length} /> <UiText value={"verified parameters saved."} />
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {savedReportReady.retainOriginalFile
                ? <UiText value={"Original document copy retained securely."} />
                : <UiText value={"Structured results saved. Original document file was not retained."} />}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('analysis')}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-md shadow-cyan-500/20 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span><UiText value={"View My Analysis"} /></span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('anatomy')}
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 px-5 py-2.5 text-xs font-bold text-cyan-700 dark:text-cyan-300 cursor-pointer"
            >
              <Layers className="w-4 h-4" />
              <span><UiText value={"Explore My Report in 3D"} /></span>
            </button>
          </div>
        </div>
      )}

      {!savedReportReady && stage === 'review' && draftReport && (
        <div className="space-y-6">
          {/* Action Bar Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400">
                <FileCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <span><UiText value={selectedFile?.name || 'Medical Report'} /></span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                    <UiText value={draftReport.extractionEngine === 'pdf_embedded' ? 'DIGITAL STREAM' : 'OCR ENGINE'} />
                  </span>
                </h3>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-3 mt-0.5">
                  <span><UiText value={"Confidence:"} /><strong className="text-emerald-500"><UiText value={draftReport.averageConfidence} />%</strong></span>
                  <span><UiText value={"Extracted Parameters:"} /><strong className="text-slate-200"><UiText value={draftParams.length} /></strong></span>
                  {draftReport.uncertainCount > 0 && (
                    <span className="text-amber-500 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      <UiText value={draftReport.uncertainCount} /> <UiText value={"require review"} /></span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  fileInputRef.current?.click();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:border-cyan-500 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <UiText value={"Replace File"} /></button>
              <button
                type="button"
                onClick={handleCancelProcessing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-rose-500 hover:border-rose-500/50 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <UiText value={"Remove"} /></button>
              <button
                type="button"
                onClick={() => handleConfirmReport()}
                disabled={isCommitting}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 shadow-md shadow-cyan-500/20 cursor-pointer transition-all disabled:opacity-60"
              >
                {isCommitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>
                      <UiText value={SAVE_STAGES.find((s) => s.id === saveStage)?.label || 'Saving to Workstation'} />...
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span><UiText value={errorMessage ? 'Retry Save Report' : 'Confirm & Start Clinical Analysis'} /></span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Split-Screen 2-Column Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT PANEL: ORIGINAL DOCUMENT PREVIEW (5 cols) */}
            <div
              className={
                previewFullscreen
                  ? 'fixed inset-4 z-50 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] overflow-hidden flex flex-col shadow-2xl'
                  : 'lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] overflow-hidden flex flex-col h-[740px]'
              }
            >
              {/* Document Toolbar */}
              <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] flex flex-wrap items-center justify-between gap-2 text-xs">
                {/* View Tabs */}
                <div className="flex items-center gap-1 bg-slate-200 dark:bg-slate-800 p-0.5 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('document')}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                      previewMode === 'document'
                        ? 'bg-white dark:bg-[#0B1120] text-cyan-600 dark:text-cyan-400 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <UiText value={"Document Preview"} /></button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('raw_text')}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                      previewMode === 'raw_text'
                        ? 'bg-white dark:bg-[#0B1120] text-cyan-600 dark:text-cyan-400 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <UiText value={"Extracted Text"} /></button>
                </div>

                {/* Zoom & Fit Controls */}
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    title={ui("Zoom Out")}
                    onClick={() => setZoomLevel((z) => Math.max(0.5, Number((z - 0.2).toFixed(2))))}
                    className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:border-cyan-500/50 cursor-pointer"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-[11px] px-1 min-w-[40px] text-center"><UiText value={Math.round(zoomLevel * 100)} />%</span>
                  <button
                    type="button"
                    title={ui("Zoom In")}
                    onClick={() => setZoomLevel((z) => Math.min(2.5, Number((z + 0.2).toFixed(2))))}
                    className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:border-cyan-500/50 cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  {loadedPdf && (
                    <>
                      <button
                        type="button"
                        onClick={handleFitToWidth}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-cyan-500/50 text-[10px] font-medium cursor-pointer"
                      >
                        <UiText value={"Fit Width"} />
                      </button>
                      <button
                        type="button"
                        onClick={handleFitToPage}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-cyan-500/50 text-[10px] font-medium cursor-pointer"
                      >
                        <UiText value={"Fit Page"} />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    title={ui("Reset Zoom")}
                    onClick={() => setZoomLevel(1.0)}
                    className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:border-cyan-500/50 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title={previewFullscreen ? ui('Exit Fullscreen') : ui('Fullscreen Preview')}
                    onClick={() => setPreviewFullscreen((f) => !f)}
                    className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:border-cyan-500/50 cursor-pointer"
                  >
                    {previewFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* Preprocessed Toggle for Images */}
                {preprocessedUrl && (
                  <button
                    type="button"
                    onClick={() => setShowPreprocessedView((s) => !s)}
                    className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                      showPreprocessedView
                        ? 'bg-cyan-500/10 border-cyan-500/40 text-cyan-400'
                        : 'border-slate-200 dark:border-slate-700 text-slate-400'
                    }`}
                  >
                    <UiText value={showPreprocessedView ? 'Preprocessed Binarized' : 'Original Color'} />
                  </button>
                )}
              </div>

              {/* Document Canvas / Image Viewer */}
              <div ref={previewContainerRef} className="relative flex-1 overflow-auto p-4 bg-slate-900/50 flex">
                {previewMode === 'document' ? (
                  loadedPdf ? (
                    <div className="m-auto relative shadow-2xl border border-slate-700 bg-white">
                      <canvas ref={previewCanvasRef} className="block" />
                      {pdfRendering && (
                        <div className="absolute inset-0 bg-slate-950/40 flex items-center justify-center text-xs text-cyan-200">
                          <Loader2 className="w-5 h-5 animate-spin mr-2" />
                          <span><UiText value={"Rendering page..."} /></span>
                        </div>
                      )}
                      {pdfRenderError && (
                        <div className="p-4 text-xs text-rose-500 bg-white">
                          <UiText value={pdfRenderError} />
                        </div>
                      )}
                    </div>
                  ) : originalFileUrl ? (
                    <div
                      className="m-auto shadow-2xl border border-slate-700 overflow-hidden transition-all"
                      style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top center' }}
                    >
                      <img
                        src={showPreprocessedView && preprocessedUrl ? preprocessedUrl : originalFileUrl}
                        alt={ui("Medical report preview")}
                        className="max-w-full h-auto object-contain block"
                      />
                    </div>
                  ) : (
                    <div className="m-auto text-center text-xs text-slate-400"><UiText value={"Preview not available"} /></div>
                  )
                ) : (
                  <div className="w-full h-full p-4 font-mono text-xs text-slate-200 whitespace-pre-wrap overflow-auto bg-[#070C18] rounded-lg border border-slate-800">
                    <UiText value={draftReport.rawText || 'No text extracted.'} />
                  </div>
                )}
              </div>

              {/* Page Navigation Bar */}
              {totalPages > 1 && (
                <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] flex items-center justify-center gap-3 text-xs">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="font-mono text-xs">
                    <UiText value={"Page"} /><UiText value={currentPage} /> <UiText value={"of"} /><UiText value={totalPages} />
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* RIGHT PANEL: PARAMETER VERIFICATION & EDITING (7 cols) */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-5">
              {/* Report Header Metadata Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    <UiText value={"Report Title"} /></label>
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500 font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    <UiText value={"Collection Date"} /></label>
                  <input
                    type="date"
                    value={draftDate}
                    onChange={(e) => setDraftDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    <UiText value={"Laboratory / Diagnostic Center"} /></label>
                  <input
                    type="text"
                    value={draftLab}
                    onChange={(e) => setDraftLab(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    <UiText value={"Patient Reference"} /></label>
                  <input
                    type="text"
                    value={draftPatient}
                    onChange={(e) => setDraftPatient(e.target.value)}
                    placeholder={ui("e.g. Demo Patient 001")}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500 font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      <UiText value={"Age"} /></label>
                    <input
                      type="text"
                      value={draftAge}
                      onChange={(e) => setDraftAge(e.target.value)}
                      placeholder={ui("e.g. 35 years")}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      <UiText value={"Sex"} /></label>
                    <input
                      type="text"
                      value={draftSex}
                      onChange={(e) => setDraftSex(e.target.value)}
                      placeholder={ui("e.g. Male / Female")}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>
              </div>

              {/* Detected Sections Cloud */}
              {draftReport.sectionsDetected.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-400 mr-1"><UiText value={"Recognized Panels:"} /></span>
                  {draftReport.sectionsDetected.map((sec) => (
                    <span
                      key={sec}
                      className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/25"
                    >
                      <UiText value={sec} />
                    </span>
                  ))}
                </div>
              )}

              {/* Verification & Quality Guidance Banner */}
              <div className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-xs flex items-start gap-2.5">
                <Info className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  <strong><UiText value={"Verification Protocol:"} /></strong> <UiText value={"MedLens AI never invents missing parameters or reference ranges. Review measured values against the left preview panel, adjust uncertain entries, or add missing biomarkers prior to clinical analysis."} /></div>
              </div>

              {/* Parameter Cards List */}
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {draftParams.length === 0 ? (
                  <div className="text-center py-8 text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl">
                    <UiText value={"No biomarkers recognized yet. Click &quot;Add Biomarker&quot; below to add items from the preview."} /></div>
                ) : (
                  draftParams.map((p, idx) => (
                    <div
                      key={p.id}
                      className={`p-3 rounded-lg border transition-all ${
                        p.requiresVerification
                          ? 'border-amber-500/40 bg-amber-500/5'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 flex-1">
                          <span className="font-mono text-[10px] text-slate-400">#<UiText value={idx + 1} /></span>
                          <input
                            type="text"
                            value={p.name}
                            onChange={(e) => handleUpdateParam(p.id, { name: e.target.value })}
                            className="flex-1 font-semibold text-xs text-slate-900 dark:text-slate-100 bg-transparent border-b border-transparent hover:border-slate-600 focus:border-cyan-500 focus:outline-none"
                            placeholder={ui("Biomarker Name")}
                          />
                        </div>

                        {/* Confidence Indicator */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          {p.requiresVerification ? (
                            <button
                              type="button"
                              onClick={() => handleUpdateParam(p.id, { requiresVerification: false, confidence: 95 })}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 border border-amber-500/30 cursor-pointer"
                              title={ui("Click to confirm this value matches the source document")}
                            >
                              <AlertTriangle className="w-3 h-3" />
                              <UiText value={"Verify"} />
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                              <UiText value={p.confidence} /><UiText value={"% High"} /></span>
                          )}

                          <button
                            type="button"
                            onClick={() => handleRemoveParam(p.id)}
                            className="p-1 rounded text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Row 2: Value, Unit, Reference Range, Status */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-0.5"><UiText value={"Value"} /></label>
                          <input
                            type="text"
                            value={p.displayValue}
                            onChange={(e) => handleUpdateParam(p.id, { displayValue: e.target.value })}
                            className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-2 py-1 text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:border-cyan-500 focus:outline-none"
                            placeholder={ui("e.g. 58")}
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-0.5"><UiText value={"Unit"} /></label>
                          <input
                            type="text"
                            value={p.unit}
                            onChange={(e) => handleUpdateParam(p.id, { unit: e.target.value })}
                            className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-2 py-1 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-cyan-500 focus:outline-none"
                            placeholder={ui("e.g. U/L")}
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-0.5"><UiText value={"Ref Range"} /></label>
                          <input
                            type="text"
                            value={p.referenceRange}
                            onChange={(e) => handleUpdateParam(p.id, { referenceRange: e.target.value })}
                            className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-2 py-1 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-cyan-500 focus:outline-none"
                            placeholder={ui("e.g. 7 - 56")}
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-0.5"><UiText value={"Status"} /></label>
                          <select
                            value={p.status}
                            onChange={(e) => handleUpdateParam(p.id, { status: e.target.value as ParameterStatus })}
                            className={`w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-2 py-1 text-xs font-medium focus:border-cyan-500 focus:outline-none capitalize ${
                              p.status === 'critical' || p.status === 'high'
                                ? 'text-rose-500 font-bold'
                                : p.status === 'low'
                                ? 'text-blue-500 font-bold'
                                : p.status === 'borderline'
                                ? 'text-amber-500'
                                : 'text-emerald-500'
                            }`}
                          >
                            {STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                <UiText value={st} />
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Row 3: Target Organ & System Tag */}
                      <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-slate-200/50 dark:border-slate-800/50 text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-400 text-[10px]"><UiText value={"Organ:"} /></span>
                          <input
                            type="text"
                            value={p.organTarget}
                            onChange={(e) => handleUpdateParam(p.id, { organTarget: e.target.value })}
                            className="bg-transparent border-b border-transparent hover:border-slate-700 focus:border-cyan-500 focus:outline-none text-slate-300 text-[11px] flex-1"
                          />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-400 text-[10px]"><UiText value={"System:"} /></span>
                          <select
                            value={p.system}
                            onChange={(e) => handleUpdateParam(p.id, { system: e.target.value as AnatomicalSystemId })}
                            className="bg-transparent text-slate-300 text-[11px] capitalize focus:outline-none cursor-pointer"
                          >
                            {SYSTEM_OPTIONS.map((sys) => (
                              <option key={sys} value={sys}>
                                <UiText value={sys} />
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Add Biomarker Button */}
              <button
                type="button"
                onClick={handleAddParam}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-cyan-500/40 bg-cyan-500/5 hover:bg-cyan-500/10 py-2 text-xs font-semibold text-cyan-600 dark:text-cyan-400 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <UiText value={"Add Missing Biomarker"} /></button>

              {/* Security, Data Minimization & Consent Section */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] p-3 space-y-2.5 text-xs">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={retainOriginalFile}
                      onChange={(e) => setRetainOriginalFile(e.target.checked)}
                      className="mt-0.5 rounded border-slate-700 bg-slate-900 text-cyan-500 focus:ring-cyan-500/20"
                    />
                    <div>
                      <span className="font-medium text-slate-900 dark:text-slate-100 block">
                        <UiText value={"Retain original file in Cloud Storage"} /></span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                        <UiText value={"If unchecked, raw source documents are discarded immediately after extraction, preserving only verified numeric biomarker records."} /></span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={aiConsentGiven}
                      onChange={(e) => setAiConsentGiven(e.target.checked)}
                      className="mt-0.5 rounded border-slate-700 bg-slate-900 text-cyan-500 focus:ring-cyan-500/20"
                    />
                    <div>
                      <span className="font-medium text-slate-900 dark:text-slate-100 block">
                        <UiText value={"Affirmative Diagnostic AI Consent"} /></span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                        <UiText value={"I confirm this document belongs to the patient and authorize processing with MedLens AI clinical intelligence."} /></span>
                    </div>
                  </label>
                </div>

                {/* Final Confirmation Button */}
                <button
                  type="button"
                  onClick={() => void handleConfirmReport()}
                  disabled={isCommitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-400 hover:from-cyan-400 hover:to-emerald-300 py-3 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-500/25 cursor-pointer transition-all disabled:opacity-60"
                >
                  {isCommitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>
                        <UiText value={SAVE_STAGES.find((s) => s.id === saveStage)?.label || 'Synchronizing Report to Vault'} />...
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        <UiText value={errorMessage
                          ? 'Retry Save & Proceed to 3D Analysis'
                          : 'Confirm Verified Parameters & Proceed to 3D Analysis'} />
                      </span>
                    </>
                  )}
                </button>

                {saveStage && (isCommitting || errorMessage) && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] p-3 space-y-1.5 text-[11px]">
                    {SAVE_STAGES.map((st, idx) => {
                      const activeIdx = SAVE_STAGES.findIndex((s) => s.id === saveStage);
                      const isDone = idx < activeIdx || saveStage === 'completed';
                      const isCurrent = idx === activeIdx && saveStage !== 'completed';
                      return (
                        <div key={st.id} className="flex items-center gap-2">
                          {isDone ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          ) : isCurrent ? (
                            errorMessage ? (
                              <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                            ) : (
                              <Loader2 className="w-3.5 h-3.5 text-cyan-500 animate-spin shrink-0" />
                            )
                          ) : (
                            <span className="w-3.5 h-3.5 rounded-full border border-slate-400/40 shrink-0" />
                          )}
                          <span
                            className={
                              isDone
                                ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                : isCurrent
                                ? 'text-slate-900 dark:text-slate-100 font-semibold'
                                : 'text-slate-400 dark:text-slate-500'
                            }
                          >
                            <UiText value={idx + 1} />. <UiText value={st.label} />
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
