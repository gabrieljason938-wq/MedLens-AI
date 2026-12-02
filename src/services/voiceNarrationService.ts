import type { SupportedLanguage } from '../i18n/translations';
import { patientCopy } from '../i18n/patient-copy';
import { ui } from '../i18n/UiText';
import type { AnatomicalSystemId, LabParameter, MedicalReport } from '../types/medical';
import { SYSTEM_META_MAP } from '../data/anatomicalSystems';

export type VoiceLangCode = 'en-IN' | 'ta-IN' | 'hi-IN' | 'te-IN' | 'ml-IN';

export const VOICE_LANGUAGE_MAP: Record<SupportedLanguage, { bcp47: VoiceLangCode; label: string; nativeLabel: string }> = {
  en: { bcp47: 'en-IN', label: 'English (India)', nativeLabel: 'English' },
  ta: { bcp47: 'ta-IN', label: 'Tamil (India)', nativeLabel: 'தமிழ்' },
  hi: { bcp47: 'hi-IN', label: 'Hindi (India)', nativeLabel: 'हिन्दी' },
  te: { bcp47: 'te-IN', label: 'Telugu (India)', nativeLabel: 'తెలుగు' },
  ml: { bcp47: 'ml-IN', label: 'Malayalam (India)', nativeLabel: 'മലയാളം' },
};

export type VoiceProviderPreference = 'auto' | 'browser' | 'cloud';

export interface VoiceSettings {
  narrationLanguageMode: 'follow-app' | SupportedLanguage;
  providerPreference: VoiceProviderPreference;
  speed: number;
  volume: number;
  preferredVoiceName: string | null;
  autoAdvance: boolean;
  showSubtitles: boolean;
  transitionDelayMs: number;
}

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  narrationLanguageMode: 'follow-app',
  providerPreference: 'auto',
  speed: 1,
  volume: 1,
  preferredVoiceName: null,
  autoAdvance: true,
  showSubtitles: true,
  transitionDelayMs: 650,
};

const VOICE_SETTINGS_STORAGE_KEY = 'medlens_voice_settings';

export function loadVoiceSettings(): VoiceSettings {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_VOICE_SETTINGS };
  }
  try {
    const raw = localStorage.getItem(VOICE_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_VOICE_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_VOICE_SETTINGS,
      ...parsed,
      speed: typeof parsed.speed === 'number' ? Math.max(0.75, Math.min(1.5, parsed.speed)) : 1,
      volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : 1,
      transitionDelayMs:
        typeof parsed.transitionDelayMs === 'number'
          ? Math.max(0, Math.min(3000, parsed.transitionDelayMs))
          : 650,
    };
  } catch {
    return { ...DEFAULT_VOICE_SETTINGS };
  }
}

export function saveVoiceSettings(next: Partial<VoiceSettings>): VoiceSettings {
  const merged = { ...loadVoiceSettings(), ...next };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      localStorage.setItem(VOICE_SETTINGS_STORAGE_KEY, JSON.stringify(merged));
      window.dispatchEvent(new CustomEvent('medlens:voice-settings-updated', { detail: merged }));
    } catch {
      // ignore storage errors
    }
  }
  return merged;
}

export interface VoiceAvailability {
  supported: boolean;
  voice: SpeechSynthesisVoice | null;
  reason?: string;
}

export interface VoiceCapabilities {
  externalTtsAvailable: boolean;
  provider: string;
  supportedLanguages: string[];
}

export interface NarrationPlaybackState {
  status: 'idle' | 'loading' | 'ready' | 'playing' | 'paused' | 'completed' | 'unavailable' | 'error';
  currentSentenceIndex: number;
  totalSentences: number;
  currentSentence: string;
  voiceName: string | null;
  providerUsed?: 'browser' | 'cloud';
  currentTimeSec?: number;
  durationSec?: number;
  playbackId?: string;
  errorMessage?: string;
}

export interface VoicePlaybackController {
  playbackId: string;
  pause: () => void;
  resume: () => Promise<void>;
  stop: () => void;
}

export interface NarrationCompletionResult {
  completed: boolean;
  cancelled?: boolean;
  providerUsed: 'browser' | 'cloud' | 'none';
  reason?: string;
}

/**
 * Subscribe cleanly to browser speechSynthesis voiceschanged events.
 */
export function subscribeToVoiceListChanges(onVoicesUpdated: () => void): () => void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return () => {};
  }
  const synth = window.speechSynthesis;
  const handler = () => onVoicesUpdated();
  if (typeof synth.addEventListener === 'function') {
    synth.addEventListener('voiceschanged', handler);
    return () => synth.removeEventListener('voiceschanged', handler);
  }
  return () => {};
}

export function getAvailableVoicesForLanguage(lang: SupportedLanguage): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices() || [];
  const targetBcp = VOICE_LANGUAGE_MAP[lang].bcp47.toLowerCase();
  const baseLang = lang.toLowerCase();
  return voices.filter((v) => {
    const vl = v.lang.toLowerCase();
    return vl === targetBcp || vl.startsWith(`${baseLang}-`) || vl === baseLang;
  });
}

let cachedCapabilities: VoiceCapabilities | null = null;
export async function fetchVoiceCapabilities(forceRefresh = false): Promise<VoiceCapabilities> {
  if (cachedCapabilities?.externalTtsAvailable && !forceRefresh) return cachedCapabilities;
  try {
    const res = await fetch('/api/voice/capabilities');
    if (res.ok) {
      const data = (await res.json()) as VoiceCapabilities;
      if (data.externalTtsAvailable) {
        cachedCapabilities = data;
      }
      return data;
    }
  } catch {
    // ignore network failure
  }
  return { externalTtsAvailable: false, provider: 'none', supportedLanguages: [] };
}

const CLIENT_AUDIO_CACHE = new Map<string, Blob>();
const CLIENT_AUDIO_CACHE_MAX = 10;

export function clearClientAudioCache(): void {
  CLIENT_AUDIO_CACHE.clear();
}

