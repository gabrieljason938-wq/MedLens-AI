import { MedicalText } from '../../i18n/MedicalText';
import { UiText, ui } from '../../i18n/UiText';
import React, { useMemo, useState, useEffect } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Crosshair,
  Download,
  Globe,
  HelpCircle,
  Info,
  Languages,
  Layers,
  Lightbulb,
  Search,
  Shield,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { SYSTEM_META_MAP } from '../../data/anatomicalSystems';
import {
  summarizeClassifications,
  normalizeParameterName,
} from '../../services/referenceRangeEngine';
import { ReferenceRangeBulletChart } from '../dashboard/ReferenceRangeBulletChart';
import { PdfExportModal } from '../modals/PdfExportModal';
import { useLanguage } from '../../context/LanguageContext';
import {
  translateMedicalReport,
  type TranslatedReportData,
} from '../../services/medicalTranslationService';
import type {
  AnatomicalSystemId,
  LaboratoryCategory,
  LabParameter,
  MedicalReport,
  NavRoute,
  ParameterStatus,
  ReferenceClassification,
} from '../../types/medical';
import { formatReportDate } from '../../utils/formatters';

interface AiAnalysisViewProps {
  activeReport: MedicalReport | null;
  allReports?: MedicalReport[];
  onSelectSystemAndExplore: (system: AnatomicalSystemId) => void;
  onNavigate: (route: NavRoute) => void;
}

const CATEGORY_OPTIONS: Array<'all' | LaboratoryCategory> = [
  'all',
  'Complete Blood Count',
  'Blood glucose tests',
  'Lipid profile',
  'Liver function tests',
  'Kidney function tests',
  'Thyroid function tests',
  'Electrolyte tests',
  'Vitamin tests',
  'Urinalysis',
  'General Clinical Chemistry',
];

const CLASSIFICATION_OPTIONS: Array<{
  value: 'all' | ReferenceClassification;
  label: string;
}> = [
  { value: 'all', label: 'All Classifications' },
  { value: 'within_range', label: 'Within Reference Range' },
  { value: 'above_range', label: 'Above Reference Range' },
  { value: 'below_range', label: 'Below Reference Range' },
  { value: 'unclassified', label: 'Unclassified' },
  { value: 'requires_verification', label: 'Requires Verification' },
];

