import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Globe,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Square,
  Subtitles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { UiText, ui } from '../../i18n/UiText';
import { useLanguage } from '../../context/LanguageContext';
import type { SupportedLanguage } from '../../i18n/translations';
import type { AnatomicalSystemId, LabParameter, MedicalReport } from '../../types/medical';
import {
  buildOrganNarrationScript,
  detectVoiceForLanguage,
  fetchVoiceCapabilities,
  loadVoiceSettings,
  speakAndWaitForCompletion,
  stopVoiceNarration,
  subscribeToVoiceListChanges,
  VOICE_LANGUAGE_MAP,
  type NarrationPlaybackState,
  type VoiceCapabilities,
  type VoicePlaybackController,
  type VoiceSettings,
} from '../../services/voiceNarrationService';

interface VoiceExplanationPanelProps {
  organName: string;
  systemId: AnatomicalSystemId;
  activeReport: MedicalReport | null;
  linkedParameter: LabParameter | null;
  relatedParameters: LabParameter[];
  onPrevExplanation?: () => void;
  onNextExplanation?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  externalPlayNonce?: number;
  tourSessionId?: string | null;
  tourPlaybackId?: string | null;
  tourPaused?: boolean;
  onNarrationReady?: (sessionId: string | null, playbackId: string | null) => void;
  onNarrationComplete?: (sessionId: string | null, playbackId: string | null) => void;
  onNarrationError?: (sessionId: string | null, playbackId: string | null, message: string) => void;
  onContinueWithoutVoice?: () => void;
  compact?: boolean;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5] as const;

