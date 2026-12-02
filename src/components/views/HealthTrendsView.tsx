import { UiText, ui } from '../../i18n/UiText';
import React, { useMemo, useState, useCallback } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceArea,
  ReferenceLine,
} from 'recharts';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  FileText,
  Filter,
  Maximize2,
  Minimize2,
  Minus,
  Sparkles,
  TrendingUp,
  UploadCloud,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { formatReportDate } from '../../utils/formatters';
import { normalizeParameterName } from '../../services/referenceRangeEngine';
import { PdfExportModal } from '../modals/PdfExportModal';
import type {
  AnatomicalSystemId,
  LaboratoryCategory,
  LabParameter,
  MedicalReport,
  NavRoute,
  ParameterStatus,
} from '../../types/medical';

interface HealthTrendsViewProps {
  reports: MedicalReport[];
  onNavigate: (route: NavRoute) => void;
  onSelectReport?: (reportId: string) => void;
  onSelectParameter?: (parameter: LabParameter) => void;
  isDark?: boolean;
}

type TimeFilterOption = '30d' | '90d' | '6m' | '1y' | 'all' | 'custom';

interface TimelineDataPoint {
  date: string;
  rawDate: string;
  value: number;
  displayValue: string;
  unit: string;
  referenceRange: string;
  referenceMin?: number | null;
  referenceMax?: number | null;
  status: ParameterStatus;
  reportId: string;
  reportTitle: string;
  laboratoryName?: string;
  parameterName: string;
  canonicalName?: string;
  system: AnatomicalSystemId;
  organTarget: string;
  deltaFromPrevious?: number | null;
  deltaText?: string;
  pctChange?: number | null;
  direction?: 'increased' | 'decreased' | 'unchanged';
}

const CATEGORY_GROUPS: Array<{
  id: string;
  label: string;
  categoryMatch?: LaboratoryCategory;
  parameters: string[];
}> = [
  {
    id: 'all',
    label: 'All Biomarkers',
    parameters: [],
  },
  {
    id: 'cbc',
    label: 'Complete Blood Count (Haemoglobin, WBC, RBC)',
    categoryMatch: 'Complete Blood Count',
    parameters: ['Hemoglobin', 'White Blood Cell Count', 'Red Blood Cell Count', 'Platelet Count', 'Hematocrit'],
  },
  {
    id: 'glucose',
    label: 'Blood Glucose & Glycemic (Glucose, HbA1c)',
    categoryMatch: 'Blood glucose tests',
    parameters: ['Fasting Blood Glucose', 'Fasting Plasma Glucose', 'Hemoglobin A1c', 'Glucose', 'HbA1c'],
  },
  {
    id: 'lipids',
    label: 'Lipid Profile (Cholesterol, LDL, HDL, Triglycerides)',
    categoryMatch: 'Lipid profile',
    parameters: ['Total Cholesterol', 'LDL Cholesterol', 'LDL Cholesterol (Calculated)', 'HDL Cholesterol', 'Triglycerides'],
  },
  {
    id: 'kidney',
    label: 'Kidney Function (Creatinine, BUN, eGFR)',
    categoryMatch: 'Kidney function tests',
    parameters: ['Serum Creatinine', 'Creatinine', 'Blood Urea Nitrogen', 'BUN', 'Estimated GFR (CKD-EPI)', 'eGFR', 'Uric Acid'],
  },
  {
    id: 'liver',
    label: 'Liver Enzymes (ALT, AST, Bilirubin, ALP)',
    categoryMatch: 'Liver function tests',
    parameters: ['ALT (Alanine Aminotransferase)', 'ALT', 'AST (Aspartate Aminotransferase)', 'AST', 'Total Bilirubin', 'Alkaline Phosphatase'],
  },
  {
    id: 'thyroid',
    label: 'Thyroid Function (TSH, Free T4)',
    categoryMatch: 'Thyroid function tests',
    parameters: ['Thyroid Stimulating Hormone', 'TSH', 'Free T4', 'Free T3'],
  },
  {
    id: 'chemistry',
    label: 'Inflammatory & Electrolytes (hs-CRP, Calcium, Sodium)',
    categoryMatch: 'Electrolyte tests',
    parameters: ['High-Sensitivity C-Reactive Protein', 'hs-CRP', 'Serum Calcium', 'Sodium', 'Potassium'],
  },
];

