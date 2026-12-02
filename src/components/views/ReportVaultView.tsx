import { UiText, ui } from '../../i18n/UiText';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileCode,
  FileDown,
  FileSpreadsheet,
  FileText,
  Filter,
  FolderLock,
  GitCompare,
  HardDrive,
  ImageIcon,
  LayoutGrid,
  List,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { getSecureDocumentDownloadUrl } from '../../services/storageService';
import { useFirebaseAuth } from '../../context/FirebaseContext';
import type { MedicalReport, NavRoute, ReportCategory } from '../../types/medical';
import { REPORT_CATEGORIES } from '../../types/medical';
import { formatReportDate } from '../../utils/formatters';
import { PdfExportModal } from '../modals/PdfExportModal';
import {
  filterMedicalReports,
  paginateMedicalReports,
  resolveReportCategory,
  sortMedicalReports,
  type VaultDateFilter,
  type VaultSortOption,
} from '../../services/reportVaultService';

interface ReportVaultViewProps {
  reports: MedicalReport[];
  loading?: boolean;
  loadError?: string | null;
  onRetry?: () => void;
  onCompareReports?: (ids: [string, string]) => void;
  activeReportId: string | null;
  onSelectReport: (id: string) => void;
  onDeleteReport: (id: string) => Promise<void>;
  onClearVault?: () => Promise<void>;
  onUpdateReportMetadata?: (id: string, updates: Partial<MedicalReport>) => Promise<void>;
  onNavigate: (route: NavRoute) => void;
}

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  'Complete Blood Count': {
    bg: 'bg-rose-500/10',
    text: 'text-rose-600 dark:text-rose-400',
    border: 'border-rose-500/20',
  },
  'Lipid Profile': {
    bg: 'bg-amber-500/10',
    text: 'text-amber-600 dark:text-amber-400',
    border: 'border-amber-500/20',
  },
  'Kidney Function Test': {
    bg: 'bg-blue-500/10',
    text: 'text-blue-600 dark:text-blue-400',
    border: 'border-blue-500/20',
  },
  'Liver Function Test': {
    bg: 'bg-emerald-500/10',
    text: 'text-emerald-600 dark:text-emerald-400',
    border: 'border-emerald-500/20',
  },
  'Thyroid Function Test': {
    bg: 'bg-indigo-500/10',
    text: 'text-indigo-600 dark:text-indigo-400',
    border: 'border-indigo-500/20',
  },
  'Blood Glucose Test': {
    bg: 'bg-cyan-500/10',
    text: 'text-cyan-600 dark:text-cyan-400',
    border: 'border-cyan-500/20',
  },
  'Vitamin Test': {
    bg: 'bg-purple-500/10',
    text: 'text-purple-600 dark:text-purple-400',
    border: 'border-purple-500/20',
  },
  Urinalysis: {
    bg: 'bg-teal-500/10',
    text: 'text-teal-600 dark:text-teal-400',
    border: 'border-teal-500/20',
  },
  'General Laboratory Report': {
    bg: 'bg-slate-500/10',
    text: 'text-slate-600 dark:text-slate-400',
    border: 'border-slate-500/20',
  },
  'Other Reports': {
    bg: 'bg-slate-500/10',
    text: 'text-slate-600 dark:text-slate-400',
    border: 'border-slate-500/20',
  },
};

