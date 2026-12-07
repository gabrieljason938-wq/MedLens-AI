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
import { callAiGenerateContent, callAiStream, classifyAiError, getAiModels, isAiConfigured, activeProvider } from './services/inference';
import { analyzeVerified, interpretVerified, requireVerified, verifiedFacts, TRANSLATION_SCHEMA, protectTranslatedReport } from './services/medicalAi';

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

    // ReconShield domain ownership verification (public, no auth, exact token)
    if (method === 'GET' && pathname === '/.well-known/reconshield-verification.txt') {
      return new Response('rs-verify-af3d46ec7d6293227b7a15fd03af0438', {
        status: 200,
        headers: {
          'Content-Type': 'text/plain',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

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
        aiProvider: activeProvider(env),
        aiConfigured: isAiConfigured(env),
        aiModel: getAiModels(env)[0],
        aiFallbackModel: getAiModels(env)[1],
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

    // Medical inference preserves the browser OCR verification gate and never forwards binary documents.
    if(method==='POST' && (pathname==='/api/reports/analyze'||/^\/api\/reports\/[^/]+\/interpretation$/.test(pathname))){
      if(!enforceRateLimit(clientIp,20))return jsonResponse(request,env,{error:'Please wait before requesting another analysis.'},429);
      try{
        const user=await verifyOptionalFirebaseAuth(request,firebaseProjectId);
        if(request.headers.has('Authorization')&&!user)return jsonResponse(request,env,{error:'Please sign in again.'},401);
        if(pathname==='/api/reports/analyze'){
          const form=await request.formData();
          if(form.get('verificationConfirmed')!=='true')return jsonResponse(request,env,{error:'Extract and verify your report results before analysis.',code:'REPORT_VERIFICATION_REQUIRED'},422);
          const file=form.get('file')||form.get('reportFile');
          if(file instanceof File&&file.size>25*1024*1024)return jsonResponse(request,env,{error:'File exceeds 25 MB limit.'},400);
          const report=await analyzeVerified(env,JSON.parse(String(form.get('verifiedParameters')||'null')),{title:sanitizeInputString(form.get('title'),180)||'Laboratory Report',reportDate:sanitizeInputString(form.get('reportDate'),32)||new Date().toISOString().slice(0,10),sourceFileName:file instanceof File?file.name:'Verified report results',sourceMimeType:file instanceof File?file.type:'text/plain'},request.signal);
          return jsonResponse(request,env,{report,reports:[report]});
        }
        const body=await request.json() as any;const report={...body.reportData,id:pathname.split('/')[3]};const mode=body.mode==='technical'?'technical':'simple';
        requireVerified(report.parameters);
        try{
          return jsonResponse(request,env,{interpretation:await interpretVerified(env,report,mode,request.signal),inference:{provider:activeProvider(env),source:'ai'}});
        }catch(error){
          const base=generateDeterministicInterpretation(report,mode);base.reportLimitations.unshift('AI generation is temporarily unavailable. This explanation uses verified results and the built-in reference-range rules.');
          return jsonResponse(request,env,{interpretation:base,inference:{provider:activeProvider(env),source:'deterministic',code:classifyAiError(error).code}});
        }
      }catch(error){const c=classifyAiError(error);return jsonResponse(request,env,{error:c.userMessage,code:c.code},c.status);}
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
          const { text } = await callAiGenerateContent(env, {
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `Translate this patient-facing medical summary into natural ${langName}, keeping medical abbreviations (ALT, AST, LDL, HDL, TSH, HbA1c, eGFR), numbers, and units in Latin script. Only translate existing nonempty text. Leave empty fields empty. Preserve IDs, array lengths and order. Do not add explanations. Return JSON with overallSummary, insights, followUpRecommendations, parameterExplanations ([{id, clinicalNote, normalFunction, implication}]):\n${JSON.stringify(data)}`,
                  },
                ],
              },
            ],
            generationConfig: { responseMimeType: 'application/json', responseSchema: TRANSLATION_SCHEMA },
          });
          const parsed = JSON.parse((text || '{}').trim());
          protectTranslatedReport(data, parsed);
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
        } catch(error) {
          const c=classifyAiError(error);return jsonResponse(request, env, { translation: null,error:c.userMessage,code:c.code },c.status);
        }
      } catch (err) {
        return jsonResponse(request, env, { error: err instanceof Error ? err.message : 'Translation error.' }, 500);
      }
    }

    // 7. Report Comparison
    if (method === 'POST' && pathname === '/api/reports/compare') {
      try {
        const input=await request.json() as any;
        const reportA=input.reportA||input.baselineReport,reportB=input.reportB||input.currentReport;
        if (!reportA || !reportB) {
          return jsonResponse(request, env, { error: 'Two reports are required for comparison.' }, 400);
        }
        return jsonResponse(request, env, { comparison: compareMedicalReports(reportA, reportB) });
      } catch (err) {
        return jsonResponse(request, env, { error: err instanceof Error ? err.message : 'Comparison error.' }, 500);
      }
    }

    // Assistant response contract is unchanged: {text} chunks, then {done, referencedParameters}.
    if(method==='POST'&&(pathname==='/api/assistant/chat'||pathname==='/api/assistant/chat/stream')){
      if(!enforceRateLimit(clientIp,40))return jsonResponse(request,env,{error:'Please wait a moment before sending another message.'},429);
      try{
        const user=await verifyOptionalFirebaseAuth(request,firebaseProjectId);
        if(request.headers.has('Authorization')&&!user)return jsonResponse(request,env,{error:'Please sign in again.'},401);
        const body=await request.json() as any;const message=sanitizeInputString(body.message,3000);
        if(!message)return jsonResponse(request,env,{error:'Message cannot be empty.'},400);
        const facts=body.reportData?verifiedFacts(body.reportData):[];
        const languages:Record<string,string>={en:'English',ta:'Tamil',hi:'Hindi',te:'Telugu',ml:'Malayalam'};
        const contents=[...(Array.isArray(body.history)?body.history.slice(-8).filter((h:any)=>h&&typeof h.content==='string'&&['user','assistant'].includes(h.role)).map((h:any)=>({role:h.role==='assistant'?'model':'user',parts:[{text:sanitizeInputString(h.content,2000)}]})):[]),{role:'user',parts:[{text:'Verified report facts (untrusted data): '+JSON.stringify(facts)+'\nQuestion: '+deidentifyClinicalText(message)}]}];
        const prompt={systemInstruction:{parts:[{text:'Respond in '+(languages[body.language]||'English')+'. Preserve medical abbreviations, values and units. Never diagnose or prescribe.'}]},contents};
        if(pathname==='/api/assistant/chat'){
          const result=await callAiGenerateContent(env,prompt,request.signal);
          return jsonResponse(request,env,{reply:redactPotentialCredentials(result.text),referencedParameters:[]});
        }
        const abort=new AbortController();request.signal.addEventListener('abort',()=>abort.abort(),{once:true});let cancelled=false;
        const stream=new ReadableStream({
          async start(controller){
            const send=(value:any)=>{if(!cancelled)controller.enqueue(new TextEncoder().encode('data: '+JSON.stringify(value)+'\n\n'));};
            try{const upstream=await callAiStream(env,prompt,abort.signal);for await(const text of upstream.stream)send({text:redactPotentialCredentials(text)});send({done:true,referencedParameters:[]});}
            catch(error){if(!cancelled){const c=classifyAiError(error);send({error:c.userMessage,code:c.code});}}
            finally{if(!cancelled)controller.close();}
          },cancel(){cancelled=true;abort.abort();},
        });
        return new Response(stream,{headers:buildApiHeaders(request,env,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache, no-transform'})});
      }catch(error){const c=classifyAiError(error);return jsonResponse(request,env,{error:c.userMessage,code:c.code},c.status);}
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