export async function prefetchNarrationAudio(
  text: string,
  language: SupportedLanguage,
  rate = 1,
  abortSignal?: AbortSignal
): Promise<void> {
  const spoken = formatTextForSpeech(text, language).trim();
  if (!spoken) return;
  const cacheKey = `${language}|${rate.toFixed(2)}|${spoken}`;
  if (CLIENT_AUDIO_CACHE.has(cacheKey)) return;

  const caps = await fetchVoiceCapabilities();
  if (!caps.externalTtsAvailable || abortSignal?.aborted) return;

  try {
    const res = await fetch('/api/voice/synthesize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: abortSignal,
      body: JSON.stringify({
        text: spoken,
        language,
        speakingRate: rate,
        consentGiven: true,
      }),
    });
    if (!res.ok || abortSignal?.aborted) return;
    const blob = await res.blob();
    if (blob.size > 44) {
      CLIENT_AUDIO_CACHE.set(cacheKey, blob);
      while (CLIENT_AUDIO_CACHE.size > CLIENT_AUDIO_CACHE_MAX) {
        const oldest = CLIENT_AUDIO_CACHE.keys().next().value;
        if (!oldest) break;
        CLIENT_AUDIO_CACHE.delete(oldest);
      }
    }
  } catch {
    // ignore background prefetch failures
  }
}

/**
 * Checks whether the current browser has a genuine SpeechSynthesis voice
 * for the requested language. Never substitutes an English voice for Indian scripts.
 */
export function detectVoiceForLanguage(
  lang: SupportedLanguage,
  preferredVoiceName?: string | null
): VoiceAvailability {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return {
      supported: false,
      voice: null,
      reason: 'Speech synthesis is not supported in this browser.',
    };
  }

  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) {
    return {
      supported: false,
      voice: null,
      reason: 'No speech voices are currently available in this browser.',
    };
  }

  const compatible = getAvailableVoicesForLanguage(lang);
  if (preferredVoiceName) {
    const preferred = compatible.find((v) => v.name === preferredVoiceName);
    if (preferred) return { supported: true, voice: preferred };
  }

  const targetBcp = VOICE_LANGUAGE_MAP[lang].bcp47.toLowerCase();
  const exact = compatible.find((v) => v.lang.toLowerCase() === targetBcp);
  if (exact) return { supported: true, voice: exact };

  if (compatible.length > 0) return { supported: true, voice: compatible[0] };

  return {
    supported: false,
    voice: null,
    reason: `No ${VOICE_LANGUAGE_MAP[lang].label} voice is installed on this device. Written explanation remains available.`,
  };
}

/**
 * Expands clinical abbreviations and measurement units into clear spoken form
 * while keeping the written transcript accurate.
 */
export function formatTextForSpeech(text: string, lang: SupportedLanguage): string {
  if (lang !== 'en') {
    // Keep localized Unicode text intact while spacing abbreviations for clearer pronunciation
    return text
      .replace(/\bHbA1c\b/g, 'H b A 1 c')
      .replace(/\beGFR\b/g, 'e G F R')
      .replace(/\bALT\b/g, 'A L T')
      .replace(/\bAST\b/g, 'A S T')
      .replace(/\bLDL\b/g, 'L D L')
      .replace(/\bHDL\b/g, 'H D L')
      .replace(/\bTSH\b/g, 'T S H');
  }

  return text
    .replace(/\bmg\/dL\b/gi, 'milligrams per decilitre')
    .replace(/\bg\/dL\b/gi, 'grams per decilitre')
    .replace(/\bmmol\/L\b/gi, 'millimoles per litre')
    .replace(/\bmEq\/L\b/gi, 'milliequivalents per litre')
    .replace(/\bng\/mL\b/gi, 'nanograms per millilitre')
    .replace(/\bpg\/mL\b/gi, 'picograms per millilitre')
    .replace(/\buIU\/mL\b/gi, 'micro international units per millilitre')
    .replace(/\bmIU\/L\b/gi, 'milli international units per litre')
    .replace(/\bU\/L\b/g, 'units per litre')
    .replace(/\bIU\/L\b/g, 'international units per litre')
    .replace(/\bHbA1c\b/g, 'H b A 1 c')
    .replace(/\beGFR\b/g, 'estimated G F R')
    .replace(/\bALT\b/g, 'A L T')
    .replace(/\bAST\b/g, 'A S T')
    .replace(/\bLDL\b/g, 'L D L')
    .replace(/\bHDL\b/g, 'H D L')
    .replace(/\bTSH\b/g, 'T S H');
}