export const ReportVaultView: React.FC<ReportVaultViewProps> = ({
  reports,
  loading,
  loadError,
  onRetry,
  onCompareReports,
  activeReportId,
  onSelectReport,
  onDeleteReport,
  onClearVault,
  onUpdateReportMetadata,
  onNavigate,
}) => {
  const { user } = useFirebaseAuth();
  const [actionError, setActionError] = useState<string | null>(null);
  const previewRequest = useRef(0);
  useEffect(() => () => { previewRequest.current++; }, []);
  const retained = (report: MedicalReport) => !!user && report.retainOriginalFile !== false && !!report.storageRef;
  const verifiedCount = (report: MedicalReport) => report.parameters.filter(p => p.verificationStatus === 'verified').length;
  const outsideCount = (report: MedicalReport) => report.parameters.filter(p => ['above_range', 'below_range', 'outside_range'].includes(p.classification || '')).length;
  const fileType = (report: MedicalReport) => report.sourceMimeType === 'application/pdf' ? 'PDF' : report.sourceMimeType?.startsWith('image/') ? report.sourceMimeType.slice(6).toUpperCase() : report.sourceFileName?.includes('.') ? report.sourceFileName.split('.').pop()?.toUpperCase() : 'Unknown';

  // Layout & Display Controls
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<VaultDateFilter>('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [sortBy, setSortBy] = useState<VaultSortOption>('report_date_desc');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = viewMode === 'grid' ? 6 : 10;

  // Multi-selection for comparison
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);

  // Modals & Action States
  const [editingReport, setEditingReport] = useState<MedicalReport | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<ReportCategory>('General Laboratory Report');
  const [editReportDate, setEditReportDate] = useState('');
  const [editLaboratory, setEditLaboratory] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingMetadata, setSavingMetadata] = useState(false);

  const [previewReport, setPreviewReport] = useState<MedicalReport | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [exportReport, setExportReport] = useState<MedicalReport | null>(null);
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || deleting || savingMetadata) return;
      setEditingReport(null);
      previewRequest.current++;
      setPreviewReport(null);
      setPreviewUrl(null);
      setConfirmDeleteId(null);
      setConfirmClearAll(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [deleting, savingMetadata]);

  // 1. Filter reports
  const filteredReports = useMemo(() => {
    return filterMedicalReports(reports, {
      searchQuery,
      category: selectedCategory,
      dateFilter,
      customStartDate,
      customEndDate,
    });
  }, [reports, searchQuery, selectedCategory, dateFilter, customStartDate, customEndDate]);

  // 2. Sort reports
  const sortedReports = useMemo(() => {
    return sortMedicalReports(filteredReports, sortBy);
  }, [filteredReports, sortBy]);

  // 3. Paginate reports
  const pagination = useMemo(() => {
    return paginateMedicalReports(sortedReports, currentPage, pageSize);
  }, [sortedReports, currentPage, pageSize]);

  // Reset page when filters change
  const handleFilterChange = (setter: () => void) => {
    setter();
    setCurrentPage(1);
  };

  // Compare selection toggle
  const toggleCompareSelection = (id: string) => {
    setSelectedForCompare((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 2) {
        return [prev[1], id];
      }
      return [...prev, id];
    });
  };

  // Launch comparison
  const handleLaunchComparison = () => {
    if (selectedForCompare.length === 2) {
      onCompareReports?.(selectedForCompare as [string, string]);
    }
  };

  // Open Edit Metadata Modal
  const handleOpenEditModal = (rep: MedicalReport) => {
    setActionError(null);
    setEditingReport(rep);
    setEditTitle(rep.title);
    setEditCategory(resolveReportCategory(rep));
    setEditReportDate(rep.reportDate || '');
    setEditLaboratory(rep.laboratoryName || '');
    setEditNotes(rep.unclassifiedNotes || '');
  };

  // Save Metadata Changes
  const handleSaveMetadata = async () => {
    if (!editingReport || !onUpdateReportMetadata) return;
    setActionError(null);
    if (!editTitle.trim() || editTitle.trim().length > 160) { setActionError('Title must contain 1–160 characters.'); return; }
    setSavingMetadata(true);
    try {
      if (onUpdateReportMetadata) {
        await onUpdateReportMetadata(editingReport.id, {
          title: editTitle.trim() || editingReport.title,
          category: editCategory,
          reportDate: editReportDate || editingReport.reportDate,
          laboratoryName: editLaboratory.trim(),
          unclassifiedNotes: editNotes.trim(),
        });
      }
      setEditingReport(null);
    } catch (err) {
      setActionError('Unable to save changes. Check the title and report date, then try again.');
    } finally {
      setSavingMetadata(false);
    }
  };

  // Open Document Preview Modal
  const handleOpenPreview = async (report: MedicalReport) => {
    if (!retained(report)) return;
    const requestId = ++previewRequest.current;
    setPreviewReport(report);
    setPreviewUrl(null);
    setActionError(null);
    setLoadingPreview(true);
    try {
      const url = await getSecureDocumentDownloadUrl(report.storageRef!, report.id);
      if (requestId === previewRequest.current) setPreviewUrl(url);
      else URL.revokeObjectURL(url);
    } catch (err) {
      if (requestId === previewRequest.current) setActionError('Unable to preview the original document. Check your connection and try again.');
    } finally {
      if (requestId === previewRequest.current) setLoadingPreview(false);
    }
  };

  const handleDownloadFile = async (report: MedicalReport) => {
    if (!retained(report)) return;
    setDownloadError(null);
    setDownloadingId(report.id);
    try {
      const url = await getSecureDocumentDownloadUrl(report.storageRef!, report.id);
      const link = document.createElement('a');
      link.href = url;
      link.download = report.sourceFileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setDownloadError('Unable to download the original document. Check your connection and try again.');
    } finally {
      setDownloadingId(null);
    }
  };

  // Handle Confirmed Deletion
  const handleDeleteConfirmed = async () => {
    if (!confirmDeleteId) return;
    setActionError(null);
    setDeleting(true);
    try {
      await onDeleteReport(confirmDeleteId);
      setConfirmDeleteId(null);
      setSelectedForCompare((prev) => prev.filter((id) => id !== confirmDeleteId));
    } catch (err) {
      setActionError('Unable to finish deletion. Your report remains available for retry.');
    } finally {
      setDeleting(false);
    }
  };

  // Handle Confirmed Vault Sanitization
  const handleClearAllConfirmed = async () => {
    if (!onClearVault) return;
    setActionError(null);
    setDeleting(true);
    try {
      await onClearVault();
      setConfirmClearAll(false);
      setSelectedForCompare([]);
    } catch (err) {
      setActionError('Unable to finish deleting all reports. Reload the vault and retry the remaining reports.');
    } finally {
      setDeleting(false);
    }
  };

  const reportToDelete = reports.find((r) => r.id === confirmDeleteId) || null;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20">
      {/* Top Header Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800/70 pb-5">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
              <FolderLock className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-[11px] font-semibold uppercase tracking-wider border border-cyan-500/20">
                  <UiText value={user ? 'Cloud Firestore Backed' : 'Interactive Playground'} />
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                <span className="font-mono text-xs text-slate-500">
                  <UiText value={reports.length} /> <UiText value={reports.length === 1 ? 'Report' : 'Reports'} /> <UiText value={"Registered"} /></span>
              </div>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
                <UiText value={"My Reports"} /></h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                <UiText value={"Authorized repository for verified clinical laboratory panels, original retained files, and biomarker extractions."} /></p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {reports.length > 0 && onClearVault && (
              <button
                type="button"
                onClick={() => { setActionError(null); setConfirmClearAll(true); }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-500/20 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span><UiText value={"Delete All Reports"} /></span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors cursor-pointer shadow-sm"
            >
              <UploadCloud className="w-4 h-4" />
              <span><UiText value={"Upload New Report"} /></span>
            </button>
          </div>
        </div>

        {/* Search, Filter & View Controls */}
        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            {/* Search Input */}
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleFilterChange(() => setSearchQuery(e.target.value))}
                aria-label={ui("Search reports by title, laboratory, notes or filename")}
                placeholder={ui("Search by report title, lab, notes, or filename...")}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] pl-10 pr-9 py-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => handleFilterChange(() => setSearchQuery(''))}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Category Dropdown */}
            <div className="md:col-span-3">
              <select
                value={selectedCategory}
                onChange={(e) => handleFilterChange(() => setSelectedCategory(e.target.value))}
                aria-label={ui("Filter by laboratory report category")}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3 py-2.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 cursor-pointer font-medium"
              >
                <option value="all"><UiText value={"All Report Categories ("} /><UiText value={reports.length} />)</option>
                {REPORT_CATEGORIES.map((cat) => {
                  const count = reports.filter((r) => resolveReportCategory(r) === cat).length;
                  return (
                    <option key={cat} value={cat}>
                      <UiText value={cat} /> (<UiText value={count} />)
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Sort Dropdown */}
            <div className="md:col-span-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as VaultSortOption)}
                aria-label={ui("Sort medical reports")}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3 py-2.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 cursor-pointer font-medium"
              >
                <option value="report_date_desc"><UiText value={"Report Date (Newest)"} /></option>
                <option value="report_date_asc"><UiText value={"Report Date (Oldest)"} /></option>
                <option value="upload_desc"><UiText value={"Upload Date (Newest)"} /></option>
                <option value="upload_asc"><UiText value={"Upload Date (Oldest)"} /></option>
                <option value="title_asc"><UiText value={"Title (A to Z)"} /></option>
                <option value="title_desc"><UiText value={"Title (Z to A)"} /></option>
                <option value="flagged_desc"><UiText value={"Outside Range (Highest)"} /></option>
                <option value="parameters_desc"><UiText value={"Biomarker Count"} /></option>
              </select>
            </div>

            {/* Grid / List View Toggle */}
            <div className="md:col-span-2 flex items-center justify-end gap-1.5 bg-slate-100 dark:bg-slate-800/60 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-[#0B1120] text-cyan-500 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
                title={ui("Grid view")}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span><UiText value={"Grid"} /></span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-[#0B1120] text-cyan-500 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
                title={ui("List view")}
              >
                <List className="w-3.5 h-3.5" />
                <span><UiText value={"List"} /></span>
              </button>
            </div>
          </div>

          {/* Date Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-400 flex items-center gap-1 mr-1 text-[11px]">
                <Calendar className="w-3.5 h-3.5" />
                <UiText value={"Timeline:"} /></span>
              {[
                { id: 'all', label: 'All Dates' },
                { id: '30d', label: 'Last 30 Days' },
                { id: '90d', label: 'Last 90 Days' },
                { id: '6m', label: 'Last 6 Months' },
                { id: '1y', label: 'Last Year' },
                { id: 'custom', label: 'Custom Range' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => handleFilterChange(() => setDateFilter(pill.id as VaultDateFilter))}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    dateFilter === pill.id
                      ? 'bg-cyan-500 text-slate-950 font-bold shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <UiText value={pill.label} />
                </button>
              ))}
            </div>

            {dateFilter === 'custom' && (
              <div className="flex items-center gap-2 text-xs">
                <input
                  type="date"
                  value={customStartDate}
                  aria-label={ui("Report date from")}
                  max={customEndDate || undefined}
                  onChange={(e) => handleFilterChange(() => setCustomStartDate(e.target.value))}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100"
                />
                <span className="text-slate-400"><UiText value={"to"} /></span>
                <input
                  type="date"
                  value={customEndDate}
                  aria-label={ui("Report date through")}
                  min={customStartDate || undefined}
                  onChange={(e) => handleFilterChange(() => setCustomEndDate(e.target.value))}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {(actionError || loadError) && <div role="alert" className="p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-600 text-sm"><UiText value={actionError || loadError} />{loadError && <button type="button" onClick={onRetry} className="ml-4 underline"><UiText value={"Retry"} /></button>}</div>}
      <p role="status" className="text-xs text-slate-500"><UiText value={filteredReports.length} /> <UiText value={"matching reports"} /><UiText value={searchQuery.trim() ? ` for “${searchQuery.trim()}”` : ''} /></p>
      {/* Download Error Banner */}
      {downloadError && (
        <div className="p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300 text-xs flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span><UiText value={downloadError} /></span>
          </div>
          <button
            type="button"
            onClick={() => setDownloadError(null)}
            className="text-slate-400 hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Multi-Select Compare Floating Pill */}
      {selectedForCompare.length > 0 && (
        <div className="p-3.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 dark:bg-cyan-950/40 flex items-center justify-between gap-4 text-xs shadow-md">
          <div className="flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-cyan-500 shrink-0" />
            <span className="text-slate-900 dark:text-slate-100 font-medium">
              <strong><UiText value={selectedForCompare.length} /></strong> <UiText value={"of 2 reports selected for longitudinal comparison"} /></span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedForCompare([])}
              className="px-3 py-1 rounded-lg text-xs text-slate-500 hover:text-slate-300"
            >
              <UiText value={"Clear"} /></button>
            <button
              type="button"
              disabled={selectedForCompare.length !== 2}
              onClick={handleLaunchComparison}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
            >
              <GitCompare className="w-3.5 h-3.5" />
              <span><UiText value={"Launch Side-by-Side Comparison"} /></span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {loading ? <div role="status" className="p-16 text-center"><Loader2 className="mx-auto animate-spin" /><UiText value={"Loading your reports…"} /></div> : loadError ? null : reports.length === 0 ? (
        // Empty State: No reports in vault
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-16 text-center max-w-xl mx-auto space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-500 flex items-center justify-center mx-auto mb-2">
            <FolderLock className="w-8 h-8" />
          </div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            <UiText value={"Clinical Vault Is Empty"} /></h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            <UiText value={"No diagnostic reports have been registered for this user profile. Upload a laboratory panel (PDF, PNG, JPG) to extract biomarkers and retain authenticated medical records."} /></p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 px-5 py-2.5 text-xs font-semibold text-slate-950 transition-colors shadow-sm cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              <span><UiText value={"Upload First Medical Report"} /></span>
            </button>
          </div>
        </div>
      ) : pagination.items.length === 0 ? (
        // Empty State: Search or filter yielded 0 results
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-12 text-center max-w-lg mx-auto space-y-3 shadow-sm">
          <Search className="w-10 h-10 text-slate-400 mx-auto" />
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            <UiText value={"No Matching Reports Found"} /></h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            <UiText value={"No reports in your vault match the specified search query or category filters."} /></p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
              setDateFilter('all');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span><UiText value={"Reset Search & Filters"} /></span>
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        // GRID VIEW: Modern responsive medical report cards
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {pagination.items.map((report) => {
            const isActive = report.id === activeReportId;
            const category = resolveReportCategory(report);
            const categoryStyle = CATEGORY_COLORS[category] || CATEGORY_COLORS['General Laboratory Report'];
            const outsideRangeCount = outsideCount(report);
            const isSelectedForCompare = selectedForCompare.includes(report.id);
            const isPdf = report.sourceFileName?.toLowerCase().endsWith('.pdf') || report.sourceMimeType === 'application/pdf';

            return (
              <motion.div
                key={report.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15 }}
                className={`rounded-2xl border bg-white dark:bg-[#0B1120] p-5 shadow-sm transition-all flex flex-col justify-between ${
                  isActive
                    ? 'border-cyan-500/80 ring-2 ring-cyan-500/10'
                    : 'border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div>
                  {/* Card Header: Category & File Type */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${categoryStyle.bg} ${categoryStyle.text} ${categoryStyle.border} truncate max-w-[170px]`}
                    >
                      <UiText value={category} />
                    </span>

                    <div className="flex items-center gap-1.5">
                      {/* Compare Checkbox */}
                      <button
                        type="button"
                        onClick={() => toggleCompareSelection(report.id)}
                        className={`p-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                          isSelectedForCompare
                            ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                            : 'border-slate-200 dark:border-slate-800 text-slate-400 hover:text-cyan-500'
                        }`}
                        title={isSelectedForCompare ? 'Selected for comparison' : 'Select for comparison'}
                      >
                        <GitCompare className="w-3.5 h-3.5" />
                      </button>

                      {/* File format badge */}
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-500">
                        {isPdf ? (
                          <>
                            <FileText className="w-3 h-3 text-rose-500" />
                            <UiText value={"PDF"} /></>
                        ) : (
                          <>
                            <ImageIcon className="w-3 h-3 text-cyan-500" />
                            <UiText value={fileType(report)} />
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Title & Metadata */}
                  <div className="space-y-1">
                    <h3
                      onClick={() => {
                        onSelectReport(report.id);
                        onNavigate('analysis');
                      }}
                      className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 hover:text-cyan-500 dark:hover:text-cyan-400 transition-colors line-clamp-2 cursor-pointer"
                      title={report.title}
                    >
                      <UiText value={report.title} />
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      <UiText value={report.laboratoryName || 'Laboratory not specified'} /> •<UiText value={' '} />
                      <span className="font-mono text-slate-400"><UiText value={report.sourceFileName} /></span>
                    </p>
                  </div>

                  <p className="mt-2 text-xs text-slate-500"><UiText value={"Analysis:"} /><UiText value={report.processingStatus || "Unknown"} /></p>
                  {/* Dates & Metrics */}
                  <div className="mt-4 p-3 rounded-xl bg-slate-50 dark:bg-[#070C18] border border-slate-200/60 dark:border-slate-800/60 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400 text-[11px] flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        <UiText value={"Report Date:"} /></span>
                      <span className="font-semibold text-slate-700 dark:text-slate-200 font-mono text-[11px]">
                        <UiText value={formatReportDate(report.reportDate)} />
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400 text-[11px]"><UiText value={"Upload Date:"} /></span>
                      <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                        <UiText value={formatReportDate(report.uploadedAt)} />
                      </span>
                    </div>

                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-xs">
                      <span className="font-mono text-cyan-600 dark:text-cyan-400 font-semibold text-[11px]">
                        <UiText value={verifiedCount(report)} /> <UiText value={"Verified parameters"} /></span>

                      {outsideRangeCount > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-[10px] font-semibold font-mono">
                          <AlertTriangle className="w-3 h-3" />
                          <UiText value={outsideRangeCount} /> <UiText value={"Outside Range"} /></span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-semibold font-mono">
                          <Check className="w-3 h-3" />
                          <UiText value={"0 Outside Range"} /></span>
                      )}
                    </div>
                  </div>

                  {/* Database Origin */}
                  <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400 font-mono">

                    {isActive && (
                      <span className="text-cyan-600 dark:text-cyan-400 font-bold">
                        <UiText value={"ACTIVE IN 3D"} /></span>
                    )}
                  </div>
                </div>

                {/* Card Action Toolbar */}
                <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-slate-800/70 flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectReport(report.id);
                        onNavigate('analysis');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer shadow-xs"
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <span><UiText value={"Analyze"} /></span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectReport(report.id);
                        onNavigate('anatomy');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 text-xs font-semibold transition-colors cursor-pointer"
                      title={ui("Explore My Report in 3D")}
                    >
                      <span><UiText value={"Explore in 3D"} /></span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={!retained(report)}
                      onClick={() => handleOpenPreview(report)}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-cyan-500 hover:border-cyan-500/30 transition-colors cursor-pointer"
                      title={retained(report) ? "Preview original document" : "Original document not retained"}
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={!retained(report) || downloadingId === report.id}
                      onClick={() => handleDownloadFile(report)}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-cyan-500 hover:border-cyan-500/30 transition-colors cursor-pointer disabled:opacity-50"
                      title={ui("Download original document")}
                    >
                      {downloadingId === report.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-500" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setExportReport(report)}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-cyan-500 hover:border-cyan-500/30 transition-colors cursor-pointer"
                      title={ui("Export printable medical PDF")}
                    >
                      <FileDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(report)}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-cyan-500 hover:border-cyan-500/30 transition-colors cursor-pointer"
                      title={ui("Edit report metadata")}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => { setActionError(null); setConfirmDeleteId(report.id); }}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-400 hover:text-rose-500 hover:border-rose-500/30 transition-colors cursor-pointer"
                      title={ui("Delete report permanently")}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        // LIST VIEW: Dense table layout
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50/50 dark:bg-[#070C18]/50">
                  <th className="py-3 px-4 font-semibold w-10"><UiText value={"Compare"} /></th>
                  <th className="py-3 px-4 font-semibold"><UiText value={"Report Title & Category"} /></th>
                  <th className="py-3 px-3 font-semibold"><UiText value={"Report Date"} /></th>
                  <th className="py-3 px-3 font-semibold"><UiText value={"Upload Date"} /></th>
                  <th className="py-3 px-3 font-semibold"><UiText value={"Format"} /></th>
                  <th className="py-3 px-3 font-semibold"><UiText value={"Analysis status"} /></th>
                  <th className="py-3 px-3 font-semibold text-right"><UiText value={"Verified parameters"} /></th>
                  <th className="py-3 px-3 font-semibold text-right"><UiText value={"Outside Range"} /></th>
                  <th className="py-3 pr-4 pl-3 font-semibold text-right"><UiText value={"Actions"} /></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {pagination.items.map((report) => {
                  const isActive = report.id === activeReportId;
                  const category = resolveReportCategory(report);
                  const categoryStyle = CATEGORY_COLORS[category] || CATEGORY_COLORS['General Laboratory Report'];
                  const outsideRangeCount = outsideCount(report);
                  const isSelectedForCompare = selectedForCompare.includes(report.id);
                  const isPdf = report.sourceFileName?.toLowerCase().endsWith('.pdf') || report.sourceMimeType === 'application/pdf';

                  return (
                    <tr
                      key={report.id}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors ${
                        isActive ? 'bg-cyan-500/5' : ''
                      }`}
                    >
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => toggleCompareSelection(report.id)}
                          className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                            isSelectedForCompare
                              ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                              : 'border-slate-200 dark:border-slate-800 text-slate-400 hover:text-cyan-500'
                          }`}
                          title={ui("Select for comparison")}
                        >
                          <GitCompare className="w-3.5 h-3.5" />
                        </button>
                      </td>

                      <td className="py-3 px-4 min-w-[240px]">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectReport(report.id);
                              onNavigate('analysis');
                            }}
                            className="font-display font-bold text-slate-900 dark:text-slate-100 hover:text-cyan-500 text-left cursor-pointer"
                          >
                            <UiText value={report.title} />
                          </button>
                          {isActive && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-cyan-500 text-slate-950 font-bold shrink-0">
                              <UiText value={"ACTIVE"} /></span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`px-2 py-0.2 rounded-full text-[9px] font-semibold border ${categoryStyle.bg} ${categoryStyle.text} ${categoryStyle.border}`}>
                            <UiText value={category} />
                          </span>
                          <span className="text-[11px] text-slate-400 truncate max-w-[180px]">
                            <UiText value={report.laboratoryName || 'Laboratory not specified'} />
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <UiText value={formatReportDate(report.reportDate)} />
                      </td>

                      <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        <UiText value={formatReportDate(report.uploadedAt)} />
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-500">
                          {isPdf ? (
                            <>
                              <FileText className="w-3 h-3 text-rose-500" />
                              <UiText value={"PDF"} /></>
                          ) : (
                            <>
                              <ImageIcon className="w-3 h-3 text-cyan-500" />
                              <UiText value={fileType(report)} />
                            </>
                          )}
                        </span>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap"><UiText value={report.processingStatus || "Unknown"} /></td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-cyan-600 dark:text-cyan-400 whitespace-nowrap">
                        <UiText value={verifiedCount(report)} />
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        {outsideRangeCount > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-[10px] font-semibold font-mono">
                            <UiText value={outsideRangeCount} />
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-semibold font-mono">
                            0
                          </span>
                        )}
                      </td>

                      <td className="py-3 pr-4 pl-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectReport(report.id);
                              onNavigate('analysis');
                            }}
                            className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500/20 transition-colors cursor-pointer"
                            title={ui("Analyze in 3D")}
                          >
                            <Activity className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={!retained(report)}
                      onClick={() => handleOpenPreview(report)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-cyan-500 transition-colors cursor-pointer"
                            title={retained(report) ? "Preview original document" : "Original document not retained"}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={!retained(report) || downloadingId === report.id}
                            onClick={() => handleDownloadFile(report)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-cyan-500 transition-colors cursor-pointer"
                            title={ui("Download original file")}
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setExportReport(report)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-cyan-500 transition-colors cursor-pointer"
                            title={ui("Export printable medical PDF")}
                          >
                            <FileDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(report)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-cyan-500 transition-colors cursor-pointer"
                            title={ui("Edit metadata")}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => { setActionError(null); setConfirmDeleteId(report.id); }}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                            title={ui("Delete")}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Controls */}
      {pagination.totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-xs">
          <p className="text-slate-500 dark:text-slate-400 font-mono">
            <UiText value={"Showing"} /><strong className="text-slate-700 dark:text-slate-200"><UiText value={pagination.startIndex + 1} /></strong> -<UiText value={' '} />
            <strong className="text-slate-700 dark:text-slate-200"><UiText value={pagination.endIndex} /></strong> <UiText value={"of"} /><UiText value={' '} />
            <strong className="text-slate-700 dark:text-slate-200"><UiText value={pagination.totalItems} /></strong> <UiText value={"reports"} /></p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pagination.currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
              title={ui("Previous page")}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {Array.from({ length: pagination.totalPages }).map((_, idx) => {
              const pageNum = idx + 1;
              if (pageNum !== 1 && pageNum !== pagination.totalPages && Math.abs(pageNum - pagination.currentPage) > 2) return null;
              const isCurrent = pageNum === pagination.currentPage;
              return (
                <button
                  key={pageNum}
                  aria-current={isCurrent ? 'page' : undefined}
                  type="button"
                  onClick={() => setCurrentPage(pageNum)}
                  className={`w-8 h-8 rounded-lg font-mono font-bold text-xs transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-cyan-500 text-slate-950 shadow-xs'
                      : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <UiText value={pageNum} />
                </button>
              );
            })}

            <button
              type="button"
              disabled={pagination.currentPage >= pagination.totalPages}
              onClick={() => setCurrentPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
              title={ui("Next page")}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* MODAL 1: Edit Report Metadata */}
      {editingReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="relative w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 shadow-2xl text-slate-900 dark:text-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/70 pb-3">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-cyan-500" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  <UiText value={"Edit Report Metadata"} /></h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingReport(null)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && <p role="alert" className="text-sm text-rose-500"><UiText value={actionError} /></p>}
            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  <UiText value={"Report Title"} /></label>
                <input
                  type="text"
                  maxLength={160}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                  placeholder={ui("e.g. Comprehensive Metabolic Panel")}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    <UiText value={"Report Category"} /></label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as ReportCategory)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                  >
                    {REPORT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        <UiText value={cat} />
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    <UiText value={"Report Date"} /></label>
                  <input
                    type="date"
                    value={editReportDate}
                    onChange={(e) => setEditReportDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  <UiText value={"Laboratory / Diagnostic Center Name"} /></label>
                <input
                  type="text"
                  maxLength={120}
                  value={editLaboratory}
                  onChange={(e) => setEditLaboratory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                  placeholder={ui("e.g. BioReference Laboratories")}
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  <UiText value={"Clinical Notes / Observations"} /></label>
                <textarea
                  rows={3}
                  maxLength={3000}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                  placeholder={ui("Optional patient notes or clinician remarks...")}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800/70">
              <button
                type="button"
                disabled={savingMetadata}
                onClick={() => setEditingReport(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <UiText value={"Cancel"} /></button>
              <button
                type="button"
                disabled={savingMetadata}
                onClick={handleSaveMetadata}
                className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {savingMetadata ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span><UiText value={"Saving Changes..."} /></span>
                  </>
                ) : (
                  <span><UiText value={"Save Metadata"} /></span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Document Preview */}
      {previewReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] shadow-2xl text-slate-900 dark:text-slate-100 overflow-hidden">
            {/* Header */}
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-500">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    <UiText value={previewReport.title} />
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    <UiText value={"File:"} /><span className="font-mono"><UiText value={previewReport.sourceFileName} /></span> <UiText value={"• Date:"} /><UiText value={formatReportDate(previewReport.reportDate)} />
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadFile(previewReport)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span><UiText value={"Download"} /></span>
                </button>
                <button
                  type="button"
                  onClick={() => { previewRequest.current++; setPreviewReport(null); setPreviewUrl(null); }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Viewer Body */}
            <div className="flex-1 overflow-y-auto p-6 bg-slate-50 dark:bg-[#070C18]">
              {loadingPreview ? (
                <div className="py-20 text-center">
                  <Loader2 className="w-8 h-8 animate-spin text-cyan-500 mx-auto mb-3" />
                  <p className="text-xs text-slate-400"><UiText value={"Loading secure document preview..."} /></p>
                </div>
              ) : previewUrl ? (
                <div className="w-full h-[600px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white">
                  <iframe
                    src={previewUrl}
                    sandbox="allow-same-origin"
                    title={ui("Medical Document Preview")}
                    className="w-full h-full"
                  />
                </div>
              ) : (
                <p role="alert" className="text-sm text-rose-500"><UiText value={actionError || "Original document is unavailable."} /></p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Permanent Delete Confirmation */}
      {confirmDeleteId && reportToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="relative w-full max-w-md rounded-2xl border border-rose-500/40 bg-white dark:bg-[#0B1222] p-6 shadow-2xl text-slate-900 dark:text-slate-100 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-500 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  <UiText value={"Permanently Delete Medical Report?"} /></h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  <UiText value={"You are about to permanently purge"} /><UiText value={' '} />
                  <strong className="text-slate-800 dark:text-slate-200"><UiText value={reportToDelete.title} /></strong><UiText value={' '} />
                  <UiText value={"from the clinical database, including all associated laboratory biomarker rows, analysis summaries, and Cloud Storage files."} /></p>
              </div>
            </div>

            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] text-[11px] font-mono text-slate-500 dark:text-slate-400">

              <UiText value={"This cannot be undone. Retained originals and linked report chats are also deleted."} /></div>

            {actionError && <p role="alert" className="text-sm text-rose-500"><UiText value={actionError} /></p>}
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <UiText value={"Cancel"} /></button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteConfirmed}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span><UiText value={"Purging from Database..."} /></span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span><UiText value={"Confirm Permanent Deletion"} /></span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Sanitize Entire Vault Confirmation */}
      {confirmClearAll && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="relative w-full max-w-md rounded-2xl border border-rose-500/40 bg-white dark:bg-[#0B1222] p-6 shadow-2xl text-slate-900 dark:text-slate-100 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-500 shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  <UiText value={"Permanently Delete All Reports?"} /></h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  <UiText value={"This will permanently delete all"} /><UiText value={reports.length} /> <UiText value={"medical reports, biomarker records, chat sessions, and Cloud Storage files belonging to your user account."} /></p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmClearAll(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                <UiText value={"Cancel"} /></button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleClearAllConfirmed}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span><UiText value={"Sanitizing Vault..."} /></span>
                  </>
                ) : (
                  <span><UiText value={"Purge All Records"} /></span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {exportReport && (
        <PdfExportModal
          isOpen={!!exportReport}
          onClose={() => setExportReport(null)}
          report={exportReport}
          allReports={reports}
          defaultExportType="full"
        />
      )}
    </div>
  );
};
