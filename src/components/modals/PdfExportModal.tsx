import { UiText, ui } from '../../i18n/UiText';
import React, { useEffect, useState, useRef } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  GitCompare,
  Loader2,
  Printer,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { MedicalReport } from '../../types/medical';
import {
  generateMedicalReportPdf,
  printMedicalReportPdf,
  type PdfExportType,
} from '../../services/pdfReportGenerator';
import { useFirebaseAuth } from '../../context/FirebaseContext';
import { logActivity } from '../../services/firestoreService';

interface PdfExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  report: MedicalReport;
  allReports?: MedicalReport[];
  defaultExportType?: PdfExportType;
  initialSecondaryReportId?: string;
}

export const PdfExportModal: React.FC<PdfExportModalProps> = ({
  isOpen,
  onClose,
  report,
  allReports = [],
  defaultExportType = 'full',
  initialSecondaryReportId,
}) => {
  const { user } = useFirebaseAuth();
  const [exportType, setExportType] = useState<PdfExportType>(defaultExportType);
  const [patientAuthorized, setPatientAuthorized] = useState(false);
  const [authorizedName, setAuthorizedName] = useState(report.patientReference || '');
  const [secondaryReportId, setSecondaryReportId] = useState<string>(
    initialSecondaryReportId || allReports.find((r) => r.id !== report.id)?.id || ''
  );

  const [loading, setLoading] = useState(false);
  const [progressStage, setProgressStage] = useState('Preparing document...');
  const [progressPercent, setProgressPercent] = useState(0);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfFilename, setPdfFilename] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const secondaryReport = allReports.find((r) => r.id === secondaryReportId) || null;
  const generationCount = useRef(0);

  // Generate / refresh PDF preview when options change
  useEffect(() => {
    if (!isOpen) {
      if (pdfBlobUrl) {
        URL.revokeObjectURL(pdfBlobUrl);
        setPdfBlobUrl(null);
      }
      return;
    }

    let isSubscribed = true;
    const currentGen = ++generationCount.current;

    const generate = async () => {
      setLoading(true);
      setError(null);
      setProgressPercent(10);
      setProgressStage('Initializing clinical canvas...');

      try {
        const result = await generateMedicalReportPdf(report, {
          exportType,
          patientNameAuthorized: patientAuthorized,
          authorizedPatientName: authorizedName,
          secondaryReport: exportType === 'comparison' ? secondaryReport : null,
          historicalReports: allReports,
          onProgress: (percent, stage) => {
            if (currentGen === generationCount.current && isSubscribed) {
              setProgressPercent(percent);
              setProgressStage(stage);
            }
          },
        });

        if (currentGen === generationCount.current && isSubscribed) {
          if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
          setPdfBlobUrl(result.blobUrl);
          setPdfFilename(result.filename);
        } else {
          URL.revokeObjectURL(result.blobUrl);
        }
      } catch (err) {
        if (currentGen === generationCount.current && isSubscribed) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to synthesize PDF document. Please check biomarker data and try again.'
          );
        }
      } finally {
        if (currentGen === generationCount.current && isSubscribed) {
          setLoading(false);
        }
      }
    };

    generate();

    return () => {
      isSubscribed = false;
    };
  }, [isOpen, report, exportType, patientAuthorized, authorizedName, secondaryReportId, allReports]);

  // Clean up Blob URL on unmount
  useEffect(() => {
    return () => {
      if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
    };
  }, [pdfBlobUrl]);

  if (!isOpen) return null;

  const handleDownload = () => {
    if (!pdfBlobUrl) return;
    const link = document.createElement('a');
    link.href = pdfBlobUrl;
    link.download = pdfFilename || 'MedLens_Medical_Report.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (user) {
      void logActivity(user.uid, 'pdf_exported', {
        reportId: report.id,
        reportTitle: report.title,
        exportFormat: exportType,
      });
    }
  };

  const handlePrint = () => {
    if (!pdfBlobUrl) return;
    printMedicalReportPdf(pdfBlobUrl);
    if (user) {
      void logActivity(user.uid, 'pdf_exported', {
        reportId: report.id,
        reportTitle: report.title,
        exportFormat: `${exportType}-print`,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-5xl h-[92vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] shadow-2xl text-slate-900 dark:text-slate-100 overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-mono text-[10px] font-bold border border-cyan-500/20 uppercase tracking-wider">
                  <UiText value={"Printable A4 System"} /></span>
                <span className="text-[11px] text-slate-400"><UiText value={"PDF Document Engine"} /></span>
              </div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                <UiText value={"Export Medical Analysis Report"} /></h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title={ui("Close dialog")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body: Left Controls & Right Preview */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Column: Configuration Controls */}
          <div className="lg:col-span-4 p-5 border-b lg:border-b-0 lg:border-r border-slate-100 dark:border-slate-800 overflow-y-auto space-y-5 bg-slate-50/50 dark:bg-[#070C18]/50">
            {/* Export Format Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                <UiText value={"1. Select Document Scope"} /></label>

              <div className="grid grid-cols-1 gap-2">
                {[
                  {
                    id: 'full' as PdfExportType,
                    label: 'Full Analysis Report',
                    desc: 'Complete multipage document with all verified biomarkers, educational context, and insights.',
                    icon: FileText,
                  },
                  {
                    id: 'summary' as PdfExportType,
                    label: 'Summary-Only Report',
                    desc: 'Executive summary with out-of-range biomarkers and physician discussion topics.',
                    icon: Sparkles,
                  },
                  {
                    id: 'comparison' as PdfExportType,
                    label: 'Side-by-Side Comparison',
                    desc: 'Comparative trajectory matrix between baseline and follow-up panels.',
                    icon: GitCompare,
                    disabled: allReports.length < 2,
                  },
                  {
                    id: 'trends' as PdfExportType,
                    label: 'Historical Trends Report',
                    desc: `Longitudinal trajectory tracking across ${allReports.length} registered panels.`,
                    icon: TrendingUp,
                    disabled: allReports.length < 2,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  const isSelected = exportType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={item.disabled}
                      onClick={() => setExportType(item.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        isSelected
                          ? 'border-cyan-500 bg-cyan-500/10 text-cyan-900 dark:text-cyan-100 ring-1 ring-cyan-500/40'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Icon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-cyan-500' : 'text-slate-400'}`} />
                        <span className="font-semibold text-xs"><UiText value={item.label} /></span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        <UiText value={item.desc} />
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Comparison Secondary Report Picker */}
            {exportType === 'comparison' && (
              <div className="p-3.5 rounded-xl border border-cyan-500/30 bg-cyan-500/5 space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <UiText value={"Select Comparison Follow-up Report"} /></label>
                <select
                  value={secondaryReportId}
                  onChange={(e) => setSecondaryReportId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] p-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 cursor-pointer font-medium"
                >
                  {allReports
                    .filter((r) => r.id !== report.id)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        <UiText value={r.title} /> (<UiText value={r.reportDate || 'Date unspecified'} />)
                      </option>
                    ))}
                </select>
              </div>
            )}

            {/* Patient Name / Authorization Options */}
            <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                <UiText value={"2. Privacy & Patient Identification"} /></label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={patientAuthorized}
                  onChange={(e) => setPatientAuthorized(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 dark:border-slate-700 text-cyan-500 focus:ring-cyan-500"
                />
                <span className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                  <UiText value={"Authorize inclusion of patient identifier or legal name on the printable document."} /></span>
              </label>

              {patientAuthorized && (
                <div className="space-y-1">
                  <input
                    type="text"
                    maxLength={80}
                    value={authorizedName}
                    onChange={(e) => setAuthorizedName(e.target.value)}
                    placeholder={ui("Authorized patient name or clinical ID...")}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                  />
                  <p className="text-[10px] text-slate-400">
                    <UiText value={"When unchecked, the document displays \"Protected User Profile (Anonymized)\"."} /></p>
                </div>
              )}
            </div>

            {/* Regulatory Disclaimer Notice */}
            <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/5 dark:bg-amber-950/20 text-[11px] text-amber-700 dark:text-amber-400 space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span><UiText value={"Clinical Interpretation Notice"} /></span>
              </div>
              <p className="leading-relaxed">
                <UiText value={"This document is generated as an educational summary and is not an official diagnostic certificate. No artificial hospital seals or simulated doctor signatures are created."} /></p>
            </div>
          </div>

          {/* Right Column: Live PDF Document Preview & Actions */}
          <div className="lg:col-span-8 flex flex-col bg-slate-100 dark:bg-[#070C18] overflow-hidden">
            {/* Toolbar */}
            <div className="p-3 bg-white dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <UiText value={"Live A4 Document Preview"} /></span>
                {pdfFilename && (
                  <span className="hidden sm:inline font-mono text-[10px] text-slate-400 truncate max-w-[260px]">
                    <UiText value={pdfFilename} />
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={loading || !pdfBlobUrl}
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
                  title={ui("Print document directly")}
                >
                  <Printer className="w-3.5 h-3.5 text-cyan-500" />
                  <span><UiText value={"Print"} /></span>
                </button>

                <button
                  type="button"
                  disabled={loading || !pdfBlobUrl}
                  onClick={handleDownload}
                  className="inline-flex items-center gap-2 px-4 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer shadow-sm"
                  title={ui("Download A4 PDF to your device")}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span><UiText value={"Download PDF"} /></span>
                </button>
              </div>
            </div>

            {/* Document Viewer Frame */}
            <div className="flex-1 p-3 sm:p-5 overflow-hidden flex items-center justify-center">
              {loading ? (
                <div className="p-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-center max-w-sm w-full space-y-4 shadow-lg">
                  <Loader2 className="w-8 h-8 animate-spin text-cyan-500 mx-auto" />
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                      <UiText value={"Compiling Medical Document"} /></h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      <UiText value={progressStage} />
                    </p>
                  </div>
                  {/* Progress bar */}
                  <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-cyan-500 h-full transition-all duration-300 rounded-full"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              ) : error ? (
                <div className="p-8 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-center max-w-md space-y-3">
                  <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
                  <h3 className="font-display text-sm font-bold text-rose-600 dark:text-rose-400">
                    <UiText value={"PDF Generation Error"} /></h3>
                  <p className="text-xs text-rose-600 dark:text-rose-300 leading-relaxed">
                    <UiText value={error} />
                  </p>
                  <button
                    type="button"
                    onClick={() => setExportType((t) => t)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500 text-white text-xs font-bold hover:bg-rose-600 cursor-pointer"
                  >
                    <span><UiText value={"Retry Generation"} /></span>
                  </button>
                </div>
              ) : pdfBlobUrl ? (
                <div className="w-full h-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white shadow-xl">
                  <iframe
                    src={pdfBlobUrl}
                    title={ui("MedLens AI Medical Report Preview")}
                    sandbox="allow-same-origin allow-scripts"
                    className="w-full h-full"
                  />
                </div>
              ) : (
                <div className="text-center text-xs text-slate-400">
                  <UiText value={"No preview available."} /></div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