const LOCALIZED_ORGAN_FUNCTIONS: Record<string, Record<SupportedLanguage, string>> = {
  kidneys: {
    en: 'The kidneys help filter waste products, excess fluid, and electrolytes from the blood.',
    ta: 'சிறுநீரகங்கள் இரத்தத்தில் இருந்து கழிவுப் பொருட்கள், அதிகப்படியான நீர் மற்றும் தாது உப்புகளை வடிகட்ட உதவுகின்றன.',
    hi: 'गुर्दे रक्त से अपशिष्ट पदार्थों, अतिरिक्त तरल और इलेक्ट्रोलाइट्स को छानने में मदद करते हैं।',
    te: 'మూత్రపిండాలు రక్తం నుండి వ్యర్థ పదార్థాలు, అదనపు ద్రవం మరియు ఎలక్ట్రోలైట్లను వడపోయడంలో సహాయపడతాయి.',
    ml: 'വൃക്കകൾ രക്തത്തിൽ നിന്ന് മാലിന്യങ്ങളും അധിക ദ്രാവകവും ഇലക്ട്രോലൈറ്റുകളും അരിച്ചുമാറ്റാൻ സഹായിക്കുന്നു.',
  },
  liver: {
    en: 'The liver processes nutrients, produces essential proteins, and helps clear metabolic byproducts.',
    ta: 'கல்லீரல் ஊட்டச்சத்துக்களைச் செயலாக்கி, அத்தியாவசிய புரதங்களை உருவாக்கி, வளர்சிதை மாற்றக் கழிவுகளை வெளியேற்ற உதவுகிறது.',
    hi: 'यकृत पोषक तत्वों को संसाधित करता है, आवश्यक प्रोटीन बनाता है और चयापचय अपशिष्टों को साफ करने में मदद करता है।',
    te: 'కాలేయం పోషకాలను ప్రాసెస్ చేస్తుంది, ముఖ్యమైన ప్రోటీన్లను ఉత్పత్తి చేస్తుంది మరియు జీవక్రియ వ్యర్థాలను తొలగించడంలో సహాయపడుతుంది.',
    ml: 'കരൾ പോഷകങ്ങൾ സംസ്കരിക്കുകയും ആവശ്യമായ പ്രോട്ടീനുകൾ നിർമ്മിക്കുകയും ഉപാപചയ മാലിന്യങ്ങൾ നീക്കം ചെയ്യാൻ സഹായിക്കുകയും ചെയ്യുന്നു.',
  },
  heart: {
    en: 'The heart pumps oxygenated blood through the circulatory system to nourish every organ.',
    ta: 'இதயம் ஆக்சிஜன் நிறைந்த இரத்தத்தை இரத்த ஓட்ட அமைப்பின் வழியாக அனைத்து உறுப்புகளுக்கும் செலுத்துகிறது.',
    hi: 'हृदय प्रत्येक अंग को पोषण देने के लिए रक्त संचार तंत्र के माध्यम से ऑक्सीजन युक्त रक्त पंप करता है।',
    te: 'గుండె ప్రతి అవయవానికి పోషణ అందించడానికి ఆక్సిజన్ ఉన్న రక్తాన్ని రక్తప్రసరణ వ్యవస్థ ద్వారా పంప్ చేస్తుంది.',
    ml: 'ഹൃദയം എല്ലാ അവയവങ്ങൾക്കും പോഷണം നൽകുന്നതിനായി ഓക്സിജൻ അടങ്ങിയ രക്തം രക്തചംക്രമണ വ്യവസ്ഥയിലൂടെ പമ്പ് ചെയ്യുന്നു.',
  },
  thyroid: {
    en: 'The thyroid gland produces hormones that regulate energy metabolism, heart rate, and temperature.',
    ta: 'தைராய்டு சுரப்பி ஆற்றல் வளர்சிதை மாற்றம், இதயத் துடிப்பு மற்றும் உடல் வெப்பநிலையைக் கட்டுப்படுத்தும் ஹார்மோன்களைச் சுரக்கிறது.',
    hi: 'थायरॉइड ग्रंथि ऊर्जा चयापचय, हृदय गति और शरीर के तापमान को नियंत्रित करने वाले हार्मोन बनाती है।',
    te: 'థైరాయిడ్ గ్రంథి శక్తి జీవక్రియ, గుండె వేగం మరియు శరీర ఉష్ణోగ్రతను నియంత్రించే హార్మోన్లను ఉత్పత్తి చేస్తుంది.',
    ml: 'തൈറോയ്ഡ് ഗ്രന്ഥി ഊർജ്ജ ഉപാപചയം, ഹൃദയമിടിപ്പ്, ശരീര താപനില എന്നിവ നിയന്ത്രിക്കുന്ന ഹോർമോണുകൾ ഉത്പാദിപ്പിക്കുന്നു.',
  },
  pancreas: {
    en: 'The pancreas regulates blood glucose through insulin and produces digestive enzymes.',
    ta: 'கணையம் இன்சுலின் மூலம் இரத்த சர்க்கரை அளவைக் கட்டுப்படுத்தி, செரிமான நொதிகளை உருவாக்குகிறது.',
    hi: 'अग्न्याशय इंसुलिन के माध्यम से रक्त शर्करा को नियंत्रित करता है और पाचन एंजाइम बनाता है।',
    te: 'క్లోమం ఇన్సులిన్ ద్వారా రక్తంలో గ్లూకోజ్ స్థాయిని నియంత్రిస్తుంది మరియు జీర్ణ ఎంజైమ్‌లను ఉత్పత్తి చేస్తుంది.',
    ml: 'പാൻക്രിയാസ് ഇൻസുലിനിലൂടെ രക്തത്തിലെ പഞ്ചസാരയുടെ അളവ് നിയന്ത്രിക്കുകയും ദഹന എൻസൈമുകൾ ഉത്പാദിപ്പിക്കുകയും ചെയ്യുന്നു.',
  },
  lungs: {
    en: 'The lungs exchange oxygen and carbon dioxide across delicate alveolar membranes.',
    ta: 'நுரையீரல் நுண்ணிய காற்றுப் பை சவ்வுகள் வழியாக ஆக்சிஜன் மற்றும் கார்பன் டை ஆக்சைடு பரிமாற்றத்தைச் செய்கிறது.',
    hi: 'फेफड़े सूक्ष्म वायुकोशीय झिल्लियों के माध्यम से ऑक्सीजन और कार्बन डाइऑक्साइड का आदान-प्रदान करते हैं।',
    te: 'ఊపిరితిత్తులు సున్నితమైన వాయుగోణుల పొరల ద్వారా ఆక్సిజన్ మరియు కార్బన్ డయాక్సైడ్ మార్పిడి చేస్తాయి.',
    ml: 'ശ്വാസകോശം സൂക്ഷ്മമായ ആൽവിയോളാർ സ്തരങ്ങളിലൂടെ ഓക്സിജനും കാർബൺ ഡൈ ഓക്സൈഡും കൈമാറ്റം ചെയ്യുന്നു.',
  },
  brain: {
    en: 'The brain and nervous system coordinate cognition, sensory perception, and body regulation.',
    ta: 'மூளை மற்றும் நரம்பு மண்டலம் சிந்தனை, உணர்வு மற்றும் உடல் இயக்கங்களை ஒருங்கிணைக்கின்றன.',
    hi: 'मस्तिष्क और तंत्रिका तंत्र संज्ञान, संवेदी बोध और शरीर के नियंत्रण का समन्वय करते हैं।',
    te: 'మెదడు మరియు నాడీ వ్యవస్థ ఆలోచన, ఇంద్రియ గ్రహణశక్తి మరియు శరీర నియంత్రణను సమన్వయం చేస్తాయి.',
    ml: 'തലച്ചോറും നാഡീവ്യവസ്ഥയും ചിന്ത, ഇന്ദ്രിയാനുഭവം, ശരീര നിയന്ത്രണം എന്നിവ ഏകോപിപ്പിക്കുന്നു.',
  },
  bone: {
    en: 'The skeletal system provides structural support and stores essential minerals such as calcium.',
    ta: 'எலும்பு மண்டலம் உடலுக்கு அமைப்பு ஆதரவை அளித்து கால்சியம் போன்ற அத்தியாவசிய தாதுக்களைச் சேமிக்கிறது.',
    hi: 'कंकाल तंत्र शरीर को संरचनात्मक सहारा देता है और कैल्शियम जैसे आवश्यक खनिजों का भंडारण करता है।',
    te: 'అస్థిపంజర వ్యవస్థ శరీరానికి ఆధారాన్ని అందిస్తుంది మరియు కాల్షియం వంటి ముఖ్యమైన ఖనిజాలను నిల్వ చేస్తుంది.',
    ml: 'അസ്ഥി വ്യവസ്ഥ ശരീരത്തിന് ഘടനാപരമായ പിന്തുണ നൽകുകയും കാൽസ്യം പോലുള്ള ധാതുക്കൾ സംഭരിക്കുകയും ചെയ്യുന്നു.',
  },
  spleen: {
    en: 'The spleen filters blood cells and supports immune defense.',
    ta: 'மண்ணீரல் இரத்த அணுக்களை வடிகட்டி நோய் எதிர்ப்பு சக்திக்கு உதவுகிறது.',
    hi: 'प्लीहा रक्त कोशिकाओं को छानती है और प्रतिरक्षा सुरक्षा में सहायता करती है।',
    te: 'ప్లీహము రక్త కణాలను వడపోసి రోగనిరోధక రక్షణకు సహాయపడుతుంది.',
    ml: 'പ്ലീഹ രക്തകോശങ്ങളെ അരിച്ചെടുക്കുകയും രോഗപ്രതിരോധ സംവിധാനത്തെ സഹായിക്കുകയും ചെയ്യുന്നു.',
  },
  general: {
    en: 'This anatomical structure supports vital physiological balance.',
    ta: 'இந்த உடற்கூறியல் உறுப்பு உடலின் முக்கிய உடலியல் சமநிலையைப் பராமரிக்க உதவுகிறது.',
    hi: 'यह शारीरिक संरचना शरीर के महत्वपूर्ण जैविक संतुलन को बनाए रखने में सहायता करती है।',
    te: 'ఈ శరీర నిర్మాణం ముఖ్యమైన శారీరక సమతుల్యతను కాపాడటానికి సహాయపడుతుంది.',
    ml: 'ഈ ശരീരഭാഗം സുപ്രധാനമായ ശാരീരിക സന്തുലിതാവസ്ഥ നിലനിർത്താൻ സഹായിക്കുന്നു.',
  },
};

