import { useLanguage } from './context/LanguageContext';
import { LocalizationNotice } from './i18n/UiText';
import { UiText, ui } from './i18n/UiText';
import React, { Component, useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AlertCircle, Database, Lock, LogIn, Mail, RefreshCw, Shield, ShieldAlert, ShieldCheck } from 'lucide-react';
import { ANATOMICAL_SYSTEMS } from './data/anatomicalSystems';
import {
  ALL_SYNTHETIC_DEMO_REPORTS,
  SYNTHETIC_PRIMARY_REPORT,
} from './data/syntheticDemoData';
import {
  clearAllReports,
  deleteReportById,
  fetchBootstrapData,
  saveWorkspaceSettings,
  updateReportMetadataApi,
  uploadAnatomyModelFile,
} from './services/api';
import {
  checkFirestoreConnection,
  clearAllUserReports,
  deleteMedicalReportRecord,
  getUserActivity,
  getUserFullReports,
  getUserPreferences,
  logActivity,
  saveUserPreferences,
  saveUserProfile,
  subscribeToUserReports,
  updateMedicalReportMetadata,
  updateUserProfileName,
  type ActivityRecord,
  type FirestoreConnectionStatus,
} from './services/firestoreService';
import type { UserPreferencesDoc } from './types/firestore';
import type {
  AnatomicalSystemId,
  AnatomyModelAsset,
  LabParameter,
  MedicalReport,
  NavRoute,
  NotificationItem,
  WorkspaceSettings,
} from './types/medical';
import { useFirebaseAuth } from './context/FirebaseContext';
import { auth } from './firebase';
import { AuthView, type AuthMode } from './components/auth/AuthView';
import { Sidebar } from './components/layout/Sidebar';
import { TopNav } from './components/layout/TopNav';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { LandingPage } from './components/landing/LandingPage';
import { StartupSplash } from './components/branding/StartupSplash';
import { LazyAnatomyViewer as AnatomyViewer } from './components/anatomy/LazyAnatomyViewer';
import { ParameterAnalysisPanel } from './components/dashboard/ParameterAnalysisPanel';
import { InsightsSummaryTray } from './components/dashboard/InsightsSummaryTray';
import { UploadReportView } from './components/views/UploadReportView';
import { AiAnalysisView } from './components/views/AiAnalysisView';
import { AnatomyExplorerView } from './components/views/AnatomyExplorerView';
import { MedicalInsightsView } from './components/views/MedicalInsightsView';
import { AiAssistantView } from './components/views/AiAssistantView';
import { HealthTrendsView } from './components/views/HealthTrendsView';
import { CompareReportsView } from './components/views/CompareReportsView';
import { ReportVaultView } from './components/views/ReportVaultView';
import { SettingsView } from './components/views/SettingsView';
import { PrivacyAndTermsView } from './components/views/PrivacyAndTermsView';

const DEFAULT_SETTINGS: WorkspaceSettings = {
  clinicianName: 'Personal Health Workspace',
  clinicianRole: 'Diagnostic Reviewer',
  institution: 'MedLens Clinical Unit',
  unitPreference: 'conventional',
  modelAssetUrl: '',
};

interface ViewportErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ViewportErrorBoundary extends Component<
  { children: React.ReactNode },
  ViewportErrorBoundaryState
