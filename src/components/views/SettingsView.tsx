import { UiText, ui } from '../../i18n/UiText';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  Database,
  Download,
  Eye,
  FileText,
  Globe,
  HardDrive,
  KeyRound,
  Languages,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Moon,
  Palette,
  Play,
  RefreshCw,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Square,
  Sun,
  Trash2,
  Upload,
  User,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  Z_ANATOMY_ATTRIBUTIONS,
  Z_ANATOMY_REFERENCE_CREDITS,
} from '../../data/zAnatomyAttribution';
import type { AnatomyModelAsset, MedicalReport, NavRoute, WorkspaceSettings } from '../../types/medical';
import type { UserPreferencesDoc } from '../../types/firestore';
import { useLanguage } from '../../context/LanguageContext';
import { useFirebaseAuth } from '../../context/FirebaseContext';
import { SUPPORTED_LANGUAGES } from '../navigation/LanguageSelector';
import type { SupportedLanguage } from '../../i18n/translations';
import {
  fetchVoiceCapabilities,
  getAvailableVoicesForLanguage,
  loadVoiceSettings,
  saveVoiceSettings,
  speakAndWaitForCompletion,
  stopVoiceNarration,
  subscribeToVoiceListChanges,
  VOICE_LANGUAGE_MAP,
  type VoiceCapabilities,
  type VoiceProviderPreference,
  type VoiceSettings,
} from '../../services/voiceNarrationService';

export type SettingsTab = 'appearance' | 'anatomy' | 'account' | 'languages' | 'voice' | 'privacy';

interface SettingsViewProps {
  settings: WorkspaceSettings;
  modelAsset: AnatomyModelAsset | null;
  isDark: boolean;
  themeMode?: 'dark' | 'light' | 'system';
  onSelectTheme?: (theme: 'dark' | 'light' | 'system') => void;
  reducedMotion?: boolean;
  onToggleReducedMotion?: (enabled: boolean) => void;
  textSize?: 'small' | 'normal' | 'large';
  onSelectTextSize?: (size: 'small' | 'normal' | 'large') => void;
  sidebarCollapsed?: boolean;
  onToggleSidebarCollapsed?: (collapsed: boolean) => void;
  onToggleTheme: () => void;
  onSaveSettings: (next: Partial<WorkspaceSettings>) => Promise<void>;
  onUploadModelFile: (file: File) => Promise<void>;
  onClearVault: () => Promise<void>;
  reportCount: number;
  allReports?: MedicalReport[];
  userPreferences?: UserPreferencesDoc | null;
  onSavePreferences?: (prefs: Partial<Omit<UserPreferencesDoc, 'userId' | 'updatedAt'>>) => Promise<void>;
  isAuthenticated?: boolean;
  onNavigate?: (route: NavRoute) => void;
}

const ANATOMICAL_MODES = [
  { id: 'internal', label: 'Internal Organs Mode', desc: 'Heart, lungs, liver, kidneys, and digestive viscera.' },
  { id: 'transparent-skin', label: 'Transparent Skin Mode', desc: 'Semi-transparent skin boundary with visible internal structures.' },
  { id: 'external-body', label: 'External Body Mode', desc: 'Solid anatomical skin surface.' },
  { id: 'skeletal', label: 'Skeletal System', desc: 'Full axial and appendicular skeletal framework.' },
  { id: 'muscular', label: 'Muscular System', desc: 'Superficial and deep muscular structures.' },
  { id: 'circulatory', label: 'Circulatory System', desc: 'Cardiac chambers and major vascular arborization.' },
  { id: 'nervous', label: 'Nervous System', desc: 'Brain, spinal cord, and peripheral neural networks.' },
  { id: 'digestive', label: 'Digestive System', desc: 'Stomach, intestines, pancreas, and hepatobiliary network.' },
  { id: 'respiratory', label: 'Respiratory System', desc: 'Trachea, bronchi, and pulmonary lobes.' },
];

