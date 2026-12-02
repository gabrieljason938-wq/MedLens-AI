import { UiText, ui } from '../../i18n/UiText';
import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
} from 'recharts';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  FileDown,
  FileText,
  Filter,
  GitCompare,
  HelpCircle,
  Info,
  Layers,
  Minus,
  Printer,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UploadCloud,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useFirebaseAuth } from '../../context/FirebaseContext';
import { SYSTEM_META_MAP } from '../../data/anatomicalSystems';
import { compareMedicalReports } from '../../services/reportComparisonService';
import { PdfExportModal } from '../modals/PdfExportModal';
import type {
  AnatomicalSystemId,
  DetailedParameterDelta,
  DetailedReportComparison,
  LabParameter,
  MedicalReport,
  NavRoute,
  ParameterStatus,
} from '../../types/medical';
import { formatReportDate } from '../../utils/formatters';

interface CompareReportsViewProps {
  reports: MedicalReport[];
  initialReportIds?: [string, string];
  onNavigate: (route: NavRoute) => void;
  onSelectSystemAndExplore?: (system: AnatomicalSystemId, parameter?: LabParameter) => void;
  onSelectReport?: (reportId: string) => void;
  isDark?: boolean;
}

const STATUS_BADGE_STYLES: Record<ParameterStatus, { label: string; badge: string; dot: string }> = {
  optimal: {
    label: 'Optimal',
    badge: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
    dot: 'bg-emerald-500',
  },
  borderline: {
    label: 'Borderline',
    badge: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30',
    dot: 'bg-amber-500',
  },
  high: {
    label: 'High',
    badge: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30',
    dot: 'bg-rose-500',
  },
  low: {
    label: 'Low',
    badge: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/30',
    dot: 'bg-cyan-500',
  },
  critical: {
    label: 'Critical',
    badge: 'bg-red-500/20 text-red-600 dark:text-red-400 border-red-500/50',
    dot: 'bg-red-500',
  },
};

const TRANSITION_BADGE_STYLES: Record<
  DetailedParameterDelta['statusShift'],
  { label: string; bg: string; text: string; border: string }
> = {
  improved: {
    label: 'Returned to Range',
    bg: 'bg-emerald-500/10',
    text: 'text-emerald-600 dark:text-emerald-400',
    border: 'border-emerald-500/30',
  },
  worsened: {
    label: 'Shifted Outside Range',
    bg: 'bg-rose-500/10',
    text: 'text-rose-600 dark:text-rose-400',
    border: 'border-rose-500/30',
  },
  stable_normal: {
    label: 'Optimal Maintained',
    bg: 'bg-cyan-500/10',
    text: 'text-cyan-600 dark:text-cyan-400',
    border: 'border-cyan-500/30',
  },
  stable_abnormal: {
    label: 'Persistently Deviant',
    bg: 'bg-amber-500/10',
    text: 'text-amber-600 dark:text-amber-400',
    border: 'border-amber-500/30',
  },
  new: {
    label: 'Newly Tested Assay',
    bg: 'bg-purple-500/10',
    text: 'text-purple-600 dark:text-purple-400',
    border: 'border-purple-500/30',
  },
  omitted: {
    label: 'Not Re-tested',
    bg: 'bg-slate-500/10',
    text: 'text-slate-600 dark:text-slate-400',
    border: 'border-slate-500/30',
  },
  unclassified: {
    label: 'Non-Comparable Assay',
    bg: 'bg-slate-500/10',
    text: 'text-slate-500 dark:text-slate-400',
    border: 'border-slate-500/30',
  },
};