function formatAudioSeconds(sec?: number): string {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const VoiceExplanationPanel: React.FC<VoiceExplanationPanelProps> = ({
  organName,
  systemId,
  activeReport,
  linkedParameter,
  relatedParameters,
  onPrevExplanation,
  onNextExplanation,
  hasPrev = false,
  hasNext = false,
  externalPlayNonce = 0,
  tourSessionId = null,
  tourPlaybackId = null,
  tourPaused = false,
  onNarrationReady,
  onNarrationComplete,
  onNarrationError,
  onContinueWithoutVoice,
  compact = false,
}) => {
  const { language: appLanguage } = useLanguage();
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(() => loadVoiceSettings());
  const [voiceLang, setVoiceLang] = useState<SupportedLanguage>(() =>
    voiceSettings.narrationLanguageMode === 'follow-app'
      ? appLanguage
      : voiceSettings.narrationLanguageMode
  );
  const [speed, setSpeed] = useState<number>(voiceSettings.speed);
  const [volume, setVolume] = useState<number>(voiceSettings.volume);
  const [showSubtitles, setShowSubtitles] = useState<boolean>(voiceSettings.showSubtitles);
  const [voiceListRevision, setVoiceListRevision] = useState<number>(0);
  const [capabilities, setCapabilities] = useState<VoiceCapabilities>({
    externalTtsAvailable: false,
    provider: 'google-cloud-tts',
    supportedLanguages: [],
  });
  const [playback, setPlayback] = useState<NarrationPlaybackState>({
    status: 'idle',
    currentSentenceIndex: 0,
    totalSentences: 0,
    currentSentence: '',
    voiceName: null,
  });

  const abortRef = useRef<AbortController | null>(null);
  const controllerRef = useRef<VoicePlaybackController | null>(null);
  const lastExternalNonceRef = useRef<number>(externalPlayNonce);
  const activeRunIdsRef = useRef<{ sessionId: string | null; playbackId: string | null }>({
    sessionId: null,
    playbackId: null,
  });

  // Listen for browser speechSynthesis voiceschanged & backend TTS capabilities
  useEffect(() => {
    const unsubVoices = subscribeToVoiceListChanges(() => {
      setVoiceListRevision((r) => r + 1);
    });
    void fetchVoiceCapabilities().then(setCapabilities);

    const onSettingsUpdated = (e: Event) => {
      const next = (e as CustomEvent<VoiceSettings>).detail || loadVoiceSettings();
      setVoiceSettings(next);
      setSpeed(next.speed);
      setVolume(next.volume);
      setShowSubtitles(next.showSubtitles);
      if (next.narrationLanguageMode === 'follow-app') {
        setVoiceLang(appLanguage);
      } else {
        setVoiceLang(next.narrationLanguageMode);
      }
    };
    window.addEventListener('medlens:voice-settings-updated', onSettingsUpdated);
    return () => {
      unsubVoices();
      window.removeEventListener('medlens:voice-settings-updated', onSettingsUpdated);
    };
  }, [appLanguage]);

  // Keep voice language synced when app language changes (when Follow App Language is active)
  useEffect(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    controllerRef.current = null;
    stopVoiceNarration();
    if (voiceSettings.narrationLanguageMode === 'follow-app') {
      setVoiceLang(appLanguage);
    }
    setPlayback((prev) => ({
      ...prev,
      status: 'idle',
      currentSentenceIndex: 0,
      errorMessage: undefined,
    }));
  }, [appLanguage, voiceSettings.narrationLanguageMode]);

  const script = useMemo(
    () =>
      buildOrganNarrationScript({
        organName,
        systemId,
        report: activeReport,
        linkedParameter,
        relatedParameters,
        language: voiceLang,
      }),
    [organName, systemId, activeReport, linkedParameter, relatedParameters, voiceLang]
  );

  const browserAvailability = useMemo(
    () => detectVoiceForLanguage(voiceLang, voiceSettings.preferredVoiceName),
    [voiceLang, voiceSettings.preferredVoiceName, voiceListRevision]
  );

  const canUseCloud =
    capabilities.externalTtsAvailable &&
    (voiceSettings.providerPreference === 'cloud' ||
      (voiceSettings.providerPreference === 'auto' && !browserAvailability.supported));

  const effectiveVoiceSupported = browserAvailability.supported || canUseCloud;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      stopVoiceNarration();
    };
  }, []);

  // Reset playback state when organ/parameter/language changes
  useEffect(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    controllerRef.current = null;
    stopVoiceNarration();
    setPlayback({
      status: 'idle',
      currentSentenceIndex: 0,
      totalSentences: script.sentences.length,
      currentSentence: script.sentences[0] || '',
      voiceName: browserAvailability.voice?.name || (canUseCloud ? `${VOICE_LANGUAGE_MAP[voiceLang].nativeLabel} Cloud Voice` : null),
    });
  }, [organName, linkedParameter?.id, voiceLang, script.sentences.length]);

  // Sync external tour pause/resume
  useEffect(() => {
    if (!controllerRef.current) return;
    if (tourPaused && playback.status === 'playing') {
      controllerRef.current.pause();
    } else if (!tourPaused && playback.status === 'paused') {
      void controllerRef.current.resume().catch(() => {
        handleStart();
      });
    }
  }, [tourPaused]);

  const handleStart = () => {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;

    const runSessionId = tourSessionId;
    const runPlaybackId = tourPlaybackId || `local-${Date.now()}`;
    activeRunIdsRef.current = { sessionId: runSessionId, playbackId: runPlaybackId };

    let notifiedReady = false;

    void speakAndWaitForCompletion(script.fullText, voiceLang, {
      sentences: script.sentences,
      rate: speed,
      volume,
      providerPreference: voiceSettings.providerPreference,
      preferredVoiceName: voiceSettings.preferredVoiceName,
      playbackId: runPlaybackId,
      abortSignal: ac.signal,
      consentGiven: true,
      onControllerReady: (ctrl) => {
        controllerRef.current = ctrl;
      },
      onProgress: (state) => {
        if (ac.signal.aborted) return;
        setPlayback(state);
        if (!notifiedReady && state.status === 'playing') {
          notifiedReady = true;
          onNarrationReady?.(runSessionId, runPlaybackId);
        }
      },
    }).then((result) => {
      if (ac.signal.aborted || result.cancelled) return;
      controllerRef.current = null;
      if (result.completed) {
        onNarrationComplete?.(runSessionId, runPlaybackId);
      } else {
        onNarrationError?.(
          runSessionId,
          runPlaybackId,
          result.reason || 'Voice playback could not be completed.'
        );
      }
    });
  };

  // Triggered explicitly by Guided Tour step transitions
  useEffect(() => {
    if (externalPlayNonce > 0 && externalPlayNonce !== lastExternalNonceRef.current) {
      lastExternalNonceRef.current = externalPlayNonce;
      handleStart();
    }
  }, [externalPlayNonce]);

  const handlePauseResume = () => {
    if (playback.status === 'playing') {
      controllerRef.current?.pause();
    } else if (playback.status === 'paused') {
      if (controllerRef.current) {
        void controllerRef.current.resume().catch(() => {
          handleStart();
        });
      } else {
        handleStart();
      }
    } else {
      handleStart();
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    controllerRef.current = null;
    stopVoiceNarration();
    setPlayback({
      status: 'idle',
      currentSentenceIndex: 0,
      totalSentences: script.sentences.length,
      currentSentence: script.sentences[0] || '',
      voiceName: browserAvailability.voice?.name || null,
    });
  };

  const handleLanguageChange = (nextLang: SupportedLanguage) => {
    handleStop();
    setVoiceLang(nextLang);
  };

  const statusLabel = useMemo(() => {
    if (!effectiveVoiceSupported && (playback.status === 'idle' || playback.status === 'unavailable')) {
      return 'Voice unavailable';
    }
    switch (playback.status) {
      case 'loading':
        return 'Generating audio';
      case 'ready':
        return 'Ready to play';
      case 'playing':
        return 'Playing';
      case 'paused':
        return 'Paused';
      case 'completed':
        return 'Completed';
      case 'unavailable':
        return 'Voice unavailable';
      case 'error':
        return 'Playback failed';
      default:
        return effectiveVoiceSupported ? 'Ready to play' : 'Voice unavailable';
    }
  }, [playback.status, effectiveVoiceSupported]);

  return (
    <div className="rounded-xl border border-cyan-500/25 bg-slate-50/90 dark:bg-[#070C18]/90 p-3 space-y-2.5 text-xs">
      {/* Header + Language & Subtitles */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
          {playback.status === 'loading' ? (
            <Loader2 className="w-3.5 h-3.5 text-cyan-500 animate-spin shrink-0" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
          )}
          <span><UiText value={"Voice Explanation"} /></span>
          <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
            · <UiText value={statusLabel} />
          </span>
          {playback.status === 'playing' && (
            <span className="inline-flex items-end gap-0.5 h-3 ml-1" aria-label={ui("Playing")}>
              <span className="w-0.5 bg-cyan-400 animate-pulse h-2" />
              <span className="w-0.5 bg-cyan-400 animate-pulse h-3" />
              <span className="w-0.5 bg-cyan-400 animate-pulse h-1.5" />
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] px-1.5 py-0.5">
            <Globe className="w-3 h-3 text-cyan-500" />
            <select
              aria-label={ui("Voice language")}
              value={voiceLang}
              onChange={(e) => handleLanguageChange(e.target.value as SupportedLanguage)}
              className="bg-transparent text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              {(Object.keys(VOICE_LANGUAGE_MAP) as SupportedLanguage[]).map((code) => (
                <option key={code} value={code} className="bg-slate-900 text-slate-100">
                  {VOICE_LANGUAGE_MAP[code].nativeLabel} ({VOICE_LANGUAGE_MAP[code].bcp47})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowSubtitles((s) => !s)}
            title={ui("Toggle Subtitles")}
            aria-label={ui("Toggle Subtitles")}
            className={`p-1 rounded-md border transition-colors cursor-pointer ${
              showSubtitles
                ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-400'
            }`}
          >
            <Subtitles className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Primary Controls */}
      <div className="flex flex-wrap items-center gap-1.5">
        {playback.status === 'idle' ||
        playback.status === 'completed' ||
        playback.status === 'unavailable' ||
        playback.status === 'error' ? (
          <button
            type="button"
            onClick={handleStart}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 px-3 py-1.5 text-[11px] font-semibold text-slate-950 cursor-pointer transition-colors"
          >
            <Play className="w-3 h-3" />
            <span><UiText value={"Listen to Explanation"} /></span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handlePauseResume}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 px-3 py-1.5 text-[11px] font-semibold text-slate-950 cursor-pointer transition-colors"
          >
            {playback.status === 'playing' ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span><UiText value={playback.status === 'playing' ? 'Pause' : 'Resume'} /></span>
          </button>
        )}

        {(playback.status === 'playing' || playback.status === 'paused' || playback.status === 'loading') && (
          <button
            type="button"
            onClick={handleStop}
            title={ui("Stop")}
            aria-label={ui("Stop")}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-rose-500/50 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <Square className="w-3 h-3" />
          </button>
        )}

        <button
          type="button"
          onClick={handleStart}
          title={ui("Replay")}
          aria-label={ui("Replay")}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-cyan-500/50 text-slate-600 dark:text-slate-300 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
        </button>

        {(hasPrev || hasNext) && (
          <div className="flex items-center gap-1 ml-auto">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={onPrevExplanation}
              title={ui("Previous Explanation")}
              aria-label={ui("Previous Explanation")}
              className="p-1 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-35 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!hasNext}
              onClick={onNextExplanation}
              title={ui("Next Explanation")}
              aria-label={ui("Next Explanation")}
              className="p-1 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-35 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Speed & Volume Row */}
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1">
            <span><UiText value={"Speed:"} /></span>
            {SPEED_OPTIONS.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeed(sp)}
                className={`px-1.5 py-0.5 rounded border cursor-pointer font-mono ${
                  speed === sp
                    ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 font-semibold'
                    : 'border-slate-200 dark:border-slate-800 hover:border-cyan-500/30'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setVolume((v) => (v > 0 ? 0 : 1))}
              aria-label={ui("Mute or unmute")}
              className="cursor-pointer hover:text-cyan-400"
            >
              {volume === 0 ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="w-16 accent-cyan-500 cursor-pointer"
              aria-label={ui("Voice volume")}
            />
          </div>
        </div>
      )}

      {/* Honest voice availability / error recovery notice */}
      {(!effectiveVoiceSupported || playback.status === 'error' || playback.status === 'unavailable') && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[10px] text-amber-800 dark:text-amber-300 space-y-1.5">
          <div className="flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              <UiText
                value={
                  playback.errorMessage ||
                  browserAvailability.reason ||
                  'Voice playback is unavailable for this language on your device. Written explanation remains available.'
                }
              />
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleStart}
              className="px-2 py-1 rounded border border-amber-500/40 bg-white/80 dark:bg-slate-900 font-semibold cursor-pointer"
            >
              <UiText value={"Retry Voice"} />
            </button>
            {onContinueWithoutVoice && (
              <button
                type="button"
                onClick={onContinueWithoutVoice}
                className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 font-semibold cursor-pointer"
              >
                <UiText value={"Continue Without Voice"} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Synchronized Subtitles / Written Explanation */}
      {showSubtitles && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
            <span>
              <UiText value={playback.status === 'playing' || playback.status === 'paused' ? 'Live Narration' : 'Explanation Transcript'} />
            </span>
            {playback.providerUsed === 'cloud' && typeof playback.durationSec === 'number' ? (
              <span>
                {formatAudioSeconds(playback.currentTimeSec)} / {formatAudioSeconds(playback.durationSec)}
              </span>
            ) : (
              script.sentences.length > 0 && (
                <span>
                  {Math.min(playback.currentSentenceIndex + 1, script.sentences.length)} / {script.sentences.length}
                </span>
              )
            )}
          </div>
          <p className="text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
            {playback.status === 'playing' || playback.status === 'paused'
              ? playback.currentSentence
              : script.fullText}
          </p>
        </div>
      )}
    </div>
  );
};
