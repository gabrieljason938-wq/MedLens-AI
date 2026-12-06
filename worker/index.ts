import {
  classifyParameterValue,
  normalizeParameterName,
  parseVerifiedReferenceRange,
} from '../src/services/referenceRangeEngine';
import { generateDeterministicInterpretation } from '../src/services/reportInterpretationService';
import { compareMedicalReports } from '../src/services/reportComparisonService';
import { runReferenceRangeTestSuite } from '../src/services/__tests__/referenceRangeEngine.test';
import { runAnatomicalRegistryTestSuite } from '../src/data/__tests__/anatomicalMeshRegistry.test';
import { runReportInterpretationTestSuite } from '../src/services/__tests__/reportInterpretationService.test';
import { runAssistantTestSuite } from '../src/services/__tests__/assistantService.test';
import { runHealthTrendsTestSuite } from '../src/services/__tests__/healthTrends.test';
import { runReportComparisonTestSuite } from '../src/services/__tests__/reportComparison.test';
import { runReportVaultTestSuite } from '../src/services/__tests__/reportVault.test';
import {
  buildApiHeaders,
  deidentifyClinicalText,
  enforceRateLimit,
  jsonResponse,
  redactPotentialCredentials,
  sanitizeInputString,
  verifyOptionalFirebaseAuth,
  type WorkerEnv,
} from './utils/security';
import {
  callGeminiGenerateContent,
  callGeminiStream,
  classifyGeminiError,
  getGeminiModelCandidates,
  isGeminiConfigured,
} from './services/gemini';

const VALID_SYSTEMS = new Set([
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
]);

function normalizeSystem(sys: string | undefined): string {
  const lowered = (sys || '').toLowerCase().trim();
  if (VALID_SYSTEMS.has(lowered)) return lowered;
  if (lowered.includes('cardio') || lowered.includes('heart') || lowered.includes('lipid')) return 'cardiovascular';
  if (lowered.includes('liver') || lowered.includes('hepat')) return 'hepatic';
  if (lowered.includes('kidney') || lowered.includes('renal')) return 'renal';
  if (lowered.includes('lung') || lowered.includes('pulmon') || lowered.includes('respir')) return 'pulmonary';
  if (lowered.includes('thyroid') || lowered.includes('hormon') || lowered.includes('endocrin')) return 'endocrine';
  if (lowered.includes('blood') || lowered.includes('hemat') || lowered.includes('iron')) return 'hematologic';
  if (lowered.includes('neuro') || lowered.includes('brain')) return 'neurological';
  if (lowered.includes('bone') || lowered.includes('musc')) return 'musculoskeletal';
  if (lowered.includes('immun') || lowered.includes('inflam')) return 'immune';
  return 'metabolic';
}

const DEFAULT_SETTINGS = {
  clinicianName: 'Personal Health Workspace',
  clinicianRole: 'Diagnostic Reviewer',
  institution: 'MedLens Clinical Unit',
  unitPreference: 'conventional',
  modelAssetUrl: '',
};

const DEFAULT_MODEL_ASSET = {
  id: 'z-anatomy-atlas',
  name: 'Z-Anatomy Human Atlas (CC BY-SA 4.0)',
  url: '/models/z-anatomy/manifest.json',
  source: 'server',
  loadedAt: new Date().toISOString(),
};

