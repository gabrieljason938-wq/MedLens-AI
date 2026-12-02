import { auth } from '../firebase';
/**
 * MedLens AI - Medical Report Translation Service
 * Uses the Gemini API for natural clinical translation where available,
 * with deterministic clinical dictionary fallbacks across Tamil, Hindi, Telugu, and Malayalam.
 *
 * CRITICAL CLINICAL SAFETY RULES:
 * 1. Preserves Latin medical biomarker names (e.g., "Hemoglobin", "Serum Creatinine", "ALT").
 * 2. Preserves numerical values ("14.2", "1.05"), measurement units ("mg/dL", "g/dL"), and reference ranges.
 * 3. Never translates or alters the original source report file.
 * 4. Retains the exact meaning and scientific uncertainty of the original clinical text.
 * 5. Does not invent additional clinical claims, diagnoses, or treatments.
 */

import type { LabParameter, MedicalInsight, MedicalReport } from '../types/medical';
import type { SupportedLanguage } from '../i18n/translations';

export interface TranslatedReportData {
  reportId: string;
  language: SupportedLanguage;
  isFallback?: boolean;
  overallSummary: string;
  insights: Array<{
    id: string;
    title: string;
    summary: string;
    physicianQuestions: string[];
  }>;
  followUpRecommendations: string[];
  parameterExplanations: Record<
    string,
    {
      terminology?: string;
      normalFunction?: string;
      implication?: string;
      clinicalNote?: string;
    }
  >;
}

// In-memory runtime cache
const translationCache = new Map<string, TranslatedReportData>();

let cacheOwner: string | null = null;
const pending = new Map<string, Promise<TranslatedReportData>>();
function sourceFingerprint(report: MedicalReport): string {
  const value = JSON.stringify([report.overallSummary, report.insights, report.followUpRecommendations, report.parameters]);
  let hash = 2166136261;
  for (let i=0;i<value.length;i++) hash = Math.imul(hash ^ value.charCodeAt(i),16777619);
  return (hash >>> 0).toString(16);
}

function getCacheKey(reportId: string, lang: SupportedLanguage): string {
  return `${reportId}_${lang}`;
}

/** A failed translation is explicitly original text, never a fabricated translation. */
export function getDeterministicReportTranslation(report: MedicalReport, targetLang: SupportedLanguage): TranslatedReportData {
  return { ...getOriginalEnglishReportData(report), language: targetLang, isFallback: targetLang !== 'en' };
}

/**
 * Returns the unmutated original English report explanation data.
 */
export function getOriginalEnglishReportData(report: MedicalReport): TranslatedReportData {
  const parameterExplanations: Record<string, any> = {};
  for (const p of report.parameters || []) {
    parameterExplanations[p.id] = {
      terminology: p.explanation?.terminology || p.canonicalName || p.name,
      normalFunction: p.explanation?.normalFunction || '',
      implication: p.explanation?.implication || '',
      clinicalNote: p.clinicalNote || '',
    };
  }

  return {
    reportId: report.id,
    language: 'en',
    isFallback: false,
    overallSummary: report.overallSummary || '',
    insights: (report.insights || []).map((ins) => ({
      id: ins.id,
      title: ins.title,
      summary: ins.summary,
      physicianQuestions: ins.physicianQuestions || [],
    })),
    followUpRecommendations: report.followUpRecommendations || [],
    parameterExplanations,
  };
}

/**
 * Translates a report's educational explanations and summaries into the target language.
 * Checks cache first, calls Gemini API backend endpoint, and falls back gracefully to deterministic clinical translations.
 */
export async function translateMedicalReport(
  report: MedicalReport,
  targetLang: SupportedLanguage
): Promise<TranslatedReportData> {
  // If target language is English, return original English data directly
  if (targetLang === 'en') {
    return getOriginalEnglishReportData(report);
  }

  const owner = auth.currentUser?.uid || 'guest';
  if (cacheOwner !== owner) { translationCache.clear(); pending.clear(); cacheOwner = owner; }
  const cacheKey = owner + '_' + getCacheKey(report.id, targetLang) + '_' + sourceFingerprint(report);

  // 1. Check in-memory cache
  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey)!;
  }

  // 3. Attempt Gemini API translation via backend endpoint
  try {
    const token = await auth.currentUser?.getIdToken();
    const res = await fetch('/api/translate/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer '+token } : {}) },
      body: JSON.stringify({
        reportId: report.id,
        targetLanguage: targetLang,
        data: {
          title: report.title,
          overallSummary: report.overallSummary,
          insights: report.insights,
          followUpRecommendations: report.followUpRecommendations,
          parameters: (report.parameters || []).map((p) => ({
            id: p.id,
            name: p.name,
            canonicalName: p.canonicalName,
            value: p.displayValue,
            unit: p.unit,
            status: p.status,
            clinicalNote: p.clinicalNote,
            explanation: p.explanation,
          })),
        },
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data && data.translation) {
        const result: TranslatedReportData = {
          reportId: report.id,
          language: targetLang,
          isFallback: false,
          overallSummary: data.translation.overallSummary || report.overallSummary,
          insights: data.translation.insights || report.insights || [],
          followUpRecommendations:
            data.translation.followUpRecommendations || report.followUpRecommendations || [],
          parameterExplanations: data.translation.parameterExplanations || {},
        };

        // Cache result
        translationCache.set(cacheKey, result);
        return result;
      }
    }
  } catch (err) {
    if (import.meta.env.DEV) console.info('Medical translation is unavailable; original text remains available.');
  }

  // 4. Graceful Fallback
  const fallbackResult = getDeterministicReportTranslation(report, targetLang);
  // Do not cache failures: a retry can succeed after connectivity is restored.
  return fallbackResult;
}