export const CompareReportsView: React.FC<CompareReportsViewProps> = ({
  reports,
  initialReportIds,
  onNavigate,
  onSelectSystemAndExplore,
  onSelectReport,
  isDark = true,
}) => {
  const { user } = useFirebaseAuth();

  // Validate ownership: only include reports belonging to authenticated user if authenticated
  const authorizedReports = useMemo(() => {
    if (user) {
      return reports.filter((r) => !r.ownerId || r.ownerId === user.uid);
    }
    return reports;
  }, [reports, user]);

  // Sort available reports by date descending for dropdowns
  const sortedReports = useMemo(() => {
    return [...authorizedReports].sort((a, b) => {
      const da = new Date(a.reportDate || '1970-01-01').getTime();
      const db = new Date(b.reportDate || '1970-01-01').getTime();
      return db - da;
    });
  }, [authorizedReports]);

  // Default selection: baseline is second most recent (or first), current is most recent
  const [reportIdA, setReportIdA] = useState<string>(
    initialReportIds?.[0] || sortedReports[1]?.id || sortedReports[0]?.id || ''
  );
  const [reportIdB, setReportIdB] = useState<string>(
    initialReportIds?.[1] || sortedReports[0]?.id || ''
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [showExportModal, setShowExportModal] = useState(false);
  const [filterShift, setFilterShift] = useState<string>('all');
  const [chartCategory, setChartCategory] = useState<string>('all');
  const [viewSection, setViewSection] = useState<'all' | 'panels' | 'chart' | 'cards' | 'matrix'>('all');

  // Handle case where fewer than 2 reports are available
  if (authorizedReports.length < 2) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-12 text-center max-w-2xl mx-auto shadow-sm">
        <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center mx-auto mb-4 border border-cyan-500/20">
          <GitCompare className="w-8 h-8" />
        </div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
          <UiText value={"Longitudinal Report Comparison"} /></h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          <UiText value={"MedLens AI requires at least two analyzed laboratory panels from your report history to perform side-by-side biomarker comparisons, reference range shift analysis, and delta trajectory calculations."} /></p>
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 px-5 py-2.5 text-xs font-semibold text-slate-950 transition-colors shadow-sm cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            <UiText value={"Upload Follow-Up Report"} /></button>
          <button
            type="button"
            onClick={() => onNavigate('vault')}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <UiText value={"View My Reports"} /></button>
        </div>
      </div>
    );
  }

  // Retrieve selected report objects from authorized reports
  const reportA = authorizedReports.find((r) => r.id === reportIdA) || sortedReports[1] || sortedReports[0];
  const reportB = authorizedReports.find((r) => r.id === reportIdB) || sortedReports[0];

  // Run comprehensive comparative engine
  const comparison: DetailedReportComparison = useMemo(() => {
    return compareMedicalReports(reportA, reportB);
  }, [reportA, reportB]);

  // Days elapsed between panels
  const daysElapsed = useMemo(() => {
    const da = new Date(comparison.earlierReport.reportDate || '1970-01-01').getTime();
    const db = new Date(comparison.laterReport.reportDate || '1970-01-01').getTime();
    return Math.round(Math.abs(db - da) / (1000 * 60 * 60 * 24));
  }, [comparison]);

  // Swap reports
  const handleSwap = () => {
    setReportIdA(reportIdB);
    setReportIdB(reportIdA);
  };

  // Filter deltas for cards and table
  const filteredDeltas = useMemo(() => {
    return comparison.deltas.filter((d) => {
      const matchesSearch =
        d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.canonicalName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.organTarget.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.category.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;

      if (filterShift === 'all') return true;
      if (filterShift === 'changed') {
        return d.direction === 'increased' || d.direction === 'decreased';
      }
      if (filterShift === 'improved') return d.statusShift === 'improved';
      if (filterShift === 'worsened') return d.statusShift === 'worsened';
      if (filterShift === 'stable') return d.statusShift === 'stable_normal' || d.statusShift === 'stable_abnormal';
      if (filterShift === 'new') return d.direction === 'newly_available';
      if (filterShift === 'missing') return d.direction === 'missing';
      if (filterShift === 'non_comparable') return d.direction === 'non_comparable';

      return true;
    });
  }, [comparison.deltas, searchQuery, filterShift]);

  // Available categories for Bar Chart
  const availableCategories = useMemo(() => {
    const cats = new Set<string>();
    comparison.deltas.forEach((d) => {
      if (d.previousValue !== null && d.currentValue !== null && d.direction !== 'non_comparable') {
        cats.add(d.category);
      }
    });
    return Array.from(cats);
  }, [comparison.deltas]);

  // Chart data: comparable numeric biomarkers
  const chartData = useMemo(() => {
    return comparison.deltas
      .filter((d) => {
        if (d.previousValue === null || d.currentValue === null || d.direction === 'non_comparable') {
          return false;
        }
        if (chartCategory !== 'all' && d.category !== chartCategory) {
          return false;
        }
        return true;
      })
      .map((d) => ({
        name: d.name.length > 16 ? d.name.slice(0, 14) + '…' : d.name,
        fullName: d.name,
        category: d.category,
        unit: d.unit,
        earlierValue: d.previousValue,
        laterValue: d.currentValue,
        absChange: d.absoluteChange,
        pctChange: d.percentageChange,
        statusShift: d.statusShift,
      }));
  }, [comparison.deltas, chartCategory]);

  // Trigger browser print
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-16 print-container">
      {/* Inline Print Stylesheet */}
      <style><UiText value={`
        @media print {
          nav, header, aside, .no-print, button, select, input {
            display: none !important;
          }
          body {
            background: #ffffff !important;
            color: #0f172a !important;
          }
          .print-container {
            padding: 0 !important;
            margin: 0 !important;
            max-width: 100% !important;
          }
          .print-card {
            border: 1px solid #cbd5e1 !important;
            background: #ffffff !important;
            color: #0f172a !important;
            box-shadow: none !important;
            page-break-inside: avoid;
          }
          .print-show {
            display: block !important;
          }
        }
      `} /></style>

      {/* Dedicated Printable Clinical Header */}
      <div className="hidden print-show mb-6 pb-4 border-b-2 border-slate-300">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-mono font-bold tracking-widest text-cyan-700 uppercase"><UiText value={"MedLens AI Diagnostic Intelligence"} /></div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight mt-0.5"><UiText value={"Longitudinal Medical Report Comparison"} /></h1>
            <p className="text-xs text-slate-600 mt-0.5"><UiText value={"Automated Trajectory & Reference Range Status Transition Analysis"} /></p>
          </div>
          <div className="text-right text-xs font-mono text-slate-500">
            <div><UiText value={"Generated:"} /><UiText value={new Date().toLocaleDateString()} /></div>
            <div><UiText value={"Patient Ref:"} /><UiText value={comparison.laterReport.patientReference || comparison.earlierReport.patientReference || 'Confidential'} /></div>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-4 text-xs font-mono bg-slate-100 p-2.5 rounded-lg border border-slate-200">
          <div>
            <span className="font-bold text-slate-700"><UiText value={"Baseline Panel:"} /></span> <UiText value={comparison.earlierReport.title} /> (<UiText value={formatReportDate(comparison.earlierReport.reportDate)} />)
          </div>
          <div>
            <span className="font-bold text-slate-700"><UiText value={"Follow-Up Panel:"} /></span> <UiText value={comparison.laterReport.title} /> (<UiText value={formatReportDate(comparison.laterReport.reportDate)} />)
          </div>
        </div>
      </div>

      {/* Top Header & Report Selectors */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 shadow-sm no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800/70 pb-5">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-[11px] font-semibold uppercase tracking-wider mb-2 border border-cyan-500/20">
              <GitCompare className="w-3.5 h-3.5" />
              <UiText value={"Comparative Diagnostics"} /></div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              <UiText value={"Side-by-Side Medical Report Comparison"} /></h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              <UiText value={"Longitudinal delta trajectory engine with strict measurement-unit validation and automated chronological sorting."} /></p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 px-4 py-2.5 text-xs font-semibold text-slate-950 transition-colors cursor-pointer shadow-sm"
              title={ui("Generate and export comparative medical report as PDF")}
            >
              <FileDown className="w-4 h-4" />
              <span><UiText value={"Export Comparison PDF"} /></span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer shadow-sm"
              title={ui("Print browser view")}
            >
              <Printer className="w-4 h-4 text-cyan-500" />
              <span><UiText value={"Print View"} /></span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 px-4 py-2.5 text-xs font-semibold text-slate-950 transition-colors cursor-pointer shadow-sm"
            >
              <UploadCloud className="w-4 h-4" />
              <UiText value={"Upload New Panel"} /></button>
          </div>
        </div>

        {/* Dropdown Selectors */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <UiText value={"Panel A (Selected Report)"} /></label>
            <select
              value={reportIdA}
              onChange={(e) => setReportIdA(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3.5 py-2.5 text-xs text-slate-900 dark:text-slate-100 font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            >
              {sortedReports.map((r) => (
                <option key={`a-${r.id}`} value={r.id}>
                  <UiText value={formatReportDate(r.reportDate)} /> — <UiText value={r.title} />
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-center md:pt-5">
            <button
              type="button"
              onClick={handleSwap}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/60 hover:bg-cyan-500/10 hover:border-cyan-500/30 text-slate-600 dark:text-slate-300 transition-all cursor-pointer shadow-sm"
              title={ui("Swap report selection")}
            >
              <ArrowLeftRight className="w-4 h-4 text-cyan-500" />
            </button>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <UiText value={"Panel B (Selected Report)"} /></label>
            <select
              value={reportIdB}
              onChange={(e) => setReportIdB(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3.5 py-2.5 text-xs text-slate-900 dark:text-slate-100 font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            >
              {sortedReports.map((r) => (
                <option key={`b-${r.id}`} value={r.id}>
                  <UiText value={formatReportDate(r.reportDate)} /> — <UiText value={r.title} />
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Chronological alignment confirmation banner */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#070C18] border border-slate-200/80 dark:border-slate-800/80 text-xs">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Clock className="w-4 h-4 text-cyan-500 shrink-0" />
            <span>
              <strong><UiText value={"Chronological Alignment:"} /></strong> <UiText value={"Baseline:"} /><UiText value={' '} />
              <span className="text-cyan-600 dark:text-cyan-400 font-mono font-semibold">
                <UiText value={formatReportDate(comparison.earlierReport.reportDate)} />
              </span><UiText value={' '} />
              <UiText value={"➔ Follow-up:"} /><UiText value={' '} />
              <span className="text-cyan-600 dark:text-cyan-400 font-mono font-semibold">
                <UiText value={formatReportDate(comparison.laterReport.reportDate)} />
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[11px]">
              <UiText value={daysElapsed} /> <UiText value={"days elapsed"} /></span>
            {reportIdA === reportIdB && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/30 text-[11px] font-semibold flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                <UiText value={"Comparing identical report"} /></span>
            )}
          </div>
        </div>
      </div>

      {/* Comparison Results or Insufficient Data State */}
      {reportA.id === reportB.id ? (
        <div className="rounded-2xl border border-amber-500/30 bg-white dark:bg-[#0B1120] p-12 text-center max-w-xl mx-auto space-y-4 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto border border-amber-500/20">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            <UiText value={"Identical Report Selected"} /></h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
            <UiText value={"Both panels currently point to the same medical report ("} /><strong><UiText value={reportA.title} /></strong><UiText value={"). Please select two distinct laboratory reports from your report history above to compute longitudinal biomarker deltas and status shifts."} /></p>
        </div>
      ) : (
        <>
          {/* KPI Counters Summary Card */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] text-center shadow-sm">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400"><UiText value={"Directly Compared"} /></p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100">
            <UiText value={comparison.comparableCount} />
          </p>
          <span className="mt-1 inline-block text-[10px] text-slate-400"><UiText value={"Standardized"} /></span>
        </div>

        <div className="p-4 rounded-xl border border-rose-500/20 bg-rose-500/5 dark:bg-rose-500/10 text-center shadow-sm">
          <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 flex items-center justify-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" />
            <UiText value={"Increased"} /></p>
          <p className="mt-1 font-mono text-2xl font-bold text-rose-600 dark:text-rose-400">
            <UiText value={comparison.increasedCount} />
          </p>
          <span className="mt-1 inline-block text-[10px] text-rose-500/80"><UiText value={"Higher level"} /></span>
        </div>

        <div className="p-4 rounded-xl border border-cyan-500/20 bg-cyan-500/5 dark:bg-cyan-500/10 text-center shadow-sm">
          <p className="text-[11px] font-medium text-cyan-600 dark:text-cyan-400 flex items-center justify-center gap-1">
            <TrendingDown className="w-3.5 h-3.5" />
            <UiText value={"Decreased"} /></p>
          <p className="mt-1 font-mono text-2xl font-bold text-cyan-600 dark:text-cyan-400">
            <UiText value={comparison.decreasedCount} />
          </p>
          <span className="mt-1 inline-block text-[10px] text-cyan-500/80"><UiText value={"Lower level"} /></span>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] text-center shadow-sm">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1">
            <Minus className="w-3.5 h-3.5" />
            <UiText value={"Unchanged"} /></p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-700 dark:text-slate-200">
            <UiText value={comparison.unchangedCount} />
          </p>
          <span className="mt-1 inline-block text-[10px] text-slate-400"><UiText value={"Steady baseline"} /></span>
        </div>

        <div className="p-4 rounded-xl border border-purple-500/20 bg-purple-500/5 dark:bg-purple-500/10 text-center shadow-sm">
          <p className="text-[11px] font-medium text-purple-600 dark:text-purple-400 flex items-center justify-center gap-1">
            <Sparkles className="w-3.5 h-3.5" />
            <UiText value={"Newly Tested"} /></p>
          <p className="mt-1 font-mono text-2xl font-bold text-purple-600 dark:text-purple-400">
            <UiText value={comparison.newlyAvailableCount} />
          </p>
          <span className="mt-1 inline-block text-[10px] text-purple-500/80"><UiText value={"Only in follow-up"} /></span>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] text-center shadow-sm">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1">
            <AlertCircle className="w-3.5 h-3.5" />
            <UiText value={"Not Re-tested"} /></p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-600 dark:text-slate-400">
            <UiText value={comparison.missingCount} />
          </p>
          <span className="mt-1 inline-block text-[10px] text-slate-400"><UiText value={"Baseline only"} /></span>
        </div>

        <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 dark:bg-amber-500/10 text-center shadow-sm col-span-2 sm:col-span-1">
          <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400 flex items-center justify-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" />
            <UiText value={"Incompatible"} /></p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-600 dark:text-amber-400">
            <UiText value={comparison.nonComparableCount} />
          </p>
          <span className="mt-1 inline-block text-[10px] text-amber-500/80"><UiText value={"Unit mismatch"} /></span>
        </div>
      </div>

      {/* AI Comparison Summary Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 shadow-sm print-card space-y-6">
        <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800/70 pb-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 text-cyan-500 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              <UiText value={"Grounded Longitudinal Clinical Synthesis"} /></h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <UiText value={"Deterministic comparative intelligence derived exclusively from verified laboratory values."} /></p>
          </div>
        </div>

        {/* Executive Overview */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#070C18] border border-slate-200/80 dark:border-slate-800/80">
          <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-cyan-500" />
            <UiText value={"Executive Comparative Overview"} /></h3>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <UiText value={comparison.aiSummary.executiveOverview} />
          </p>
        </div>

        {/* Key Differences & Status Transitions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#070C18] border border-slate-200/80 dark:border-slate-800/80">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-cyan-500" />
              <UiText value={"Key Biomarker Differences"} /></h3>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              {comparison.aiSummary.keyDifferences.map((diff, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 mt-1.5 shrink-0" />
                  <span><UiText value={diff} /></span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#070C18] border border-slate-200/80 dark:border-slate-800/80">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-cyan-500" />
              <UiText value={"Physician Consultation Questions"} /></h3>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              {comparison.aiSummary.physicianDiscussionQuestions.map((q, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                  <span><UiText value={q} /></span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex items-center gap-2 p-3 rounded-xl bg-cyan-500/5 dark:bg-cyan-500/10 border border-cyan-500/20 text-[11px] text-slate-600 dark:text-slate-300">
          <Info className="w-4 h-4 text-cyan-500 shrink-0" />
          <span>
            <strong><UiText value={"Educational Note:"} /></strong> <UiText value={"Laboratory variations can occur due to diurnal rhythms, fasting duration, hydration, and acute lifestyle adjustments. Always consult your attending physician before modifying treatment regimens."} /></span>
        </div>
      </div>

      {/* SECTION 1: SIDE-BY-SIDE PANELS (Left: Earlier Report | Right: Later Report) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Layers className="w-5 h-5 text-cyan-500" />
              <UiText value={"Side-by-Side Panel Breakdown"} /></h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <UiText value={"Comparative inspection of baseline findings against current follow-up values."} /></p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* LEFT PANEL: Earlier Report */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-5 shadow-sm print-card space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800/70 pb-4">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[10px] font-bold uppercase tracking-wider mb-1.5">
                  <UiText value={"Earlier Baseline Panel"} /></span>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 line-clamp-1">
                  <UiText value={comparison.earlierReport.title} />
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  <UiText value={"Date:"} /><span className="font-semibold text-slate-700 dark:text-slate-300"><UiText value={formatReportDate(comparison.earlierReport.reportDate)} /></span> •<UiText value={' '} />
                  <UiText value={comparison.earlierReport.laboratoryName || 'Clinical Diagnostic Lab'} />
                </p>
              </div>
              <span className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                <UiText value={comparison.totalEarlierParameters} /> <UiText value={"tests"} /></span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3 font-semibold"><UiText value={"Biomarker"} /></th>
                    <th className="py-2 px-2 font-semibold text-right"><UiText value={"Value"} /></th>
                    <th className="py-2 px-2 font-semibold"><UiText value={"Ref Range"} /></th>
                    <th className="py-2 pl-2 font-semibold text-right"><UiText value={"Status"} /></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {comparison.earlierReport.parameters.map((p) => {
                    const statusMeta = STATUS_BADGE_STYLES[p.status] || STATUS_BADGE_STYLES.optimal;
                    return (
                      <tr key={`earlier-${p.id}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-2.5 pr-3">
                          <p className="font-medium text-slate-900 dark:text-slate-100 line-clamp-1"><UiText value={p.name} /></p>
                          <p className="text-[10px] text-slate-400"><UiText value={p.organTarget || SYSTEM_META_MAP[p.system]?.label || p.system} /></p>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          <UiText value={p.displayValue || p.value} /> <span className="text-[10px] font-normal text-slate-400"><UiText value={p.unit} /></span>
                        </td>
                        <td className="py-2.5 px-2 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          <UiText value={p.referenceRange || 'Not specified'} />
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${statusMeta.badge}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                            <UiText value={statusMeta.label} />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* RIGHT PANEL: Later Report */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-5 shadow-sm print-card space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800/70 pb-4">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-mono text-[10px] font-bold uppercase tracking-wider mb-1.5 border border-cyan-500/20">
                  <UiText value={"Follow-Up Panel (Current)"} /></span>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 line-clamp-1">
                  <UiText value={comparison.laterReport.title} />
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  <UiText value={"Date:"} /><span className="font-semibold text-slate-700 dark:text-slate-300"><UiText value={formatReportDate(comparison.laterReport.reportDate)} /></span> •<UiText value={' '} />
                  <UiText value={comparison.laterReport.laboratoryName || 'Clinical Diagnostic Lab'} />
                </p>
              </div>
              <span className="px-2 py-1 rounded-lg bg-cyan-500/10 text-[11px] font-mono text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                <UiText value={comparison.totalLaterParameters} /> <UiText value={"tests"} /></span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3 font-semibold"><UiText value={"Biomarker"} /></th>
                    <th className="py-2 px-2 font-semibold text-right"><UiText value={"Value"} /></th>
                    <th className="py-2 px-2 font-semibold"><UiText value={"Ref Range"} /></th>
                    <th className="py-2 pl-2 font-semibold text-right"><UiText value={"Status"} /></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {comparison.laterReport.parameters.map((p) => {
                    const statusMeta = STATUS_BADGE_STYLES[p.status] || STATUS_BADGE_STYLES.optimal;
                    return (
                      <tr key={`later-${p.id}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-2.5 pr-3">
                          <p className="font-medium text-slate-900 dark:text-slate-100 line-clamp-1"><UiText value={p.name} /></p>
                          <p className="text-[10px] text-slate-400"><UiText value={p.organTarget || SYSTEM_META_MAP[p.system]?.label || p.system} /></p>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          <UiText value={p.displayValue || p.value} /> <span className="text-[10px] font-normal text-slate-400"><UiText value={p.unit} /></span>
                        </td>
                        <td className="py-2.5 px-2 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          <UiText value={p.referenceRange || 'Not specified'} />
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${statusMeta.badge}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                            <UiText value={statusMeta.label} />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: SIDE-BY-SIDE BAR CHARTS (Recharts) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 shadow-sm print-card space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800/70 pb-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Activity className="w-5 h-5 text-cyan-500" />
              <UiText value={"Side-by-Side Biomarker Trajectory Charts"} /></h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <UiText value={"Direct graphical comparison of earlier vs follow-up values for comparable numeric tests."} /></p>
          </div>

          {/* Category Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setChartCategory('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                chartCategory === 'all'
                  ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <UiText value={"All Panels"} /></button>
            {availableCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setChartCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  chartCategory === cat
                    ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <UiText value={cat.replace(' tests', '').replace(' profile', '')} />
              </button>
            ))}
          </div>
        </div>

        {chartData.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            <UiText value={"No comparable numeric biomarkers available in the selected category."} /></div>
        ) : (
          <div className="w-full h-80 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 20, right: 30, left: 10, bottom: 40 }}
                barGap={6}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#1e293b' : '#e2e8f0'}
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  stroke={isDark ? '#64748b' : '#94a3b8'}
                  fontSize={11}
                  interval={0}
                  angle={-25}
                  textAnchor="end"
                  height={50}
                />
                <YAxis
                  stroke={isDark ? '#64748b' : '#94a3b8'}
                  fontSize={11}
                  tickFormatter={(val) => String(val)}
                />
                <RechartsTooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="rounded-xl border border-slate-700 bg-[#0B1120]/95 p-3.5 shadow-xl text-xs backdrop-blur-md">
                          <p className="font-bold text-slate-100"><UiText value={data.fullName} /></p>
                          <p className="text-[10px] text-cyan-400 mb-2"><UiText value={data.category} /></p>
                          <div className="space-y-1 font-mono text-[11px]">
                            <div className="flex justify-between gap-4">
                              <span className="text-slate-400"><UiText value={"Baseline ("} /><UiText value={formatReportDate(comparison.earlierReport.reportDate)} />):</span>
                              <span className="font-semibold text-slate-300"><UiText value={data.earlierValue} /> <UiText value={data.unit} /></span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-cyan-400"><UiText value={"Follow-up ("} /><UiText value={formatReportDate(comparison.laterReport.reportDate)} />):</span>
                              <span className="font-semibold text-cyan-300"><UiText value={data.laterValue} /> <UiText value={data.unit} /></span>
                            </div>
                            <div className="pt-1.5 border-t border-slate-700 flex justify-between gap-4">
                              <span className="text-slate-400"><UiText value={"Longitudinal Shift:"} /></span>
                              <span className={`font-semibold ${data.absChange > 0 ? 'text-amber-400' : data.absChange < 0 ? 'text-cyan-400' : 'text-slate-400'}`}>
                                <UiText value={data.absChange > 0 ? `+${data.absChange}` : data.absChange} /> <UiText value={data.unit} /> (<UiText value={data.pctChange > 0 ? `+${data.pctChange}%` : `${data.pctChange}%`} />)
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend
                  verticalAlign="top"
                  align="right"
                  wrapperStyle={{ paddingBottom: '12px', fontSize: '11px' }}
                />
                <Bar
                  dataKey="earlierValue"
                  name={`Baseline (${formatReportDate(comparison.earlierReport.reportDate)})`}
                  fill={isDark ? '#475569' : '#94a3b8'}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                />
                <Bar
                  dataKey="laterValue"
                  name={`Follow-Up (${formatReportDate(comparison.laterReport.reportDate)})`}
                  fill="#06b6d4"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* SECTION 3: BEFORE-AND-AFTER PARAMETER CARDS & FILTERING */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <GitCompare className="w-5 h-5 text-cyan-500" />
              <UiText value={"Before-and-After Parameter Trajectories"} /></h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <UiText value={"Individual biomarker delta cards with 3D anatomical organ mapping and reference shifts."} /></p>
          </div>

          {/* Search bar & Filter Pills */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={ui("Search results or organs…")}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 shadow-sm"
            />
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 no-print">
          {[
            { id: 'all', label: `All Biomarkers (${comparison.deltas.length})` },
            { id: 'changed', label: `Changed Only (${comparison.increasedCount + comparison.decreasedCount})` },
            { id: 'worsened', label: 'Shifted Out of Range' },
            { id: 'improved', label: 'Returned to Range' },
            { id: 'stable', label: 'Optimal Maintained' },
            { id: 'new', label: `Newly Tested (${comparison.newlyAvailableCount})` },
            { id: 'missing', label: `Not Re-tested (${comparison.missingCount})` },
            { id: 'non_comparable', label: `Incompatible (${comparison.nonComparableCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterShift(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                filterShift === tab.id
                  ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm'
                  : 'bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800/80 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <UiText value={tab.label} />
            </button>
          ))}
        </div>

        {/* Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDeltas.map((delta, i) => {
            const shiftStyle = TRANSITION_BADGE_STYLES[delta.statusShift];
            const prevStatusMeta = STATUS_BADGE_STYLES[delta.previousStatus];
            const currStatusMeta = STATUS_BADGE_STYLES[delta.currentStatus];

            return (
              <motion.div
                key={`delta-card-${delta.name}-${i}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15 }}
                className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-5 shadow-sm print-card space-y-4 flex flex-col justify-between"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800/70 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                          <UiText value={delta.name} />
                        </h3>
                        {delta.canonicalName && delta.canonicalName !== delta.name && (
                          <span className="text-[10px] text-slate-400">(<UiText value={delta.canonicalName} />)</span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <UiText value={delta.category} /> • <span className="text-cyan-600 dark:text-cyan-400 font-medium"><UiText value={delta.organTarget} /></span>
                      </p>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${shiftStyle.bg} ${shiftStyle.text} ${shiftStyle.border} shrink-0`}
                    >
                      <UiText value={shiftStyle.label} />
                    </span>
                  </div>

                  {/* Before & After Values Trajectory */}
                  <div className="mt-3.5 grid grid-cols-11 gap-2 items-center bg-slate-50 dark:bg-[#070C18] p-3 rounded-xl border border-slate-200/60 dark:border-slate-800/60">
                    {/* Baseline */}
                    <div className="col-span-5">
                      <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-1">
                        <UiText value={"Baseline ("} /><UiText value={formatReportDate(comparison.earlierReport.reportDate)} />)
                      </p>
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-mono text-base font-bold text-slate-900 dark:text-slate-100">
                          <UiText value={delta.displayPreviousValue} />
                        </span>
                        {delta.unit && (
                          <span className="text-xs text-slate-400"><UiText value={delta.unit} /></span>
                        )}
                      </div>
                      {delta.previousValue !== null && (
                        <div className="mt-1">
                          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-medium border ${prevStatusMeta.badge}`}>
                            <span className={`w-1 h-1 rounded-full ${prevStatusMeta.dot}`} />
                            <UiText value={prevStatusMeta.label} />
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Arrow / Shift Indicator */}
                    <div className="col-span-1 flex justify-center text-slate-400">
                      <ArrowRight className="w-4 h-4 text-cyan-500" />
                    </div>

                    {/* Follow-up */}
                    <div className="col-span-5 text-right">
                      <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-1">
                        <UiText value={"Follow-Up ("} /><UiText value={formatReportDate(comparison.laterReport.reportDate)} />)
                      </p>
                      <div className="flex items-baseline justify-end gap-1.5">
                        <span className="font-mono text-base font-bold text-slate-900 dark:text-slate-100">
                          <UiText value={delta.displayCurrentValue} />
                        </span>
                        {delta.unit && (
                          <span className="text-xs text-slate-400"><UiText value={delta.unit} /></span>
                        )}
                      </div>
                      {delta.currentValue !== null && (
                        <div className="mt-1 flex justify-end">
                          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-medium border ${currStatusMeta.badge}`}>
                            <span className={`w-1 h-1 rounded-full ${currStatusMeta.dot}`} />
                            <UiText value={currStatusMeta.label} />
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Quantitative Delta Metrics */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      {delta.absoluteChange !== null ? (
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 font-mono font-bold ${
                              delta.direction === 'increased'
                                ? 'text-amber-600 dark:text-amber-400'
                                : delta.direction === 'decreased'
                                  ? 'text-cyan-600 dark:text-cyan-400'
                                  : 'text-slate-500'
                            }`}
                          >
                            {delta.direction === 'increased' && <TrendingUp className="w-3.5 h-3.5" />}
                            {delta.direction === 'decreased' && <TrendingDown className="w-3.5 h-3.5" />}
                            {delta.direction === 'unchanged' && <Minus className="w-3.5 h-3.5" />}
                            <UiText value={delta.absoluteChange > 0 ? `+${delta.absoluteChange}` : delta.absoluteChange} /> <UiText value={delta.unit} />
                          </span>
                          {delta.percentageChange !== null && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                              <UiText value={delta.percentageChange > 0 ? `+${delta.percentageChange}%` : `${delta.percentageChange}%`} />
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-amber-500 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <UiText value={delta.nonComparableReason || 'Non-comparable measurements'} />
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                      <UiText value={"Ref:"} /><UiText value={delta.currentReferenceRange !== 'N/A' ? delta.currentReferenceRange : delta.previousReferenceRange} />
                    </div>
                  </div>
                </div>

                {/* 3D Anatomy Action Link */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/70 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider">
                    <UiText value={"System:"} /><UiText value={SYSTEM_META_MAP[delta.system]?.label || delta.system} />
                  </span>

                  {onSelectSystemAndExplore && (
                    <button
                      type="button"
                      onClick={() => onSelectSystemAndExplore(delta.system)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 text-xs font-semibold transition-colors cursor-pointer border border-cyan-500/20"
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <UiText value={"Focus Organ in 3D"} /></button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* SECTION 4: REFERENCE-RANGE STATUS TRANSITION MATRIX */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 shadow-sm print-card space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/70 pb-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Layers className="w-5 h-5 text-cyan-500" />
              <UiText value={"Reference-Range Status Transition Matrix"} /></h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <UiText value={"Complete catalog of laboratory parameters with baseline-to-follow-up classification shifts."} /></p>
          </div>
          <span className="text-xs font-mono text-slate-500">
            <UiText value={comparison.deltas.length} /> <UiText value={"Total Parameters"} /></span>
        </div>

        {/* Mobile Comparison Cards */}
        <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/70">
          {comparison.deltas.map((d, idx) => {
            const currStatusMeta = STATUS_BADGE_STYLES[d.currentStatus];
            return (
              <div key={`m-matrix-${d.name}-${idx}`} className="py-3 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100"><UiText value={d.name} /></div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400"><UiText value={d.organTarget} /></div>
                  </div>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] border ${currStatusMeta.badge}`}>
                    <UiText value={currStatusMeta.label} />
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 dark:bg-[#070C18] p-2 font-mono text-[11px]">
                  <div>
                    <div className="text-[10px] text-slate-400"><UiText value={"Baseline"} /></div>
                    <div className="text-slate-700 dark:text-slate-300"><UiText value={d.displayPreviousValue} /></div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400"><UiText value={"Follow-Up"} /></div>
                    <div className="font-bold text-slate-900 dark:text-slate-100"><UiText value={d.displayCurrentValue} /></div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400"><UiText value={"Delta"} /></div>
                    <div className={d.direction === 'increased' ? 'text-amber-500 font-semibold' : d.direction === 'decreased' ? 'text-cyan-500 font-semibold' : 'text-slate-400'}>
                      {d.absoluteChange !== null ? (d.absoluteChange > 0 ? `+${d.absoluteChange}` : d.absoluteChange) : '—'}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-semibold"><UiText value={"Biomarker"} /></th>
                <th className="py-2.5 px-3 font-semibold"><UiText value={"Organ / System"} /></th>
                <th className="py-2.5 px-3 font-semibold text-right"><UiText value={"Baseline Value"} /></th>
                <th className="py-2.5 px-3 font-semibold text-right"><UiText value={"Follow-Up Value"} /></th>
                <th className="py-2.5 px-3 font-semibold text-right"><UiText value={"Trajectory Delta"} /></th>
                <th className="py-2.5 px-3 font-semibold text-center"><UiText value={"Reference Transition"} /></th>
                <th className="py-2.5 pl-3 font-semibold text-right no-print"><UiText value={"Action"} /></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {comparison.deltas.map((d, idx) => {
                const shiftStyle = TRANSITION_BADGE_STYLES[d.statusShift];
                const prevStatusMeta = STATUS_BADGE_STYLES[d.previousStatus];
                const currStatusMeta = STATUS_BADGE_STYLES[d.currentStatus];

                return (
                  <tr key={`matrix-${d.name}-${idx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100">
                      <UiText value={d.name} />
                    </td>

                    <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                      <span className="text-slate-700 dark:text-slate-300 font-medium"><UiText value={d.organTarget} /></span>
                      <span className="block text-[10px] text-slate-400"><UiText value={SYSTEM_META_MAP[d.system]?.label || d.system} /></span>
                    </td>

                    <td className="py-3 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                      <div><UiText value={d.displayPreviousValue} /> <UiText value={d.unit} /></div>
                      {d.previousValue !== null && (
                        <span className={`inline-block text-[9px] px-1.5 py-0.2 rounded border ${prevStatusMeta.badge}`}>
                          <UiText value={prevStatusMeta.label} />
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                      <div><UiText value={d.displayCurrentValue} /> <UiText value={d.unit} /></div>
                      {d.currentValue !== null && (
                        <span className={`inline-block text-[9px] px-1.5 py-0.2 rounded border ${currStatusMeta.badge}`}>
                          <UiText value={currStatusMeta.label} />
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-right font-mono">
                      {d.absoluteChange !== null ? (
                        <span
                          className={`font-semibold ${
                            d.direction === 'increased'
                              ? 'text-amber-500'
                              : d.direction === 'decreased'
                                ? 'text-cyan-500'
                                : 'text-slate-400'
                          }`}
                        >
                          <UiText value={d.absoluteChange > 0 ? `+${d.absoluteChange}` : d.absoluteChange} /> <UiText value={d.unit} />
                          {d.percentageChange !== null && (
                            <span className="block text-[10px] opacity-80">
                              (<UiText value={d.percentageChange > 0 ? `+${d.percentageChange}%` : `${d.percentageChange}%`} />)
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="text-[10px] text-amber-500">
                          <UiText value={d.direction === 'newly_available'
                            ? 'New Assay'
                            : d.direction === 'missing'
                              ? 'Omitted'
                              : 'Non-comparable'} />
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-semibold border ${shiftStyle.bg} ${shiftStyle.text} ${shiftStyle.border}`}
                      >
                        <UiText value={shiftStyle.label} />
                      </span>
                    </td>

                    <td className="py-3 pl-3 text-right no-print">
                      {onSelectSystemAndExplore && (
                        <button
                          type="button"
                          onClick={() => onSelectSystemAndExplore(d.system)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-500 hover:bg-cyan-500/10 transition-colors cursor-pointer"
                          title={ui("Explore anatomical system in 3D")}
                        >
                          <Activity className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Printable Clinical Disclaimer Footer */}
      <div className="hidden print-show mt-8 pt-4 border-t border-slate-300 text-[10px] text-slate-500 leading-normal">
        <p><strong><UiText value={"Clinical Disclaimer:"} /></strong> <UiText value={"MedLens AI comparative summaries are synthesized deterministically from authorized database laboratory values for educational and clinical consultation support only. These findings do not constitute an independent diagnosis or treatment plan. All laboratory shifts must be evaluated alongside clinical history, physical examination, and diagnostic context by a licensed physician."} /></p>
      </div>
    </>
  )}

      {showExportModal && reportA && reportB && (
        <PdfExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          report={reportA}
          allReports={authorizedReports}
          defaultExportType="comparison"
          initialSecondaryReportId={reportB.id}
        />
      )}
    </div>
  );
};
