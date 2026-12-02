import type { Timestamp } from 'firebase/firestore';
import type { AnatomicalSystemId, ParameterStatus } from './medical';

/**
 * 1. users Collection Document
 * Path: /users/{userId}
 */
export interface UserProfileDoc {
  userId: string;
  fullName: string;
  email: string;
  preferredLanguage: string;
  themePreference: 'dark' | 'light' | 'system';
  createdAt: Timestamp;
  updatedAt: Timestamp;
  lastLoginAt?: Timestamp;
}

/**
 * 2. medicalReports Collection Document
 * Path: /medicalReports/{reportId}
 */
export interface MedicalReportDoc {
  sourceMimeType?: string;
  unclassifiedNotes?: string;
  id: string;
  ownerId: string;
  title: string;
  category: string;
  originalFilename: string;
  storageRef: string | null; // e.g. "users/{userId}/reports/{reportId}/{filename}"
  retainOriginalFile: boolean;
  aiConsentGiven: boolean;
  reportDate: string; // ISO 8601 string (e.g. "2026-10-18")
  uploadDate: Timestamp;
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed';
  laboratoryName?: string;
  patientReference?: string;
  overallSummary: string;
  systemsAffected: AnatomicalSystemId[];
  totalBiomarkers: number;
  flaggedBiomarkers: number;
  updatedAt: Timestamp;
}

/**
 * 3. reportParameters Collection Document
 * Path: /reportParameters/{parameterId}
 */
export interface ReportParameterDoc {
  id: string;
  reportId: string;
  ownerId: string;
  name: string;
  abbreviation?: string;
  value: number | null;
  displayValue: string;
  unit: string;
  referenceRange: string;
  referenceMin?: number | null;
  referenceMax?: number | null;
  status: ParameterStatus;
  confidence: number; // 0.0 to 1.0 extraction confidence score
  sourcePage: number;
  verificationStatus: 'unverified' | 'verified' | 'flagged';
  system: AnatomicalSystemId;
  organTarget: string;
  clinicalNote: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/**
 * 4. analysisResults Collection Document
 * Path: /analysisResults/{analysisId}
 */
export interface ClinicalInsightItem {
  id: string;
  title: string;
  severity: 'informational' | 'attention' | 'priority';
  system: AnatomicalSystemId;
  summary: string;
  relatedParameters: string[];
  physicianQuestions: string[];
}

export interface AnalysisResultDoc {
  id: string;
  reportId: string;
  ownerId: string;
  totalParameters: number;
  normalParameters: number;
  highParameters: number;
  lowParameters: number;
  unclassifiedParameters: number;
  aiSummary: string;
  insights: ClinicalInsightItem[];
  followUpRecommendations: string[];
  analyzedAt: Timestamp;
  updatedAt: Timestamp;
}

/**
 * 5. chatSessions Collection Document
 * Path: /chatSessions/{sessionId}
 */
export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  referencedParameters?: string[];
}

export interface ChatSessionDoc {
  id: string;
  ownerId: string;
  reportId: string | null;
  messages: ChatMessageItem[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/**
 * 6. userPreferences Collection Document
 * Path: /userPreferences/{userId}
 */
export interface AnatomicalPreferences {
  defaultMode: string;
  transparentSkin: boolean;
  skinOpacity?: number;
  showLabels: boolean;
  explodedDistance: number;
  modelQuality?: 'high' | 'medium' | 'low';
  cameraOrientation?: 'anterior' | 'posterior' | 'lateral' | 'superior';
  autoRotate?: boolean;
  autoRotateSpeed?: number;
  shadowQuality?: 'high' | 'medium' | 'off';
  animationSpeed?: number; // 0.5, 1, 1.5, 2
}

export interface AppearancePreferences {
  theme: 'dark' | 'light' | 'system';
  reducedMotion: boolean;
  textSize: 'small' | 'normal' | 'large';
  sidebarCollapsed: boolean;
}

export interface LanguagePreferences {
  interfaceLanguage: string;
  explanationLanguage: string;
  assistantLanguage: string;
}

export interface PrivacyPreferences {
  retainOriginalFiles: boolean;
  allowAiAnalysis: boolean;
  saveChatHistory?: boolean;
  enableLocalVaultOnly: boolean;
}

export interface VoicePreferences {
  narrationLanguageMode: 'follow-app' | 'en' | 'ta' | 'hi' | 'te' | 'ml';
  providerPreference: 'auto' | 'browser' | 'cloud';
  speed: number;
  volume: number;
  preferredVoiceName?: string | null;
  autoAdvance: boolean;
  showSubtitles: boolean;
  transitionDelayMs: number;
}

export interface UserPreferencesDoc {
  userId: string;
  theme: 'dark' | 'light' | 'system';
  language: string;
  appearancePreferences?: AppearancePreferences;
  anatomicalPreferences: AnatomicalPreferences;
  languagePreferences?: LanguagePreferences;
  voicePreferences?: VoicePreferences;
  privacyPreferences: PrivacyPreferences;
  updatedAt: Timestamp;
}