function inferOrganFunction(organName: string, systemId: AnatomicalSystemId, lang: SupportedLanguage): string {
  const lower = organName.toLowerCase();
  // Check specific organ names BEFORE broad systemId fallbacks (prevents Pancreas falling into Thyroid!)
  if (lower.includes('pancreas') || lower.includes('islet')) return LOCALIZED_ORGAN_FUNCTIONS.pancreas[lang];
  if (lower.includes('thyroid') || lower.includes('parathyroid')) return LOCALIZED_ORGAN_FUNCTIONS.thyroid[lang];
  if (lower.includes('kidney') || lower.includes('renal') || systemId === 'renal') return LOCALIZED_ORGAN_FUNCTIONS.kidneys[lang];
  if (lower.includes('liver') || lower.includes('hepat') || lower.includes('gallbladder') || systemId === 'hepatic') return LOCALIZED_ORGAN_FUNCTIONS.liver[lang];
  if (lower.includes('heart') || lower.includes('aorta') || lower.includes('arter') || systemId === 'cardiovascular') return LOCALIZED_ORGAN_FUNCTIONS.heart[lang];
  if (lower.includes('lung') || lower.includes('bronch') || systemId === 'pulmonary') return LOCALIZED_ORGAN_FUNCTIONS.lungs[lang];
  if (lower.includes('brain') || lower.includes('nerv') || systemId === 'neurological') return LOCALIZED_ORGAN_FUNCTIONS.brain[lang];
  if (lower.includes('spleen') || lower.includes('lymph') || systemId === 'immune') return LOCALIZED_ORGAN_FUNCTIONS.spleen[lang];
  if (lower.includes('bone') || lower.includes('skelet') || lower.includes('joint') || systemId === 'musculoskeletal') return LOCALIZED_ORGAN_FUNCTIONS.bone[lang];
  if (systemId === 'endocrine') return LOCALIZED_ORGAN_FUNCTIONS.thyroid[lang];
  if (systemId === 'metabolic') return LOCALIZED_ORGAN_FUNCTIONS.pancreas[lang];
  return LOCALIZED_ORGAN_FUNCTIONS.general[lang];
}

const LANG_INDEX: Record<Exclude<SupportedLanguage, 'en'>, number> = { ta: 0, hi: 1, te: 2, ml: 3 };

function localizePhrase(english: string, lang: SupportedLanguage): string {
  if (lang === 'en') return english;
  const entry = patientCopy[english];
  if (entry && entry[LANG_INDEX[lang]]) return entry[LANG_INDEX[lang]];
  const viaUi = ui(english);
  if (viaUi && viaUi !== english) return viaUi;
  return english;
}