const TTS_LOCALE_MAP: Record<string, { languageCode: string; chirpVoice: string; wavenetVoice: string }> = {
  en: { languageCode: 'en-IN', chirpVoice: 'en-IN-Chirp3-HD-Achernar', wavenetVoice: 'en-IN-Wavenet-D' },
  ta: { languageCode: 'ta-IN', chirpVoice: 'ta-IN-Chirp3-HD-Achernar', wavenetVoice: 'ta-IN-Wavenet-A' },
  hi: { languageCode: 'hi-IN', chirpVoice: 'hi-IN-Chirp3-HD-Achernar', wavenetVoice: 'hi-IN-Wavenet-A' },
  te: { languageCode: 'te-IN', chirpVoice: 'te-IN-Chirp3-HD-Achernar', wavenetVoice: 'te-IN-Standard-A' },
  ml: { languageCode: 'ml-IN', chirpVoice: 'ml-IN-Chirp3-HD-Achernar', wavenetVoice: 'ml-IN-Wavenet-A' },
};

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToUint8(b64: string): Uint8Array {
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method.toUpperCase();

    if (method === 'OPTIONS' && (pathname.startsWith('/api/') || pathname === '/health')) {
      return new Response(null, { status: 204, headers: buildApiHeaders(request, env) });
    }

    const clientIp = request.headers.get('CF-Connecting-IP') || 'worker-client';
    const firebaseProjectId = (env.FIREBASE_PROJECT_ID || 'daring-zenith-4g33w').trim();

    // 1. Health Endpoint
    if (method === 'GET' && (pathname === '/health' || pathname === '/api/health')) {
      return jsonResponse(request, env, {
        ok: true,
        status: 'healthy',
        service: 'medlens-ai-worker',
        runtime: 'cloudflare-workers',
        environment: env.NODE_ENV || 'production',
        timestamp: new Date().toISOString(),
        geminiConfigured: isGeminiConfigured(env),
        geminiModel: getGeminiModelCandidates(env)[0],
        modelAsset: DEFAULT_MODEL_ASSET,
      });
    }

    // 2. Diagnostic Test Suites
    if (method === 'GET' && pathname.startsWith('/api/tests/')) {
      try {
        if (pathname === '/api/tests/reference-range') return jsonResponse(request, env, { ok: true, ...runReferenceRangeTestSuite() });
        if (pathname === '/api/tests/anatomical-registry') return jsonResponse(request, env, { ok: true, ...runAnatomicalRegistryTestSuite() });
        if (pathname === '/api/tests/report-interpretation') return jsonResponse(request, env, { ok: true, ...runReportInterpretationTestSuite() });
        if (pathname === '/api/tests/assistant') return jsonResponse(request, env, { ok: true, ...runAssistantTestSuite() });
        if (pathname === '/api/tests/health-trends') return jsonResponse(request, env, { ok: true, ...runHealthTrendsTestSuite() });
        if (pathname === '/api/tests/report-comparison') return jsonResponse(request, env, { ok: true, ...runReportComparisonTestSuite() });
        if (pathname === '/api/tests/report-vault') return jsonResponse(request, env, { ok: true, ...runReportVaultTestSuite() });
      } catch (err) {
        return jsonResponse(request, env, { ok: false, error: err instanceof Error ? err.message : String(err) }, 500);
      }
    }

    // 3. Bootstrap & Settings (stateless on Worker; persistent user reports live in Cloud Firestore)
    if (method === 'GET' && pathname === '/api/bootstrap') {
      return jsonResponse(request, env, {
        reports: [],
        settings: DEFAULT_SETTINGS,
        modelAsset: DEFAULT_MODEL_ASSET,
      });
    }

    if (method === 'PUT' && pathname === '/api/settings') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      return jsonResponse(request, env, { settings: { ...DEFAULT_SETTINGS, ...body } });
    }

    if (pathname.startsWith('/api/reports/') && (method === 'PATCH' || method === 'DELETE')) {
      return jsonResponse(request, env, { ok: true, reports: [] });
    }
    if (pathname === '/api/reports' && method === 'DELETE') {
      return jsonResponse(request, env, { ok: true, reports: [] });
    }

    // 4. Medical Report Analysis (multipart/form-data)
    if (method === 'POST' && pathname === '/api/reports/analyze') {
      if (!enforceRateLimit(clientIp, 20)) {
        return jsonResponse(request, env, { error: 'Rate limit exceeded. Please wait before uploading another report.' }, 429);
      }
      try {
        await verifyOptionalFirebaseAuth(request, firebaseProjectId);
        const formData = await request.formData();
        const fileEntry = formData.get('reportFile');
        const rawTextEntry = formData.get('rawText');
        const providedTitle = sanitizeInputString(formData.get('title'), 180);
        const providedDate =
          sanitizeInputString(formData.get('reportDate'), 32) || new Date().toISOString().slice(0, 10);

        const parts: Array<Record<string, unknown>> = [];
        let sourceFileName = 'Pasted Clinical Text';
        let sourceMimeType = 'text/plain';

        if (fileEntry && typeof fileEntry !== 'string') {
          const file = fileEntry as File;
          if (file.size > 25 * 1024 * 1024) {
            return jsonResponse(request, env, { error: 'File exceeds 25 MB limit.' }, 400);
          }
          sourceFileName = file.name || 'report';
          sourceMimeType = file.type || 'application/octet-stream';
          const bytes = new Uint8Array(await file.arrayBuffer());
          parts.push({
            inlineData: {
              mimeType: sourceMimeType,
              data: uint8ToBase64(bytes),
            },
          });
        }

        const rawText = typeof rawTextEntry === 'string' ? deidentifyClinicalText(rawTextEntry.slice(0, 45000)) : '';
        if (rawText.trim()) {
          parts.push({ text: `Medical Report Text:\n${rawText}` });
        }
        if (parts.length === 0) {
          return jsonResponse(request, env, { error: 'Please upload a medical report file or paste clinical text.' }, 400);
        }

        const systemInstruction = `You are a clinical laboratory report extraction assistant.
Extract EVERY verified laboratory test parameter visible in the report without inventing numbers or ranges.
Return strictly valid JSON with fields: title, laboratoryName, overallSummary, unclassifiedNotes, parameters (array of {name, canonicalName, abbreviation, value, displayValue, unit, referenceRange, category, system, organTarget, clinicalNote}), insights (array of {title, severity, system, summary, relatedParameters, physicianQuestions}), followUpRecommendations (string array).
Preserve educational non-diagnostic framing.`;

        const { text } = await callGeminiGenerateContent(env, {
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseMimeType: 'application/json',
          },
        });

        const parsed = JSON.parse((text || '{}').trim());
        const normalizedParams = (Array.isArray(parsed.parameters) ? parsed.parameters : []).map(
          (p: any, idx: number) => {
            const rawName = String(p.name || `Parameter ${idx + 1}`);
            const canonical = normalizeParameterName(rawName);
            const canonicalName = p.canonicalName || canonical?.canonicalName || rawName;
            const rawValue = typeof p.value === 'number' && Number.isFinite(p.value) ? p.value : null;
            const displayValue = String(p.displayValue ?? p.value ?? 'N/A');
            const unit = String(p.unit || canonical?.standardUnit || '');
            const referenceRange = String(p.referenceRange || 'Not reported in source');
            const comparison = classifyParameterValue(rawValue, displayValue, referenceRange, unit, canonicalName);
            const rangeInfo = parseVerifiedReferenceRange(referenceRange);
            return {
              id: `param-${idx}-${crypto.randomUUID().slice(0, 6)}`,
              name: rawName,
              canonicalName,
              abbreviation: p.abbreviation || canonical?.abbreviation || undefined,
              value: rawValue,
              displayValue,
              unit,
              referenceRange,
              referenceMin: rangeInfo.min ?? null,
              referenceMax: rangeInfo.max ?? null,
              status: comparison.status,
              classification: comparison.classification,
              category: p.category || canonical?.category || 'General Clinical Chemistry',
              system: normalizeSystem(p.system || canonical?.system || 'metabolic'),
              organTarget: String(p.organTarget || canonical?.organTarget || 'Systemic'),
              clinicalNote: redactPotentialCredentials(String(p.clinicalNote || '')),
            };
          }
        );

        const normalizedInsights = (Array.isArray(parsed.insights) ? parsed.insights : []).map(
          (ins: any, idx: number) => ({
            id: `ins-${idx}-${crypto.randomUUID().slice(0, 6)}`,
            title: String(ins.title || 'Laboratory Observation'),
            severity:
              ins.severity === 'priority' || ins.severity === 'attention' ? ins.severity : 'informational',
            system: normalizeSystem(ins.system),
            summary: redactPotentialCredentials(String(ins.summary || '')),
            relatedParameters: Array.isArray(ins.relatedParameters) ? ins.relatedParameters.map(String) : [],
            physicianQuestions: Array.isArray(ins.physicianQuestions) ? ins.physicianQuestions.map(String) : [],
          })
        );

        const report = {
          id: `rep-${crypto.randomUUID().slice(0, 8)}`,
          title: providedTitle || parsed.title || sourceFileName || 'Laboratory Report',
          reportDate: providedDate,
          uploadedAt: new Date().toISOString(),
          sourceFileName,
          sourceMimeType,
          laboratoryName: parsed.laboratoryName || undefined,
          overallSummary: redactPotentialCredentials(String(parsed.overallSummary || 'Laboratory report analysis completed.')),
          unclassifiedNotes: parsed.unclassifiedNotes ? redactPotentialCredentials(String(parsed.unclassifiedNotes)) : undefined,
          systemsAffected: Array.from(new Set(normalizedParams.map((p: any) => String(p.system)))),
          parameters: normalizedParams,
          insights: normalizedInsights,
          followUpRecommendations: Array.isArray(parsed.followUpRecommendations)
            ? parsed.followUpRecommendations.map(String)
            : [],
        };

        return jsonResponse(request, env, { report, reports: [report] });
      } catch (err: any) {
        const classified = classifyGeminiError(typeof err?.status === 'number' ? err.status : 500, err?.message || String(err));
        return jsonResponse(request, env, { error: classified.userMessage, code: classified.code }, classified.status);
      }
    }

    // 5. Clinical Report Interpretation
    if (method === 'POST' && /^\/api\/reports\/[^/]+\/interpretation$/.test(pathname)) {
      try {
        const reportId = pathname.split('/')[3] || 'rep';
        const body = (await request.json().catch(() => ({}))) as {
          mode?: 'simple' | 'technical';
          reportData?: any;
        };
        const mode = body.mode === 'technical' ? 'technical' : 'simple';
        const report = body.reportData;
        if (!report) {
          return jsonResponse(request, env, { error: 'Report data is required.' }, 400);
        }
        try {
          const { text } = await callGeminiGenerateContent(env, {
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `Generate a structured educational medical report interpretation in ${mode} mode as JSON (fields: executiveSummary, abnormalFindingsSummary, parameterExplanations [{parameterId, parameterName, simpleExplanation, clinicalSignificance}], generalHealthEducation, physicianDiscussionQuestions, reportLimitations, uncertainFindings) for:\n${JSON.stringify({
                      title: report.title,
                      parameters: (report.parameters || []).slice(0, 40),
                    })}`,
                  },
                ],
              },
            ],
            generationConfig: { responseMimeType: 'application/json' },
          });
          const parsed = JSON.parse((text || '{}').trim());
          if (parsed?.executiveSummary && Array.isArray(parsed.parameterExplanations)) {
            const base = generateDeterministicInterpretation({ ...report, id: reportId }, mode);
            return jsonResponse(request, env, {
              interpretation: {
                ...base,
                ...parsed,
                reportId,
                mode,
                generatedAt: new Date().toISOString(),
                keyFindings: Array.isArray(parsed.keyFindings) ? parsed.keyFindings : base.keyFindings,
                generalHealthEducation: Array.isArray(parsed.generalHealthEducation)
                  ? parsed.generalHealthEducation
                  : base.generalHealthEducation,
                parameterExplanations:
                  parsed.parameterExplanations.length > 0
                    ? parsed.parameterExplanations.map((p: any, idx: number) => {
                        const fallbackParam =
                          base.parameterExplanations.find(
                            (b) => b.parameterName.toLowerCase() === String(p?.parameterName || '').toLowerCase()
                          ) || base.parameterExplanations[idx];
                        return {
                          ...(fallbackParam || {}),
                          ...p,
                          influencingFactors: Array.isArray(p?.influencingFactors)
                            ? p.influencingFactors
                            : fallbackParam?.influencingFactors || [],
                        };
                      })
                    : base.parameterExplanations,
                physicianDiscussionQuestions: Array.isArray(parsed.physicianDiscussionQuestions)
                  ? parsed.physicianDiscussionQuestions
                  : base.physicianDiscussionQuestions,
                reportLimitations: Array.isArray(parsed.reportLimitations)
                  ? parsed.reportLimitations
                  : base.reportLimitations,
                uncertainFindings: Array.isArray(parsed.uncertainFindings)
                  ? parsed.uncertainFindings
                  : base.uncertainFindings,
              },
            });
          }
        } catch {
          // Deterministic clinical fallback
        }
        const fallback = generateDeterministicInterpretation({ ...report, id: reportId }, mode);
        return jsonResponse(request, env, { interpretation: fallback });
      } catch (err) {
        return jsonResponse(request, env, { error: err instanceof Error ? err.message : 'Interpretation failed.' }, 500);
      }
    }

    // 6. Multilingual Report Translation
    if (method === 'POST' && pathname === '/api/translate/report') {
      try {
        const { targetLanguage, data } = (await request.json().catch(() => ({}))) as {
          targetLanguage?: string;
          data?: any;
        };
        if (!targetLanguage || targetLanguage === 'en' || !data) {
          return jsonResponse(request, env, { translation: data || null });
        }
        const languageNames: Record<string, string> = {
          ta: 'Tamil (தமிழ்)',
          hi: 'Hindi (हिन्दी)',
          te: 'Telugu (తెలుగు)',
          ml: 'Malayalam (മലയാളം)',
        };
        const langName = languageNames[targetLanguage] || targetLanguage;
        try {
          const { text } = await callGeminiGenerateContent(env, {
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `Translate this patient-facing medical summary into natural ${langName}, keeping medical abbreviations (ALT, AST, LDL, HDL, TSH, HbA1c, eGFR), numbers, and units in Latin script. Return JSON with overallSummary, insights, followUpRecommendations, parameterExplanations ([{id, clinicalNote, normalFunction, implication}]):\n${JSON.stringify(data)}`,
                  },
                ],
              },
            ],
            generationConfig: { responseMimeType: 'application/json' },
          });
          const parsed = JSON.parse((text || '{}').trim());
          const paramMap: Record<string, unknown> = {};
          if (Array.isArray(parsed.parameterExplanations)) {
            parsed.parameterExplanations.forEach((item: any) => {
              paramMap[item.id] = {
                clinicalNote: item.clinicalNote,
                normalFunction: item.normalFunction,
                implication: item.implication,
              };
            });
          }
          return jsonResponse(request, env, {
            translation: {
              overallSummary: parsed.overallSummary,
              insights: parsed.insights,
              followUpRecommendations: parsed.followUpRecommendations,
              parameterExplanations: paramMap,
            },
          });
        } catch {
          return jsonResponse(request, env, { translation: null });
        }
      } catch (err) {
        return jsonResponse(request, env, { error: err instanceof Error ? err.message : 'Translation error.' }, 500);
      }
    }

    // 7. Report Comparison
    if (method === 'POST' && pathname === '/api/reports/compare') {
      try {
        const { reportA, reportB } = (await request.json().catch(() => ({}))) as { reportA?: any; reportB?: any };
        if (!reportA || !reportB) {
          return jsonResponse(request, env, { error: 'Two reports are required for comparison.' }, 400);
        }
        return jsonResponse(request, env, { comparison: compareMedicalReports(reportA, reportB) });
      } catch (err) {
        return jsonResponse(request, env, { error: err instanceof Error ? err.message : 'Comparison error.' }, 500);
      }
    }

    // 8. AI Assistant (Streaming & Non-Streaming)
    if (method === 'POST' && (pathname === '/api/assistant/chat/stream' || pathname === '/api/assistant/chat')) {
      if (!enforceRateLimit(clientIp, 40)) {
        return jsonResponse(request, env, { error: 'Rate limit exceeded. Please wait a moment.' }, 429);
      }
      const body = (await request.json().catch(() => ({}))) as {
        reportData?: any;
        message?: string;
        history?: Array<{ role: string; content: string }>;
        language?: string;
      };
      const message = sanitizeInputString(body.message, 3000);
      if (!message) {
        return jsonResponse(request, env, { error: 'Message cannot be empty.' }, 400);
      }
      const deidentifiedMsg = deidentifyClinicalText(message);
      const reportData = body.reportData;
      const contextStr = reportData
        ? `Active Report: ${reportData.title || 'Lab Report'}\nParameters:\n${(reportData.parameters || [])
            .slice(0, 35)
            .map((p: any) => `- ${p.name}: ${p.displayValue} ${p.unit} (Ref: ${p.referenceRange}, Status: ${p.status})`)
            .join('\n')}`
        : 'No active medical report attached.';
      const historyText = Array.isArray(body.history)
        ? body.history.slice(-8).map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${sanitizeInputString(h.content, 2000)}`).join('\n\n')
        : '';
      const langNames: Record<string, string> = { en: 'English', ta: 'Tamil', hi: 'Hindi', te: 'Telugu', ml: 'Malayalam' };
      const sysInst = `You are MedLens AI Assistant. Provide clear, non-diagnostic educational explanations grounded strictly in the provided report data. Respond in ${langNames[body.language || 'en'] || 'English'}.`;
      const fullPrompt = `${contextStr}\n\n${historyText ? `History:\n${historyText}\n\n` : ''}User Question: ${deidentifiedMsg}`;

      if (pathname === '/api/assistant/chat') {
        try {
          const { text } = await callGeminiGenerateContent(env, {
            systemInstruction: { parts: [{ text: sysInst }] },
            contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
          });
          const replyText = redactPotentialCredentials(text.trim());
          return jsonResponse(request, env, { reply: replyText, referencedParameters: [] });
        } catch (err: any) {
          const classified = classifyGeminiError(typeof err?.status === 'number' ? err.status : 500, err?.message || String(err));
          return jsonResponse(request, env, { error: classified.userMessage, code: classified.code }, classified.status);
        }
      }

      // SSE Stream
      const { readable, writable } = new TransformStream();
      const writer = writable.getWriter();
      const encoder = new TextEncoder();

      (async () => {
        try {
          const { response: upstream } = await callGeminiStream(env, {
            systemInstruction: { parts: [{ text: sysInst }] },
            contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
          });
          const reader = upstream.body!.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';
            for (const line of lines) {
              if (!line.startsWith('data:')) continue;
              const raw = line.slice(5).trim();
              if (!raw || raw === '[DONE]') continue;
              try {
                const parsed = JSON.parse(raw);
                const chunkText = parsed?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                if (chunkText) {
                  await writer.write(
                    encoder.encode(`data: ${JSON.stringify({ text: redactPotentialCredentials(chunkText) })}\n\n`)
                  );
                }
              } catch {
                // ignore partial SSE JSON
              }
            }
          }
          await writer.write(encoder.encode(`data: ${JSON.stringify({ done: true, referencedParameters: [] })}\n\n`));
        } catch (err: any) {
          const classified = classifyGeminiError(typeof err?.status === 'number' ? err.status : 500, err?.message || String(err));
          await writer.write(encoder.encode(`data: ${JSON.stringify({ error: classified.userMessage, code: classified.code })}\n\n`));
        } finally {
          await writer.close();
        }
      })();

      return new Response(readable, {
        status: 200,
        headers: buildApiHeaders(request, env, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
        }),
      });
    }

    // 9. Voice Capabilities & Synthesis (Remote TTS Service or Google Cloud TTS)
    if (method === 'GET' && pathname === '/api/voice/capabilities') {
      const providerSetting = (env.TTS_PROVIDER || 'auto').trim().toLowerCase();
      const remoteTtsUrl = (env.TTS_SERVICE_URL || '').trim().replace(/\/+$/, '');
      const cloudKey = (env.GOOGLE_CLOUD_TTS_API_KEY || '').trim();
      const cloudAvailable =
        providerSetting !== 'disabled' && Boolean(cloudKey && cloudKey !== 'your_google_cloud_tts_api_key');

      let remoteAvailable = false;
      if (providerSetting !== 'disabled' && remoteTtsUrl) {
        try {
          const probe = await fetch(`${remoteTtsUrl}/health`, {
            headers: env.TTS_SERVICE_TOKEN ? { Authorization: `Bearer ${env.TTS_SERVICE_TOKEN}` } : {},
            signal: AbortSignal.timeout(8000),
          });
          remoteAvailable = probe.ok;
        } catch {
          // Serverless TTS container may be cold-starting; keep configured endpoint enabled.
          remoteAvailable = true;
        }
      }

      return jsonResponse(request, env, {
        externalTtsAvailable: remoteAvailable || cloudAvailable,
        localTtsAvailable: remoteAvailable,
        cloudTtsAvailable: cloudAvailable,
        provider: remoteAvailable
          ? 'external-neural-tts'
          : cloudAvailable
          ? `google-cloud-tts (${env.GOOGLE_CLOUD_TTS_VOICE_FAMILY || 'Chirp3-HD'})`
          : 'browser-only',
        supportedLanguages: Object.keys(TTS_LOCALE_MAP),
      });
    }

    if (method === 'POST' && pathname === '/api/voice/synthesize') {
      if (!enforceRateLimit(clientIp, 40)) {
        return jsonResponse(request, env, { error: 'Rate limit exceeded.', code: 'TTS_RATE_LIMITED' }, 429);
      }
      const body = (await request.json().catch(() => ({}))) as {
        text?: string;
        language?: string;
        speakingRate?: number;
        consentGiven?: boolean;
      };
      if (body.consentGiven !== true) {
        return jsonResponse(request, env, { error: 'Explicit user consent is required.', code: 'TTS_CONSENT_REQUIRED' }, 400);
      }
      const langKey = typeof body.language === 'string' ? body.language.trim().toLowerCase().split('-')[0] : '';
      const voiceSpec = TTS_LOCALE_MAP[langKey];
      if (!voiceSpec) {
        return jsonResponse(request, env, { error: 'Unsupported narration language.', code: 'TTS_UNSUPPORTED_LANGUAGE' }, 400);
      }
      const cleanText = sanitizeInputString(body.text, 2500);
      if (!cleanText) {
        return jsonResponse(request, env, { error: 'Narration text cannot be empty.', code: 'TTS_EMPTY_TEXT' }, 400);
      }
      const rate = typeof body.speakingRate === 'number' && Number.isFinite(body.speakingRate)
        ? Math.max(0.5, Math.min(2.0, body.speakingRate))
        : 1.0;

      // A. Optional Separately Hosted Neural TTS Service (e.g. Dockerized services/tts)
      const remoteTtsUrl = (env.TTS_SERVICE_URL || '').trim().replace(/\/+$/, '');
      if (remoteTtsUrl) {
        try {
          const r = await fetch(`${remoteTtsUrl}/synthesize`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(env.TTS_SERVICE_TOKEN ? { Authorization: `Bearer ${env.TTS_SERVICE_TOKEN}` } : {}),
            },
            signal: AbortSignal.timeout(60000),
            body: JSON.stringify({ text: cleanText, language: langKey, speaking_rate: rate }),
          });
          if (r.ok) {
            const wav = await r.arrayBuffer();
            return new Response(wav, {
              status: 200,
              headers: buildApiHeaders(request, env, { 'Content-Type': 'audio/wav' }),
            });
          }
        } catch {
          // fall through to Cloud TTS
        }
      }

      // B. Optional Google Cloud TTS
      const cloudKey = (env.GOOGLE_CLOUD_TTS_API_KEY || '').trim();
      if (!cloudKey || cloudKey === 'your_google_cloud_tts_api_key') {
        return jsonResponse(
          request,
          env,
          { error: 'External speech synthesis service is not configured on this Worker.', code: 'TTS_NOT_CONFIGURED' },
          503
        );
      }
      const family = (env.GOOGLE_CLOUD_TTS_VOICE_FAMILY || 'Chirp3-HD').trim();
      const primaryVoice = family.toLowerCase().includes('chirp') ? voiceSpec.chirpVoice : voiceSpec.wavenetVoice;
      const upstream = await fetch(
        `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(cloudKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({
            input: { text: cleanText },
            voice: { languageCode: voiceSpec.languageCode, name: primaryVoice },
            audioConfig: { audioEncoding: 'MP3', speakingRate: rate },
          }),
        }
      );
      if (!upstream.ok) {
        return jsonResponse(request, env, { error: 'Cloud speech synthesis failed.', code: 'TTS_UPSTREAM_ERROR' }, 503);
      }
      const payload = (await upstream.json()) as { audioContent?: string };
      if (!payload.audioContent) {
        return jsonResponse(request, env, { error: 'Empty audio response.', code: 'TTS_EMPTY_AUDIO' }, 502);
      }
      return new Response(base64ToUint8(payload.audioContent).buffer as ArrayBuffer, {
        status: 200,
        headers: buildApiHeaders(request, env, { 'Content-Type': 'audio/mpeg' }),
      });
    }

    // 10. Static Assets + SPA Fallback
    return env.ASSETS.fetch(request);
  },
};
