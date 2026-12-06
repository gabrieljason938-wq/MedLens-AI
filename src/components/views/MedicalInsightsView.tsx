import { MedicalText } from '../../i18n/MedicalText';
import { UiText, ui } from '../../i18n/UiText';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileQuestion,
  FileText,
  HeartHandshake,
  Info,
  Layers,
  Microscope,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UploadCloud,
  Globe,
  Languages,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { SYSTEM_META_MAP } from '../../data/anatomicalSystems';
import { ReferenceRangeBulletChart } from '../dashboard/ReferenceRangeBulletChart';
import {
  fetchOrGenerateReportInterpretation,
  generateDeterministicInterpretation,
} from '../../services/reportInterpretationService';
import { useLanguage } from '../../context/LanguageContext';
import type {
  AnatomicalSystemId,
  LabParameter,
  MedicalReport,
  NavRoute,
  ParameterInterpretationItem,
  ReportAiInterpretation,
} from '../../types/medical';

interface MedicalInsightsViewProps {
  activeReport: MedicalReport | null;
  onSelectSystemAndExplore: (system: AnatomicalSystemId, parameter?: LabParameter) => void;
  onNavigate: (route: NavRoute) => void;
  onUpdateReport?: (updatedReport: MedicalReport) => void;
}

export const MedicalInsightsView: React.FC<MedicalInsightsViewProps> = ({
  activeReport,
  onSelectSystemAndExplore,
  onNavigate,
  onUpdateReport,
}) => {
  const { language, showOriginalEnglish, toggleEnglish, isTranslated, t } = useLanguage();
  // Mode toggle: Simple Patient-Friendly vs Detailed Technical
  const [activeMode, setActiveMode] = useState<'simple' | 'technical'>('simple');
  const [interpretation, setInterpretation] = useState<ReportAiInterpretation | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  // Search & Filtering state for Section 4 (Detailed Parameter Explanations)
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'flagged' | 'normal'>('all');
  const [systemFilter, setSystemFilter] = useState<AnatomicalSystemId | 'all'>('all');
  const [expandedParamNames, setExpandedParamNames] = useState<Set<string>>(new Set());

  // Interactive questions checklist for Section 6
  const [checkedQuestions, setCheckedQuestions] = useState<Set<string>>(new Set());
  const [copiedState, setCopiedState] = useState<boolean>(false);

  // Initialize and reactively update interpretation when activeReport or mode changes
  useEffect(() => {
    if (!activeReport) {
      setInterpretation(null);
      return;
    }

    // Check if interpretation is already cached in activeReport
    const cached = activeReport.interpretations?.[activeMode];
    if (cached) {
      setInterpretation(cached);
      return;
    }

    // Fetch or generate interpretation
    let isCancelled = false;
    setIsLoading(true);
    setErrorNotice(null);

    fetchOrGenerateReportInterpretation(activeReport, activeMode)
      .then((result) => {
        if (!isCancelled) {
          setInterpretation(result);
          setIsLoading(false);

          // Update activeReport in parent state if callback provided
          if (onUpdateReport) {
            const nextInterpretations = {
              ...(activeReport.interpretations || {}),
              [activeMode]: result,
            };
            onUpdateReport({
              ...activeReport,
              interpretations: nextInterpretations,
              activeInterpretationMode: activeMode,
            });
          }
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          console.warn('Interpretation load notice, applying fallback:', err);
          const fallback = generateDeterministicInterpretation(activeReport, activeMode);
          setInterpretation(fallback);
          setIsLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [activeReport?.id, activeMode]);

  // Handle manual regenerate
  const handleRegenerate = useCallback(async () => {
    if (!activeReport) return;
    setIsLoading(true);
    setErrorNotice(null);
    try {
      const refreshed = await fetchOrGenerateReportInterpretation(activeReport, activeMode, true);
      setInterpretation(refreshed);
      if (onUpdateReport) {
        const nextInterpretations = {
          ...(activeReport.interpretations || {}),
          [activeMode]: refreshed,
        };
        onUpdateReport({
          ...activeReport,
          interpretations: nextInterpretations,
          activeInterpretationMode: activeMode,
        });
      }
    } catch (err) {
      setErrorNotice('Regeneration encountered an error; displaying deterministic interpretation.');
      const fallback = generateDeterministicInterpretation(activeReport, activeMode);
      setInterpretation(fallback);
    } finally {
      setIsLoading(false);
    }
  }, [activeReport, activeMode, onUpdateReport]);

  // Parameter lookup helper by name
  const findLabParam = useCallback(
    (paramName: string): LabParameter | undefined => {
      if (!activeReport) return undefined;
      const lower = paramName.toLowerCase();
      return (
        activeReport.parameters.find(
          (p) =>
            p.name.toLowerCase() === lower ||
            p.canonicalName?.toLowerCase() === lower ||
            p.abbreviation?.toLowerCase() === lower
        ) || activeReport.parameters[0]
      );
    },
    [activeReport]
  );

  // Section 2: Overview Statistics computation
  const stats = useMemo(() => {
    if (!activeReport) {
      return {
        total: 0,
        withinRange: 0,
        aboveRange: 0,
        belowRange: 0,
        requiresVerification: 0,
        withinPct: 0,
        abovePct: 0,
        belowPct: 0,
        systemCounts: {} as Record<string, number>,
      };
    }

    const params = activeReport.parameters;
    const total = params.length;
    let withinRange = 0;
    let aboveRange = 0;
    let belowRange = 0;
    let requiresVerification = 0;
    const systemCounts: Record<string, number> = {};

    for (const p of params) {
      const status = p.status;
      const cls = p.classification;
      if (cls === 'within_range' || status === 'optimal') {
        withinRange++;
      } else if (cls === 'above_range' || status === 'high' || status === 'critical') {
        aboveRange++;
      } else if (cls === 'below_range' || status === 'low') {
        belowRange++;
      } else {
        requiresVerification++;
      }

      systemCounts[p.system] = (systemCounts[p.system] || 0) + 1;
    }

    return {
      total,
      withinRange,
      aboveRange,
      belowRange,
      requiresVerification,
      withinPct: total > 0 ? Math.round((withinRange / total) * 100) : 0,
      abovePct: total > 0 ? Math.round((aboveRange / total) * 100) : 0,
      belowPct: total > 0 ? Math.round((belowRange / total) * 100) : 0,
      systemCounts,
    };
  }, [activeReport]);

  // Section 3: Flagged parameters outside supplied reference ranges
  const flaggedParams = useMemo(() => {
    if (!interpretation) return [];
    return interpretation.parameterExplanations.filter(
      (p) =>
        p.classification === 'above_range' ||
        p.classification === 'below_range' ||
        p.classification === 'outside_range' ||
        p.status === 'high' ||
        p.status === 'low' ||
        p.status === 'critical'
    );
  }, [interpretation]);

  // Section 4: Filtered parameters list
  const filteredParameters = useMemo(() => {
    if (!interpretation) return [];
    return interpretation.parameterExplanations.filter((p) => {
      // Search query filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = p.parameterName.toLowerCase().includes(query);
        const matchesCanonical = p.canonicalName?.toLowerCase().includes(query);
        const matchesSystem = p.system.toLowerCase().includes(query);
        const matchesOrgan = p.organTarget.toLowerCase().includes(query);
        if (!matchesName && !matchesCanonical && !matchesSystem && !matchesOrgan) {
          return false;
        }
      }

      // Status filter
      if (statusFilter === 'flagged') {
        const isFlagged =
          p.classification === 'above_range' ||
          p.classification === 'below_range' ||
          p.status === 'high' ||
          p.status === 'low' ||
          p.status === 'critical';
        if (!isFlagged) return false;
      } else if (statusFilter === 'normal') {
        const isNormal = p.classification === 'within_range' || p.status === 'optimal';
        if (!isNormal) return false;
      }

      // System filter
      if (systemFilter !== 'all') {
        if (p.system !== systemFilter) return false;
      }

      return true;
    });
  }, [interpretation, searchQuery, statusFilter, systemFilter]);

  // Toggle card expansion
  const toggleParamExpanded = (name: string) => {
    setExpandedParamNames((prev) => {
      const next = new Set(prev);
      if (next.has(name)) {
        next.delete(name);
      } else {
        next.add(name);
      }
      return next;
    });
  };

  const handleExpandAll = () => {
    if (!interpretation) return;
    setExpandedParamNames(new Set(interpretation.parameterExplanations.map((p) => p.parameterName)));
  };

  const handleCollapseAll = () => {
    setExpandedParamNames(new Set());
  };

  // Toggle question checkbox
  const toggleQuestionCheck = (questionText: string) => {
    setCheckedQuestions((prev) => {
      const next = new Set(prev);
      if (next.has(questionText)) {
        next.delete(questionText);
      } else {
        next.add(questionText);
      }
      return next;
    });
  };

  // Copy questions to clipboard
  const handleCopyQuestions = () => {
    if (!interpretation) return;
    const questionsToCopy =
      checkedQuestions.size > 0
        ? Array.from(checkedQuestions)
        : interpretation.physicianDiscussionQuestions.map((q) => `[${q.category}] ${q.question}`);

    const header = `MedLens AI — Clinical Discussion Questions (${activeReport?.title || 'Report'})\nGenerated on: ${new Date().toLocaleDateString()}\n\n`;
    const text = header + questionsToCopy.map((q, idx) => `${idx + 1}. ${q}`).join('\n\n');

    navigator.clipboard.writeText(text).then(() => {
      setCopiedState(true);
      setTimeout(() => setCopiedState(false), 2400);
    });
  };

  // Navigate to 3D Anatomy with specific organ focus
  const handleInspectIn3D = (system: AnatomicalSystemId, paramItem: ParameterInterpretationItem) => {
    const matchedParam = findLabParam(paramItem.parameterName);
    onSelectSystemAndExplore(system, matchedParam);
  };

  // If no report is selected
  if (!activeReport) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-12 text-center max-w-2xl mx-auto shadow-sm">
        <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-600 dark:text-cyan-400 mx-auto flex items-center justify-center mb-4">
          <FileText className="w-7 h-7" />
        </div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          <UiText value={"No Clinical Report Selected"} /></h2>
        <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          <UiText value={"Select or upload a verified laboratory report to generate multimodal AI insights, detailed parameter interpretations, and anatomical cross-correlations."} /></p>
        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer shadow-sm"
        >
          <UploadCloud className="w-4 h-4" />
          <UiText value={"Upload Medical Report"} /></button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* ─────────────────────────────────────────────────────────────
          TOP TOOLBAR & MODE SELECTOR
      ───────────────────────────────────────────────────────────── */}
      <header className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                <Sparkles className="w-3 h-3" />
                <UiText value={"AI Health Insights"} /></span>
              <span className="text-xs text-slate-400 dark:text-slate-500">·</span>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                <UiText value={"Date:"} /><UiText value={activeReport.reportDate} />
              </span>
              {activeReport.laboratoryName && (
                <>
                  <span className="text-xs text-slate-400 dark:text-slate-500">·</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    <UiText value={activeReport.laboratoryName} />
                  </span>
                </>
              )}
            </div>
            <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <UiText value={"Clinical Report Interpretation —"} /><UiText value={activeReport.title} />
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <UiText value={"Bi-directional clinical synthesis grounded strictly in verified report parameters and deterministic reference bounds."} /></p>
          </div>

          {/* Dual Explanation Mode Toggle */}
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {language !== 'en' && (
              <button
                type="button"
                onClick={toggleEnglish}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                  showOriginalEnglish
                    ? 'border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-cyan-500'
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

            <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setActiveMode('simple')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  activeMode === 'simple'
                    ? 'bg-white dark:bg-cyan-500 text-slate-950 dark:text-slate-950 shadow-sm font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title={ui("Accessible explanations designed for patients and family members")}
              >
                <HeartHandshake className="w-3.5 h-3.5" />
                <span><UiText value={"Simple Patient Mode"} /></span>
              </button>

              <button
                type="button"
                onClick={() => setActiveMode('technical')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  activeMode === 'technical'
                    ? 'bg-white dark:bg-cyan-500 text-slate-950 dark:text-slate-950 shadow-sm font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title={ui("In-depth pathophysiological explanations and laboratory assay details")}
              >
                <Stethoscope className="w-3.5 h-3.5" />
                <span><UiText value={"Detailed Technical Mode"} /></span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleRegenerate}
              disabled={isLoading}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-cyan-500/40 text-slate-600 dark:text-slate-400 hover:text-cyan-500 transition-colors disabled:opacity-50 cursor-pointer"
              title={ui("Regenerate Interpretation")}
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-cyan-500' : ''}`} />
            </button>
          </div>
        </div>

        {/* Safety & Medical Non-Diagnostic Guardrail Banner */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex items-start gap-2.5 text-[11px] text-slate-500 dark:text-slate-400">
          <ShieldCheck className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              <UiText value={"Grounded Non-Diagnostic Medical AI Architecture:"} /></span><UiText value={' '} />
            <span>
              <UiText value={"All insights are strictly tethered to extracted laboratory facts. MedLens AI does not compute unsupported health scores, disease risk probabilities, organ damage percentages, or medication prescriptions. General educational information is explicitly distinguished from patient-specific laboratory facts."} /></span>
          </div>
        </div>
      </header>

      {/* Loading state indicator */}
      {isLoading && (
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-4 flex items-center justify-between animate-pulse">
          <div className="flex items-center gap-3">
            <Sparkles className="w-5 h-5 text-cyan-500 animate-spin" />
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                <UiText value={"Generating Multimodal Medical Interpretation ("} /><UiText value={activeMode} /> <UiText value={"mode)..."} /></p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                <UiText value={"Grounding biochemical data, matching physiological mechanisms, and structuring consultation questions."} /></p>
            </div>
          </div>
          <span className="text-[11px] font-mono text-cyan-500"><UiText value={"Gemini 4 Hydrogen Active"} /></span>
        </div>
      )}

      {errorNotice && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 flex items-center gap-2.5 text-xs text-amber-700 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span><UiText value={errorNotice} /></span>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SECTION 1: EXECUTIVE MEDICAL REPORT SUMMARY
      ───────────────────────────────────────────────────────────── */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center text-xs font-bold font-mono">
              1
            </span>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              <UiText value={"Executive Medical Report Summary"} /></h2>
          </div>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
            <UiText value={activeMode === 'simple' ? 'Patient-Friendly Synthesis' : 'Technical Pathophysiological Synthesis'} />
          </span>
        </div>

        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          <MedicalText value={interpretation?.executiveSummary || activeReport.overallSummary} />
        </p>

        {/* Key Findings Highlights */}
        {interpretation && Array.isArray(interpretation.keyFindings) && interpretation.keyFindings.length > 0 && (
          <div className="pt-2">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-cyan-500" />
              <UiText value={"Key Biochemical Highlights"} /></h3>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {interpretation.keyFindings.map((finding, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[#070C18] border border-slate-100 dark:border-slate-800/60 text-xs text-slate-600 dark:text-slate-300"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 shrink-0 mt-1.5" />
                  <span><UiText value={finding} /></span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Clinical Disclaimer Notice */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#070C18] border border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
          <Info className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
          <p className="text-[11px] leading-relaxed">
            <strong className="text-slate-800 dark:text-slate-200"><UiText value={"Physician Review Notice:"} /></strong> <UiText value={"Laboratory test values represent biological concentrations at a single moment in time. They must always be evaluated in context with your physical examination, clinical symptoms, and medical history by a licensed physician."} /></p>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          SECTION 2: LABORATORY PARAMETER OVERVIEW
      ───────────────────────────────────────────────────────────── */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center text-xs font-bold font-mono">
              2
            </span>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              <UiText value={"Laboratory Parameter Overview"} /></h2>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            <UiText value={stats.total} /> <UiText value={"Total Extracted Biomarkers"} /></span>
        </div>

        {/* 4 Overview Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#070C18] border border-slate-200 dark:border-slate-800">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              <UiText value={"Total Parameters"} /></span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100">
                <UiText value={stats.total} />
              </span>
              <span className="text-[11px] text-slate-400"><UiText value={"biomarkers"} /></span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
              <Check className="w-3 h-3" />
              <UiText value={"Within Range"} /></span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                <UiText value={stats.withinRange} />
              </span>
              <span className="text-[11px] text-emerald-600/70 dark:text-emerald-400/70 font-mono">
                (<UiText value={stats.withinPct} />%)
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-rose-500/5 border border-rose-500/20">
            <span className="text-[11px] text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              <UiText value={"Outside Range"} /></span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold font-mono text-rose-600 dark:text-rose-400">
                <UiText value={stats.aboveRange + stats.belowRange} />
              </span>
              <span className="text-[11px] text-rose-600/70 dark:text-rose-400/70 font-mono">
                (<UiText value={stats.abovePct + stats.belowPct} />%)
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-500/5 border border-amber-500/20">
            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1">
              <FileQuestion className="w-3 h-3" />
              <UiText value={"Requires Verification"} /></span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400">
                <UiText value={stats.requiresVerification} />
              </span>
              <span className="text-[11px] text-amber-600/70 dark:text-amber-400/70"><UiText value={"unclassified"} /></span>
            </div>
          </div>
        </div>

        {/* Visual Distribution Stacked Ratio Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span><UiText value={"Biochemical Distribution"} /></span>
            <span>
              <UiText value={stats.withinRange} /> <UiText value={"Normal ·"} /><UiText value={stats.aboveRange} /> <UiText value={"High ·"} /><UiText value={stats.belowRange} /> <UiText value={"Low"} /></span>
          </div>
          <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex shadow-inner">
            {stats.withinPct > 0 && (
              <div
                className="h-full bg-emerald-500"
                style={{ width: `${stats.withinPct}%` }}
                title={`Within Reference Range: ${stats.withinRange} (${stats.withinPct}%)`}
              />
            )}
            {stats.abovePct > 0 && (
              <div
                className="h-full bg-rose-500"
                style={{ width: `${stats.abovePct}%` }}
                title={`Above Reference Range: ${stats.aboveRange} (${stats.abovePct}%)`}
              />
            )}
            {stats.belowPct > 0 && (
              <div
                className="h-full bg-blue-500"
                style={{ width: `${stats.belowPct}%` }}
                title={`Below Reference Range: ${stats.belowRange} (${stats.belowPct}%)`}
              />
            )}
            {stats.total - stats.withinRange - stats.aboveRange - stats.belowRange > 0 && (
              <div
                className="h-full bg-amber-500 flex-1"
                title={`Unclassified: ${stats.requiresVerification}`}
              />
            )}
          </div>
        </div>

        {/* Biological Systems Involved Chips */}
        <div className="pt-2">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block mb-2">
            <UiText value={"Biological Systems Represented in this Report:"} /></span>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(stats.systemCounts).map(([sysId, count]) => {
              const meta = SYSTEM_META_MAP[sysId as AnatomicalSystemId];
              const isFiltered = systemFilter === sysId;
              return (
                <button
                  key={sysId}
                  type="button"
                  onClick={() => setSystemFilter(isFiltered ? 'all' : (sysId as AnatomicalSystemId))}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    isFiltered
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-semibold'
                      : 'bg-slate-50 dark:bg-[#070C18] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-cyan-500/40'
                  }`}
                >
                  <span><UiText value={meta?.label || sysId} /></span>
                  <span className="font-mono text-[11px] opacity-75">· <UiText value={count} /></span>
                </button>
              );
            })}
            {systemFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSystemFilter('all')}
                className="text-xs text-cyan-600 dark:text-cyan-400 underline px-2 py-1 cursor-pointer"
              >
                <UiText value={"Clear system filter"} /></button>
            )}
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          SECTION 3: FINDINGS OUTSIDE SUPPLIED REFERENCE RANGES
      ───────────────────────────────────────────────────────────── */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center text-xs font-bold font-mono">
              3
            </span>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              <UiText value={"Findings Outside Supplied Reference Ranges"} /></h2>
          </div>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
            <UiText value={flaggedParams.length} /> <UiText value={"Deviations Identified"} /></span>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          <UiText value={"Biomarkers outside supplied reference intervals warrant intentional dialogue with your physician. Deviations may reflect temporary factors (hydration, recent exercise, dietary changes) rather than disease."} /></p>

        {flaggedParams.length === 0 ? (
          <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20 flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            <p className="text-xs text-emerald-700 dark:text-emerald-300">
              <strong><UiText value={"Optimal Reference Bounds:"} /></strong> <UiText value={"All verified parameters in this laboratory report fall within their respective normal reference limits."} /></p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {flaggedParams.map((item) => {
              const labParam = findLabParam(item.parameterName);
              const isHigh =
                item.classification === 'above_range' ||
                item.status === 'high' ||
                item.status === 'critical';

              return (
                <div
                  key={item.parameterName}
                  className="rounded-xl border border-rose-500/30 dark:border-rose-500/25 bg-rose-500/[0.03] dark:bg-rose-500/[0.02] p-4 space-y-3"
                >
                  {/* Parameter Title & Status */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          <UiText value={item.parameterName} />
                        </span>
                        {item.canonicalName && item.canonicalName !== item.parameterName && (
                          <span className="text-[11px] text-slate-400">(<UiText value={item.canonicalName} />)</span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        <UiText value={"System:"} /><UiText value={SYSTEM_META_MAP[item.system]?.label || item.system} /> <UiText value={"· Target:"} /><UiText value={item.organTarget} />
                      </span>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase shrink-0 border ${
                        isHigh
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                          : 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30'
                      }`}
                    >
                      <UiText value={item.classification === 'above_range' ? 'High' : 'Low'} />
                    </span>
                  </div>

                  {/* Value vs Reference Range */}
                  <div className="flex items-baseline justify-between p-2 rounded-lg bg-white dark:bg-[#070C18] border border-slate-200 dark:border-slate-800">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                        <UiText value={"Measured Value"} /></span>
                      <span className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">
                        <UiText value={item.value} /> <span className="text-xs font-normal text-slate-500"><UiText value={item.unit} /></span>
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                        <UiText value={"Reference Range"} /></span>
                      <span className="text-xs font-mono font-medium text-slate-600 dark:text-slate-300">
                        <UiText value={item.referenceRange} />
                      </span>
                    </div>
                  </div>

                  {/* Bullet chart visualizer */}
                  {labParam && (
                    <div className="pt-1">
                      <ReferenceRangeBulletChart parameter={labParam} showLabels={true} />
                    </div>
                  )}

                  {/* Physician Guidance Note */}
                  <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 bg-white/60 dark:bg-slate-900/40 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                    <strong className="text-slate-800 dark:text-slate-200"><UiText value={"Clinical Perspective:"} /></strong><UiText value={' '} />
                    <UiText value={item.physicianGuidance} />
                  </p>

                  {/* Inspect in 3D Anatomy Button */}
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleInspectIn3D(item.system, item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 text-xs font-semibold border border-cyan-500/30 transition-colors cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span><UiText value={"Inspect"} /><UiText value={item.organTarget} /> <UiText value={"in 3D Anatomy"} /></span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ─────────────────────────────────────────────────────────────
          SECTION 4: DETAILED PARAMETER EXPLANATIONS
      ───────────────────────────────────────────────────────────── */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center text-xs font-bold font-mono">
              4
            </span>
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                <UiText value={"Detailed Parameter Explanations"} /></h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                <UiText value={"Comprehensive breakdown of all 10 clinical dimensions per biomarker."} /></p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExpandAll}
              className="text-xs text-slate-600 dark:text-slate-400 hover:text-cyan-500 transition-colors cursor-pointer"
            >
              <UiText value={"Expand All"} /></button>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <button
              type="button"
              onClick={handleCollapseAll}
              className="text-xs text-slate-600 dark:text-slate-400 hover:text-cyan-500 transition-colors cursor-pointer"
            >
              <UiText value={"Collapse All"} /></button>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={ui("Search parameter, canonical name, organ...")}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === 'all'
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-slate-100 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <UiText value={"All ("} /><UiText value={interpretation?.parameterExplanations?.length || 0} />)
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('flagged')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === 'flagged'
                  ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <UiText value={"Flagged ("} /><UiText value={flaggedParams.length} />)
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('normal')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === 'normal'
                  ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <UiText value={"Normal ("} /><UiText value={stats.withinRange} />)
            </button>
          </div>
        </div>

        {/* Expandable Parameter Cards */}
        <div className="space-y-3 pt-2">
          {filteredParameters.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400">
              <UiText value={"No laboratory parameters match the current search or filters."} /></div>
          ) : (
            filteredParameters.map((param) => {
              const isExpanded = expandedParamNames.has(param.parameterName);
              const labParam = findLabParam(param.parameterName);
              const isOptimal =
                param.classification === 'within_range' || param.status === 'optimal';
              const isHigh =
                param.classification === 'above_range' ||
                param.status === 'high' ||
                param.status === 'critical';
              const isLow = param.classification === 'below_range' || param.status === 'low';

              const statusBadgeStyle = isOptimal
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                : isHigh
                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                : isLow
                ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30'
                : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30';

              const statusText = isOptimal
                ? 'Within Range'
                : isHigh
                ? 'Above Range'
                : isLow
                ? 'Below Range'
                : 'Unclassified';

              return (
                <div
                  key={param.parameterName}
                  className={`rounded-xl border transition-all ${
                    isExpanded
                      ? 'border-cyan-500/40 bg-slate-50/50 dark:bg-[#070C18]'
                      : 'border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {/* Collapsed Header Bar */}
                  <button
                    type="button"
                    onClick={() => toggleParamExpanded(param.parameterName)}
                    className="w-full p-4 flex items-center justify-between text-left cursor-pointer gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-xs text-slate-900 dark:text-slate-100">
                            <UiText value={param.parameterName} />
                          </span>
                          {param.canonicalName && param.canonicalName !== param.parameterName && (
                            <span className="text-[11px] text-slate-400">
                              (<UiText value={param.canonicalName} />)
                            </span>
                          )}
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                            <UiText value={SYSTEM_META_MAP[param.system]?.label || param.system} />
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>
                            <UiText value={"Target:"} /><strong className="text-slate-700 dark:text-slate-300"><UiText value={param.organTarget} /></strong>
                          </span>
                          <span>·</span>
                          <span>
                            <UiText value={"Ref:"} /><strong className="font-mono text-slate-700 dark:text-slate-300"><UiText value={param.referenceRange} /></strong>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <span className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100">
                          <UiText value={param.value} /> <span className="text-xs font-normal text-slate-400"><UiText value={param.unit} /></span>
                        </span>
                        <div className="mt-0.5">
                          <span
                            className={`inline-block px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold border ${statusBadgeStyle}`}
                          >
                            <UiText value={statusText} />
                          </span>
                        </div>
                      </div>

                      <div className="p-1 rounded-lg text-slate-400">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </div>
                    </div>
                  </button>

                  {/* Expanded Body — All 10 Required Items Displayed Explicitly */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18 }}
                        className="px-4 pb-4 pt-1 border-t border-slate-100 dark:border-slate-800/80 space-y-4"
                      >
                        {/* 10-Item Grid & Bullet Chart */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-white dark:bg-[#050811] border border-slate-200 dark:border-slate-800">
                          <div>
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                              <UiText value={"1. Parameter"} /></span>
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              <UiText value={param.parameterName} />
                            </span>
                          </div>

                          <div>
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                              <UiText value={"2. Measured Value"} /></span>
                            <span className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100">
                              <UiText value={param.value} /> <UiText value={param.unit} />
                            </span>
                          </div>

                          <div>
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                              <UiText value={"3 & 4. Reference Range"} /></span>
                            <span className="text-xs font-mono font-medium text-slate-700 dark:text-slate-300">
                              <UiText value={param.referenceRange} />
                            </span>
                          </div>

                          <div>
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                              <UiText value={"10. Source Page"} /></span>
                            <span className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
                              <UiText value={"Page"} /><UiText value={param.sourcePage || 1} />
                            </span>
                          </div>
                        </div>

                        {/* 5. Analysis Status & Reference-Range Visualizer */}
                        <div className="space-y-1">
                          <div className="flex justify-between items-center text-[11px]">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              <UiText value={"5. Reference Range Bullet Chart Visualizer:"} /></span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${statusBadgeStyle}`}>
                              <UiText value={statusText} />
                            </span>
                          </div>
                          {labParam && <ReferenceRangeBulletChart parameter={labParam} showLabels={true} />}
                        </div>

                        {/* 6. What the Parameter Measures */}
                        <div className="space-y-1">
                          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                            <Microscope className="w-3.5 h-3.5 text-cyan-500" />
                            <UiText value={"6. What This Parameter Measures:"} /></h4>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-5">
                            <UiText value={param.whatItMeasures} />
                          </p>
                        </div>

                        {/* 7. Why It Is Commonly Tested */}
                        <div className="space-y-1">
                          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                            <Stethoscope className="w-3.5 h-3.5 text-cyan-500" />
                            <UiText value={"7. Why It Is Commonly Tested:"} /></h4>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-5">
                            <UiText value={param.whyTested} />
                          </p>
                        </div>

                        {/* 8. General Factors That May Influence the Value */}
                        <div className="space-y-1.5">
                          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                            <Activity className="w-3.5 h-3.5 text-cyan-500" />
                            <UiText value={"8. General Factors That May Influence This Value:"} /></h4>
                          <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 pl-5">
                            {param.influencingFactors.map((factor, fIdx) => (
                              <li
                                key={fIdx}
                                className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-400"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0 mt-1.5" />
                                <span><UiText value={factor} /></span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {/* 9. Related Anatomical System & Direct 3D Focus Link */}
                        <div className="p-3 rounded-xl bg-cyan-500/5 border border-cyan-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                              <UiText value={"9. Related Anatomical Structure"} /></span>
                            <p className="text-xs text-slate-700 dark:text-slate-200 font-medium">
                              <UiText value={"Organ Target:"} /><UiText value={param.organTarget} /> <UiText value={"· System:"} /><UiText value={SYSTEM_META_MAP[param.system]?.label || param.system} />
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleInspectIn3D(param.system, param)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 font-semibold text-xs transition-colors cursor-pointer shrink-0"
                          >
                            <Layers className="w-3.5 h-3.5" />
                            <span><UiText value={"Focus"} /><UiText value={param.organTarget} /> <UiText value={"in 3D Anatomy"} /></span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Tailored Physician Guidance Note */}
                        <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                          <strong className="text-slate-900 dark:text-slate-100">
                            <UiText value={"Physician Consultation Prompt:"} /></strong><UiText value={' '} />
                          <UiText value={param.physicianGuidance} />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          SECTION 5: GENERAL EDUCATIONAL HEALTH INFORMATION
      ───────────────────────────────────────────────────────────── */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center text-xs font-bold font-mono">
              5
            </span>
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                <UiText value={"General Educational Health Information"} /></h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                <UiText value={"Foundational physiology explaining how organ systems work together."} /></p>
            </div>
          </div>

          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
            <UiText value={"Educational Context · Non-Diagnostic"} /></span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          {(Array.isArray(interpretation?.generalHealthEducation) ? interpretation.generalHealthEducation : []).map((edu, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-[#070C18] space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                  <UiText value={edu.category} />
                </span>
                <div className="flex gap-1">
                  {edu.systems.map((s) => (
                    <span
                      key={s}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                    >
                      <UiText value={SYSTEM_META_MAP[s]?.label || s} />
                    </span>
                  ))}
                </div>
              </div>

              <h3 className="font-semibold text-xs text-slate-900 dark:text-slate-100">
                <UiText value={edu.title} />
              </h3>

              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <UiText value={edu.content} />
              </p>

              {edu.systems[0] && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => onSelectSystemAndExplore(edu.systems[0])}
                    className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <UiText value={"Explore"} /><UiText value={SYSTEM_META_MAP[edu.systems[0]]?.label || edu.systems[0]} /> <UiText value={"in 3D"} /><ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          SECTION 6: QUESTIONS TO DISCUSS WITH A HEALTHCARE PROFESSIONAL
      ───────────────────────────────────────────────────────────── */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center text-xs font-bold font-mono">
              6
            </span>
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                <UiText value={"Questions to Discuss with a Healthcare Professional"} /></h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                <UiText value={"Actionable, respectful consultation prompts tailored to your verified report results."} /></p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyQuestions}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:border-cyan-500/40 hover:text-cyan-500 transition-colors cursor-pointer shrink-0"
          >
            {copiedState ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-emerald-500"><UiText value={"Copied to Clipboard!"} /></span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>
                  <UiText value={checkedQuestions.size > 0
                    ? `Copy Selected (${checkedQuestions.size})`
                    : 'Copy All Questions'} />
                </span>
              </>
            )}
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          <UiText value={"Check off the questions you would like to ask your physician during your upcoming appointment:"} /></p>

        <div className="space-y-2.5 pt-1">
          {(Array.isArray(interpretation?.physicianDiscussionQuestions) ? interpretation.physicianDiscussionQuestions : []).map((item, idx) => {
            const isChecked = checkedQuestions.has(item.question);
            return (
              <div
                key={idx}
                onClick={() => toggleQuestionCheck(item.question)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                  isChecked
                    ? 'border-cyan-500/50 bg-cyan-500/5 dark:bg-cyan-500/10'
                    : 'border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-[#070C18] hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div
                  className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center shrink-0 border transition-colors ${
                    isChecked
                      ? 'bg-cyan-500 border-cyan-500 text-slate-950'
                      : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                  }`}
                >
                  {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                </div>

                <div className="space-y-0.5">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                    <UiText value={item.category} />
                  </span>
                  <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                    <UiText value={item.question} />
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          SECTION 7: REPORT LIMITATIONS AND UNCERTAIN FINDINGS
      ───────────────────────────────────────────────────────────── */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xs font-bold font-mono">
              7
            </span>
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                <UiText value={"Report Limitations and Uncertain Findings"} /></h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                <UiText value={"Transparent disclosure of diagnostic boundaries, single point-in-time constraints, and extraction notes."} /></p>
            </div>
          </div>

          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <UiText value={"Clinical Safety Compliance"} /></span>
        </div>

        {/* 4 Core Report Limitations */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          {(Array.isArray(interpretation?.reportLimitations) ? interpretation.reportLimitations : []).map((limitation, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-[#070C18] flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300"
            >
              <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <span><UiText value={limitation} /></span>
            </div>
          ))}
        </div>

        {/* Uncertain Findings / Extraction Caveats */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#070C18] space-y-2">
          <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-cyan-500" />
            <UiText value={"Extraction Observations & Reference Range Status"} /></h3>
          <ul className="space-y-1.5">
            {(Array.isArray(interpretation?.uncertainFindings) ? interpretation.uncertainFindings : []).map((finding, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 shrink-0 mt-1.5" />
                <span><UiText value={finding} /></span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
};