const LOCALIZED_STATUS_PHRASE: Record<SupportedLanguage, Record<'above' | 'below' | 'borderline' | 'within', string>> = {
  en: {
    above: 'This result is above the reference range provided in your laboratory report.',
    below: 'This result is below the reference range provided in your laboratory report.',
    borderline: 'This result is near the boundary of the reference range provided in your laboratory report.',
    within: 'This result is within the reference range provided in your laboratory report.',
  },
  ta: {
    above: 'இந்த முடிவு உங்கள் ஆய்வக அறிக்கையில் உள்ள குறிப்பு வரம்பை விட அதிகமாக உள்ளது.',
    below: 'இந்த முடிவு உங்கள் ஆய்வக அறிக்கையில் உள்ள குறிப்பு வரம்பை விட குறைவாக உள்ளது.',
    borderline: 'இந்த முடிவு உங்கள் ஆய்வக அறிக்கையில் உள்ள குறிப்பு வரம்பின் எல்லையில் உள்ளது.',
    within: 'இந்த முடிவு உங்கள் ஆய்வக அறிக்கையில் உள்ள குறிப்பு வரம்பிற்குள் உள்ளது.',
  },
  hi: {
    above: 'यह परिणाम आपकी प्रयोगशाला रिपोर्ट में दी गई संदर्भ सीमा से अधिक है।',
    below: 'यह परिणाम आपकी प्रयोगशाला रिपोर्ट में दी गई संदर्भ सीमा से कम है।',
    borderline: 'यह परिणाम आपकी प्रयोगशाला रिपोर्ट की संदर्भ सीमा के किनारे पर है।',
    within: 'यह परिणाम आपकी प्रयोगशाला रिपोर्ट में दी गई संदर्भ सीमा के भीतर है।',
  },
  te: {
    above: 'ఈ ఫలితం మీ ప్రయోగశాల నివేదికలోని సూచన పరిధి కంటే ఎక్కువగా ఉంది.',
    below: 'ఈ ఫలితం మీ ప్రయోగశాల నివేదికలోని సూచన పరిధి కంటే తక్కువగా ఉంది.',
    borderline: 'ఈ ఫలితం మీ ప్రయోగశాల నివేదికలోని సూచన పరిధి అంచున ఉంది.',
    within: 'ఈ ఫలితం మీ ప్రయోగశాల నివేదికలోని సూచన పరిధిలోనే ఉంది.',
  },
  ml: {
    above: 'ഈ ഫലം നിങ്ങളുടെ ലബോറട്ടറി റിപ്പോർട്ടിലെ റഫറൻസ് പരിധിക്ക് മുകളിലാണ്.',
    below: 'ഈ ഫലം നിങ്ങളുടെ ലബോറട്ടറി റിപ്പോർട്ടിലെ റഫറൻസ് പരിധിക്ക് താഴെയാണ്.',
    borderline: 'ഈ ഫലം നിങ്ങളുടെ ലബോറട്ടറി റിപ്പോർട്ടിലെ റഫറൻസ് പരിധിയുടെ അതിരിലാണ്.',
    within: 'ഈ ഫലം നിങ്ങളുടെ ലബോറട്ടറി റിപ്പോർട്ടിലെ റഫറൻസ് പരിധിക്കുള്ളിലാണ്.',
  },
};

const LOCALIZED_GUIDANCE: Record<SupportedLanguage, string> = {
  en: 'Laboratory values alone do not establish a medical diagnosis. Please discuss these findings with a qualified healthcare professional.',
  ta: 'ஆய்வக முடிவுகள் மட்டுமே மருத்துவ நோயறிதலை உறுதிப்படுத்தாது. தகுதியான மருத்துவரிடம் இவற்றை ஆலோசிக்கவும்.',
  hi: 'केवल प्रयोगशाला के मान चिकित्सीय निदान स्थापित नहीं करते। कृपया इन परिणामों पर योग्य चिकित्सक से परामर्श करें।',
  te: 'ప్రయోగశాల విలువలు మాత్రమే వైద్య నిర్ధారణను నిర్ణయించవు. దయచేసి అర్హత కలిగిన వైద్యుడితో వీటిని చర్చించండి.',
  ml: 'ലബോറട്ടറി മൂല്യങ്ങൾ മാത്രം ഒരു രോഗനിർണയം സ്ഥിരീകരിക്കുന്നില്ല. യോഗ്യതയുള്ള ഒരു ഡോക്ടറുമായി ഇവ ചർച്ച ചെയ്യുക.',
};

const LOCALIZED_VALUE_TEMPLATE: Record<SupportedLanguage, (name: string, val: string, range: string) => string> = {
  en: (name, val, range) => `Your report shows a ${name} level of ${val}, with a reference range of ${range}.`,
  ta: (name, val, range) => `உங்கள் அறிக்கையில் ${name} அளவு ${val} எனவும், குறிப்பு வரம்பு ${range} எனவும் காட்டுகிறது.`,
  hi: (name, val, range) => `आपकी रिपोर्ट में ${name} का स्तर ${val} और संदर्भ सीमा ${range} दर्शाई गई है।`,
  te: (name, val, range) => `మీ నివేదికలో ${name} స్థాయి ${val} మరియు సూచన పరిధి ${range} గా చూపబడింది.`,
  ml: (name, val, range) => `നിങ്ങളുടെ റിപ്പോർട്ടിൽ ${name} അളവ് ${val} എന്നും റഫറൻസ് പരിധി ${range} എന്നും കാണിക്കുന്നു.`,
};

/**
 * Dynamically builds a medically accurate, patient-friendly explanation script
 * from the active verified report and selected organ/parameter. Never hardcodes lab values.
 */