export const HealthTrendsView: React.FC<HealthTrendsViewProps> = ({
  reports,
  onNavigate,
  onSelectReport,
  onSelectParameter,
  isDark = true,
}) => {
  // Filter States
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [selectedParameterName, setSelectedParameterName] = useState<string>('');
  const [timeFilter, setTimeFilter] = useState<TimeFilterOption>('all');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [selectedPointModal, setSelectedPointModal] = useState<TimelineDataPoint | null>(null);
  const [showExportModal, setShowExportModal] = useState<boolean>(false);

  // 1. Collect all distinct numeric parameters across stored reports
  const allAvailableParameters = useMemo(() => {
    const map = new Map<string, { count: number; canonicalName?: string; category?: string; latestUnit: string }>();

    for (const rep of reports) {
      for (const p of rep.parameters) {
        if (typeof p.value === 'number' && Number.isFinite(p.value)) {
          const rawName = p.name;
          const canonical = normalizeParameterName(rawName);
          const nameKey = canonical?.canonicalName || rawName;

          const existing = map.get(nameKey);
          if (existing) {
            existing.count += 1;
            existing.latestUnit = p.unit || existing.latestUnit;
          } else {
            map.set(nameKey, {
              count: 1,
              canonicalName: canonical?.canonicalName || rawName,
              category: canonical?.category || p.category || 'General Clinical Chemistry',
              latestUnit: p.unit || '',
            });
          }
        }
      }
    }

    return Array.from(map.entries())
      .map(([name, data]) => ({
        name,
        count: data.count,
        canonicalName: data.canonicalName,
        category: data.category,
        unit: data.latestUnit,
      }))
      .sort((a, b) => b.count - a.count);
  }, [reports]);

  // 2. Filter parameters by active category
  const filteredCategoryParameters = useMemo(() => {
    if (activeCategory === 'all') {
      return allAvailableParameters;
    }
    const group = CATEGORY_GROUPS.find((g) => g.id === activeCategory);
    if (!group) return allAvailableParameters;

    return allAvailableParameters.filter((param) => {
      if (group.categoryMatch && param.category === group.categoryMatch) {
        return true;
      }
      return group.parameters.some(
        (target) =>
          param.name.toLowerCase().includes(target.toLowerCase()) ||
          target.toLowerCase().includes(param.name.toLowerCase())
      );
    });
  }, [activeCategory, allAvailableParameters]);

  // Determine active parameter to graph
  const activeParameter = useMemo(() => {
    if (selectedParameterName) {
      const found = allAvailableParameters.find(
        (p) => p.name.toLowerCase() === selectedParameterName.toLowerCase()
      );
      if (found) return found;
    }
    return filteredCategoryParameters[0] || allAvailableParameters[0] || null;
  }, [selectedParameterName, filteredCategoryParameters, allAvailableParameters]);

  // 3. Filter reports by selected time interval
  const timeFilteredReports = useMemo(() => {
    const sorted = [...reports].sort((a, b) => a.reportDate.localeCompare(b.reportDate));
    if (timeFilter === 'all') return sorted;

    const now = new Date();
    let cutoff: Date | null = null;

    if (timeFilter === '30d') {
      cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    } else if (timeFilter === '90d') {
      cutoff = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    } else if (timeFilter === '6m') {
      cutoff = new Date(now.getTime() - 182 * 24 * 60 * 60 * 1000);
    } else if (timeFilter === '1y') {
      cutoff = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
    } else if (timeFilter === 'custom') {
      const start = customStartDate ? new Date(customStartDate) : new Date('1970-01-01');
      const end = customEndDate ? new Date(customEndDate) : new Date('2099-12-31');
      return sorted.filter((r) => {
        const d = new Date(r.reportDate);
        return d >= start && d <= end;
      });
    }

    if (!cutoff) return sorted;
    return sorted.filter((r) => new Date(r.reportDate) >= cutoff);
  }, [reports, timeFilter, customStartDate, customEndDate]);

  // 4. Build timeline data points for the active parameter
  const timelineData = useMemo(() => {
    if (!activeParameter) return [];

    const targetKey = activeParameter.name.toLowerCase();
    const points: TimelineDataPoint[] = [];

    for (const r of timeFilteredReports) {
      // Find matching parameter in report
      const matched = r.parameters.find((p) => {
        const pCanon = normalizeParameterName(p.name)?.canonicalName || p.name;
        return (
          p.name.toLowerCase() === targetKey ||
          pCanon.toLowerCase() === targetKey ||
          p.canonicalName?.toLowerCase() === targetKey ||
          p.name.toLowerCase().includes(targetKey) ||
          targetKey.includes(p.name.toLowerCase())
        );
      });

      if (matched && typeof matched.value === 'number' && Number.isFinite(matched.value)) {
        points.push({
          date: formatReportDate(r.reportDate),
          rawDate: r.reportDate,
          value: matched.value,
          displayValue: matched.displayValue || String(matched.value),
          unit: matched.unit || activeParameter.unit,
          referenceRange: matched.referenceRange || 'Not reported',
          referenceMin: matched.referenceMin,
          referenceMax: matched.referenceMax,
          status: matched.status,
          reportId: r.id,
          reportTitle: r.title,
          laboratoryName: r.laboratoryName,
          parameterName: matched.name,
          canonicalName: matched.canonicalName || activeParameter.canonicalName,
          system: matched.system,
          organTarget: matched.organTarget,
        });
      }
    }

    // Sort chronologically
    points.sort((a, b) => a.rawDate.localeCompare(b.rawDate));

    // Calculate actual delta changes strictly without interpolation
    for (let i = 0; i < points.length; i++) {
      if (i > 0) {
        const prev = points[i - 1];
        const current = points[i];

        // Check if measurement units are compatible
        if (prev.unit.toLowerCase() === current.unit.toLowerCase()) {
          const delta = Math.round((current.value - prev.value) * 100) / 100;
          const pct = prev.value !== 0 ? Math.round((delta / prev.value) * 1000) / 10 : null;

          current.deltaFromPrevious = delta;
          current.pctChange = pct;

          if (Math.abs(delta) < 0.001) {
            current.direction = 'unchanged';
            current.deltaText = 'Unchanged (0.0)';
          } else if (delta > 0) {
            current.direction = 'increased';
            current.deltaText = `Increased (+${delta} ${current.unit}${pct !== null ? `, +${pct}%` : ''})`;
          } else {
            current.direction = 'decreased';
            current.deltaText = `Decreased (${delta} ${current.unit}${pct !== null ? `, ${pct}%` : ''})`;
          }
        } else {
          current.deltaText = `Unit variation (${prev.unit} vs ${current.unit})`;
        }
      }
    }

    return points;
  }, [activeParameter, timeFilteredReports]);

  // Check for unit mismatches across points
  const unitMismatchNotice = useMemo(() => {
    if (timelineData.length < 2) return null;
    const units = new Set(timelineData.map((d) => d.unit.toLowerCase()));
    if (units.size > 1) {
      return `Measurement units differ across reports (${Array.from(units).join(' vs ')}). Direct numerical subtraction is restricted across heterogeneous units.`;
    }
    return null;
  }, [timelineData]);

  // Check for reference range shifts across reports
  const referenceRangeShiftNotice = useMemo(() => {
    if (timelineData.length < 2) return null;
    const ranges = new Set(timelineData.map((d) => d.referenceRange));
    if (ranges.size > 1) {
      return `Testing laboratories updated reference ranges across intervals (${Array.from(ranges).join(' → ')}).`;
    }
    return null;
  }, [timelineData]);

  // Reference range interval for chart shaded area
  const referenceBounds = useMemo(() => {
    if (timelineData.length === 0) return null;
    const latest = timelineData[timelineData.length - 1];
    if (typeof latest.referenceMin === 'number' || typeof latest.referenceMax === 'number') {
      return {
        min: latest.referenceMin ?? null,
        max: latest.referenceMax ?? null,
        label: latest.referenceRange,
      };
    }
    return null;
  }, [timelineData]);

  // Overall trajectory metrics
  const trajectorySummary = useMemo(() => {
    if (timelineData.length === 0) {
      return { count: 0, latestValue: null, firstValue: null, netDelta: null, netPct: null, direction: 'unchanged' as const };
    }
    const first = timelineData[0];
    const latest = timelineData[timelineData.length - 1];
    const count = timelineData.length;

    if (count > 1 && first.unit.toLowerCase() === latest.unit.toLowerCase()) {
      const netDelta = Math.round((latest.value - first.value) * 100) / 100;
      const netPct = first.value !== 0 ? Math.round((netDelta / first.value) * 1000) / 10 : null;
      const direction: 'increased' | 'decreased' | 'unchanged' =
        Math.abs(netDelta) < 0.001 ? 'unchanged' : netDelta > 0 ? 'increased' : 'decreased';
      return {
        count,
        latestValue: latest.value,
        firstValue: first.value,
        netDelta,
        netPct,
        direction,
        unit: latest.unit,
        latestStatus: latest.status,
      };
    }

    return {
      count,
      latestValue: latest.value,
      firstValue: first.value,
      netDelta: null,
      netPct: null,
      direction: 'unchanged' as const,
      unit: latest.unit,
      latestStatus: latest.status,
    };
  }, [timelineData]);

  // AI Trend Summary (grounded only in displayed data)
  const aiTrendSummary = useMemo(() => {
    if (timelineData.length === 0) return null;
    const pName = activeParameter?.name || 'Biomarker';
    const count = timelineData.length;
    const latest = timelineData[timelineData.length - 1];
    const first = timelineData[0];

    if (count === 1) {
      return {
        overview: `A single historical data point was identified for ${pName} on ${latest.date} with a measured value of ${latest.displayValue} ${latest.unit} (${latest.referenceRange}).`,
        trajectoryNote: 'Longitudinal trend evaluation requires at least two chronological data points to compute rate of change.',
        physicianQuestion: `What follow-up timeline do you recommend to monitor baseline ${pName}?`,
      };
    }

    const dirText =
      trajectorySummary.direction === 'increased'
        ? `an overall increase of +${trajectorySummary.netDelta} ${trajectorySummary.unit} (+${trajectorySummary.netPct}%)`
        : trajectorySummary.direction === 'decreased'
        ? `an overall decrease of ${trajectorySummary.netDelta} ${trajectorySummary.unit} (${trajectorySummary.netPct}%)`
        : 'consistent stability with minimal net fluctuation';

    const rangeStatus =
      latest.status === 'optimal'
        ? `The most recent reading (${latest.displayValue} ${latest.unit}) sits comfortably within standard reference limits (${latest.referenceRange}).`
        : `The most recent reading (${latest.displayValue} ${latest.unit}) sits outside the standard laboratory reference interval (${latest.referenceRange}).`;

    return {
      overview: `Across ${count} verified laboratory reports spanning from ${first.date} to ${latest.date}, ${pName} demonstrated ${dirText}.`,
      trajectoryNote: `${rangeStatus} Biological concentrations can reflect transient factors such as hydration status, recent intense exercise, or dietary shifts rather than permanent structural changes.`,
      physicianQuestion: `Do these historical variations in ${pName} align with my overall wellness plan, and should we schedule repeat testing in 3 to 6 months?`,
    };
  }, [timelineData, activeParameter, trajectorySummary]);

  // Export CSV Data
  const handleExportCsv = useCallback(() => {
    if (timelineData.length === 0) return;
    const pName = activeParameter?.name || 'Biomarker';
    const headers = ['Report Date', 'Biomarker', 'Measured Value', 'Unit', 'Reference Range', 'Status', 'Change from Previous', 'Report Title', 'Laboratory'];
    const rows = timelineData.map((d) => [
      `"${d.rawDate}"`,
      `"${d.parameterName}"`,
      d.value,
      `"${d.unit}"`,
      `"${d.referenceRange}"`,
      `"${d.status}"`,
      `"${d.deltaText || 'Baseline'}"`,
      `"${d.reportTitle}"`,
      `"${d.laboratoryName || 'N/A'}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `medlens_trend_${pName.toLowerCase().replace(/[^a-z0-9]/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [timelineData, activeParameter]);

  // Open corresponding report when a data point is clicked
  const handlePointClick = (point: TimelineDataPoint) => {
    setSelectedPointModal(point);
  };

  const handleOpenSourceReport = (reportId: string) => {
    if (onSelectReport) {
      onSelectReport(reportId);
    }
    onNavigate('overview');
  };

  // ─────────────────────────────────────────────────────────────
  // EMPTY STATE: 0 reports or 0 parameters
  // ─────────────────────────────────────────────────────────────
  if (reports.length === 0 || allAvailableParameters.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-12 text-center max-w-2xl mx-auto shadow-sm space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-600 dark:text-cyan-400 mx-auto flex items-center justify-center">
          <TrendingUp className="w-7 h-7" />
        </div>
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
          <UiText value={"Historical Trends Require Verified Reports"} /></h2>
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          <UiText value={"Upload and verify your medical reports to plot multi-year longitudinal trajectories, track biochemical rate-of-change, and compare chronological lab readings."} /></p>
        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer shadow-sm"
        >
          <UploadCloud className="w-4 h-4" />
          <UiText value={"Upload First Medical Report"} /></button>
      </div>
    );
  }

  return (
    <div className={`max-w-6xl mx-auto space-y-5 pb-12 ${isFullscreen ? 'fixed inset-0 z-50 overflow-y-auto bg-slate-50 dark:bg-[#050811] p-6 max-w-none' : ''}`}>
      {/* ─────────────────────────────────────────────────────────────
          1. HEADER & GLOBAL CONTROLS
      ───────────────────────────────────────────────────────────── */}
      <header className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                <TrendingUp className="w-3 h-3" />
                <UiText value={"Longitudinal Health Trends"} /></span>
              <span className="text-xs text-slate-400">·</span>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                <UiText value={reports.length} /> <UiText value={"Stored Reports On File"} /></span>
            </div>
            <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              <UiText value={"Interactive Biomarker Trajectory & Longitudinal Shifts"} /></h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <UiText value={"Deterministic historical charting derived strictly from actual verified laboratory documents without interpolation."} /></p>
          </div>

          {/* Action buttons: Fullscreen & Export */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={timelineData.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-500/40 hover:text-cyan-500 transition-colors disabled:opacity-40 cursor-pointer shadow-sm"
              title={ui("Export displayed historical trajectory data as CSV")}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-cyan-500" />
              <span><UiText value={"Export CSV"} /></span>
            </button>

            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              disabled={reports.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-500/40 hover:text-cyan-500 transition-colors disabled:opacity-40 cursor-pointer shadow-sm"
              title={ui("Export longitudinal trends as printable medical PDF")}
            >
              <FileDown className="w-3.5 h-3.5 text-cyan-500" />
              <span><UiText value={"Export Trends PDF"} /></span>
            </button>

            <button
              type="button"
              onClick={() => setIsFullscreen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-500/40 hover:text-cyan-500 transition-colors cursor-pointer shadow-sm"
              title={isFullscreen ? 'Exit Fullscreen' : 'View Fullscreen Chart'}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span><UiText value={"Exit Fullscreen"} /></span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span><UiText value={"Fullscreen"} /></span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0 mr-1 flex items-center gap-1">
              <Filter className="w-3 h-3" />
              <UiText value={"Category:"} /></span>
            {CATEGORY_GROUPS.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat.id);
                    // Reset selected parameter to first in new category
                    const matched = CATEGORY_GROUPS.find((g) => g.id === cat.id);
                    if (matched && matched.parameters.length > 0) {
                      const firstAvailable = allAvailableParameters.find((p) =>
                        matched.parameters.some((t) => p.name.toLowerCase().includes(t.toLowerCase()))
                      );
                      if (firstAvailable) {
                        setSelectedParameterName(firstAvailable.name);
                      }
                    }
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap border shrink-0 ${
                    isActive
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-semibold shadow-sm'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] text-slate-600 dark:text-slate-400 hover:border-cyan-500/40'
                  }`}
                >
                  <UiText value={cat.label} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Time Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0 mr-1 flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              <UiText value={"Time Range:"} /></span>
            {[
              { id: 'all', label: 'All Available Reports' },
              { id: '1y', label: 'Last Year' },
              { id: '6m', label: 'Last 6 Months' },
              { id: '90d', label: 'Last 90 Days' },
              { id: '30d', label: 'Last 30 Days' },
              { id: 'custom', label: 'Custom Range' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTimeFilter(t.id as TimeFilterOption)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap border ${
                  timeFilter === t.id
                    ? 'bg-slate-800 dark:bg-slate-700 text-white border-slate-700 dark:border-slate-600 font-semibold'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <UiText value={t.label} />
              </button>
            ))}
          </div>

          {/* Custom Date Inputs (when custom selected) */}
          {timeFilter === 'custom' && (
            <div className="flex items-center gap-2 text-xs">
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#070C18] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-cyan-500"
              />
              <span className="text-slate-400"><UiText value={"to"} /></span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#070C18] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>
          )}
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          2. PARAMETER SELECTION & TRAJECTORY STATS
      ───────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Parameter Dropdown & Quick Selector */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                <UiText value={"Active Trajectory Biomarker"} /></span>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <UiText value={activeParameter?.name || 'Select Parameter'} />
                {activeParameter?.canonicalName && activeParameter.canonicalName !== activeParameter.name && (
                  <span className="text-xs font-normal text-slate-400">
                    (<UiText value={activeParameter.canonicalName} />)
                  </span>
                )}
              </h2>
            </div>

            {/* Parameter Dropdown */}
            <div className="relative">
              <select
                value={activeParameter?.name || ''}
                onChange={(e) => setSelectedParameterName(e.target.value)}
                className="appearance-none pl-3 pr-8 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] text-slate-900 dark:text-slate-100 hover:border-cyan-500/40 focus:outline-none focus:border-cyan-500 cursor-pointer shadow-sm min-w-[220px]"
              >
                {filteredCategoryParameters.map((p) => (
                  <option key={p.name} value={p.name}>
                    <UiText value={p.name} /> (<UiText value={p.count} /> <UiText value={"readings)"} /></option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {/* Quick Biomarker Chips */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {filteredCategoryParameters.slice(0, 8).map((p) => {
              const isSelected = p.name === activeParameter?.name;
              return (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => setSelectedParameterName(p.name)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-500/15 border-cyan-500 text-cyan-700 dark:text-cyan-300 font-semibold'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] text-slate-600 dark:text-slate-400 hover:border-cyan-500/30'
                  }`}
                >
                  <span><UiText value={p.name} /></span>
                  <span className="ml-1 opacity-60 font-mono text-[10px]">· <UiText value={p.count} /></span>
                </button>
              );
            })}
          </div>

          {/* Notices: Unit Mismatch & Reference Range Shift */}
          {unitMismatchNotice && (
            <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-start gap-2.5 text-xs text-amber-700 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span><UiText value={unitMismatchNotice} /></span>
            </div>
          )}

          {referenceRangeShiftNotice && (
            <div className="p-3 rounded-xl border border-cyan-500/30 bg-cyan-500/10 flex items-start gap-2.5 text-xs text-cyan-700 dark:text-cyan-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span><UiText value={referenceRangeShiftNotice} /></span>
            </div>
          )}

          {/* ─────────────────────────────────────────────────────────────
              3. INTERACTIVE RECHARTS LINE CHART
          ───────────────────────────────────────────────────────────── */}
          <div className="pt-2">
            {timelineData.length === 0 ? (
              <div className="h-[340px] flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center p-6 text-slate-400">
                <FileText className="w-8 h-8 mb-2 stroke-[1.5]" />
                <p className="text-xs font-medium"><UiText value={"No readings found for the selected time window"} /></p>
                <p className="text-[11px] mt-1 text-slate-500 max-w-sm">
                  <UiText value={"Try switching the time range filter to \"All Available Reports\" or choose another biomarker."} /></p>
              </div>
            ) : timelineData.length === 1 ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-cyan-500/20 bg-cyan-500/5 flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      <UiText value={"Single Data Point on File ("} /><UiText value={timelineData[0].date} />)
                    </span>
                    <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                      <UiText value={"Measured:"} /><strong><UiText value={timelineData[0].displayValue} /> <UiText value={timelineData[0].unit} /></strong> <UiText value={"(Reference Range:"} /><UiText value={timelineData[0].referenceRange} /><UiText value={"). A longitudinal trajectory line requires at least two chronological reports."} /></p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePointClick(timelineData[0])}
                    className="px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 transition-colors cursor-pointer"
                  >
                    <UiText value={"View Report"} /></button>
                </div>

                <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={timelineData} margin={{ top: 20, right: 30, left: 10, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
                        domain={['auto', 'auto']}
                        unit={` ${timelineData[0].unit}`}
                      />
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke="#06b6d4"
                        strokeWidth={3}
                        dot={{ r: 8, fill: '#06b6d4' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <div className="w-full" style={{ height: isFullscreen ? 580 : 360 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={timelineData}
                    margin={{ top: 20, right: 35, left: 10, bottom: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} />

                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
                      stroke={isDark ? '#334155' : '#cbd5e1'}
                    />

                    <YAxis
                      tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
                      stroke={isDark ? '#334155' : '#cbd5e1'}
                      domain={['auto', 'auto']}
                      unit={` ${activeParameter?.unit || ''}`}
                    />

                    {/* Reference Area Shading for Normal Interval */}
                    {referenceBounds && referenceBounds.min !== null && referenceBounds.max !== null && (
                      <ReferenceArea
                        y1={referenceBounds.min}
                        y2={referenceBounds.max}
                        fill="#10b981"
                        fillOpacity={0.08}
                        stroke="#10b981"
                        strokeOpacity={0.25}
                        strokeDasharray="2 2"
                      />
                    )}

                    {/* Reference Line for Max Threshold */}
                    {referenceBounds && typeof referenceBounds.max === 'number' && (
                      <ReferenceLine
                        y={referenceBounds.max}
                        stroke="#ef4444"
                        strokeDasharray="3 3"
                        strokeWidth={1}
                        label={{
                          value: `Max Ref: ${referenceBounds.max}`,
                          fill: '#ef4444',
                          fontSize: 10,
                          position: 'top',
                        }}
                      />
                    )}

                    {/* Reference Line for Min Threshold */}
                    {referenceBounds && typeof referenceBounds.min === 'number' && (
                      <ReferenceLine
                        y={referenceBounds.min}
                        stroke="#3b82f6"
                        strokeDasharray="3 3"
                        strokeWidth={1}
                        label={{
                          value: `Min Ref: ${referenceBounds.min}`,
                          fill: '#3b82f6',
                          fontSize: 10,
                          position: 'bottom',
                        }}
                      />
                    )}

                    {/* Rich Custom Tooltip */}
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const data = payload[0].payload as TimelineDataPoint;
                        const isOptimal = data.status === 'optimal';
                        const isHigh = data.status === 'high' || data.status === 'critical';

                        return (
                          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#070C18]/95 backdrop-blur-md shadow-xl text-xs space-y-2 min-w-[220px]">
                            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1.5">
                              <span className="font-bold text-slate-900 dark:text-slate-100 font-mono">
                                <UiText value={data.date} />
                              </span>
                              <span
                                className={`px-1.5 py-0.2 rounded text-[10px] font-mono font-bold uppercase border ${
                                  isOptimal
                                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                    : isHigh
                                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                                    : 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30'
                                }`}
                              >
                                <UiText value={isOptimal ? 'Optimal' : isHigh ? 'Above Range' : 'Below Range'} />
                              </span>
                            </div>

                            <div>
                              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                                <UiText value={"Measured Value"} /></span>
                              <span className="text-base font-bold font-mono text-cyan-600 dark:text-cyan-400">
                                <UiText value={data.displayValue} /> <UiText value={data.unit} />
                              </span>
                            </div>

                            <div className="text-[11px] text-slate-600 dark:text-slate-300">
                              <span><UiText value={"Reference Range:"} /></span>
                              <strong className="font-mono text-slate-800 dark:text-slate-200">
                                <UiText value={data.referenceRange} />
                              </strong>
                            </div>

                            {data.deltaText && (
                              <div className="text-[11px] pt-1 border-t border-slate-100 dark:border-slate-800">
                                <span className="text-slate-400"><UiText value={"Shift from prior:"} /></span>
                                <strong
                                  className={
                                    data.direction === 'increased'
                                      ? 'text-cyan-600 dark:text-cyan-400'
                                      : data.direction === 'decreased'
                                      ? 'text-indigo-600 dark:text-indigo-400'
                                      : 'text-slate-600 dark:text-slate-400'
                                  }
                                >
                                  <UiText value={data.deltaText} />
                                </strong>
                              </div>
                            )}

                            <div className="text-[10px] text-slate-400 italic pt-1">
                              <UiText value={"Source:"} /><UiText value={data.reportTitle} />
                            </div>
                            <div className="text-[10px] text-cyan-600 dark:text-cyan-400 font-semibold pt-0.5">
                              <UiText value={"Click point to open original report →"} /></div>
                          </div>
                        );
                      }}
                    />

                    {/* Interactive Trajectory Line */}
                    <Line
                      type="monotone"
                      dataKey="value"
                      name={activeParameter?.name || 'Value'}
                      stroke="#06b6d4"
                      strokeWidth={3}
                      dot={(props: any) => {
                        const { cx, cy, payload } = props;
                        const isOptimal = payload.status === 'optimal';
                        const isHigh = payload.status === 'high' || payload.status === 'critical';
                        const dotColor = isOptimal ? '#10b981' : isHigh ? '#ef4444' : '#3b82f6';

                        return (
                          <circle
                            key={`dot-${payload.rawDate}`}
                            cx={cx}
                            cy={cy}
                            r={6}
                            fill={dotColor}
                            stroke="#06b6d4"
                            strokeWidth={2}
                            className="cursor-pointer hover:r-8 transition-all"
                            onClick={() => handlePointClick(payload)}
                          />
                        );
                      }}
                      activeDot={{
                        r: 9,
                        stroke: '#06b6d4',
                        strokeWidth: 3,
                        className: 'cursor-pointer',
                        onClick: (_e: any, payload: any) => handlePointClick(payload.payload),
                      }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* Right: Trajectory KPI Metrics & Historical Context */}
        <div className="lg:col-span-4 space-y-4">
          {/* Latest Metric Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-5 shadow-sm space-y-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              <UiText value={"Latest Historical Reading"} /></span>

            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-3xl font-bold font-mono text-slate-900 dark:text-slate-100">
                  <UiText value={trajectorySummary.latestValue ?? '-'} />
                </span>
                <span className="ml-1.5 text-xs text-slate-400 font-medium">
                  <UiText value={trajectorySummary.unit || activeParameter?.unit} />
                </span>
              </div>

              {trajectorySummary.latestStatus && (
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border ${
                    trajectorySummary.latestStatus === 'optimal'
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                      : trajectorySummary.latestStatus === 'high' || trajectorySummary.latestStatus === 'critical'
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                      : 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30'
                  }`}
                >
                  <UiText value={trajectorySummary.latestStatus === 'optimal' ? 'Within Limits' : trajectorySummary.latestStatus} />
                </span>
              )}
            </div>

            {/* Net Chronological Shift (Objective: Increased, Decreased, Unchanged) */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#070C18] border border-slate-100 dark:border-slate-800/60 space-y-1">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                <UiText value={"Net Directional Shift"} /></span>
              <div className="flex items-center gap-2">
                {trajectorySummary.direction === 'increased' ? (
                  <>
                    <ArrowUpRight className="w-4 h-4 text-cyan-500 shrink-0" />
                    <span className="font-mono font-semibold text-xs text-slate-800 dark:text-slate-200">
                      <UiText value={"Increased (+"} /><UiText value={trajectorySummary.netDelta} /> <UiText value={trajectorySummary.unit} />
                      <UiText value={trajectorySummary.netPct !== null ? `, +${trajectorySummary.netPct}%` : ''} />)
                    </span>
                  </>
                ) : trajectorySummary.direction === 'decreased' ? (
                  <>
                    <ArrowDownRight className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span className="font-mono font-semibold text-xs text-slate-800 dark:text-slate-200">
                      <UiText value={"Decreased ("} /><UiText value={trajectorySummary.netDelta} /> <UiText value={trajectorySummary.unit} />
                      <UiText value={trajectorySummary.netPct !== null ? `, ${trajectorySummary.netPct}%` : ''} />)
                    </span>
                  </>
                ) : (
                  <>
                    <Minus className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="font-mono font-semibold text-xs text-slate-800 dark:text-slate-200">
                      <UiText value={"Unchanged (Stable across timepoints)"} /></span>
                  </>
                )}
              </div>
              <p className="text-[10px] text-slate-400 leading-tight">
                <UiText value={"Directional shifts are labeled objectively without automatic clinical assumption."} /></p>
            </div>
          </div>

          {/* AI Trend Summary Card */}
          {aiTrendSummary && (
            <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/[0.03] dark:bg-cyan-500/[0.02] p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                  <Sparkles className="w-3.5 h-3.5" />
                </span>
                <h3 className="font-display text-xs font-bold text-slate-900 dark:text-slate-100">
                  <UiText value={"AI Trend Synthesis"} /></h3>
              </div>

              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <UiText value={aiTrendSummary.overview} />
              </p>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                <UiText value={aiTrendSummary.trajectoryNote} />
              </p>

              <div className="pt-2 border-t border-cyan-500/20 text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200 block mb-1">
                  <UiText value={"Physician Discussion Prompt:"} /></span>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 italic">
                  "<UiText value={aiTrendSummary.physicianQuestion} />"
                </p>
              </div>

              <div className="text-[10px] text-slate-400 border-t border-cyan-500/10 pt-2">
                <UiText value={"Grounded only in displayed historical laboratory readings. Non-diagnostic."} /></div>
            </div>
          )}
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          4. HISTORICAL READINGS LOG & SOURCE REPORT LINKS
      ───────────────────────────────────────────────────────────── */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-bold font-mono text-slate-600 dark:text-slate-400">
              <Calendar className="w-3.5 h-3.5" />
            </span>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              <UiText value={"Historical Readings Log for"} /><UiText value={activeParameter?.name} />
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">
            <UiText value={timelineData.length} /> <UiText value={"Chronological Records"} /></span>
        </div>

        {/* Mobile Readings Cards */}
        <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/70">
          {timelineData.map((d, idx) => {
            const isOptimal = d.status === 'optimal';
            const isHigh = d.status === 'high' || d.status === 'critical';
            return (
              <div key={`m-log-${idx}`} className="py-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-medium text-slate-900 dark:text-slate-100"><UiText value={d.date} /></span>
                  <span className="font-mono font-bold text-cyan-600 dark:text-cyan-400">
                    <UiText value={d.displayValue} /> <span className="font-normal text-slate-400"><UiText value={d.unit} /></span>
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span><UiText value={"Ref:"} /> <span className="font-mono"><UiText value={d.referenceRange} /></span></span>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold uppercase border ${
                    isOptimal
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                      : isHigh
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                      : 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30'
                  }`}>
                    <UiText value={isOptimal ? 'Optimal' : isHigh ? 'High' : 'Low'} />
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="truncate text-[11px] text-slate-500 dark:text-slate-400"><UiText value={d.reportTitle} /></span>
                  <button
                    type="button"
                    onClick={() => handleOpenSourceReport(d.reportId)}
                    className="inline-flex items-center gap-1 shrink-0 text-cyan-600 dark:text-cyan-400 font-semibold text-xs hover:underline cursor-pointer"
                  >
                    <span><UiText value={"Open Report"} /></span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 text-[10px] uppercase tracking-wider font-semibold">
                <th className="py-2.5 px-3"><UiText value={"Date"} /></th>
                <th className="py-2.5 px-3"><UiText value={"Measured Value"} /></th>
                <th className="py-2.5 px-3"><UiText value={"Reference Range"} /></th>
                <th className="py-2.5 px-3"><UiText value={"Status"} /></th>
                <th className="py-2.5 px-3"><UiText value={"Directional Shift"} /></th>
                <th className="py-2.5 px-3"><UiText value={"Source Report"} /></th>
                <th className="py-2.5 px-3 text-right"><UiText value={"Action"} /></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {timelineData.map((d, idx) => {
                const isOptimal = d.status === 'optimal';
                const isHigh = d.status === 'high' || d.status === 'critical';

                return (
                  <tr
                    key={idx}
                    className="hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors"
                  >
                    <td className="py-3 px-3 font-mono font-medium text-slate-900 dark:text-slate-100">
                      <UiText value={d.date} />
                    </td>

                    <td className="py-3 px-3 font-mono font-bold text-cyan-600 dark:text-cyan-400">
                      <UiText value={d.displayValue} /> <span className="font-normal text-slate-400"><UiText value={d.unit} /></span>
                    </td>

                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                      <UiText value={d.referenceRange} />
                    </td>

                    <td className="py-3 px-3">
                      <span
                        className={`inline-block px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold uppercase border ${
                          isOptimal
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                            : isHigh
                            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                            : 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30'
                        }`}
                      >
                        <UiText value={isOptimal ? 'Optimal' : isHigh ? 'High' : 'Low'} />
                      </span>
                    </td>

                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                      {d.deltaText || <span className="text-slate-400"><UiText value={"Baseline"} /></span>}
                    </td>

                    <td className="py-3 px-3 text-slate-500 dark:text-slate-400 max-w-[200px] truncate">
                      <UiText value={d.reportTitle} />
                    </td>

                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenSourceReport(d.reportId)}
                        className="inline-flex items-center gap-1 text-cyan-600 dark:text-cyan-400 font-semibold text-xs hover:underline cursor-pointer"
                        title={ui("Open and inspect original laboratory report")}
                      >
                        <span><UiText value={"Open Report"} /></span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          5. POINT INSPECTION MODAL (WHEN A POINT IS CLICKED)
      ───────────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {selectedPointModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-500">
                    <UiText value={"Historical Biomarker Inspection"} /></span>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    <UiText value={selectedPointModal.parameterName} /> <UiText value={"on"} /><UiText value={selectedPointModal.date} />
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPointModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#070C18] border border-slate-100 dark:border-slate-800">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    <UiText value={"Measured Concentration"} /></span>
                  <span className="text-base font-bold font-mono text-cyan-600 dark:text-cyan-400">
                    <UiText value={selectedPointModal.displayValue} /> <UiText value={selectedPointModal.unit} />
                  </span>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    <UiText value={"Supplied Reference Range"} /></span>
                  <span className="text-xs font-mono text-slate-700 dark:text-slate-300">
                    <UiText value={selectedPointModal.referenceRange} />
                  </span>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    <UiText value={"Analysis Status"} /></span>
                  <span className="text-xs font-semibold capitalize text-slate-800 dark:text-slate-200">
                    <UiText value={selectedPointModal.status} />
                  </span>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    <UiText value={"Associated Organ"} /></span>
                  <span className="text-xs text-slate-700 dark:text-slate-300">
                    <UiText value={selectedPointModal.organTarget} />
                  </span>
                </div>
              </div>

              <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                  <UiText value={"Original Source Document:"} /></span>
                <p><UiText value={selectedPointModal.reportTitle} /></p>
                {selectedPointModal.laboratoryName && (
                  <p className="text-[11px] text-slate-400">
                    <UiText value={"Laboratory:"} /><UiText value={selectedPointModal.laboratoryName} />
                  </p>
                )}
              </div>

              {selectedPointModal.deltaText && (
                <div className="p-2.5 rounded-lg bg-cyan-500/5 border border-cyan-500/20 text-xs text-cyan-700 dark:text-cyan-300 font-mono">
                  <UiText value={"Shift:"} /><UiText value={selectedPointModal.deltaText} />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedPointModal(null)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <UiText value={"Close"} /></button>
                <button
                  type="button"
                  onClick={() => {
                    const rId = selectedPointModal.reportId;
                    setSelectedPointModal(null);
                    handleOpenSourceReport(rId);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 transition-colors cursor-pointer shadow-sm"
                >
                  <span><UiText value={"Open Full Report"} /></span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {showExportModal && reports.length > 0 && (
        <PdfExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          report={reports[0]}
          allReports={reports}
          defaultExportType="trends"
        />
      )}
    </div>
  );
};