> {
  state: ViewportErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ViewportErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-[540px] items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 text-center">
          <div className="max-w-md">
            <AlertCircle className="w-7 h-7 text-amber-500 mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              <UiText value={"The anatomy view needs to reload"} /></h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              <UiText value={'Unable to display the anatomy view. Please try reloading it.'} />
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="mt-4 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 cursor-pointer"
            >
              <UiText value={"Reload Anatomy"} /></button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  useLanguage();
  const { user, authReady, signOutUser } = useFirebaseAuth();

  const [activeRoute, setActiveRoute] = useState<NavRoute>('landing');
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [isDemoSession, setIsDemoSession] = useState(false);

  const [themeMode, setThemeMode] = useState<'dark' | 'light' | 'system'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('medlens_theme');
      if (saved && ['dark', 'light', 'system'].includes(saved)) {
        return saved as 'dark' | 'light' | 'system';
      }
    }
    return 'dark';
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('medlens_theme');
      if (saved === 'light') return false;
      if (saved === 'system') {
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
      }
    }
    return true;
  });

  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('medlens_reduced_motion');
      if (saved !== null) return saved === 'true';
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  });

  const [textSize, setTextSize] = useState<'small' | 'normal' | 'large'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('medlens_text_size');
      if (saved && ['small', 'normal', 'large'].includes(saved)) {
        return saved as 'small' | 'normal' | 'large';
      }
    }
    return 'normal';
  });

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('medlens_sidebar_collapsed');
      if (saved !== null) return saved === 'true';
    }
    return false;
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userPrefs, setUserPrefs] = useState<UserPreferencesDoc | null>(null);

  const [vaultLoading, setVaultLoading] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [vaultReload, setVaultReload] = useState(0);
  const [comparisonIds, setComparisonIds] = useState<[string, string] | undefined>();
  const [reports, setReports] = useState<MedicalReport[]>([]);
  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const [selectedSystem, setSelectedSystem] = useState<AnatomicalSystemId | null>(null);
  const [selectedLinkedParameter, setSelectedLinkedParameter] = useState<LabParameter | null>(null);
  const [settings, setSettings] = useState<WorkspaceSettings>(DEFAULT_SETTINGS);
  const [modelAsset, setModelAsset] = useState<AnatomyModelAsset | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [recentActivity, setRecentActivity] = useState<ActivityRecord[]>([]);
  const [loadingBootstrap, setLoadingBootstrap] = useState(true);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [dbStatus, setDbStatus] = useState<FirestoreConnectionStatus | null>(null);
  const [lastDbOp, setLastDbOp] = useState<{ label: string; timestamp: string; error?: string } | null>(null);

  // Check actual Cloud Firestore connection & rule authorization status whenever auth changes
  useEffect(() => {
    let active = true;
    checkFirestoreConnection(user?.uid)
      .then((status) => {
        if (!active) return;
        setDbStatus(status);
        if (status.error) {
          console.warn('[MedLens Sync]', status.projectId, status.databaseId, status.error);
          setLastDbOp({
            label: 'Workspace Sync Unavailable',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            error: 'Unable to sync your health workspace right now. Please check your connection and try again.',
          });
        } else if (user) {
          console.debug('[MedLens Sync]', status.projectId, status.databaseId, `${status.latencyMs}ms`);
          setLastDbOp({
            label: 'Health Workspace Synced',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          });
        }
      })
      .catch((err) => {
        if (!active) return;
        setDbStatus({
          connected: false,
          networkReachable: false,
          rulesAuthorized: user ? false : null,
          latencyMs: 0,
          projectId: 'daring-zenith-4g33w',
          databaseId: 'ai-studio-medlensai-5e6e7fbc-c60e-44ec-b9a8-eea19cb734e7',
          error: err instanceof Error ? err.message : 'Unable to reach Firestore',
        });
      });
    return () => {
      active = false;
    };
  }, [user]);

  // Sync settings clinician name if authenticated
  useEffect(() => {
    if (user?.displayName) {
      setSettings((prev) => ({
        ...prev,
        clinicianName: user.displayName || prev.clinicianName,
      }));
    }
  }, [user]);

  useEffect(() => {
    if (import.meta.env.DEV && dbStatus) console.debug('Report connection', {
      connected: dbStatus.connected, networkReachable: dbStatus.networkReachable,
      authorized: dbStatus.rulesAuthorized, durationMs: dbStatus.latencyMs,
    });
  }, [dbStatus]);

  // Synchronize authenticated user profile and Cloud Firestore reports
  useEffect(() => {
    let active = true;
    setReports([]);
    setActiveReportId(null);
    setComparisonIds(undefined);
    setUserPrefs(null);
    setNotifications([]);
    setRecentActivity([]);
    setVaultError(null);
    setVaultLoading(!!user);
    if (!user) {
      if (isDemoSession) {
        setReports(ALL_SYNTHETIC_DEMO_REPORTS);
        setActiveReportId(SYNTHETIC_PRIMARY_REPORT.id);
      }
      return;
    }

    // Upsert user profile to Firestore users collection
    saveUserProfile(user.uid, {
      fullName: user.displayName || 'Clinical Reviewer',
      email: user.email || '',
      themePreference: isDark ? 'dark' : 'light',
    }).catch((err) => console.warn('User profile sync notice:', err));

    // Load user preferences from Cloud Firestore
    getUserPreferences(user.uid)
      .then((prefs) => {
        if (!active || !prefs) return;
        setUserPrefs(prefs);
        const preferredTheme = prefs.appearancePreferences?.theme || prefs.theme;
        if (preferredTheme) {
          setThemeMode(preferredTheme);
        }
        if (prefs.appearancePreferences?.reducedMotion !== undefined) {
          setReducedMotion(prefs.appearancePreferences.reducedMotion);
        }
        if (prefs.appearancePreferences?.textSize) {
          setTextSize(prefs.appearancePreferences.textSize);
        }
        if (prefs.appearancePreferences?.sidebarCollapsed !== undefined) {
          setSidebarCollapsed(prefs.appearancePreferences.sidebarCollapsed);
        }
      })
      .catch((err) => {
        if (!active) return;
        console.warn('User preferences load notice:', err);
      });

    // Load persisted activity history from Cloud Firestore for notification panel & dashboard
    getUserActivity(user.uid, 8)
      .then((records) => {
        if (!active || records.length === 0) return;
        setRecentActivity(records);
        const labels: Record<string, string> = {
          account_created: 'Account Created',
          report_uploaded: 'Report Uploaded',
          ocr_completed: 'OCR Extraction Completed',
          report_analysis_completed: 'My Analysis Completed',
          report_updated: 'Report Metadata Updated',
          report_deleted: 'Report Deleted',
          vault_cleared: 'Vault Cleared',
          pdf_exported: 'PDF Exported',
          preferences_updated: 'Preferences Saved',
          account_updated: 'Profile Updated',
        };
        setNotifications((prev) => {
          const existingIds = new Set(prev.map((n) => n.id));
          const hydrated: NotificationItem[] = records
            .filter((r) => !existingIds.has(r.id))
            .map((r) => ({
              id: r.id,
              title: labels[r.activityType] || 'Account Activity',
              message: r.metadata?.reportTitle
                ? `Document: ${r.metadata.reportTitle}`
                : 'Your changes have been saved.',
              timestamp: r.timestamp?.toDate
                ? r.timestamp.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : 'Recent',
              read: true,
              type: 'system',
            }));
          return [...prev, ...hydrated];
        });
      })
      .catch(() => undefined);

    // Retrieve genuine reports from Cloud Firestore and keep synced in real time
    let initialLoadDone = false;
    const unsubscribeReports = subscribeToUserReports(
      user.uid,
      () => {
        getUserFullReports(user.uid)
          .then((firestoreReports) => {
            if (!active) return;
            setReports(firestoreReports);
            setActiveReportId((prev) =>
              prev && firestoreReports.some((r) => r.id === prev)
                ? prev
                : firestoreReports[0]?.id || null
            );
            setVaultError(null);
          })
          .catch(() => {
            if (!active) return;
            setVaultError('Unable to load your reports. Check your connection and try again.');
          })
          .finally(() => {
            if (active && !initialLoadDone) {
              initialLoadDone = true;
              setVaultLoading(false);
            }
          });
      },
      () => {
        if (!active) return;
        // Fallback to one-time query if real-time listener is blocked (e.g. missing composite index)
        getUserFullReports(user.uid)
          .then((firestoreReports) => {
            if (!active) return;
            setReports(firestoreReports);
            setActiveReportId(firestoreReports[0]?.id || null);
          })
          .catch(() => {
            if (!active) return;
            setVaultError('Unable to load your reports. Check your connection and try again.');
          })
          .finally(() => {
            if (active) setVaultLoading(false);
          });
      }
    );

    return () => {
      active = false;
      unsubscribeReports();
    };
  }, [user, isDemoSession, vaultReload]);

  // Protected Dashboard Routes: redirect unauthenticated users to sign-in page
  useEffect(() => {
    if (
      authReady &&
      !user &&
      !isDemoSession &&
      activeRoute !== 'landing' &&
      activeRoute !== 'auth'
    ) {
      setAuthMode('login');
      setActiveRoute('auth');
    }
  }, [authReady, user, isDemoSession, activeRoute]);

  // If user signs in while on auth page, redirect to overview dashboard
  useEffect(() => {
    if (user && activeRoute === 'auth') {
      setIsDemoSession(false);
      setActiveRoute('overview');
    }
  }, [user, activeRoute]);

  useEffect(() => {
    if (themeMode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const updateTheme = (e: MediaQueryListEvent) => {
      setIsDark(e.matches);
    };
    mq.addEventListener('change', updateTheme);
    setIsDark(mq.matches);
    return () => mq.removeEventListener('change', updateTheme);
  }, [themeMode]);

  useEffect(() => {
    if (themeMode === 'dark') setIsDark(true);
    else if (themeMode === 'light') setIsDark(false);
    else setIsDark(window.matchMedia('(prefers-color-scheme: dark)').matches);
    localStorage.setItem('medlens_theme', themeMode);
  }, [themeMode]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-text-size', textSize);
    localStorage.setItem('medlens_text_size', textSize);
  }, [textSize]);

  useEffect(() => {
    const root = document.documentElement;
    if (reducedMotion) {
      root.classList.add('reduce-motion');
    } else {
      root.classList.remove('reduce-motion');
    }
    localStorage.setItem('medlens_reduced_motion', String(reducedMotion));
  }, [reducedMotion]);

  useEffect(() => {
    localStorage.setItem('medlens_sidebar_collapsed', String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  useEffect(() => {
    let active = true;
    fetchBootstrapData()
      .then((data) => {
        if (!active) return;
        setSettings(data.settings);
        setModelAsset(data.modelAsset);

      })
      .catch((err) => {
        if (!active) return;
        setBootstrapError(err instanceof Error ? err.message : 'Unable to reach MedLens backend.');
      })
      .finally(() => {
        if (active) setLoadingBootstrap(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeReport = useMemo(
    () => reports.find((r) => r.id === activeReportId) || reports[0] || null,
    [reports, activeReportId]
  );

  const pushNotification = useCallback(
    (item: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>) => {
      setNotifications((prev) => [
        {
          ...item,
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          read: false,
        },
        ...prev,
      ]);
    },
    []
  );

  const handleReportAnalyzed = (report: MedicalReport, allReports: MedicalReport[]) => {
    if (report.ownerId && report.ownerId !== auth.currentUser?.uid) return;
    setReports(allReports);
    setActiveReportId(report.id);
    setSelectedSystem(null);

    const flagged = report.parameters.filter((p) => p.status !== 'optimal');
    pushNotification({
      title: `Report Analyzed: ${report.title}`,
      message: `${report.parameters.length} biomarkers extracted (${flagged.length} flagged for clinical review).`,
      type: flagged.length > 0 ? 'alert' : 'analysis',
      targetRoute: 'analysis',
    });
  };

  const handleDeleteReport = async (id: string) => {
    if (user) {
      try {
        await deleteMedicalReportRecord(id, user.uid);
        void logActivity(user.uid, 'report_deleted', { reportId: id });
        pushNotification({
          title: 'Report Permanently Deleted',
          message: 'Your report and its associated results have been deleted.',
          type: 'system',
        });
      } catch (err) {
        throw err;
      }
    } else {
      if (!isDemoSession) throw new Error('Please sign in to delete reports.');
    }
    if (user && user.uid !== auth.currentUser?.uid) return;
    setReports((prev) => {
      const updated = prev.filter((r) => r.id !== id);
      if (activeReportId === id) {
        setActiveReportId(updated[0]?.id || null);
      }
      return updated;
    });
  };

  const handleUpdateReportMetadata = async (
    id: string,
    updates: Partial<MedicalReport>
  ) => {
    if (user) {
      try {
        await updateMedicalReportMetadata(id, user.uid, {
          title: updates.title,
          reportCategory: updates.category,
          reportDate: updates.reportDate,
          laboratoryName: updates.laboratoryName,
          notes: updates.unclassifiedNotes,
        });
        void logActivity(user.uid, 'report_updated', { reportId: id, reportTitle: updates.title });
        pushNotification({
          title: 'Report Metadata Updated',
          message: 'Your changes have been saved.',
          type: 'system',
        });
      } catch (err) {
        throw err;
      }
    } else {
      try {
        if (!isDemoSession) throw new Error('Please sign in to edit reports.');
      } catch (err) {
        throw err;
      }
    }
    if (user && user.uid !== auth.currentUser?.uid) return;
    setReports((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...updates } : r))
    );
  };

  const handleClearVault = async () => {
    if (user) {
      try {
        await clearAllUserReports(user.uid);
        void logActivity(user.uid, 'vault_cleared');
        pushNotification({
          title: 'Vault Sanitized',
          message: 'Your reports have been deleted.',
          type: 'system',
        });
      } catch (err) {
        setVaultReload(value => value + 1);
        throw err;
      }
    } else {
      if (!isDemoSession) throw new Error('Please sign in to delete reports.');
    }
    if (user && user.uid !== auth.currentUser?.uid) return;
    setReports([]);
    setActiveReportId(null);
    setSelectedSystem(null);
  };

  const handleSaveSettings = async (next: Partial<WorkspaceSettings>) => {
    const res = await saveWorkspaceSettings(next);
    setSettings(res.settings);
    setModelAsset(res.modelAsset);
  };

  const handleSelectTheme = useCallback(
    (nextTheme: 'dark' | 'light' | 'system') => {
      setThemeMode(nextTheme);
      if (user) {
        saveUserPreferences(user.uid, {
          theme: nextTheme,
          appearancePreferences: {
            theme: nextTheme,
            reducedMotion,
            textSize,
            sidebarCollapsed,
          },
        }).catch((err) => console.warn('Theme preference sync notice:', err));
      }
    },
    [user, reducedMotion, textSize, sidebarCollapsed]
  );

  const handleToggleTheme = useCallback(() => {
    setThemeMode((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      if (user) {
        saveUserPreferences(user.uid, {
          theme: next,
          appearancePreferences: {
            theme: next,
            reducedMotion,
            textSize,
            sidebarCollapsed,
          },
        }).catch((err) => console.warn('Theme preference sync notice:', err));
      }
      return next;
    });
  }, [user, reducedMotion, textSize, sidebarCollapsed]);

  const handleToggleReducedMotion = useCallback((enabled: boolean) => {
    setReducedMotion(enabled);
  }, []);

  const handleSelectTextSize = useCallback((size: 'small' | 'normal' | 'large') => {
    setTextSize(size);
  }, []);

  const handleToggleSidebarCollapsed = useCallback((collapsed: boolean) => {
    setSidebarCollapsed(collapsed);
  }, []);

  const handleSavePreferences = useCallback(
    async (prefs: Partial<Omit<UserPreferencesDoc, 'userId' | 'updatedAt'>>) => {
      // 1. Immediately apply appearance preferences locally
      if (prefs.theme) {
        setThemeMode(prefs.theme);
      }
      if (prefs.appearancePreferences) {
        if (prefs.appearancePreferences.theme) {
          setThemeMode(prefs.appearancePreferences.theme);
        }
        if (prefs.appearancePreferences.reducedMotion !== undefined) {
          setReducedMotion(prefs.appearancePreferences.reducedMotion);
        }
        if (prefs.appearancePreferences.textSize) {
          setTextSize(prefs.appearancePreferences.textSize);
        }
        if (prefs.appearancePreferences.sidebarCollapsed !== undefined) {
          setSidebarCollapsed(prefs.appearancePreferences.sidebarCollapsed);
        }
      }

      // 2. Persist to localStorage for instantaneous offline/reload resilience
      try {
        const cached = localStorage.getItem('medlens_user_preferences');
        const existing = cached ? JSON.parse(cached) : {};
        const merged = { ...existing, ...prefs };
        localStorage.setItem('medlens_user_preferences', JSON.stringify(merged));
      } catch {
        // ignore
      }

      // 3. Persist to Cloud Firestore when signed in
      if (user) {
        await saveUserPreferences(user.uid, prefs);
        void logActivity(user.uid, 'preferences_updated');
        const updated = await getUserPreferences(user.uid);
        if (updated) {
          setUserPrefs(updated);
        }
      } else {
        setUserPrefs((prev) => ({
          userId: 'guest',
          theme: prefs.theme || prev?.theme || 'dark',
          language: prefs.language || prev?.language || 'en',
          appearancePreferences: {
            theme: prefs.appearancePreferences?.theme || prefs.theme || 'dark',
            reducedMotion: prefs.appearancePreferences?.reducedMotion ?? false,
            textSize: prefs.appearancePreferences?.textSize || 'normal',
            sidebarCollapsed: prefs.appearancePreferences?.sidebarCollapsed ?? false,
          },
          anatomicalPreferences: {
            ...prev?.anatomicalPreferences,
            ...prefs.anatomicalPreferences,
          } as any,
          privacyPreferences: {
            ...prev?.privacyPreferences,
            ...prefs.privacyPreferences,
          } as any,
          updatedAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 } as any,
        }));
      }
    },
    [user]
  );

  const handleUploadModelFile = async (file: File) => {
    const res = await uploadAnatomyModelFile(file);
    setModelAsset(res.modelAsset);
    setSettings((prev) => ({ ...prev, modelAssetUrl: res.modelAsset.url }));
    pushNotification({
      title: '3D Anatomical Model Loaded',
      message: `${res.modelAsset.name} is now active in the 3D Anatomy Explorer.`,
      type: 'system',
      targetRoute: 'anatomy',
    });
  };

  const handleSelectSystemAndExplore = (
    system: AnatomicalSystemId,
    parameter?: LabParameter
  ) => {
    setSelectedSystem(system);
    if (parameter) {
      setSelectedLinkedParameter(parameter);
    }
    setActiveRoute('anatomy');
  };

  const handleUpdateReport = useCallback((updated: MedicalReport) => {
    setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }, []);

  const handleNavigateToAuth = useCallback((mode: AuthMode = 'login') => {
    setAuthMode(mode);
    setActiveRoute('auth');
  }, []);

  const handleExploreDemo = useCallback(() => {
    setIsDemoSession(true);
    if (reports.length === 0) {
      setReports(ALL_SYNTHETIC_DEMO_REPORTS);
      setActiveReportId(SYNTHETIC_PRIMARY_REPORT.id);
    } else if (!activeReportId) {
      setActiveReportId(reports[0].id);
    }
    setActiveRoute('overview');
    pushNotification({
      title: 'Synthetic Demo Workspace Active',
      message: 'Simulated clinical patient profile (SYNTH-9482) loaded with 15 correlated biomarkers and 3D Z-Anatomy.',
      type: 'analysis',
      targetRoute: 'overview',
    });
  }, [reports, activeReportId, pushNotification]);

  const handleGetStarted = useCallback(() => {
    if (user) {
      setActiveRoute('upload');
    } else {
      setAuthMode('register');
      setActiveRoute('auth');
    }
  }, [user, reports]);

  if (activeRoute === 'landing') {
    return (
      <MotionConfig reducedMotion="user">
        <StartupSplash ready={authReady && !loadingBootstrap} reducedMotion={reducedMotion} />
        <LandingPage
          onExploreDemo={handleExploreDemo}
          onGetStarted={handleGetStarted}
          onNavigateToAuth={handleNavigateToAuth}
          isDark={isDark}
          onToggleTheme={handleToggleTheme}
        />
      </MotionConfig>
    );
  }

  if (activeRoute === 'auth') {
    return (
      <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
        <StartupSplash ready={authReady && !loadingBootstrap} reducedMotion={reducedMotion} />
        <AuthView
          initialMode={authMode}
          onSuccess={() => {
            setIsDemoSession(false);
            setActiveRoute('overview');
            pushNotification({
              title: 'Authentication Successful',
              message: `Workstation session active for ${user?.displayName || user?.email || 'authenticated user'}.`,
              type: 'system',
              targetRoute: 'overview',
            });
          }}
          onBackToLanding={() => setActiveRoute('landing')}
          onContinueAsGuestDemo={handleExploreDemo}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
      <StartupSplash ready={authReady && !loadingBootstrap} reducedMotion={reducedMotion} />
      <div className="min-h-screen flex bg-slate-50 dark:bg-[#050811] text-slate-900 dark:text-slate-100">
        <Sidebar
          activeRoute={activeRoute}
          onNavigate={setActiveRoute}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          reportCount={reports.length}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          <TopNav
            activeRoute={activeRoute}
            reports={reports}
            activeReport={activeReport}
            onSelectReport={(id) => {
              setActiveReportId(id);
              setSelectedSystem(null);
              setSelectedLinkedParameter(null);
            }}
            onNavigate={setActiveRoute}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            isDark={isDark}
            onToggleTheme={handleToggleTheme}
            notifications={notifications}
            onMarkAllNotificationsRead={() =>
              setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
            }
            settings={settings}
          />

          <main className="patient-workspace flex-1 p-3 sm:p-4 lg:p-6 pb-24 lg:pb-6">
            {user && dbStatus && !dbStatus.connected && (
              <div role="alert" className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
                <UiText value={dbStatus.networkReachable ? 'Unable to connect to your saved reports. Please try again.' : 'Your internet connection appears to be unavailable.'} />
              </div>
            )}

            {/* Synthetic Demo Banner Notice */}
            {(!user || activeReport?.patientReference?.includes('SYNTH')) && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3.5 py-2 text-xs text-cyan-800 dark:text-cyan-200">
                <span className="flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="w-4 h-4 text-cyan-500 shrink-0" />
                  <span>
                    <strong><UiText value={"Sample reports:"} /></strong> <UiText value={"Explore with example data. These are not your personal health results."} /></span>
                </span>
                <div className="flex items-center gap-3">
                  {!user && (
                    <button
                      type="button"
                      onClick={() => handleNavigateToAuth('login')}
                      className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 hover:underline cursor-pointer flex items-center gap-1"
                    >
                      <LogIn className="w-3 h-3" />
                      <span><UiText value={"Sign In"} /></span>
                    </button>
                  )}
                  <span className="text-slate-400">·</span>
                  <button
                    type="button"
                    onClick={() => setActiveRoute('landing')}
                    className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 hover:underline cursor-pointer"
                  >
                    <UiText value={"Exit to Landing Page"} /></button>
                </div>
              </div>
            )}

            {/* Email Verification Required Banner */}
            {user && !user.emailVerified && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-200">
                <span className="flex items-center gap-1.5 font-medium">
                  <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>
                    <strong><UiText value={"Email Verification Pending:"} /></strong> <UiText value={"A verification link was transmitted to"} /><UiText value={' '} />
                    <span className="font-mono"><UiText value={user.email} /></span><UiText value={". Please verify your email to use all account features."} /></span>
                </span>
                <button
                  type="button"
                  onClick={() => handleNavigateToAuth('verify-email')}
                  className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span><UiText value={"Verification Status"} /></span>
                </button>
              </div>
            )}

            {bootstrapError && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-300">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span><UiText value={bootstrapError} /></span>
              </div>
            )}

            {loadingBootstrap ? (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-8 h-[540px] rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] animate-pulse" />
                <div className="xl:col-span-4 h-[540px] rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] animate-pulse" />
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeRoute}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                >
                  {!user && !isDemoSession && ['vault', 'upload', 'compare'].includes(activeRoute) ? (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-8 max-w-lg mx-auto text-center space-y-4 shadow-xs my-12">
                      <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center mx-auto text-cyan-600 dark:text-cyan-400">
                        <Lock className="w-6 h-6" />
                      </div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                        <UiText value={"Authentication Required"} /></h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        <UiText value={"Medical reports and diagnostic parameters are sensitive personal health information. Please sign in with your verified account to access your personal vault, analyze records, or compare reports."} /></p>
                      <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => handleNavigateToAuth('login')}
                          className="w-full sm:w-auto px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
                        >
                          <UiText value={"Sign In / Register"} /></button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsDemoSession(true);
                            setReports(ALL_SYNTHETIC_DEMO_REPORTS);
                            setActiveReportId(SYNTHETIC_PRIMARY_REPORT.id);
                          }}
                          className="w-full sm:w-auto px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium text-xs transition-colors cursor-pointer"
                        >
                          <UiText value={"Explore Synthetic Demo"} /></button>
                      </div>
                    </div>
                  ) : (
                    <>
                  {activeRoute === 'overview' && (
                    <div className="space-y-5">
                      <div className="system-filters flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedSystem(null)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-normal min-h-10 ${
                            selectedSystem === null
                              ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-semibold'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-600 dark:text-slate-400 hover:border-cyan-500/40'
                          }`}
                        >
                          <UiText value={"All Systems"} /></button>
                        {ANATOMICAL_SYSTEMS.map((sys) => {
                          const count = activeReport
                            ? activeReport.parameters.filter((p) => p.system === sys.id).length
                            : 0;
                          const isSelected = selectedSystem === sys.id;
                          return (
                            <button
                              key={sys.id}
                              type="button"
                              onClick={() => setSelectedSystem(isSelected ? null : sys.id)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-normal min-h-10 ${
                                isSelected
                                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/50'
                                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-600 dark:text-slate-400 hover:border-cyan-500/40'
                              }`}
                            >
                              <UiText value={sys.label} />
                              <UiText value={count > 0 ? ` · ${count}` : ''} />
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
                        <div className="xl:col-span-8">
                          <ViewportErrorBoundary>
                            <AnatomyViewer
                              activeReport={activeReport}
                              selectedSystem={selectedSystem}
                              onSelectSystem={setSelectedSystem}
                              linkedParameter={selectedLinkedParameter}
                              onSelectLinkedParameter={setSelectedLinkedParameter}
                              modelAsset={modelAsset}
                              onUploadModelFile={handleUploadModelFile}
                              onNavigate={setActiveRoute}
                              isDark={isDark}
                              compact
                            />
                          </ViewportErrorBoundary>
                        </div>

                        <div className="xl:col-span-4">
                          <ParameterAnalysisPanel
                            activeReport={activeReport}
                            selectedSystem={selectedSystem}
                            onSelectSystem={setSelectedSystem}
                            onSelectParameter={setSelectedLinkedParameter}
                            selectedParameterId={selectedLinkedParameter?.id}
                            onNavigate={setActiveRoute}
                          />
                        </div>
                      </div>

                      <InsightsSummaryTray
                        activeReport={activeReport}
                        onSelectSystem={setSelectedSystem}
                        onNavigate={setActiveRoute}
                      />

                      {user && recentActivity.length > 0 && (
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] p-4">
                          <div className="flex items-center justify-between mb-2.5">
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                              <Database className="w-3.5 h-3.5 text-cyan-500" />
                              <UiText value={"Recent Activity"} /></span>
                            <span className="text-[10px] font-mono text-slate-400">
                              <UiText value={recentActivity.length} /> <UiText value={"recorded event"} /><UiText value={recentActivity.length === 1 ? '' : 's'} />
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                            {recentActivity.slice(0, 4).map((act) => (
                              <div
                                key={act.id}
                                className="rounded-lg border border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-[#070C18]/70 px-3 py-2 text-[11px]"
                              >
                                <div className="font-medium text-slate-700 dark:text-slate-200 truncate">
                                  <UiText value={act.activityType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} />
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                  <UiText value={act.metadata?.reportTitle || 'Account / Preference Sync'} />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>
                          <UiText value={"3D Anatomical Models: Z-Anatomy (CC BY-SA 4.0) · Derived from BodyParts3D, DBCLS (CC BY-SA 2.1 Japan)"} /></span>
                        <button
                          type="button"
                          onClick={() => setActiveRoute('settings')}
                          className="text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                        >
                          <UiText value={"View Full License & Credits"} /></button>
                      </div>
                    </div>
                  )}

                  {activeRoute === 'upload' && (
                    <UploadReportView
                      onReportAnalyzed={handleReportAnalyzed}
                      onNavigate={setActiveRoute}
                      existingReports={reports}
                    />
                  )}

                  {activeRoute === 'analysis' && (
                    <AiAnalysisView
                      activeReport={activeReport}
                      allReports={reports}
                      onSelectSystemAndExplore={handleSelectSystemAndExplore}
                      onNavigate={setActiveRoute}
                    />
                  )}

                  {activeRoute === 'anatomy' && (
                    <ViewportErrorBoundary>
                      <AnatomyExplorerView
                        activeReport={activeReport}
                        selectedSystem={selectedSystem}
                        onSelectSystem={setSelectedSystem}
                        modelAsset={modelAsset}
                        onUploadModelFile={handleUploadModelFile}
                        onNavigate={setActiveRoute}
                        isDark={isDark}
                        anatomicalPreferences={userPrefs?.anatomicalPreferences}
                      />
                    </ViewportErrorBoundary>
                  )}

                  {activeRoute === 'insights' && (
                    <MedicalInsightsView
                      activeReport={activeReport}
                      onSelectSystemAndExplore={handleSelectSystemAndExplore}
                      onNavigate={setActiveRoute}
                      onUpdateReport={handleUpdateReport}
                    />
                  )}

                  {activeRoute === 'assistant' && (
                    <AiAssistantView
                      activeReport={activeReport}
                      reports={reports}
                      onSelectReport={setActiveReportId}
                      onNavigate={setActiveRoute}
                      onSelectSystemAndExplore={handleSelectSystemAndExplore}
                    />
                  )}

                  {activeRoute === 'trends' && (
                    <HealthTrendsView
                      reports={reports}
                      onNavigate={setActiveRoute}
                      onSelectReport={(id) => {
                        setActiveReportId(id);
                        setActiveRoute('analysis');
                      }}
                      onSelectParameter={setSelectedLinkedParameter}
                      isDark={isDark}
                    />
                  )}

                  {activeRoute === 'compare' && (
                    <CompareReportsView
                      initialReportIds={comparisonIds}
                      reports={user ? reports.filter(report => report.ownerId === user.uid) : reports}
                      onNavigate={setActiveRoute}
                      onSelectSystemAndExplore={handleSelectSystemAndExplore}
                      onSelectReport={setActiveReportId}
                      isDark={isDark}
                    />
                  )}

                  {activeRoute === 'vault' && (
                    <ReportVaultView
                      key={user?.uid || "demo"}
                      reports={user ? reports.filter(report => report.ownerId === user.uid) : reports}
                      loading={vaultLoading}
                      loadError={vaultError}
                      onRetry={() => setVaultReload(value => value + 1)}
                      onCompareReports={(ids) => { setComparisonIds(ids); setActiveRoute("compare"); }}
                      activeReportId={activeReport?.id || null}
                      onSelectReport={(id) => {
                        setActiveReportId(id);
                        setSelectedSystem(null);
                      }}
                      onDeleteReport={handleDeleteReport}
                      onClearVault={handleClearVault}
                      onUpdateReportMetadata={handleUpdateReportMetadata}
                      onNavigate={setActiveRoute}
                    />
                  )}

                  {activeRoute === 'settings' && (
                    <SettingsView
                      settings={settings}
                      modelAsset={modelAsset}
                      isDark={isDark}
                      themeMode={themeMode}
                      onSelectTheme={handleSelectTheme}
                      reducedMotion={reducedMotion}
                      onToggleReducedMotion={handleToggleReducedMotion}
                      textSize={textSize}
                      onSelectTextSize={handleSelectTextSize}
                      sidebarCollapsed={sidebarCollapsed}
                      onToggleSidebarCollapsed={handleToggleSidebarCollapsed}
                      onToggleTheme={handleToggleTheme}
                      onSaveSettings={handleSaveSettings}
                      onUploadModelFile={handleUploadModelFile}
                      onClearVault={handleClearVault}
                      reportCount={reports.length}
                      allReports={reports}
                      userPreferences={userPrefs}
                      onSavePreferences={handleSavePreferences}
                      isAuthenticated={!!user}
                      onNavigate={setActiveRoute}
                    />
                  )}

                  {(activeRoute === 'privacy' || activeRoute === 'terms') && (
                    <PrivacyAndTermsView
                      initialTab={activeRoute === 'terms' ? 'terms' : 'privacy'}
                      onNavigate={setActiveRoute}
                    />
                  )}
                    </>
                  )}
                </motion.div>
              </AnimatePresence>
            )}

            {/* Standard Medical Safety & Privacy Footer */}
            <footer className="mt-8 pt-4 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                <span>
                  <UiText value={"MedLens AI is an educational interpretation tool · Not a substitute for professional medical advice or clinical diagnosis."} /></span>
              </div>
              <div className="flex items-center gap-3 font-medium">
                <button
                  type="button"
                  onClick={() => setActiveRoute('privacy')}
                  className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors cursor-pointer"
                >
                  <UiText value={"Privacy Policy"} /></button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setActiveRoute('terms')}
                  className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors cursor-pointer"
                >
                  <UiText value={"Terms & Medical Safety"} /></button>
                <span>·</span>
                <span className="text-slate-400 dark:text-slate-500 font-normal">
                  <UiText value={"Z-Anatomy (CC BY-SA 4.0)"} /></span>
              </div>
            </footer>
          </main>
        </div>
        <MobileBottomNav
          activeRoute={activeRoute}
          onNavigate={setActiveRoute}
          reportCount={reports.length}
        />
      </div>
    </MotionConfig>
  );
}