export const AiAnalysisView: React.FC<AiAnalysisViewProps> = ({
  activeReport,
  allReports = [],
  onSelectSystemAndExplore,
  onNavigate,
}) => {
  const { language, showOriginalEnglish, toggleEnglish, isTranslated, t } = useLanguage();
  const [translatedData, setTranslatedData] = useState<TranslatedReportData | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);

  const [showExportModal, setShowExportModal] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | LaboratoryCategory>('all');
  const [selectedClassification, setSelectedClassification] = useState<'all' | ReferenceClassification>('all');
  const [selectedSystem, setSelectedSystem] = useState<'all' | AnatomicalSystemId>('all');
  const [expandedParamId, setExpandedParamId] = useState<string | null>(null);

  // Fetch or retrieve cached report translation when language changes
  useEffect(() => {
    let isCancelled = false;
    if (!activeReport || language === 'en') {
      setTranslatedData(null);
      setIsTranslating(false);
      return;
    }

    setTranslatedData(null);
    setIsTranslating(true);
    translateMedicalReport(activeReport, language)
      .then((data) => {
        if (!isCancelled) {
          setTranslatedData(data);
          setIsTranslating(false);
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          if (import.meta.env.DEV) console.info('Medical translation could not be loaded.');
          setIsTranslating(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [activeReport, language]);

  // Display summary: translated or original English
  const displayedSummary = useMemo(() => {
    if (!activeReport) return '';
    if (language !== 'en' && !showOriginalEnglish && translatedData?.overallSummary) {
      return translatedData.overallSummary;
    }
    return activeReport.overallSummary;
  }, [activeReport, language, showOriginalEnglish, translatedData]);

  // Summary counts across all parameters
  const summary = useMemo(() => {
    if (!activeReport) {
      return { total: 0, withinRange: 0, aboveRange: 0, belowRange: 0, unclassified: 0, requiresVerification: 0 };
    }
    return summarizeClassifications(activeReport.parameters);
  }, [activeReport]);

  // Filtered rows
  const filteredRows = useMemo(() => {
    if (!activeReport) return [];
    const q = search.trim().toLowerCase();

    return activeReport.parameters.filter((p) => {
      // Classification filter
      if (selectedClassification !== 'all') {
        const cls = p.classification || (
          p.status === 'optimal'
            ? 'within_range'
            : p.status === 'high' || p.status === 'critical'
            ? 'above_range'
            : p.status === 'low'
            ? 'below_range'
            : 'unclassified'
        );
        if (cls !== selectedClassification) return false;
      }

      // Category filter
      if (selectedCategory !== 'all') {
        const pCat = p.category || normalizeParameterName(p.name)?.category || 'General Clinical Chemistry';
        if (pCat !== selectedCategory) return false;
      }

      // System filter
      if (selectedSystem !== 'all' && p.system !== selectedSystem) return false;

      // Search query
      if (q) {
        const matchName = p.name.toLowerCase().includes(q);
        const matchCanonical = (p.canonicalName || '').toLowerCase().includes(q);
        const matchAbbr = (p.abbreviation || '').toLowerCase().includes(q);
        const matchOrgan = p.organTarget.toLowerCase().includes(q);
        const matchCategory = (p.category || '').toLowerCase().includes(q);
        const matchNote = p.clinicalNote.toLowerCase().includes(q);
        if (!matchName && !matchCanonical && !matchAbbr && !matchOrgan && !matchCategory && !matchNote) {
          return false;
        }
      }

      return true;
    });
  }, [activeReport, search, selectedCategory, selectedClassification, selectedSystem]);

  if (!activeReport) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-12 text-center max-w-2xl mx-auto space-y-4">
        <div className="mx-auto w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-500">
          <Activity className="w-6 h-6" />
        </div>
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            <UiText value={"No Active Medical Report Selected"} /></h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            <UiText value={"Upload a laboratory document or explore a synthetic clinical panel to view deterministic reference-range comparison and structured AI insights."} /></p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 cursor-pointer shadow-md shadow-cyan-500/20"
        >
          <UploadCloud className="w-4 h-4" />
          <UiText value={"Upload Medical Report"} /></button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Report Header Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
              <span><UiText value={formatReportDate(activeReport.reportDate)} /></span>
              <span>·</span>
              <span><UiText value={activeReport.sourceFileName} /></span>
              {activeReport.laboratoryName && (
                <>
                  <span>·</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    <UiText value={activeReport.laboratoryName} />
                  </span>
                </>
              )}
            </div>
            <h1 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              <UiText value={activeReport.title} />
            </h1>
            {activeReport.patientReference && (
              <div className="mt-1 text-xs text-cyan-600 dark:text-cyan-400 font-mono">
                <UiText value={"Patient Ref:"} /><UiText value={activeReport.patientReference} />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {language !== 'en' && (
              <button
                type="button"
                onClick={toggleEnglish}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                  showOriginalEnglish
                    ? 'border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:border-cyan-500'
                }`}
                title={showOriginalEnglish ? 'Switch to translated explanations' : 'Switch to original English text'}
              >
                <Languages className="w-3.5 h-3.5 text-cyan-500" />
                <span>
                  <UiText value={showOriginalEnglish
                    ? t('clinical.showTranslated', 'Show Translated')
                    : t('clinical.showOriginalEnglish', 'Show Original English')} />
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 px-3.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-cyan-500 transition-colors cursor-pointer shadow-xs"
              title={ui("Export professional printable medical PDF")}
            >
              <Download className="w-3.5 h-3.5 text-cyan-500" />
              <span><UiText value={"Export Medical PDF"} /></span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:border-cyan-500 cursor-pointer"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <UiText value={"Upload New Report"} /></button>
            <button
              type="button"
              onClick={() => onNavigate('insights')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 px-3.5 py-1.5 text-xs font-semibold text-cyan-600 dark:text-cyan-400 cursor-pointer transition-colors"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <UiText value={"Health Insights"} /></button>
            <button
              type="button"
              onClick={() => onNavigate('anatomy')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 cursor-pointer shadow-md shadow-cyan-500/20"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <UiText value={"Explore My Report in 3D"} /></button>
          </div>
        </div>

        {/* Clinical Summary & Disclaimer */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
                <UiText value={t('analysis.clinicalSummary', 'AI Clinical Synthesis & Laboratory Findings')} />
              </h3>
              {language !== 'en' && !showOriginalEnglish && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30">
                  <Globe className="w-3 h-3" />
                  <UiText value={isTranslating
                    ? t('clinical.translating', 'Translating...')
                    : t('clinical.translatedNotice', 'Translated for patient understanding')} />
                </span>
              )}
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <UiText value={displayedSummary} />
            </p>
            {activeReport.unclassifiedNotes && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 italic">
                <UiText value={"Note:"} /><UiText value={activeReport.unclassifiedNotes} />
              </p>
            )}
          </div>

          {/* Non-Emergency Medical Disclaimer Box */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] p-3.5 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
            <div className="text-[11px] text-slate-600 dark:text-slate-400 leading-normal">
              <strong className="text-slate-800 dark:text-slate-200 block mb-0.5">
                <UiText value={"Clinical Interpretation Notice:"} /></strong>
              <UiText value={"Findings are objective analytical laboratory observations. Out-of-range parameters reflect biological variations and do not inherently signify medical emergencies or clinical diagnoses without physician review."} /></div>
          </div>
        </div>
      </div>

      {/* Summary KPI Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Total Parameters */}
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] flex flex-col justify-between">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400"><UiText value={"Total Analyzed"} /></div>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900 dark:text-slate-100">
            <UiText value={summary.total} />
          </div>
          <div className="text-[10px] text-slate-400 mt-1"><UiText value={"Verified biomarkers"} /></div>
        </div>

        {/* Within Range */}
        <div
          onClick={() => setSelectedClassification('within_range')}
          className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
            selectedClassification === 'within_range'
              ? 'border-emerald-500 bg-emerald-500/10'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] hover:border-emerald-500/40'
          }`}
        >
          <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center justify-between">
            <span><UiText value={"Within Range"} /></span>
            <CheckCircle2 className="w-3.5 h-3.5" />
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
            <UiText value={summary.withinRange} />
          </div>
          <div className="text-[10px] text-slate-400 mt-1"><UiText value={"Optimal reference"} /></div>
        </div>

        {/* Above Range */}
        <div
          onClick={() => setSelectedClassification('above_range')}
          className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
            selectedClassification === 'above_range'
              ? 'border-rose-500 bg-rose-500/10'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] hover:border-rose-500/40'
          }`}
        >
          <div className="text-[11px] font-medium text-rose-600 dark:text-rose-400 flex items-center justify-between">
            <span><UiText value={"Above Range"} /></span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-rose-600 dark:text-rose-400">
            <UiText value={summary.aboveRange} />
          </div>
          <div className="text-[10px] text-slate-400 mt-1"><UiText value={"Elevated results"} /></div>
        </div>

        {/* Below Range */}
        <div
          onClick={() => setSelectedClassification('below_range')}
          className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
            selectedClassification === 'below_range'
              ? 'border-blue-500 bg-blue-500/10'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] hover:border-blue-500/40'
          }`}
        >
          <div className="text-[11px] font-medium text-blue-600 dark:text-blue-400 flex items-center justify-between">
            <span><UiText value={"Below Range"} /></span>
            <ArrowDownRight className="w-3.5 h-3.5" />
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-blue-600 dark:text-blue-400">
            <UiText value={summary.belowRange} />
          </div>
          <div className="text-[10px] text-slate-400 mt-1"><UiText value={"Depressed results"} /></div>
        </div>

        {/* Unclassified */}
        <div
          onClick={() => setSelectedClassification('unclassified')}
          className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
            selectedClassification === 'unclassified'
              ? 'border-slate-500 bg-slate-500/10'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] hover:border-slate-500/40'
          }`}
        >
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span><UiText value={"Unclassified"} /></span>
            <HelpCircle className="w-3.5 h-3.5" />
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-700 dark:text-slate-300">
            <UiText value={summary.unclassified} />
          </div>
          <div className="text-[10px] text-slate-400 mt-1"><UiText value={"No reference given"} /></div>
        </div>

        {/* Requires Verification */}
        <div
          onClick={() => setSelectedClassification('requires_verification')}
          className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
            selectedClassification === 'requires_verification'
              ? 'border-amber-500 bg-amber-500/10'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] hover:border-amber-500/40'
          }`}
        >
          <div className="text-[11px] font-medium text-amber-600 dark:text-amber-400 flex items-center justify-between">
            <span><UiText value={"Requires Review"} /></span>
            <AlertTriangle className="w-3.5 h-3.5" />
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
            <UiText value={summary.requiresVerification} />
          </div>
          <div className="text-[10px] text-slate-400 mt-1"><UiText value={"Unclear / Smudged"} /></div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-4 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          {/* Search Input */}
          <div className="relative min-w-[240px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={ui("Search by test name, abbreviation, organ, or notes...")}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* Category Dropdown */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-400 shrink-0"><UiText value={"Category:"} /></span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as 'all' | LaboratoryCategory)}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              {CATEGORY_OPTIONS.map((cat) => (
                <option key={cat} value={cat}>
                  <UiText value={cat === 'all' ? 'All Laboratory Categories' : cat} />
                </option>
              ))}
            </select>
          </div>

          {/* Classification Dropdown */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-400 shrink-0"><UiText value={"Status:"} /></span>
            <select
              value={selectedClassification}
              onChange={(e) => setSelectedClassification(e.target.value as 'all' | ReferenceClassification)}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              {CLASSIFICATION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  <UiText value={opt.label} />
                </option>
              ))}
            </select>
          </div>

          {/* System Dropdown */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-400 shrink-0"><UiText value={"System:"} /></span>
            <select
              value={selectedSystem}
              onChange={(e) => setSelectedSystem(e.target.value as 'all' | AnatomicalSystemId)}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="all"><UiText value={"All Physiological Systems"} /></option>
              {activeReport.systemsAffected.map((sys) => (
                <option key={sys} value={sys}>
                  <UiText value={SYSTEM_META_MAP[sys]?.label || sys} />
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Clear Filters Button */}
        {(search || selectedCategory !== 'all' || selectedClassification !== 'all' || selectedSystem !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSelectedCategory('all');
              setSelectedClassification('all');
              setSelectedSystem('all');
            }}
            className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <UiText value={"Clear Filters"} /></button>
        )}
      </div>

      {/* Main Parameters Table with Range Bars & Explanations */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] overflow-hidden shadow-sm">
        {/* Mobile Biomarker Cards */}
        <div className="md:hidden divide-y divide-slate-200/80 dark:divide-slate-800/80">
          {filteredRows.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-slate-400">
              <UiText value={"No biomarkers matched your selected filter criteria."} />
            </div>
          ) : (
            filteredRows.map((p) => {
              const isExpanded = expandedParamId === p.id;
              const trans =
                language !== 'en' && !showOriginalEnglish
                  ? translatedData?.parameterExplanations?.[p.id]
                  : undefined;
              const displayTerminology = trans?.terminology || trans?.clinicalNote || p.explanation?.terminology || p.clinicalNote || 'Standard clinical laboratory parameter.';
              const displayFunction = trans?.normalFunction || p.explanation?.normalFunction || `Operates primarily within the ${p.organTarget} as part of the ${SYSTEM_META_MAP[p.system]?.label || p.system} physiological network.`;
              const displayImplication = trans?.implication || p.explanation?.implication || 'Values falling outside target reference intervals warrant routine medical correlation with personal clinical history and follow-up repeat testing.';

              return (
                <div key={`m-${p.id}`} className={`p-3.5 space-y-2.5 ${isExpanded ? 'bg-cyan-500/5' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                        <span><UiText value={p.canonicalName || p.name} /></span>
                        {p.abbreviation && (
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            <UiText value={p.abbreviation} />
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <UiText value={p.organTarget} /> · <UiText value={SYSTEM_META_MAP[p.system]?.label || p.system} />
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100">
                        <UiText value={p.displayValue} /> <span className="text-[11px] font-normal text-slate-400"><UiText value={p.unit} /></span>
                      </div>
                      <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase border ${
                        p.status === 'optimal'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                          : p.status === 'high' || p.status === 'critical'
                          ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'
                          : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
                      }`}>
                        <UiText value={p.status} />
                      </span>
                    </div>
                  </div>
                  <ReferenceRangeBulletChart parameter={p} showLabels={true} />
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setExpandedParamId(isExpanded ? null : p.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium text-cyan-700 dark:text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 cursor-pointer"
                    >
                      <span><UiText value={"Explain"} /></span>
                      {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectSystemAndExplore(p.system)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-cyan-500/40 cursor-pointer"
                    >
                      <Crosshair className="w-3.5 h-3.5 text-cyan-500" />
                      <span><UiText value={"Inspect 3D"} /></span>
                    </button>
                  </div>
                  {isExpanded && (
                    <div className="rounded-lg border border-cyan-500/20 bg-slate-50 dark:bg-[#070C18] p-3 space-y-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                      <p><strong className="text-slate-900 dark:text-slate-100"><UiText value={"Summary:"} /> </strong><UiText value={displayTerminology} /></p>
                      <p><strong className="text-slate-900 dark:text-slate-100"><UiText value={t('clinical.normalFunction', 'Normal Biological Role')} />: </strong><UiText value={displayFunction} /></p>
                      <p><strong className="text-slate-900 dark:text-slate-100"><UiText value={t('clinical.implication', 'Clinical Significance')} />: </strong><UiText value={displayImplication} /></p>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] text-[11px] text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold"><UiText value={"Biomarker & Normalized Name"} /></th>
                <th className="py-3 px-3 font-semibold text-right"><UiText value={"Measured Result"} /></th>
                <th className="py-3 px-4 font-semibold min-w-[220px]"><UiText value={"Reference Range Comparison"} /></th>
                <th className="py-3 px-3 font-semibold"><UiText value={"Classification"} /></th>
                <th className="py-3 px-3 font-semibold"><UiText value={"Category & Organ"} /></th>
                <th className="py-3 pr-4 font-semibold text-right"><UiText value={"Clinical Details"} /></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-slate-400">
                    <UiText value={"No biomarkers matched your selected filter criteria."} /></td>
                </tr>
              ) : (
                filteredRows.map((p) => {
                  const isExpanded = expandedParamId === p.id;
                  const cls = p.classification || (
                    p.status === 'optimal'
                      ? 'within_range'
                      : p.status === 'high' || p.status === 'critical'
                      ? 'above_range'
                      : p.status === 'low'
                      ? 'below_range'
                      : 'unclassified'
                  );

                  return (
                    <React.Fragment key={p.id}>
                      <tr
                        className={`hover:bg-slate-50 dark:hover:bg-[#070C18]/60 transition-colors ${
                          isExpanded ? 'bg-cyan-500/5' : ''
                        }`}
                      >
                        {/* Biomarker Name & Abbreviation */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                            <span><UiText value={p.canonicalName || p.name} /></span>
                            {p.abbreviation && (
                              <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                <UiText value={p.abbreviation} />
                              </span>
                            )}
                          </div>
                          {p.canonicalName && p.canonicalName !== p.name && (
                            <div className="text-[10px] text-slate-400 italic">
                              <UiText value={"Reported as: &quot;"} /><UiText value={p.name} /><UiText value={"&quot;"} /></div>
                          )}
                        </td>

                        {/* Measured Result */}
                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <span className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100">
                            <UiText value={p.displayValue} />
                          </span>
                          <span className="text-[11px] text-slate-400 ml-1"><UiText value={p.unit} /></span>
                          {p.conversion && (
                            <div className="text-[10px] text-cyan-600 dark:text-cyan-400 font-mono">
                              <UiText value={"Converted:"} /><UiText value={p.conversion.convertedValue} /> <UiText value={p.conversion.targetUnit} />
                            </div>
                          )}
                        </td>

                        {/* Interactive Bullet Range Bar */}
                        <td className="py-3.5 px-4">
                          <ReferenceRangeBulletChart parameter={p} showLabels={true} />
                        </td>

                        {/* Deterministic Classification Badge */}
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          {cls === 'within_range' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <UiText value={"Within Range"} /></span>
                          ) : cls === 'above_range' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              <UiText value={"Above Range"} /></span>
                          ) : cls === 'below_range' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30">
                              <ArrowDownRight className="w-3.5 h-3.5" />
                              <UiText value={"Below Range"} /></span>
                          ) : cls === 'requires_verification' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <UiText value={"Review Needed"} /></span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/30">
                              <HelpCircle className="w-3.5 h-3.5" />
                              <UiText value={"Unclassified"} /></span>
                          )}
                        </td>

                        {/* Category & Organ Target */}
                        <td className="py-3.5 px-3">
                          <div className="text-[11px] font-medium text-slate-800 dark:text-slate-200">
                            <UiText value={p.category || 'Clinical Chemistry'} />
                          </div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-1">
                            <span><UiText value={p.organTarget} /></span>
                            <span>·</span>
                            <span><UiText value={SYSTEM_META_MAP[p.system]?.label || p.system} /></span>
                          </div>
                        </td>

                        {/* Clinical Details Toggle & 3D Inspect */}
                        <td className="py-3.5 pr-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setExpandedParamId(isExpanded ? null : p.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium text-cyan-700 dark:text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 cursor-pointer transition-colors"
                            >
                              <span><UiText value={"Explain"} /></span>
                              {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectSystemAndExplore(p.system)}
                              title={ui("Inspect organ in 3D Anatomy")}
                              className="p-2 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-cyan-400 hover:bg-cyan-500/10 cursor-pointer"
                            >
                              <Crosshair className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expandable Parameter-Level Clinical Explanation Drawer */}
                      {isExpanded && (() => {
                        const trans =
                          language !== 'en' && !showOriginalEnglish
                            ? translatedData?.parameterExplanations?.[p.id]
                            : undefined;
                        const displayTerminology = trans?.terminology || trans?.clinicalNote || p.explanation?.terminology || p.clinicalNote || 'Standard clinical laboratory parameter.';
                        const displayFunction = trans?.normalFunction || p.explanation?.normalFunction || `Operates primarily within the ${p.organTarget} as part of the ${SYSTEM_META_MAP[p.system]?.label || p.system} physiological network.`;
                        const displayImplication = trans?.implication || p.explanation?.implication || 'Values falling outside target reference intervals warrant routine medical correlation with personal clinical history and follow-up repeat testing.';

                        return (
                          <tr className="bg-cyan-500/5 dark:bg-[#070C18]/90">
                            <td colSpan={6} className="p-4 border-b border-cyan-500/20">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                                {/* Plain Language Terminology */}
                                <div className="space-y-1">
                                  <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                                    <Info className="w-3.5 h-3.5 text-cyan-500" />
                                    <UiText value={t('clinical.terminology', 'What This Test Measures')} />
                                  </div>
                                  <p className="text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">
                                    <UiText value={displayTerminology} />
                                  </p>
                                </div>

                                {/* Normal Biological Role */}
                                <div className="space-y-1">
                                  <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                                    <Layers className="w-3.5 h-3.5 text-emerald-500" />
                                    <MedicalText value={t('clinical.normalFunction', 'Normal Biological Role')} />
                                  </div>
                                  <p className="text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">
                                    <UiText value={displayFunction} />
                                  </p>
                                </div>

                                {/* Clinical Significance & Out-of-Range Meaning */}
                                <div className="space-y-1">
                                  <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                                    <Shield className="w-3.5 h-3.5 text-amber-500" />
                                    <MedicalText value={t('clinical.implication', 'Clinical Significance')} />
                                  </div>
                                  <p className="text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">
                                    <UiText value={displayImplication} />
                                  </p>
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })()}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showExportModal && activeReport && (
        <PdfExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          report={activeReport}
          allReports={allReports}
          defaultExportType="full"
        />
      )}
    </div>
  );
};