export function buildOrganNarrationScript(params: {
  organName: string;
  systemId: AnatomicalSystemId;
  report: MedicalReport | null;
  linkedParameter: LabParameter | null;
  relatedParameters: LabParameter[];
  language: SupportedLanguage;
}): { sentences: string[]; fullText: string } {
  const { organName, systemId, report, linkedParameter, relatedParameters, language } = params;
  const primaryParam = linkedParameter || relatedParameters[0] || null;

  const sentences: string[] = [];
  const localizedOrgan = localizePhrase(organName, language);
  const organFunc = inferOrganFunction(organName, systemId, language);
  sentences.push(`${localizedOrgan}. ${organFunc}`);

  if (report && primaryParam) {
    const valStr = `${primaryParam.displayValue} ${primaryParam.unit}`.trim();
    const rangeStr = primaryParam.referenceRange || 'not specified';
    const statusKey: 'above' | 'below' | 'borderline' | 'within' =
      primaryParam.status === 'high' || primaryParam.status === 'critical'
        ? 'above'
        : primaryParam.status === 'low'
        ? 'below'
        : primaryParam.status === 'borderline'
        ? 'borderline'
        : 'within';

    sentences.push(LOCALIZED_VALUE_TEMPLATE[language](primaryParam.name, valStr, rangeStr));
    sentences.push(LOCALIZED_STATUS_PHRASE[language][statusKey]);
    if (primaryParam.clinicalNote && language === 'en') {
      sentences.push(primaryParam.clinicalNote);
    }
    sentences.push(LOCALIZED_GUIDANCE[language]);
  } else if (report) {
    sentences.push(
      localizePhrase('No related results are available in this report.', language)
    );
  } else {
    sentences.push(
      localizePhrase('Upload a laboratory report to view personalized biomarker associations alongside this anatomical structure.', language)
    );
  }

  return {
    sentences,
    fullText: sentences.join(' '),
  };
}

let activeAudioElement: HTMLAudioElement | null = null;
let activeAudioObjectUrl: string | null = null;
let activePlaybackSeq = 0;

/**
 * Stops any active Web Speech synthesis or HTMLAudio playback immediately.
 */
export function stopVoiceNarration(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  if (activeAudioElement) {
    try {
      activeAudioElement.pause();
      activeAudioElement.src = '';
    } catch {
      // ignore
    }
    activeAudioElement = null;
  }
  if (activeAudioObjectUrl) {
    try {
      URL.revokeObjectURL(activeAudioObjectUrl);
    } catch {
      // ignore
    }
    activeAudioObjectUrl = null;
  }
}

export function pauseVoiceNarration(): void {
  if (activeAudioElement && !activeAudioElement.paused) {
    try {
      activeAudioElement.pause();
    } catch {
      // ignore
    }
    return;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.pause();
    } catch {
      // ignore
    }
  }
}

export function resumeVoiceNarration(): void {
  if (activeAudioElement && activeAudioElement.paused) {
    void activeAudioElement.play().catch(() => {});
    return;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.resume();
    } catch {
      // ignore
    }
  }
}

function splitNarrationSentences(text: string): string[] {
  const parts = text
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [text.trim()].filter(Boolean);
}

export interface SpeakAndWaitOptions {
  sentences?: string[];
  rate?: number;
  volume?: number;
  providerPreference?: VoiceProviderPreference;
  preferredVoiceName?: string | null;
  playbackId?: string;
  abortSignal?: AbortSignal;
  consentGiven?: boolean;
  onProgress?: (state: NarrationPlaybackState) => void;
  onControllerReady?: (controller: VoicePlaybackController) => void;
}

/**
 * Unified async narration interface.
 * Resolves ONLY when the full narration (browser SpeechSynthesis or backend audio)
 * genuinely completes, or resolves with { completed: false } on cancellation/error/stall.
 */