const CAMERA_ORIENTATIONS = [
  { id: 'anterior', label: 'Anterior (Frontal)' },
  { id: 'posterior', label: 'Posterior (Dorsal)' },
  { id: 'lateral', label: 'Lateral (Profile)' },
  { id: 'superior', label: 'Superior (Top-down)' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  modelAsset,
  isDark,
  themeMode = 'dark',
  onSelectTheme,
  reducedMotion = false,
  onToggleReducedMotion,
  textSize = 'normal',
  onSelectTextSize,
  sidebarCollapsed = false,
  onToggleSidebarCollapsed,
  onToggleTheme,
  onSaveSettings,
  onUploadModelFile,
  onClearVault,
  reportCount,
  allReports = [],
  userPreferences,
  onSavePreferences,
  isAuthenticated = false,
  onNavigate,
}) => {
  const { language: activeLanguage, setLanguage: changeLanguage, t } = useLanguage();
  const {
    user,
    updateDisplayName,
    changePassword,
    deleteAccount,
    sendVerificationEmail,
    signOutUser,
  } = useFirebaseAuth();

  const [activeTab, setActiveTab] = useState<SettingsTab>('appearance');

  // Form State: Profile & Clinician Metadata
  const [clinicianName, setClinicianName] = useState(user?.displayName || settings.clinicianName);
  const [clinicianRole, setClinicianRole] = useState(settings.clinicianRole);
  const [institution, setInstitution] = useState(settings.institution);
  const [unitPreference, setUnitPreference] = useState<'conventional' | 'si'>(settings.unitPreference);

  // Appearance State
  const [localTheme, setLocalTheme] = useState<'dark' | 'light' | 'system'>(
    userPreferences?.appearancePreferences?.theme || themeMode || 'dark'
  );
  const [localReducedMotion, setLocalReducedMotion] = useState<boolean>(
    userPreferences?.appearancePreferences?.reducedMotion ?? reducedMotion
  );
  const [localTextSize, setLocalTextSize] = useState<'small' | 'normal' | 'large'>(
    userPreferences?.appearancePreferences?.textSize || textSize || 'normal'
  );
  const [localSidebarCollapsed, setLocalSidebarCollapsed] = useState<boolean>(
    userPreferences?.appearancePreferences?.sidebarCollapsed ?? sidebarCollapsed
  );

  // 3D Visualization State
  const [modelQuality, setModelQuality] = useState<'high' | 'medium' | 'low'>(
    userPreferences?.anatomicalPreferences?.modelQuality || 'high'
  );
  const [defaultMode, setDefaultMode] = useState<string>(
    userPreferences?.anatomicalPreferences?.defaultMode || 'internal'
  );
  const [cameraOrientation, setCameraOrientation] = useState<'anterior' | 'posterior' | 'lateral' | 'superior'>(
    userPreferences?.anatomicalPreferences?.cameraOrientation || 'anterior'
  );
  const [autoRotate, setAutoRotate] = useState<boolean>(
    userPreferences?.anatomicalPreferences?.autoRotate ?? false
  );
  const [autoRotateSpeed, setAutoRotateSpeed] = useState<number>(
    userPreferences?.anatomicalPreferences?.autoRotateSpeed ?? 1.0
  );
  const [showLabels, setShowLabels] = useState<boolean>(
    userPreferences?.anatomicalPreferences?.showLabels ?? true
  );
  const [shadowQuality, setShadowQuality] = useState<'high' | 'medium' | 'off'>(
    userPreferences?.anatomicalPreferences?.shadowQuality || 'high'
  );
  const [transparentSkin, setTransparentSkin] = useState<boolean>(
    userPreferences?.anatomicalPreferences?.transparentSkin ?? true
  );
  const [skinOpacity, setSkinOpacity] = useState<number>(
    userPreferences?.anatomicalPreferences?.skinOpacity ?? 0.25
  );
  const [animationSpeed, setAnimationSpeed] = useState<number>(
    userPreferences?.anatomicalPreferences?.animationSpeed ?? 1.0
  );

  // Languages State
  const [interfaceLang, setInterfaceLang] = useState<string>(
    userPreferences?.languagePreferences?.interfaceLanguage || userPreferences?.language || activeLanguage || 'en'
  );
  const [explanationLang, setExplanationLang] = useState<string>(
    userPreferences?.languagePreferences?.explanationLanguage || userPreferences?.language || activeLanguage || 'en'
  );
  const [assistantLang, setAssistantLang] = useState<string>(
    userPreferences?.languagePreferences?.assistantLanguage || userPreferences?.language || activeLanguage || 'en'
  );

  // Privacy State
  const [retainOriginalFiles, setRetainOriginalFiles] = useState<boolean>(
    userPreferences?.privacyPreferences?.retainOriginalFiles ?? false
  );
  const [allowAiAnalysis, setAllowAiAnalysis] = useState<boolean>(
    userPreferences?.privacyPreferences?.allowAiAnalysis ?? true
  );
  const [saveChatHistory, setSaveChatHistory] = useState<boolean>(
    userPreferences?.privacyPreferences?.saveChatHistory ?? true
  );

  // Password Update State
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [updatingPassword, setUpdatingPassword] = useState(false);

  // Verification Email State
  const [verificationStatus, setVerificationStatus] = useState<string | null>(null);
  const [sendingVerification, setSendingVerification] = useState(false);

  // Action status states
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmClearModal, setConfirmClearModal] = useState(false);
  const [deleteAccountModal, setDeleteAccountModal] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [uploadingModel, setUploadingModel] = useState(false);
  const modelInputRef = useRef<HTMLInputElement | null>(null);

  // Voice & Narration Preferences
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(() => loadVoiceSettings());
  const [voiceCaps, setVoiceCaps] = useState<VoiceCapabilities>({
    externalTtsAvailable: false,
    provider: 'google-cloud-tts',
    supportedLanguages: [],
  });
  const [voiceRev, setVoiceRev] = useState(0);
  const [previewPlayingLang, setPreviewPlayingLang] = useState<SupportedLanguage | null>(null);
  const [previewStatusText, setPreviewStatusText] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeToVoiceListChanges(() => setVoiceRev((v) => v + 1));
    void fetchVoiceCapabilities().then(setVoiceCaps);
    return () => {
      unsub();
      stopVoiceNarration();
    };
  }, []);

  const effectiveVoiceLang: SupportedLanguage =
    voiceSettings.narrationLanguageMode === 'follow-app'
      ? (interfaceLang as SupportedLanguage)
      : voiceSettings.narrationLanguageMode;

  const browserVoicesForLang = useMemo(
    () => getAvailableVoicesForLanguage(effectiveVoiceLang),
    [effectiveVoiceLang, voiceRev]
  );

  const updateVoicePref = (patch: Partial<VoiceSettings>) => {
    const next = saveVoiceSettings(patch);
    setVoiceSettings(next);
    if (onSavePreferences) {
      void onSavePreferences({ voicePreferences: next }).catch(() => {});
    }
  };

  const handleInstantLanguageSelect = async (langCode: SupportedLanguage) => {
    setInterfaceLang(langCode);
    setExplanationLang(langCode);
    setAssistantLang(langCode);
    await changeLanguage(langCode);
    if (onSavePreferences) {
      void onSavePreferences({
        language: langCode,
        languagePreferences: {
          interfaceLanguage: langCode,
          explanationLanguage: langCode,
          assistantLanguage: langCode,
        },
      }).catch(() => {});
    }
    const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === langCode);
    setStatusMessage(`Language updated to ${langMeta?.nativeName || langCode}.`);
  };

  // Synchronize state when userPreferences change
  useEffect(() => {
    if (userPreferences) {
      if (userPreferences.appearancePreferences) {
        if (userPreferences.appearancePreferences.theme) setLocalTheme(userPreferences.appearancePreferences.theme);
        if (userPreferences.appearancePreferences.reducedMotion !== undefined)
          setLocalReducedMotion(userPreferences.appearancePreferences.reducedMotion);
        if (userPreferences.appearancePreferences.textSize)
          setLocalTextSize(userPreferences.appearancePreferences.textSize);
        if (userPreferences.appearancePreferences.sidebarCollapsed !== undefined)
          setLocalSidebarCollapsed(userPreferences.appearancePreferences.sidebarCollapsed);
      }
      if (userPreferences.anatomicalPreferences) {
        if (userPreferences.anatomicalPreferences.defaultMode)
          setDefaultMode(userPreferences.anatomicalPreferences.defaultMode);
        if (userPreferences.anatomicalPreferences.modelQuality)
          setModelQuality(userPreferences.anatomicalPreferences.modelQuality);
        if (userPreferences.anatomicalPreferences.cameraOrientation)
          setCameraOrientation(userPreferences.anatomicalPreferences.cameraOrientation);
        if (userPreferences.anatomicalPreferences.autoRotate !== undefined)
          setAutoRotate(userPreferences.anatomicalPreferences.autoRotate);
        if (userPreferences.anatomicalPreferences.autoRotateSpeed)
          setAutoRotateSpeed(userPreferences.anatomicalPreferences.autoRotateSpeed);
        if (userPreferences.anatomicalPreferences.showLabels !== undefined)
          setShowLabels(userPreferences.anatomicalPreferences.showLabels);
        if (userPreferences.anatomicalPreferences.shadowQuality)
          setShadowQuality(userPreferences.anatomicalPreferences.shadowQuality);
        if (userPreferences.anatomicalPreferences.transparentSkin !== undefined)
          setTransparentSkin(userPreferences.anatomicalPreferences.transparentSkin);
        if (userPreferences.anatomicalPreferences.skinOpacity !== undefined)
          setSkinOpacity(userPreferences.anatomicalPreferences.skinOpacity);
        if (userPreferences.anatomicalPreferences.animationSpeed)
          setAnimationSpeed(userPreferences.anatomicalPreferences.animationSpeed);
      }
      if (userPreferences.languagePreferences) {
        if (userPreferences.languagePreferences.interfaceLanguage)
          setInterfaceLang(userPreferences.languagePreferences.interfaceLanguage);
        if (userPreferences.languagePreferences.explanationLanguage)
          setExplanationLang(userPreferences.languagePreferences.explanationLanguage);
        if (userPreferences.languagePreferences.assistantLanguage)
          setAssistantLang(userPreferences.languagePreferences.assistantLanguage);
      }
      if (userPreferences.privacyPreferences) {
        if (userPreferences.privacyPreferences.retainOriginalFiles !== undefined)
          setRetainOriginalFiles(userPreferences.privacyPreferences.retainOriginalFiles);
        if (userPreferences.privacyPreferences.allowAiAnalysis !== undefined)
          setAllowAiAnalysis(userPreferences.privacyPreferences.allowAiAnalysis);
        if (userPreferences.privacyPreferences.saveChatHistory !== undefined)
          setSaveChatHistory(userPreferences.privacyPreferences.saveChatHistory);
      }
    }
  }, [userPreferences]);

  // Handle Theme Selection with Zero Model Distortion
  const handleThemeChange = (newTheme: 'dark' | 'light' | 'system') => {
    setLocalTheme(newTheme);
    if (onSelectTheme) {
      onSelectTheme(newTheme);
    }
  };

  // Handle Reduced Motion Change
  const handleReducedMotionChange = (enabled: boolean) => {
    setLocalReducedMotion(enabled);
    if (onToggleReducedMotion) {
      onToggleReducedMotion(enabled);
    }
  };

  // Handle Text Size Change
  const handleTextSizeChange = (size: 'small' | 'normal' | 'large') => {
    setLocalTextSize(size);
    if (onSelectTextSize) {
      onSelectTextSize(size);
    }
  };

  // Handle Sidebar Preference Change
  const handleSidebarPrefChange = (collapsed: boolean) => {
    setLocalSidebarCollapsed(collapsed);
    if (onToggleSidebarCollapsed) {
      onToggleSidebarCollapsed(collapsed);
    }
  };

  // Save All Settings & Synchronize to Database
  const handleSaveAll = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      // 1. Update Workspace Settings
      await onSaveSettings({
        clinicianName: clinicianName.trim(),
        clinicianRole: clinicianRole.trim(),
        institution: institution.trim(),
        unitPreference,
      });

      // 2. Update Firebase Auth displayName if signed in
      if (user && clinicianName.trim() && clinicianName.trim() !== user.displayName) {
        try {
          await updateDisplayName(clinicianName.trim());
        } catch (profileErr) {
          console.warn('Profile display name update warning:', profileErr);
        }
      }

      // 3. Update interface language if changed
      if (interfaceLang !== activeLanguage) {
        await changeLanguage(interfaceLang as any);
      }

      // 4. Update Firestore userPreferences and localStorage
      if (onSavePreferences) {
        await onSavePreferences({
          theme: localTheme,
          language: interfaceLang,
          appearancePreferences: {
            theme: localTheme,
            reducedMotion: localReducedMotion,
            textSize: localTextSize,
            sidebarCollapsed: localSidebarCollapsed,
          },
          anatomicalPreferences: {
            defaultMode,
            transparentSkin,
            skinOpacity,
            showLabels,
            explodedDistance: userPreferences?.anatomicalPreferences?.explodedDistance || 0,
            modelQuality,
            cameraOrientation,
            autoRotate,
            autoRotateSpeed,
            shadowQuality,
            animationSpeed,
          },
          languagePreferences: {
            interfaceLanguage: interfaceLang,
            explanationLanguage: explanationLang,
            assistantLanguage: assistantLang,
          },
          privacyPreferences: {
            retainOriginalFiles,
            allowAiAnalysis,
            saveChatHistory,
            enableLocalVaultOnly: userPreferences?.privacyPreferences?.enableLocalVaultOnly || false,
          },
        });
      }

      setStatusMessage('All settings, themes, and personalized preferences successfully synchronized.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  // Password Update
  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordStatus(null);
    setPasswordError(null);

    if (newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match. Please verify.');
      return;
    }

    setUpdatingPassword(true);
    try {
      await changePassword(newPassword);
      setPasswordStatus('Account password updated successfully.');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Failed to change password. You may need to sign in again first.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  // Resend Verification Email
  const handleResendVerification = async () => {
    setSendingVerification(true);
    setVerificationStatus(null);
    try {
      await sendVerificationEmail();
      setVerificationStatus('Verification link dispatched to your email.');
    } catch (err) {
      setVerificationStatus('Failed to transmit verification link. Please wait a moment.');
    } finally {
      setSendingVerification(false);
    }
  };

  // Export Complete Personal Data Archive (JSON)
  const handleExportPersonalData = () => {
    const archiveData = {
      userProfile: {
        userId: user?.uid || 'guest-session',
        email: user?.email || 'guest@medlens.local',
        displayName: user?.displayName || clinicianName,
        clinicalRole: clinicianRole,
        institution: institution,
      },
      workspaceSettings: {
        ...settings,
        unitPreference,
      },
      preferences: {
        theme: localTheme,
        reducedMotion: localReducedMotion,
        textSize: localTextSize,
        sidebarCollapsed: localSidebarCollapsed,
        anatomical: {
          modelQuality,
          defaultMode,
          cameraOrientation,
          autoRotate,
          autoRotateSpeed,
          showLabels,
          shadowQuality,
          transparentSkin,
          skinOpacity,
          animationSpeed,
        },
        languages: {
          interface: interfaceLang,
          explanation: explanationLang,
          assistant: assistantLang,
        },
        privacy: {
          retainOriginalFiles,
          allowAiAnalysis,
          saveChatHistory,
        },
      },
      reportsCount: allReports.length,
      medicalReports: allReports,
      exportedAt: new Date().toISOString(),
      medlensVersion: '2.0.0-clinical',
    };

    const blob = new Blob([JSON.stringify(archiveData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medlens_personal_archive_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Permanent Account Deletion
  const handleDeleteAccountConfirm = async () => {
    if (deleteConfirmationText.trim().toUpperCase() !== 'DELETE') {
      return;
    }
    setIsDeletingAccount(true);
    try {
      if (user) {
        // Purge user's medical reports
        await onClearVault();
        // Delete Firebase user account
        await deleteAccount();
      }
      setDeleteAccountModal(false);
      if (onNavigate) onNavigate('landing');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete account. Please re-authenticate and try again.');
      setIsDeletingAccount(false);
    }
  };

  // Model Asset Upload
  const handleModelUpload = async (file: File) => {
    setUploadingModel(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await onUploadModelFile(file);
      setStatusMessage(`3D Anatomical Asset Loaded: ${file.name}`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to upload 3D model.');
    } finally {
      setUploadingModel(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sliders className="w-5 h-5 text-cyan-500" />
                <UiText value={"Settings & Personalization"} /></h1>
              {isAuthenticated && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/25">
                  <Database className="w-3 h-3" />
                  <UiText value={"Cloud Synced"} /></span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-xl">
              <UiText value={"Configure appearance, 3D anatomical visualization, personal account sovereignty, multilingual preferences, and diagnostic privacy."} /></p>
          </div>

          <button
            type="button"
            onClick={() => handleSaveAll()}
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors cursor-pointer shadow-sm disabled:opacity-50 shrink-0"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span><UiText value={saving ? 'Saving...' : 'Save Preferences'} /></span>
          </button>
        </div>

        {/* Status Alerts */}
        {statusMessage && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            <span><UiText value={statusMessage} /></span>
          </div>
        )}

        {errorMessage && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-800 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span><UiText value={errorMessage} /></span>
          </div>
        )}

        {/* Tab Navigation */}
        <div
          role="tablist"
          aria-label={ui("Settings Categories")}
          className="mt-6 flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 dark:border-slate-800 pb-1 scrollbar-none"
        >
          {[
            { id: 'appearance', label: 'Appearance', icon: Palette },
            { id: 'languages', label: 'Language & Region', icon: Languages },
            { id: 'voice', label: 'Voice & Narration', icon: Volume2 },
            { id: 'anatomy', label: '3D Visualization', icon: Box },
            { id: 'account', label: 'Account & Profile', icon: User },
            { id: 'privacy', label: 'Privacy & Data', icon: Shield },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                id={`tab-${tab.id}`}
                aria-selected={active}
                aria-controls={`panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id as SettingsTab)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/35 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-cyan-500' : 'text-slate-400'}`} />
                <span><UiText value={tab.label} /></span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          TAB 1: APPEARANCE SETTINGS
      ───────────────────────────────────────────────────────────── */}
      {activeTab === 'appearance' && (
        <div
          id="panel-appearance"
          role="tabpanel"
          aria-labelledby="tab-appearance"
          className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 space-y-6 shadow-sm"
        >
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Palette className="w-4 h-4 text-cyan-500" />
              <UiText value={"Application Theme & Interface Appearance"} /></h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              <UiText value={"Select your visual workstation environment. Changing the theme updates interface colors and scene lighting while strictly preserving 3D camera orientation, organ focus, and natural anatomical tissue materials."} /></p>
          </div>

          {/* Theme Selector Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                id: 'dark',
                title: 'Dark Theme',
                subtitle: 'Deep Navy Clinical Dark',
                desc: 'Optimal for low-light diagnostic reviews and reduced eye fatigue.',
                icon: Moon,
                previewBg: 'bg-[#060B16] border-slate-800 text-slate-100',
              },
              {
                id: 'light',
                title: 'Light Theme',
                subtitle: 'Clinical Daylight',
                desc: 'Optimal for high ambient clinic environments and clean printing.',
                icon: Sun,
                previewBg: 'bg-[#F8FAFC] border-slate-200 text-slate-900',
              },
              {
                id: 'system',
                title: 'System Theme',
                subtitle: 'OS Synchronized',
                desc: 'Automatically matches your operating system light/dark settings.',
                icon: Activity,
                previewBg: 'bg-gradient-to-r from-[#060B16] to-[#F8FAFC] border-slate-400 text-slate-500',
              },
            ].map((th) => {
              const isSelected = localTheme === th.id;
              const Icon = th.icon;
              return (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => handleThemeChange(th.id as any)}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'border-cyan-500 bg-cyan-50/70 dark:bg-cyan-950/30 text-cyan-900 dark:text-cyan-200 ring-2 ring-cyan-500/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#070C18] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Icon className={`w-4 h-4 ${isSelected ? 'text-cyan-500' : 'text-slate-400'}`} />
                        <span className="font-semibold text-xs"><UiText value={th.title} /></span>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />}
                    </div>
                    <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      <UiText value={th.subtitle} />
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      <UiText value={th.desc} />
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span><UiText value={"Preview"} /></span>
                    <span className="capitalize"><UiText value={th.id === 'system' ? (isDark ? 'Dark (Active)' : 'Light (Active)') : th.id} /></span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Reduced Motion Option */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
            <div className="space-y-0.5">
              <label htmlFor="reduced-motion-toggle" className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 cursor-pointer">
                <Zap className="w-3.5 h-3.5 text-cyan-500" />
                <UiText value={"Reduced Motion Option"} /></label>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg">
                <UiText value={"Minimizes UI animations, layout transitions, and spring physics. Recommended for vestibular sensitivity and distraction-free review."} /></p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                id="reduced-motion-toggle"
                type="checkbox"
                checked={localReducedMotion}
                onChange={(e) => handleReducedMotionChange(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-cyan-500 dark:peer-focus:ring-cyan-400 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500" />
            </label>
          </div>

          {/* Text Size Adjustment */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-cyan-500" />
                <UiText value={"Text Size Adjustment"} /></label>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <UiText value={"Scales typographic scale across tables, analytical cards, and navigation."} /></p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 max-w-md">
              {[
                { id: 'small', label: 'Small (87.5%)', size: '14px' },
                { id: 'normal', label: 'Default (100%)', size: '16px' },
                { id: 'large', label: 'Large (112.5%)', size: '18px' },
              ].map((sz) => {
                const isSelected = localTextSize === sz.id;
                return (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => handleTextSizeChange(sz.id as any)}
                    className={`py-2 px-3 rounded-xl border text-xs font-medium transition-all cursor-pointer text-center ${
                      isSelected
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-semibold'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span><UiText value={sz.label} /></span>
                  </button>
                );
              })}
            </div>

            {/* Typography Live Preview */}
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] p-3 text-slate-700 dark:text-slate-300 text-xs">
              <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400 block mb-1">
                <UiText value={"Live Font Scale Preview:"} /></span>
              <span>
                <UiText value={"Serum Creatinine:"} /><strong><UiText value={"1.05 mg/dL"} /></strong> <UiText value={"· Optimal glomerular filtration rate verified."} /></span>
            </div>
          </div>

          {/* Collapsible Sidebar Preference */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
            <div className="space-y-0.5">
              <label htmlFor="sidebar-collapse-toggle" className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 cursor-pointer">
                <Sliders className="w-3.5 h-3.5 text-cyan-500" />
                <UiText value={"Collapsible Navigation Sidebar Preference"} /></label>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg">
                <UiText value={"Automatically start with a compact icon-only sidebar upon application launch to maximize 3D stage area."} /></p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                id="sidebar-collapse-toggle"
                type="checkbox"
                checked={localSidebarCollapsed}
                onChange={(e) => handleSidebarPrefChange(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-cyan-500 dark:peer-focus:ring-cyan-400 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500" />
            </label>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 2: 3D VISUALIZATION SETTINGS
      ───────────────────────────────────────────────────────────── */}
      {activeTab === 'anatomy' && (
        <div
          id="panel-anatomy"
          role="tabpanel"
          aria-labelledby="tab-anatomy"
          className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 space-y-6 shadow-sm"
        >
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Box className="w-4 h-4 text-cyan-500" />
              <UiText value={"3D Anatomical Engine & Viewport Configuration"} /></h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              <UiText value={"Customize real-time WebGL rendering quality, camera orientations, auto-rotation behavior, and anatomical transparency."} /></p>
          </div>

          {/* Model Rendering Quality */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-cyan-500" />
              <UiText value={"Model Rendering Quality"} /></label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'high', label: 'High Quality', desc: 'Full PBR textures, 2x DPR, anisotropic filtering, 1024px soft shadows.' },
                { id: 'medium', label: 'Balanced Quality', desc: 'Hardware anti-aliasing, 1.5x DPR, contact shadows.' },
                { id: 'low', label: 'Performance Mode', desc: '1x DPR, flat lighting, optimized for integrated graphics/battery.' },
              ].map((q) => {
                const isSelected = modelQuality === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setModelQuality(q.id as any)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-800 dark:text-cyan-200'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#070C18] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-xs"><UiText value={q.label} /></span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-cyan-500" />}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400"><UiText value={q.desc} /></p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Default Anatomical Mode & Camera Orientation */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
                <UiText value={"Default Anatomical Layer / Mode"} /></label>
              <select
                value={defaultMode}
                onChange={(e) => setDefaultMode(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                {ANATOMICAL_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    <UiText value={m.label} />
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">
                <UiText value={"Determines which layer starts activated in the 3D Anatomy stage."} /></p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
                <UiText value={"Default Camera Orientation"} /></label>
              <select
                value={cameraOrientation}
                onChange={(e) => setCameraOrientation(e.target.value as any)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                {CAMERA_ORIENTATIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    <UiText value={c.label} />
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">
                <UiText value={"Initial viewpoint orientation upon stage initialization and reset."} /></p>
            </div>
          </div>

          {/* Auto Rotation & Speed */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 items-center">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs font-semibold text-slate-900 dark:text-slate-100 block">
                  <UiText value={"Automatic Rotation"} /></label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <UiText value={"Continuous turntable rotation in 3D stage."} /></p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={autoRotate}
                  onChange={(e) => setAutoRotate(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-cyan-500 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500" />
              </label>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <UiText value={"Rotation Speed ("} /><UiText value={autoRotateSpeed.toFixed(1)} /><UiText value={"x)"} /></label>
              </div>
              <input
                type="range"
                min="0.5"
                max="3.0"
                step="0.1"
                disabled={!autoRotate}
                value={autoRotateSpeed}
                onChange={(e) => setAutoRotateSpeed(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500 disabled:opacity-40"
              />
            </div>
          </div>

          {/* Interactive Labels & Shadows */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs font-semibold text-slate-900 dark:text-slate-100 block">
                  <UiText value={"Interactive 3D Anatomical Labels"} /></label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <UiText value={"Display pin markers & names for major organs."} /></p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={showLabels}
                  onChange={(e) => setShowLabels(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-cyan-500 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500" />
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1">
                <UiText value={"Shadow Quality"} /></label>
              <select
                value={shadowQuality}
                onChange={(e) => setShadowQuality(e.target.value as any)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                <option value="high"><UiText value={"High (Soft contact shadows + 1024px directional)"} /></option>
                <option value="medium"><UiText value={"Medium (Standard contact shadows)"} /></option>
                <option value="off"><UiText value={"Off (Flat medical lighting)"} /></option>
              </select>
            </div>
          </div>

          {/* Skin Transparency & Opacity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 items-center">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs font-semibold text-slate-900 dark:text-slate-100 block">
                  <UiText value={"Transparent Skin Mode"} /></label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <UiText value={"Renders external dermis as transparent glass."} /></p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={transparentSkin}
                  onChange={(e) => setTransparentSkin(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-cyan-500 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500" />
              </label>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <UiText value={"Skin Opacity ("} /><UiText value={Math.round(skinOpacity * 100)} />%)
                </label>
              </div>
              <input
                type="range"
                min="0.05"
                max="1.0"
                step="0.05"
                disabled={!transparentSkin}
                value={skinOpacity}
                onChange={(e) => setSkinOpacity(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500 disabled:opacity-40"
              />
            </div>
          </div>

          {/* Animation Speed Multiplier */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <label className="text-xs font-semibold text-slate-900 dark:text-slate-100 block">
              <UiText value={"Camera Transition & Animation Speed"} /></label>
            <div className="flex gap-2 max-w-sm">
              {[0.5, 1.0, 1.5, 2.0].map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setAnimationSpeed(spd)}
                  className={`flex-1 py-1.5 px-3 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                    animationSpeed === spd
                      ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-semibold'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <UiText value={spd.toFixed(1)} /><UiText value={"x"} /></button>
              ))}
            </div>
          </div>

          {/* Custom 3D Model Asset Loader */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <label className="block text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1">
              <UiText value={"Custom 3D Model Asset"} /></label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={modelInputRef}
                type="file"
                accept=".glb,.gltf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleModelUpload(file);
                }}
              />
              <button
                type="button"
                onClick={() => modelInputRef.current?.click()}
                disabled={uploadingModel}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070C18] hover:border-cyan-500 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
              >
                {uploadingModel ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 text-cyan-500" />}
                <span><UiText value={uploadingModel ? 'Preparing your model…' : 'Import Anatomy Model'} /></span>
              </button>
              {modelAsset && (
                <span className="text-[11px] text-slate-500 font-mono">
                  <UiText value={"Active Asset:"} /><strong><UiText value={modelAsset.name} /></strong> (<UiText value={Math.round((modelAsset.sizeBytes ?? 0) / 1024)} /> <UiText value={"KB)"} /></span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 3: ACCOUNT & PROFILE SETTINGS
      ───────────────────────────────────────────────────────────── */}
      {activeTab === 'account' && (
        <div
          id="panel-account"
          role="tabpanel"
          aria-labelledby="tab-account"
          className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 space-y-6 shadow-sm"
        >
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <User className="w-4 h-4 text-cyan-500" />
              <UiText value={"Clinician Profile & Account Security"} /></h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              <UiText value={"Manage your diagnostic credentials, unit preferences, authentication password, and account lifecycle."} /></p>
          </div>

          {/* Profile Form */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1">
                <UiText value={"Display Name / Full Name"} /></label>
              <input
                type="text"
                value={clinicianName}
                onChange={(e) => setClinicianName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                placeholder={ui("Dr. Jane Doe")}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1">
                <UiText value={"Clinical Role"} /></label>
              <input
                type="text"
                value={clinicianRole}
                onChange={(e) => setClinicianRole(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                placeholder={ui("Diagnostic Reviewer")}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1">
                <UiText value={"Institution / Practice"} /></label>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                placeholder={ui("MedLens Clinical Diagnostics")}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1">
                <UiText value={"Preferred Measurement Unit System"} /></label>
              <select
                value={unitPreference}
                onChange={(e) => setUnitPreference(e.target.value as any)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                <option value="conventional"><UiText value={"Conventional Units (mg/dL, g/dL, U/L)"} /></option>
                <option value="si"><UiText value={"SI International Units (mmol/L, µkat/L)"} /></option>
              </select>
            </div>
          </div>

          {/* Email Verification Status */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 flex-wrap">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <UiText value={"Email Verification:"} /></span>
                {user?.emailVerified ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <UiText value={"Verified ("} /><UiText value={user.email} />)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <UiText value={"Verification Needed ("} /><UiText value={user?.email || 'Unregistered session'} />)
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                <UiText value={"Verified emails ensure full account recovery and authorized document access."} /></p>
            </div>

            {!user?.emailVerified && user && (
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={sendingVerification}
                className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer disabled:opacity-50"
              >
                <UiText value={sendingVerification ? 'Transmitting link...' : 'Resend Verification Email'} />
              </button>
            )}
          </div>
          {verificationStatus && (
            <p className="text-xs text-cyan-600 dark:text-cyan-400 font-mono"><UiText value={verificationStatus} /></p>
          )}

          {/* Change Password Form (where authenticated with email/password) */}
          {user && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-cyan-500" />
                  <UiText value={"Change Account Password"} /></h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <UiText value={"Update your authentication password for direct workstation sign-in."} /></p>
              </div>

              <form onSubmit={handlePasswordUpdate} className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                <div>
                  <input
                    type="password"
                    placeholder={ui("New password (min 6 chars)")}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <input
                    type="password"
                    placeholder={ui("Confirm new password")}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center justify-between">
                  <button
                    type="submit"
                    disabled={updatingPassword || !newPassword}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 hover:border-cyan-500 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-40"
                  >
                    <UiText value={updatingPassword ? 'Updating Password...' : 'Update Password'} />
                  </button>
                  {passwordStatus && <span className="text-xs text-emerald-500"><UiText value={passwordStatus} /></span>}
                  {passwordError && <span className="text-xs text-rose-500"><UiText value={passwordError} /></span>}
                </div>
              </form>
            </div>
          )}

          {/* Sign Out */}
          {user && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 block">
                  <UiText value={"Workstation Session"} /></span>
                <span className="text-xs text-slate-400">
                  <UiText value={"Signed in as"} /><strong className="font-mono"><UiText value={user.email} /></strong>
                </span>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await signOutUser();
                  if (onNavigate) onNavigate('landing');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-rose-500 px-3.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span><UiText value={"Sign Out"} /></span>
              </button>
            </div>
          )}

          {/* Danger Zone: Account Deletion */}
          <div className="pt-5 border-t border-rose-500/30 rounded-xl bg-rose-500/5 p-4 border border-rose-500/20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" />
                  <UiText value={"Danger Zone: Account Deletion"} /></h3>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  <UiText value={"Permanently delete your account, clinical records, and all personalized configurations. This action cannot be undone."} /></p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteAccountModal(true)}
                className="rounded-xl bg-rose-600 hover:bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer shrink-0"
              >
                <UiText value={"Delete Account"} /></button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 4: LANGUAGE SETTINGS
      ───────────────────────────────────────────────────────────── */}
      {activeTab === 'languages' && (
        <div
          id="panel-languages"
          role="tabpanel"
          aria-labelledby="tab-languages"
          className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 space-y-6 shadow-sm"
        >
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Languages className="w-4 h-4 text-cyan-500" />
              <UiText value={"Language Preferences & Medical Translation"} /></h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              <UiText value={"Configure preferred languages across the user interface, clinical summaries, and conversational AI assistant."} /></p>
          </div>

          {/* Preferred Interface Language Grid */}
          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-cyan-500" />
                <UiText value={"Preferred Interface Language"} /></label>
              <p className="text-xs text-slate-400">
                <UiText value={"Sets the language for navigation, settings, and buttons."} /></p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {SUPPORTED_LANGUAGES.map((lang) => {
                const isSelected = interfaceLang === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => void handleInstantLanguageSelect(lang.code as SupportedLanguage)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-900 dark:text-cyan-200 ring-2 ring-cyan-500/30'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#070C18] text-slate-700 dark:text-slate-300 hover:border-cyan-500/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-xs">{lang.nativeName}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-cyan-500" />}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400"><UiText value={lang.englishName} /></div>
                    </div>
                    <div className="mt-2 text-[10px] text-slate-400 font-mono"><UiText value={lang.region} /></div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Explanation Language & AI Assistant Language */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1">
                <UiText value={"Preferred Medical Explanation Language"} /></label>
              <select
                value={explanationLang}
                onChange={(e) => setExplanationLang(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    <UiText value={l.nativeName} /> (<UiText value={l.englishName} />)
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">
                <UiText value={"Used when generating patient-understandable explanations of lab results."} /></p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1">
                <UiText value={"Preferred AI Assistant Language"} /></label>
              <select
                value={assistantLang}
                onChange={(e) => setAssistantLang(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    <UiText value={l.nativeName} /> (<UiText value={l.englishName} />)
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">
                <UiText value={"The conversational assistant converses fluently in this language while preserving Latin clinical terms."} /></p>
            </div>
          </div>

          {/* Clinical Preservation Safety Box */}
          <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-cyan-500 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <strong className="block font-semibold text-slate-900 dark:text-slate-100">
                <UiText value={"Clinical Safety & Biomarker Preservation Mandate"} /></strong>
              <span>
                <UiText value={"To prevent dangerous diagnostic errors, medical parameter names (such as"} /><em><UiText value={"Hemoglobin A1c"} /></em>, <em><UiText value={"Serum Creatinine"} /></em>, <em><UiText value={"ALT"} /></em><UiText value={"), numerical values, and reference ranges are strictly preserved in Latin script across all Indian languages. Source files are never altered."} /></span>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 4B: VOICE & NARRATION SETTINGS
      ───────────────────────────────────────────────────────────── */}
      {activeTab === 'voice' && (
        <div
          id="panel-voice"
          role="tabpanel"
          aria-labelledby="tab-voice"
          className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 space-y-6 shadow-sm"
        >
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-cyan-500" />
              <UiText value={"Voice & Guided Tour Narration"} />
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              <UiText value={"Configure spoken explanation language, playback speed, voice provider, and guided 3D body tour progression."} />
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1">
                <UiText value={"Narration Language"} />
              </label>
              <select
                value={voiceSettings.narrationLanguageMode}
                onChange={(e) =>
                  updateVoicePref({
                    narrationLanguageMode: e.target.value as VoiceSettings['narrationLanguageMode'],
                  })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="follow-app">{ui('Follow App Language')}</option>
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName} ({VOICE_LANGUAGE_MAP[l.code as SupportedLanguage].bcp47})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1">
                <UiText value={"Voice Provider"} />
              </label>
              <select
                value={voiceSettings.providerPreference}
                onChange={(e) =>
                  updateVoicePref({
                    providerPreference: e.target.value as VoiceProviderPreference,
                  })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="auto">{ui('Automatic (Browser + Cloud Fallback)')}</option>
                <option value="browser">{ui('Browser Speech Synthesis')}</option>
                {voiceCaps.externalTtsAvailable && (
                  <option value="cloud">{ui('Enhanced Cloud Voice')}</option>
                )}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">
                <UiText
                  value={
                    browserVoicesForLang.length > 0
                      ? `Browser voice available (${browserVoicesForLang.length})`
                      : voiceCaps.externalTtsAvailable
                      ? 'Using server-side multilingual speech synthesis'
                      : 'No native browser voice installed for this language on this device'
                  }
                />
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
                <UiText value={"Playback Speed"} />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {[0.75, 1, 1.25, 1.5].map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => updateVoicePref({ speed: sp })}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-mono cursor-pointer ${
                      voiceSettings.speed === sp
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-semibold'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
                <UiText value={"Voice Preview"} />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    {
                      code: 'en' as SupportedLanguage,
                      label: 'English',
                      sample: 'Welcome to MedLens AI. Let us explore your health report.',
                    },
                    {
                      code: 'ta' as SupportedLanguage,
                      label: 'தமிழ்',
                      sample: 'மெட்லென்ஸ் ஏஐக்கு வரவேற்கிறோம். உங்கள் மருத்துவ அறிக்கையைப் புரிந்துகொள்வோம்.',
                    },
                    {
                      code: 'hi' as SupportedLanguage,
                      label: 'हिन्दी',
                      sample: 'मेडलेंस एआई में आपका स्वागत है। आइए आपकी चिकित्सा रिपोर्ट को समझें।',
                    },
                    {
                      code: 'te' as SupportedLanguage,
                      label: 'తెలుగు',
                      sample: 'మెడ్లెన్స్ ఏఐకి స్వాగతం. మీ వైద్య నివేదికను అర్థం చేసుకుందాం.',
                    },
                    {
                      code: 'ml' as SupportedLanguage,
                      label: 'മലയാളം',
                      sample: 'മെഡ്ലെൻസ് എഐയിലേക്ക് സ്വാഗതം. നിങ്ങളുടെ മെഡിക്കൽ റിപ്പോർട്ട് മനസ്സിലാക്കാം.',
                    },
                  ]
                ).map((item) => {
                  const isPlayingThis = previewPlayingLang === item.code;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => {
                        if (isPlayingThis) {
                          stopVoiceNarration();
                          setPreviewPlayingLang(null);
                          setPreviewStatusText(null);
                          return;
                        }
                        stopVoiceNarration();
                        setPreviewPlayingLang(item.code);
                        setPreviewStatusText(`${item.label}: Generating audio...`);
                        void speakAndWaitForCompletion(item.sample, item.code, {
                          rate: voiceSettings.speed,
                          volume: voiceSettings.volume,
                          providerPreference: voiceSettings.providerPreference,
                          preferredVoiceName: voiceSettings.preferredVoiceName,
                          onProgress: (st) => {
                            if (st.status === 'playing') {
                              setPreviewStatusText(`${item.label}: Playing (${st.providerUsed === 'cloud' ? 'Neural Audio' : 'Browser'})`);
                            } else if (st.status === 'completed') {
                              setPreviewStatusText(`${item.label}: Completed`);
                            } else if (st.status === 'error' || st.status === 'unavailable') {
                              setPreviewStatusText(`${item.label}: ${st.errorMessage || 'Unavailable'}`);
                            }
                          },
                        })
                          .then((res) => {
                            if (res.completed) {
                              setPreviewStatusText(`${item.label}: Completed`);
                            } else if (!res.cancelled) {
                              setPreviewStatusText(`${item.label}: ${res.reason || 'Playback failed'}`);
                            }
                          })
                          .finally(() => setPreviewPlayingLang((cur) => (cur === item.code ? null : cur)));
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                        isPlayingThis
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30'
                      }`}
                    >
                      {isPlayingThis ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
              {previewStatusText && (
                <p role="status" className="mt-1.5 text-[11px] font-mono text-cyan-600 dark:text-cyan-400">
                  {previewStatusText}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <UiText value={"Automatic Tour Progression After Narration"} />
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  <UiText value={"Advances to the next organ only after the current voice explanation finishes completely."} />
                </span>
              </div>
              <input
                type="checkbox"
                checked={voiceSettings.autoAdvance}
                onChange={(e) => updateVoicePref({ autoAdvance: e.target.checked })}
                className="h-4 w-4 accent-cyan-500"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <UiText value={"Show Synchronized Subtitles"} />
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  <UiText value={"Displays live sentence-by-sentence explanation text alongside audio playback."} />
                </span>
              </div>
              <input
                type="checkbox"
                checked={voiceSettings.showSubtitles}
                onChange={(e) => updateVoicePref({ showSubtitles: e.target.checked })}
                className="h-4 w-4 accent-cyan-500"
              />
            </label>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 5: PRIVACY & DATA SETTINGS
      ───────────────────────────────────────────────────────────── */}
      {activeTab === 'privacy' && (
        <div
          id="panel-privacy"
          role="tabpanel"
          aria-labelledby="tab-privacy"
          className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-6 space-y-6 shadow-sm"
        >
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Shield className="w-4 h-4 text-cyan-500" />
              <UiText value={"Privacy, Consent & Data Sovereignty"} /></h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              <UiText value={"Control medical document retention, AI processing permissions, personal data exports, and vault purging."} /></p>
          </div>

          {/* Original File Retention Toggle */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <label htmlFor="file-retention-toggle" className="text-xs font-semibold text-slate-900 dark:text-slate-100 block cursor-pointer">
                <UiText value={"Original Medical File Retention Preference"} /></label>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mt-0.5">
                <UiText value={"Retain original uploaded PDF or scanned document files in encrypted cloud storage after parameter extraction. When disabled, original source binaries are removed once verified data is saved."} /></p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                id="file-retention-toggle"
                type="checkbox"
                checked={retainOriginalFiles}
                onChange={(e) => setRetainOriginalFiles(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-cyan-500 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500" />
            </label>
          </div>

          {/* AI Processing Consent Toggle */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
            <div>
              <label htmlFor="ai-consent-toggle" className="text-xs font-semibold text-slate-900 dark:text-slate-100 block cursor-pointer">
                <UiText value={"AI Processing Consent"} /></label>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mt-0.5">
                <UiText value={"Authorizes MedLens AI clinical LLM models (Gemini) to extract laboratory biomarkers and generate patient-understandable summaries."} /></p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                id="ai-consent-toggle"
                type="checkbox"
                checked={allowAiAnalysis}
                onChange={(e) => setAllowAiAnalysis(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-cyan-500 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500" />
            </label>
          </div>

          {/* Chat History Preference Toggle */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
            <div>
              <label htmlFor="chat-history-toggle" className="text-xs font-semibold text-slate-900 dark:text-slate-100 block cursor-pointer">
                <UiText value={"AI Assistant Chat History Preference"} /></label>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mt-0.5">
                <UiText value={"Store prior assistant conversation sessions for longitudinal continuity across browser reloads."} /></p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                id="chat-history-toggle"
                type="checkbox"
                checked={saveChatHistory}
                onChange={(e) => setSaveChatHistory(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-cyan-500 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500" />
            </label>
          </div>

          {/* Export Personal Data */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                <UiText value={"Export Personal Data Archive (JSON)"} /></h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <UiText value={"Download a complete, machine-readable JSON archive of all your reports, parameters, and workstation settings."} /></p>
            </div>
            <button
              type="button"
              onClick={handleExportPersonalData}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer shadow-xs"
            >
              <Download className="w-3.5 h-3.5 text-cyan-500" />
              <span><UiText value={"Export Personal Data"} /></span>
            </button>
          </div>

          {/* Purge Stored Report Data */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                <UiText value={"Delete Stored Report Data"} /></h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <UiText value={"Sanitize and purge all"} /><UiText value={reportCount} /> <UiText value={"medical report records and extracted biomarkers from your account."} /></p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmClearModal(true)}
              disabled={reportCount === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 cursor-pointer disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span><UiText value={"Purge All Stored Reports ("} /><UiText value={reportCount} />)</span>
            </button>
          </div>

          {/* Transparency, Policy & Medical Safety Documentation Links */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5">
              <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                <UiText value={"Security & Medical Governance Documentation"} /></span>
              <p className="text-[11px] text-slate-400">
                <UiText value={"Review data processing invariants, non-diagnostic disclaimers, and 3D atlas licenses."} /></p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate?.('privacy')}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-cyan-500/50 bg-slate-50 dark:bg-[#070C18] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-400 cursor-pointer transition-colors"
              >
                <UiText value={"Privacy Policy"} /></button>
              <button
                type="button"
                onClick={() => onNavigate?.('terms')}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-cyan-500/50 bg-slate-50 dark:bg-[#070C18] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-400 cursor-pointer transition-colors"
              >
                <UiText value={"Terms & Disclaimers"} /></button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Purge Stored Reports */}
      {confirmClearModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-500">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 flex items-center justify-center">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  <UiText value={"Purge All Diagnostic Reports?"} /></h3>
                <p className="text-xs text-slate-400"><UiText value={"Permanent destruction of"} /><UiText value={reportCount} /> <UiText value={"record(s)"} /></p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <UiText value={"This action will permanently delete all verified laboratory records, parameters, trend history, and retained document files from your personal vault."} /></p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmClearModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
              >
                <UiText value={"Cancel"} /></button>
              <button
                type="button"
                onClick={async () => {
                  await onClearVault();
                  setConfirmClearModal(false);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer shadow-sm"
              >
                <UiText value={"Confirm Permanent Purge"} /></button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Delete Entire Account */}
      {deleteAccountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/50 bg-white dark:bg-[#0B1120] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-500">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 flex items-center justify-center">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  <UiText value={"Delete Account Permanently"} /></h3>
                <p className="text-xs text-rose-500 font-semibold"><UiText value={"Irreversible security action"} /></p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <UiText value={"To confirm complete account deletion, please type"} /><strong className="text-rose-500 font-mono"><UiText value={"DELETE"} /></strong> <UiText value={"in the field below. All reports, parameters, preferences, and authentication records will be erased."} /></p>

            <input
              type="text"
              placeholder={ui("Type DELETE to confirm")}
              value={deleteConfirmationText}
              onChange={(e) => setDeleteConfirmationText(e.target.value)}
              className="w-full rounded-xl border border-rose-500/40 bg-slate-50 dark:bg-[#070C18] px-3.5 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-rose-500"
            />

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteAccountModal(false);
                  setDeleteConfirmationText('');
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
              >
                <UiText value={"Cancel"} /></button>
              <button
                type="button"
                disabled={deleteConfirmationText.trim().toUpperCase() !== 'DELETE' || isDeletingAccount}
                onClick={handleDeleteAccountConfirm}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer shadow-sm disabled:opacity-40"
              >
                <UiText value={isDeletingAccount ? 'Deleting Account...' : 'Permanently Delete Account'} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