export async function speakAndWaitForCompletion(
  narrationText: string,
  language: SupportedLanguage,
  options: SpeakAndWaitOptions = {}
): Promise<NarrationCompletionResult> {
  const {
    sentences: customSentences,
    rate = 1,
    volume = 1,
    providerPreference = 'auto',
    preferredVoiceName = null,
    playbackId = `pb-${++activePlaybackSeq}-${Date.now()}`,
    abortSignal,
    consentGiven = true,
    onProgress,
    onControllerReady,
  } = options;

  const sentences =
    customSentences && customSentences.length > 0
      ? customSentences
      : splitNarrationSentences(narrationText);

  if (sentences.length === 0) {
    return { completed: false, providerUsed: 'none', reason: 'Empty narration text.' };
  }

  stopVoiceNarration();

  const browserAvailability = detectVoiceForLanguage(language, preferredVoiceName);
  let useCloud =
    providerPreference === 'cloud' ||
    (providerPreference === 'auto' && !browserAvailability.supported);

  if (useCloud) {
    const caps = await fetchVoiceCapabilities();
    if (!caps.externalTtsAvailable) {
      useCloud = false;
    }
  }

  // 1. External Cloud TTS Path (HTMLAudioElement)
  if (useCloud) {
    let cancelled = Boolean(abortSignal?.aborted);
    let audio: HTMLAudioElement | null = null;
    let objectUrl: string | null = null;
    const fetchAbort = new AbortController();

    const onExternalAbort = () => {
      cancelled = true;
      fetchAbort.abort();
      stopVoiceNarration();
    };
    abortSignal?.addEventListener('abort', onExternalAbort, { once: true });

    const controller: VoicePlaybackController = {
      playbackId,
      pause: () => {
        if (audio && !audio.paused) {
          audio.pause();
          onProgress?.({
            status: 'paused',
            currentSentenceIndex: 0,
            totalSentences: sentences.length,
            currentSentence: sentences.join(' '),
            voiceName: `${VOICE_LANGUAGE_MAP[language].nativeLabel} Cloud Voice`,
            providerUsed: 'cloud',
            currentTimeSec: audio.currentTime,
            durationSec: Number.isFinite(audio.duration) ? audio.duration : undefined,
            playbackId,
          });
        }
      },
      resume: async () => {
        if (audio && audio.paused && !cancelled) {
          await audio.play();
        }
      },
      stop: () => {
        cancelled = true;
        fetchAbort.abort();
        stopVoiceNarration();
      },
    };
    onControllerReady?.(controller);

    onProgress?.({
      status: 'loading',
      currentSentenceIndex: 0,
      totalSentences: sentences.length,
      currentSentence: sentences[0] || '',
      voiceName: `${VOICE_LANGUAGE_MAP[language].nativeLabel} Cloud Voice`,
      providerUsed: 'cloud',
      playbackId,
    });

    try {
      const spokenFull = formatTextForSpeech(sentences.join(' '), language);
      const cacheKey = `${language}|${rate.toFixed(2)}|${spokenFull.trim()}`;
      let blob = CLIENT_AUDIO_CACHE.get(cacheKey);
      if (!blob) {
        const response = await fetch('/api/voice/synthesize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: fetchAbort.signal,
          body: JSON.stringify({
            text: spokenFull,
            language,
            speakingRate: rate,
            consentGiven,
          }),
        });

        if (!response.ok) {
          const errBody = await response.json().catch(() => ({}));
          const msg = errBody?.error || `Speech service returned HTTP ${response.status}`;
          onProgress?.({
            status: 'error',
            currentSentenceIndex: 0,
            totalSentences: sentences.length,
            currentSentence: sentences[0] || '',
            voiceName: null,
            providerUsed: 'cloud',
            playbackId,
            errorMessage: msg,
          });
          return { completed: false, providerUsed: 'cloud', reason: msg };
        }

        blob = await response.blob();
        if (blob.size > 44) {
          CLIENT_AUDIO_CACHE.set(cacheKey, blob);
          while (CLIENT_AUDIO_CACHE.size > CLIENT_AUDIO_CACHE_MAX) {
            const oldest = CLIENT_AUDIO_CACHE.keys().next().value;
            if (!oldest) break;
            CLIENT_AUDIO_CACHE.delete(oldest);
          }
        }
      }
      if (cancelled) {
        return { completed: false, cancelled: true, providerUsed: 'cloud', reason: 'Cancelled' };
      }

      objectUrl = URL.createObjectURL(blob);
      activeAudioObjectUrl = objectUrl;
      audio = new Audio(objectUrl);
      audio.volume = Math.max(0, Math.min(1, volume));
      audio.playbackRate = Math.max(0.5, Math.min(2, rate));
      activeAudioElement = audio;

      return await new Promise<NarrationCompletionResult>((resolve) => {
        let settled = false;
        const finish = (res: NarrationCompletionResult) => {
          if (settled) return;
          settled = true;
          abortSignal?.removeEventListener('abort', onExternalAbort);
          if (objectUrl) {
            try {
              URL.revokeObjectURL(objectUrl);
            } catch {}
            if (activeAudioObjectUrl === objectUrl) activeAudioObjectUrl = null;
          }
          if (activeAudioElement === audio) activeAudioElement = null;
          resolve(res);
        };

        if (!audio) {
          finish({ completed: false, providerUsed: 'cloud', reason: 'Audio element missing.' });
          return;
        }

        const emitTime = () => {
          if (!audio || cancelled) return;
          onProgress?.({
            status: audio.paused ? 'paused' : 'playing',
            currentSentenceIndex: 0,
            totalSentences: sentences.length,
            currentSentence: sentences.join(' '),
            voiceName: `${VOICE_LANGUAGE_MAP[language].nativeLabel} Cloud Voice`,
            providerUsed: 'cloud',
            currentTimeSec: audio.currentTime,
            durationSec: Number.isFinite(audio.duration) ? audio.duration : undefined,
            playbackId,
          });
        };

        audio.addEventListener('loadedmetadata', emitTime);
        audio.addEventListener('timeupdate', emitTime);
        audio.addEventListener('play', emitTime);
        audio.addEventListener('pause', () => {
          if (!cancelled && audio && !audio.ended) emitTime();
        });
        audio.addEventListener('ended', () => {
          if (cancelled) {
            finish({ completed: false, cancelled: true, providerUsed: 'cloud' });
            return;
          }
          onProgress?.({
            status: 'completed',
            currentSentenceIndex: Math.max(0, sentences.length - 1),
            totalSentences: sentences.length,
            currentSentence: sentences[sentences.length - 1] || '',
            voiceName: `${VOICE_LANGUAGE_MAP[language].nativeLabel} Cloud Voice`,
            providerUsed: 'cloud',
            currentTimeSec: audio?.duration,
            durationSec: audio?.duration,
            playbackId,
          });
          finish({ completed: true, providerUsed: 'cloud' });
        });
        audio.addEventListener('error', () => {
          const msg = 'Audio playback failed.';
          onProgress?.({
            status: 'error',
            currentSentenceIndex: 0,
            totalSentences: sentences.length,
            currentSentence: sentences[0] || '',
            voiceName: null,
            providerUsed: 'cloud',
            playbackId,
            errorMessage: msg,
          });
          finish({ completed: false, providerUsed: 'cloud', reason: msg });
        });

        audio.play().catch((playErr) => {
          const msg =
            playErr instanceof Error && playErr.name === 'NotAllowedError'
              ? 'Tap Play to allow audio playback on this device.'
              : 'Unable to start audio playback.';
          onProgress?.({
            status: 'error',
            currentSentenceIndex: 0,
            totalSentences: sentences.length,
            currentSentence: sentences[0] || '',
            voiceName: null,
            providerUsed: 'cloud',
            playbackId,
            errorMessage: msg,
          });
          finish({ completed: false, providerUsed: 'cloud', reason: msg });
        });
      });
    } catch (err) {
      abortSignal?.removeEventListener('abort', onExternalAbort);
      if (cancelled) {
        return { completed: false, cancelled: true, providerUsed: 'cloud' };
      }
      const msg = err instanceof Error ? err.message : 'External speech synthesis failed.';
      onProgress?.({
        status: 'error',
        currentSentenceIndex: 0,
        totalSentences: sentences.length,
        currentSentence: sentences[0] || '',
        voiceName: null,
        providerUsed: 'cloud',
        playbackId,
        errorMessage: msg,
      });
      return { completed: false, providerUsed: 'cloud', reason: msg };
    }
  }

  // 2. Browser SpeechSynthesis Path (Strict locale matching, chunk-by-chunk completion)
  if (!browserAvailability.supported || !browserAvailability.voice) {
    onProgress?.({
      status: 'unavailable',
      currentSentenceIndex: 0,
      totalSentences: sentences.length,
      currentSentence: sentences[0] || '',
      voiceName: null,
      providerUsed: 'browser',
      playbackId,
      errorMessage: browserAvailability.reason,
    });
    return {
      completed: false,
      providerUsed: 'none',
      reason: browserAvailability.reason || 'Voice unavailable for selected language.',
    };
  }

  let cancelled = Boolean(abortSignal?.aborted);
  let index = 0;
  let watchdogTimer: number | null = null;
  let paused = false;

  const clearWatchdog = () => {
    if (watchdogTimer !== null) {
      window.clearTimeout(watchdogTimer);
      watchdogTimer = null;
    }
  };

  return await new Promise<NarrationCompletionResult>((resolve) => {
    let settled = false;
    const finish = (res: NarrationCompletionResult) => {
      if (settled) return;
      settled = true;
      clearWatchdog();
      abortSignal?.removeEventListener('abort', onAbort);
      resolve(res);
    };

    const onAbort = () => {
      cancelled = true;
      clearWatchdog();
      stopVoiceNarration();
      finish({ completed: false, cancelled: true, providerUsed: 'browser' });
    };
    abortSignal?.addEventListener('abort', onAbort, { once: true });

    const controller: VoicePlaybackController = {
      playbackId,
      pause: () => {
        paused = true;
        clearWatchdog();
        pauseVoiceNarration();
        onProgress?.({
          status: 'paused',
          currentSentenceIndex: index,
          totalSentences: sentences.length,
          currentSentence: sentences[index] || '',
          voiceName: browserAvailability.voice?.name || null,
          providerUsed: 'browser',
          playbackId,
        });
      },
      resume: async () => {
        if (cancelled) return;
        paused = false;
        resumeVoiceNarration();
        onProgress?.({
          status: 'playing',
          currentSentenceIndex: index,
          totalSentences: sentences.length,
          currentSentence: sentences[index] || '',
          voiceName: browserAvailability.voice?.name || null,
          providerUsed: 'browser',
          playbackId,
        });
      },
      stop: () => {
        onAbort();
      },
    };
    onControllerReady?.(controller);

    const speakNext = () => {
      if (cancelled || settled) return;
      if (index >= sentences.length) {
        onProgress?.({
          status: 'completed',
          currentSentenceIndex: Math.max(0, sentences.length - 1),
          totalSentences: sentences.length,
          currentSentence: sentences[sentences.length - 1] || '',
          voiceName: browserAvailability.voice!.name,
          providerUsed: 'browser',
          playbackId,
        });
        finish({ completed: true, providerUsed: 'browser' });
        return;
      }

      const rawSentence = sentences[index];
      const spokenText = formatTextForSpeech(rawSentence, language);
      const utterance = new SpeechSynthesisUtterance(spokenText);
      utterance.voice = browserAvailability.voice;
      utterance.lang = browserAvailability.voice!.lang || VOICE_LANGUAGE_MAP[language].bcp47;
      utterance.rate = Math.max(0.5, Math.min(2, rate));
      utterance.volume = Math.max(0, Math.min(1, volume));

      onProgress?.({
        status: 'playing',
        currentSentenceIndex: index,
        totalSentences: sentences.length,
        currentSentence: rawSentence,
        voiceName: browserAvailability.voice!.name,
        providerUsed: 'browser',
        playbackId,
      });

      clearWatchdog();
      // Bounded 45s watchdog per chunk: pauses & reports stall rather than advancing tour
      watchdogTimer = window.setTimeout(() => {
        if (cancelled || settled || paused) return;
        stopVoiceNarration();
        const msg = 'Speech playback stalled. Press Retry Voice or Continue Without Voice.';
        onProgress?.({
          status: 'error',
          currentSentenceIndex: index,
          totalSentences: sentences.length,
          currentSentence: rawSentence,
          voiceName: browserAvailability.voice!.name,
          providerUsed: 'browser',
          playbackId,
          errorMessage: msg,
        });
        finish({ completed: false, providerUsed: 'browser', reason: msg });
      }, 45000);

      utterance.onpause = () => {
        if (cancelled || settled) return;
        paused = true;
        clearWatchdog();
        onProgress?.({
          status: 'paused',
          currentSentenceIndex: index,
          totalSentences: sentences.length,
          currentSentence: rawSentence,
          voiceName: browserAvailability.voice!.name,
          providerUsed: 'browser',
          playbackId,
        });
      };

      utterance.onresume = () => {
        if (cancelled || settled) return;
        paused = false;
        onProgress?.({
          status: 'playing',
          currentSentenceIndex: index,
          totalSentences: sentences.length,
          currentSentence: rawSentence,
          voiceName: browserAvailability.voice!.name,
          providerUsed: 'browser',
          playbackId,
        });
      };

      utterance.onend = () => {
        clearWatchdog();
        if (cancelled || settled) return;
        index += 1;
        speakNext();
      };

      utterance.onerror = (ev) => {
        clearWatchdog();
        if (cancelled || settled) return;
        if (ev.error === 'canceled' || ev.error === 'interrupted') {
          finish({ completed: false, cancelled: true, providerUsed: 'browser' });
          return;
        }
        const msg = `Speech synthesis error: ${ev.error}`;
        onProgress?.({
          status: 'error',
          currentSentenceIndex: index,
          totalSentences: sentences.length,
          currentSentence: rawSentence,
          voiceName: browserAvailability.voice!.name,
          providerUsed: 'browser',
          playbackId,
          errorMessage: msg,
        });
        finish({ completed: false, providerUsed: 'browser', reason: msg });
      };

      window.speechSynthesis.speak(utterance);
    };

    speakNext();
  });
}

/**
 * Backwards-compatible wrapper delegating to speakAndWaitForCompletion.
 */
export function speakSentences(opts: {
  sentences: string[];
  language: SupportedLanguage;
  rate: number;
  volume: number;
  onProgress: (state: NarrationPlaybackState) => void;
  onComplete: () => void;
  onError: (msg: string) => void;
}): () => void {
  const ac = new AbortController();
  void speakAndWaitForCompletion(opts.sentences.join(' '), opts.language, {
    sentences: opts.sentences,
    rate: opts.rate,
    volume: opts.volume,
    abortSignal: ac.signal,
    onProgress: opts.onProgress,
  }).then((res) => {
    if (res.completed) {
      opts.onComplete();
    } else if (!res.cancelled) {
      opts.onError(res.reason || 'Voice playback failed.');
    }
  });

  return () => {
    ac.abort();
    stopVoiceNarration();
  };
}
