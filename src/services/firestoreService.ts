import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  Timestamp,
  type QueryConstraint,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AnalysisResultDoc,
  ChatMessageItem,
  ChatSessionDoc,
  MedicalReportDoc,
  ReportParameterDoc,
  UserPreferencesDoc,
  UserProfileDoc,
} from '../types/firestore';
import type { LabParameter, MedicalInsight, MedicalReport, ParameterStatus, ReportCategory } from '../types/medical';
import { deleteReportDocument, validateDocumentPath } from './storageService';
import { REPORT_CATEGORIES } from '../types/medical';

function requireOwner(userId: string): void {
  if (!userId || auth.currentUser?.uid !== userId) throw new Error('Please sign in to access your reports.');
}
import {
  classifyParameterValue,
  normalizeParameterName,
} from './referenceRangeEngine';

// Collection references
const USERS_COL = 'users';
const PREFS_COL = 'userPreferences';
const REPORTS_COL = 'medicalReports';
const PARAMS_COL = 'reportParameters';
const ANALYSIS_COL = 'analysisResults';
const CHATS_COL = 'chatSessions';

/**
 * Validates actual active connection to the Cloud Firestore database instance.
 * Measures round-trip server latency without using cached or mock responses.
 */
export interface FirestoreConnectionStatus {
  connected: boolean;
  networkReachable: boolean;
  rulesAuthorized: boolean | null;
  latencyMs: number;
  projectId: string;
  databaseId: string;
  error?: string;
}

/**
 * Validates actual active connection and rule authorization to the Cloud Firestore database instance.
 * When userId is supplied, performs an authenticated server read against /users/{userId}
 * so permission-denied is accurately surfaced instead of masked as connected.
 */
export async function checkFirestoreConnection(userId?: string): Promise<FirestoreConnectionStatus> {
  const start = performance.now();
  const internalDb = db as { _databaseId?: { projectId?: string; database?: string } };
  const projectId = internalDb._databaseId?.projectId || 'daring-zenith-4g33w';
  const databaseId = internalDb._databaseId?.database || 'default';

  try {
    if (userId) {
      await getDocFromServer(doc(db, USERS_COL, userId));
      const latencyMs = Math.round(performance.now() - start);
      return {
        connected: true,
        networkReachable: true,
        rulesAuthorized: true,
        latencyMs,
        projectId,
        databaseId,
      };
    }

    await getDocFromServer(doc(db, '_health', 'ping'));
    const latencyMs = Math.round(performance.now() - start);
    return {
      connected: true,
      networkReachable: true,
      rulesAuthorized: null,
      latencyMs,
      projectId,
      databaseId,
    };
  } catch (error) {
    const latencyMs = Math.round(performance.now() - start);
    const code = (error as { code?: string })?.code || '';
    const msg = error instanceof Error ? error.message : String(error);
    const isPermissionDenied =
      code === 'permission-denied' ||
      msg.includes('permission-denied') ||
      msg.includes('Missing or insufficient permissions');
    const isNotFound = code === 'not-found' || msg.includes('not-found');

    if (userId) {
      if (isNotFound) {
        return {
          connected: true,
          networkReachable: true,
          rulesAuthorized: true,
          latencyMs,
          projectId,
          databaseId,
        };
      }
      if (isPermissionDenied) {
        return {
          connected: false,
          networkReachable: true,
          rulesAuthorized: false,
          latencyMs,
          projectId,
          databaseId,
          error: `permission-denied: Missing or insufficient permissions on database "${databaseId}". Publish firestore.rules in Firebase Console.`,
        };
      }
    } else if (isPermissionDenied || isNotFound) {
      // Unauthenticated probe reached the server and rules enforced default-deny as expected
      return {
        connected: true,
        networkReachable: true,
        rulesAuthorized: null,
        latencyMs,
        projectId,
        databaseId,
      };
    }

    return {
      connected: false,
      networkReachable: false,
      rulesAuthorized: userId ? false : null,
      latencyMs,
      projectId,
      databaseId,
      error: msg,
    };
  }
}

// =========================================================================
// 1. User Profile Management (/users/{userId})
// =========================================================================

const pendingProfileSaves = new Map<string, Promise<void>>();

export async function saveUserProfile(
  userId: string,
  profile: {
    fullName: string;
    email: string;
    preferredLanguage?: string;
    themePreference?: 'dark' | 'light' | 'system';
  }
): Promise<void> {
  const existingInFlight = pendingProfileSaves.get(userId);
  if (existingInFlight) {
    return existingInFlight;
  }

  const task = (async () => {
    const userRef = doc(db, USERS_COL, userId);
    try {
      const existingSnap = await getDocFromServer(userRef).catch(() => getDoc(userRef));
      if (existingSnap.exists()) {
        await updateDoc(userRef, {
          fullName: profile.fullName,
          preferredLanguage: profile.preferredLanguage || 'en',
          themePreference: profile.themePreference || 'dark',
          lastLoginAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(userRef, {
          userId,
          fullName: profile.fullName,
          email: profile.email,
          preferredLanguage: profile.preferredLanguage || 'en',
          themePreference: profile.themePreference || 'dark',
          createdAt: serverTimestamp(),
          lastLoginAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${userId}`);
    } finally {
      pendingProfileSaves.delete(userId);
    }
  })();

  pendingProfileSaves.set(userId, task);
  return task;
}

export async function getUserProfile(userId: string): Promise<UserProfileDoc | null> {
  const userRef = doc(db, USERS_COL, userId);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) return null;
    return snap.data() as UserProfileDoc;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${userId}`);
  }
}

// =========================================================================
// 2. User Preferences Management (/userPreferences/{userId})
// =========================================================================

export const DEFAULT_USER_PREFERENCES: Omit<UserPreferencesDoc, 'userId' | 'updatedAt'> = {
  theme: 'dark',
  language: 'en',
  appearancePreferences: {
    theme: 'dark',
    reducedMotion: false,
    textSize: 'normal',
    sidebarCollapsed: false,
  },
  anatomicalPreferences: {
    defaultMode: 'internal',
    transparentSkin: true,
    skinOpacity: 0.25,
    showLabels: true,
    explodedDistance: 0,
    modelQuality: 'high',
    cameraOrientation: 'anterior',
    autoRotate: false,
    autoRotateSpeed: 1.0,
    shadowQuality: 'high',
    animationSpeed: 1.0,
  },
  languagePreferences: {
    interfaceLanguage: 'en',
    explanationLanguage: 'en',
    assistantLanguage: 'en',
  },
  privacyPreferences: {
    retainOriginalFiles: false,
    allowAiAnalysis: true,
    saveChatHistory: true,
    enableLocalVaultOnly: false,
  },
};

export async function saveUserPreferences(
  userId: string,
  prefs: Partial<Omit<UserPreferencesDoc, 'userId' | 'updatedAt'>>
): Promise<void> {
  const prefRef = doc(db, PREFS_COL, userId);
  try {
    const existingSnap = await getDoc(prefRef);
    if (existingSnap.exists()) {
      await updateDoc(prefRef, {
        ...prefs,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(prefRef, {
        userId,
        ...DEFAULT_USER_PREFERENCES,
        ...prefs,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `userPreferences/${userId}`);
  }
}

export async function getUserPreferences(userId: string): Promise<UserPreferencesDoc | null> {
  const prefRef = doc(db, PREFS_COL, userId);
  try {
    const snap = await getDoc(prefRef);
    if (!snap.exists()) return null;
    return snap.data() as UserPreferencesDoc;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `userPreferences/${userId}`);
  }
}

// =========================================================================
// 3. Medical Report & Biomarker Atomic Batch Storage
// =========================================================================

export type SaveReportStage =
  | 'verifying'
  | 'preparing'
  | 'saving_metadata'
  | 'saving_parameters'
  | 'syncing_firestore'
  | 'preparing_analysis'
  | 'completed';

export interface SaveReportPayload {
  sourceMimeType?: string;
  reportId: string;
  ownerId: string;
  title: string;
  category: string;
  originalFilename: string;
  storageRef: string | null;
  retainOriginalFile: boolean;
  aiConsentGiven: boolean;
  reportDate: string;
  patientReference?: string;
  laboratoryName?: string;
  overallSummary: string;
  systemsAffected: string[];
  parameters: Array<{
    id?: string;
    name: string;
    abbreviation?: string;
    value: number | null;
    displayValue: string;
    unit: string;
    referenceRange: string;
    referenceMin?: number | null;
    referenceMax?: number | null;
    status: ParameterStatus;
    confidence?: number;
    sourcePage?: number;
    verificationStatus?: 'unverified' | 'verified' | 'flagged';
    system: string;
    organTarget: string;
    clinicalNote: string;
  }>;
  insights: Array<{
    id?: string;
    title: string;
    severity: 'informational' | 'attention' | 'priority';
    system: string;
    summary: string;
    relatedParameters: string[];
    physicianQuestions: string[];
  }>;
  followUpRecommendations: string[];
  onStage?: (stage: SaveReportStage) => void;
}

/**
 * Commits a full medical report atomically to Cloud Firestore:
 * 1. medicalReports document
 * 2. All reportParameters documents
 * 3. analysisResults document
 */
export async function createMedicalReportRecord(payload: SaveReportPayload): Promise<{ reportId: string; durationMs: number }> {
  const start = performance.now();
  requireOwner(payload.ownerId);
  if (payload.storageRef) validateDocumentPath(payload.storageRef, payload.reportId);

  payload.onStage?.('saving_metadata');
  const reportDocRef = doc(db, REPORTS_COL, payload.reportId);

  // Idempotent guard: if an earlier attempt with this reportId already committed, return success immediately
  const existingReport = await getDocFromServer(reportDocRef).catch(() => null);
  if (existingReport?.exists() && existingReport.data()?.ownerId === payload.ownerId) {
    payload.onStage?.('completed');
    return { reportId: payload.reportId, durationMs: Math.round(performance.now() - start) };
  }

  const batch = writeBatch(db);
  const analysisDocRef = doc(db, ANALYSIS_COL, `analysis-${payload.reportId}`);

  // Count parameters by status
  let normalCount = 0;
  let highCount = 0;
  let lowCount = 0;
  let unclassifiedCount = 0;
  let flaggedCount = 0;

  payload.parameters.forEach((p) => {
    if (p.status === 'optimal') normalCount++;
    else if (p.status === 'high') { highCount++; flaggedCount++; }
    else if (p.status === 'low') { lowCount++; flaggedCount++; }
    else if (p.status === 'critical' || p.status === 'borderline') { flaggedCount++; }
    else unclassifiedCount++;
  });

  // 1. medicalReports document (sanitized to firestore.rules bounds)
  batch.set(reportDocRef, {
    id: payload.reportId,
    ownerId: payload.ownerId,
    title: (payload.title || 'Laboratory Report').trim().slice(0, 160),
    category: (payload.category || 'General Laboratory Report').trim().slice(0, 50),
    sourceMimeType: (payload.sourceMimeType || 'application/octet-stream').slice(0, 120),
    originalFilename: (payload.originalFilename || 'report.pdf').slice(0, 255),
    storageRef: payload.storageRef,
    retainOriginalFile: payload.retainOriginalFile,
    aiConsentGiven: payload.aiConsentGiven,
    reportDate: /^\d{4}-\d{2}-\d{2}$/.test(payload.reportDate) ? payload.reportDate : new Date().toISOString().slice(0, 10),
    uploadDate: serverTimestamp(),
    processingStatus: 'completed',
    laboratoryName: (payload.laboratoryName || '').slice(0, 120),
    patientReference: (payload.patientReference || '').slice(0, 80),
    overallSummary: (payload.overallSummary || 'Report extracted and verified.').slice(0, 3000),
    systemsAffected: (payload.systemsAffected || []).slice(0, 15),
    totalBiomarkers: payload.parameters.length,
    flaggedBiomarkers: flaggedCount,
    updatedAt: serverTimestamp(),
  });

  // 2. reportParameters collection documents
  payload.onStage?.('saving_parameters');
  payload.parameters.forEach((param, idx) => {
    const paramId = `param-${payload.reportId}-${idx + 1}`;
    const paramDocRef = doc(db, PARAMS_COL, paramId);
    const rawConf = param.confidence ?? 0.95;
    const normalizedConf = rawConf > 1 ? Math.min(1, Math.max(0, rawConf / 100)) : Math.min(1, Math.max(0, rawConf));
    batch.set(paramDocRef, {
      id: paramId,
      reportId: payload.reportId,
      ownerId: payload.ownerId,
      name: (param.name || 'Biomarker').slice(0, 120),
      abbreviation: (param.abbreviation || '').slice(0, 20),
      value: typeof param.value === 'number' && Number.isFinite(param.value) ? param.value : null,
      displayValue: (param.displayValue || 'N/A').slice(0, 80),
      unit: (param.unit || '').slice(0, 40),
      referenceRange: (param.referenceRange || 'Not stated').slice(0, 80),
      referenceMin: param.referenceMin ?? null,
      referenceMax: param.referenceMax ?? null,
      status: param.status,
      confidence: normalizedConf,
      sourcePage: Math.max(1, Number(param.sourcePage) || 1),
      verificationStatus: param.verificationStatus || 'verified',
      system: param.system,
      organTarget: (param.organTarget || 'Systemic').slice(0, 100),
      clinicalNote: (param.clinicalNote || 'Verified laboratory parameter.').slice(0, 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // 3. analysisResults document
  payload.onStage?.('preparing_analysis');
  batch.set(analysisDocRef, {
    id: `analysis-${payload.reportId}`,
    reportId: payload.reportId,
    ownerId: payload.ownerId,
    totalParameters: payload.parameters.length,
    normalParameters: normalCount,
    highParameters: highCount,
    lowParameters: lowCount,
    unclassifiedParameters: unclassifiedCount,
    aiSummary: (payload.overallSummary || 'Report extracted and verified.').slice(0, 5000),
    insights: (payload.insights || []).slice(0, 25).map((ins, i) => ({
      id: ins.id || `insight-${payload.reportId}-${i + 1}`,
      title: ins.title,
      severity: ins.severity,
      system: ins.system,
      summary: ins.summary,
      relatedParameters: ins.relatedParameters,
      physicianQuestions: ins.physicianQuestions,
    })),
    followUpRecommendations: (payload.followUpRecommendations || []).slice(0, 20),
    analyzedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    payload.onStage?.('syncing_firestore');
    await Promise.race([
      batch.commit(),
      new Promise<never>((_, reject) =>
        setTimeout(
          () =>
            reject(
              new Error(
                'Cloud Firestore write timed out after 45 seconds. Please check your internet connection and click Retry Save.'
              )
            ),
          45000
        )
      ),
    ]);
    payload.onStage?.('completed');
    return { reportId: payload.reportId, durationMs: Math.round(performance.now() - start) };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `medicalReports/${payload.reportId}`);
  }
}

// =========================================================================
// 4. Querying & Retrieving User Reports
// =========================================================================

/**
 * Fetches all reports owned by the authenticated user, ordered by upload date descending.
 */
export async function getUserMedicalReports(userId: string): Promise<MedicalReportDoc[]> {
  requireOwner(userId);
  try {
    const q = query(
      collection(db, REPORTS_COL),
      where('ownerId', '==', userId)
    );
    const snap = await getDocs(q);
    const docs = snap.docs.map((d) => ({ ...d.data(), id: d.id }) as MedicalReportDoc);
    // Sort client-side by upload date
    return docs.sort((a, b) => {
      const aTime = a.uploadDate?.toMillis ? a.uploadDate.toMillis() : 0;
      const bTime = b.uploadDate?.toMillis ? b.uploadDate.toMillis() : 0;
      return bTime - aTime;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, REPORTS_COL);
  }
}

/**
 * Fetches all parameters associated with a report.
 */
export async function getReportParameters(reportId: string, userId: string): Promise<ReportParameterDoc[]> {
  try {
    const q = query(
      collection(db, PARAMS_COL),
      where('reportId', '==', reportId),
      where('ownerId', '==', userId)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ReportParameterDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, PARAMS_COL);
  }
}

/**
 * Fetches the analysis result associated with a report.
 */
export async function getReportAnalysis(reportId: string, userId: string): Promise<AnalysisResultDoc | null> {
  try {
    const q = query(
      collection(db, ANALYSIS_COL),
      where('reportId', '==', reportId),
      where('ownerId', '==', userId)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs[0].data() as AnalysisResultDoc;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, ANALYSIS_COL);
  }
}

/**
 * Fetches all user reports populated with their parameters and analysis,
 * formatted directly for the MedLens AI dashboard views.
 */
export async function getUserFullReports(userId: string): Promise<MedicalReport[]> {
  const reportDocs = await getUserMedicalReports(userId);
  if (reportDocs.length === 0) return [];

  const fullReports: MedicalReport[] = [];

  for (const rep of reportDocs) {
    const [params, analysis] = await Promise.all([
      getReportParameters(rep.id, userId),
      getReportAnalysis(rep.id, userId),
    ]);
    fullReports.push(convertDocToMedicalReport(rep, params, analysis));
  }

  return fullReports;
}

/**
 * Converts Firestore documents back into the UI's MedicalReport type.
 */
export function convertDocToMedicalReport(
  rep: MedicalReportDoc,
  params: ReportParameterDoc[],
  analysis: AnalysisResultDoc | null
): MedicalReport {
  const formattedParams: LabParameter[] = params.map((p) => {
    const canonical = normalizeParameterName(p.name);
    const comparison = classifyParameterValue(
      p.value,
      p.displayValue,
      p.referenceRange,
      p.unit,
      canonical?.canonicalName || p.name
    );

    return {
      id: p.id,
      verificationStatus: p.verificationStatus,
      name: p.name,
      canonicalName: canonical?.canonicalName || p.name,
      abbreviation: p.abbreviation || canonical?.abbreviation,
      category: canonical?.category || 'General Clinical Chemistry',
      value: p.value,
      displayValue: p.displayValue,
      unit: p.unit,
      referenceRange: p.referenceRange,
      referenceMin: p.referenceMin,
      referenceMax: p.referenceMax,
      status: p.status || comparison.status,
      classification: comparison.classification,
      system: p.system,
      organTarget: p.organTarget,
      clinicalNote: p.clinicalNote,
      explanation: canonical?.explanation,
    };
  });

  const formattedInsights: MedicalInsight[] = analysis
    ? analysis.insights.map((ins) => ({
        id: ins.id,
        title: ins.title,
        severity: ins.severity,
        system: ins.system as any,
        summary: ins.summary,
        relatedParameters: ins.relatedParameters,
        physicianQuestions: ins.physicianQuestions,
      }))
    : [];

  return {
    id: rep.id,
    ownerId: rep.ownerId,
    retainOriginalFile: rep.retainOriginalFile,
    unclassifiedNotes: rep.unclassifiedNotes || '',
    title: rep.title,
    reportDate: rep.reportDate,
    uploadedAt: rep.uploadDate?.toDate ? rep.uploadDate.toDate().toISOString() : '',
    sourceFileName: rep.originalFilename,
    sourceMimeType: rep.sourceMimeType || (rep.originalFilename?.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream'),
    category: rep.category || 'General Laboratory Report',
    storageRef: rep.storageRef || null,
    processingStatus: rep.processingStatus || 'completed',
    patientReference: rep.patientReference,
    laboratoryName: rep.laboratoryName,
    overallSummary: rep.overallSummary,
    systemsAffected: rep.systemsAffected as any,
    parameters: formattedParams,
    insights: formattedInsights,
    followUpRecommendations: analysis?.followUpRecommendations || [],
  };
}

// =========================================================================
// 5. Parameter Verification & Report Metadata Updates
// =========================================================================

export async function updateParameterVerification(
  parameterId: string,
  userId: string,
  status: 'unverified' | 'verified' | 'flagged'
): Promise<void> {
  const paramRef = doc(db, PARAMS_COL, parameterId);
  try {
    const snap = await getDoc(paramRef);
    if (!snap.exists() || snap.data()?.ownerId !== userId) {
      throw new Error('Parameter not found or unauthorized.');
    }
    await updateDoc(paramRef, {
      verificationStatus: status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reportParameters/${parameterId}`);
  }
}

/**
 * Updates editable metadata on a medical report document in Firestore with ownership validation.
 */
export async function updateMedicalReportMetadata(
  reportId: string,
  userId: string,
  updates: {
    title?: string;
    reportCategory?: ReportCategory | string;
    reportDate?: string;
    laboratoryName?: string;
    notes?: string;
  }
): Promise<void> {
  const reportRef = doc(db, REPORTS_COL, reportId);
  requireOwner(userId);
  if (updates.title !== undefined && (!updates.title.trim() || updates.title.trim().length > 160)) throw new Error('Title must contain 1–160 characters.');
  if (updates.reportCategory !== undefined && !REPORT_CATEGORIES.includes(updates.reportCategory as ReportCategory)) throw new Error('Select a valid report category.');
  if (updates.reportDate !== undefined && (!/^\d{4}-\d{2}-\d{2}$/.test(updates.reportDate) || new Date(updates.reportDate).toISOString().slice(0, 10) !== updates.reportDate)) throw new Error('Enter a valid report date.');
  if ((updates.notes?.length || 0) > 3000 || (updates.laboratoryName?.length || 0) > 120) throw new Error('Laboratory name or notes exceed the allowed length.');
  try {
    const snap = await getDoc(reportRef);
    if (!snap.exists() || snap.data()?.ownerId !== userId) {
      throw new Error('Report not found or permission denied.');
    }
    if (snap.data()?.deletionPending) throw new Error('This report is being deleted. Retry deletion to finish cleanup.');
    const cleanUpdates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.title !== undefined) cleanUpdates.title = updates.title.trim();
    if (updates.reportCategory !== undefined) cleanUpdates.category = updates.reportCategory;
    if (updates.reportDate !== undefined) cleanUpdates.reportDate = updates.reportDate;
    if (updates.laboratoryName !== undefined) cleanUpdates.laboratoryName = updates.laboratoryName.trim();
    if (updates.notes !== undefined) cleanUpdates.unclassifiedNotes = updates.notes;

    await updateDoc(reportRef, cleanUpdates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `medicalReports/${reportId}`);
  }
}

// =========================================================================
// 6. Permanent Report & Storage Deletion
// =========================================================================

/**
 * Permanently deletes a medical report and all associated records from Firestore
 * and Cloud Storage.
 */
export async function deleteMedicalReportRecord(reportId: string, userId: string): Promise<void> {
  requireOwner(userId);
  const reportRef = doc(db, REPORTS_COL, reportId);

  // 1. Check report ownership
  const reportSnap = await getDoc(reportRef);
  if (!reportSnap.exists() || reportSnap.data()?.ownerId !== userId) {
    throw new Error('Report not found or permission denied.');
  }
  const reportData = reportSnap.data() as MedicalReportDoc;
  await updateDoc(reportRef, { deletionPending: true, updatedAt: serverTimestamp() });

  // 2. Query all sub-records
  const [paramsSnap, analysisSnap, chatsSnap] = await Promise.all([
    getDocs(query(collection(db, PARAMS_COL), where('reportId', '==', reportId), where('ownerId', '==', userId))),
    getDocs(query(collection(db, ANALYSIS_COL), where('reportId', '==', reportId), where('ownerId', '==', userId))),
    getDocs(query(collection(db, CHATS_COL), where('reportId', '==', reportId), where('ownerId', '==', userId))),
  ]);

  // Storage first: preserve the reference on failure so deletion can be retried.
  if (reportData.storageRef) {
    validateDocumentPath(reportData.storageRef, reportId);
    await deleteReportDocument(reportData.storageRef);
  }
  // Bound each commit; retain the parent until every dependent record is removed.
  const children = [...paramsSnap.docs, ...analysisSnap.docs, ...chatsSnap.docs];
  for (let offset = 0; offset < children.length; offset += 450) {
    const batch = writeBatch(db);
    children.slice(offset, offset + 450).forEach(child => batch.delete(child.ref));
    await batch.commit();
  }
  await deleteDoc(reportRef);
}

/**
 * Permanently deletes all reports, parameters, and storage references for a user.
 */
export async function clearAllUserReports(userId: string): Promise<number> {
  const userReports = await getUserMedicalReports(userId);
  let count = 0;
  for (const rep of userReports) {
    await deleteMedicalReportRecord(rep.id, userId);
    count++;
  }
  return count;
}

// =========================================================================
// 7. Clinical Chat Sessions (/chatSessions/{sessionId})
// =========================================================================

export async function saveChatSession(
  sessionId: string,
  userId: string,
  reportId: string | null,
  messages: ChatMessageItem[]
): Promise<void> {
  const chatRef = doc(db, CHATS_COL, sessionId);
  try {
    let exists = false;
    try {
      const existingSnap = await getDoc(chatRef);
      exists = existingSnap.exists();
    } catch {
      // Firestore read rule requires existing().ownerId == uid, which denies getDoc on non-existent docs
      exists = false;
    }
    const cleanMessages = JSON.parse(JSON.stringify(messages || []));
    if (exists) {
      await updateDoc(chatRef, {
        messages: cleanMessages,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(chatRef, {
        id: sessionId,
        ownerId: userId,
        reportId: reportId ?? null,
        messages: cleanMessages,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `chatSessions/${sessionId}`);
  }
}

export async function getUserChatSessions(userId: string, reportId?: string | null): Promise<ChatSessionDoc[]> {
  try {
    const constraints = [where('ownerId', '==', userId)];
    if (reportId !== undefined) {
      constraints.push(where('reportId', '==', reportId));
    }
    const q = query(collection(db, CHATS_COL), ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ChatSessionDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, CHATS_COL);
  }
}

export async function deleteChatSession(sessionId: string, userId: string): Promise<void> {
  const chatRef = doc(db, CHATS_COL, sessionId);
  try {
    const snap = await getDoc(chatRef);
    if (snap.exists() && snap.data()?.ownerId === userId) {
      await deleteDoc(chatRef);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `chatSessions/${sessionId}`);
  }
}

// =========================================================================
// 8. Activity Records (/activityRecords/{activityId})
// =========================================================================

const ACTIVITY_COL = 'activityRecords';

export type ActivityType =
  | 'account_created'
  | 'report_uploaded'
  | 'ocr_completed'
  | 'report_analysis_completed'
  | 'report_updated'
  | 'report_deleted'
  | 'vault_cleared'
  | 'pdf_exported'
  | 'chat_session_started'
  | 'preferences_updated'
  | 'account_updated';

export interface ActivityRecord {
  id: string;
  ownerId: string;
  activityType: ActivityType;
  timestamp: Timestamp;
  metadata?: {
    reportId?: string;
    reportTitle?: string;
    parameterCount?: number;
    exportFormat?: string;
    sessionId?: string;
    changeDescription?: string;
  };
}

/**
 * Logs an immutable activity record for the authenticated user.
 * Does not store passwords, API keys, or raw medical document content.
 */
export async function logActivity(
  userId: string,
  activityType: ActivityType,
  metadata?: ActivityRecord['metadata']
): Promise<void> {
  if (!userId || auth.currentUser?.uid !== userId) return; // silently skip for guests
  const activityId = `act-${userId.slice(0, 8)}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const activityRef = doc(db, ACTIVITY_COL, activityId);
  try {
    await setDoc(activityRef, {
      id: activityId,
      ownerId: userId,
      activityType,
      timestamp: serverTimestamp(),
      ...(metadata ? { metadata } : {}),
    });
  } catch (err) {
    // Activity logging failure should never surface to the user
    console.warn('[Activity] Failed to log activity:', activityType, err);
  }
}

/**
 * Fetches the most recent activity records for a user (paginated).
 */
export async function getUserActivity(
  userId: string,
  limitCount = 20,
  afterTimestamp?: Timestamp
): Promise<ActivityRecord[]> {
  if (!userId || auth.currentUser?.uid !== userId) return [];
  try {
    const constraints: QueryConstraint[] = [
      where('ownerId', '==', userId),
      orderBy('timestamp', 'desc'),
      limit(limitCount),
    ];
    if (afterTimestamp) {
      constraints.splice(2, 0, startAfter(afterTimestamp));
    }
    const q = query(collection(db, ACTIVITY_COL), ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ActivityRecord);
  } catch (err) {
    console.warn('[Activity] Failed to fetch activity records:', err);
    return [];
  }
}

/**
 * Deletes all activity records for a user (used during account deletion or privacy data export).
 */
export async function clearUserActivity(userId: string): Promise<void> {
  if (!userId || auth.currentUser?.uid !== userId) return;
  try {
    const q = query(collection(db, ACTIVITY_COL), where('ownerId', '==', userId));
    const snap = await getDocs(q);
    for (let offset = 0; offset < snap.docs.length; offset += 450) {
      const batch = writeBatch(db);
      snap.docs.slice(offset, offset + 450).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (err) {
    console.warn('[Activity] Failed to clear activity records:', err);
  }
}

// =========================================================================
// 9. Real-Time Report Subscription (onSnapshot)
// =========================================================================

/**
 * Subscribes to real-time updates on the user's medical reports collection.
 * Returns an unsubscribe function; call it to cancel the listener.
 * onUpdate receives sorted reports each time the collection changes.
 * onError is called when the subscription encounters a permission or network error.
 */
export function subscribeToUserReports(
  userId: string,
  onUpdate: (reports: MedicalReportDoc[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  if (!userId) {
    onUpdate([]);
    return () => {};
  }
  const q = query(
    collection(db, REPORTS_COL),
    where('ownerId', '==', userId),
    orderBy('uploadDate', 'desc'),
    limit(200) // Safety cap: no single user should exceed 200 reports in a session
  );
  return onSnapshot(
    q,
    { includeMetadataChanges: false },
    (snap) => {
      const docs = snap.docs.map((d) => ({ ...d.data(), id: d.id }) as MedicalReportDoc);
      onUpdate(docs);
    },
    (error) => {
      console.warn('[Firestore] Report subscription error:', error.message);
      onError(error);
    }
  );
}

/**
 * Subscribes to real-time updates on a user's preferences document.
 */
export function subscribeToUserPreferences(
  userId: string,
  onUpdate: (prefs: UserPreferencesDoc | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  if (!userId) {
    onUpdate(null);
    return () => {};
  }
  const prefRef = doc(db, PREFS_COL, userId);
  return onSnapshot(
    prefRef,
    (snap) => {
      onUpdate(snap.exists() ? (snap.data() as UserPreferencesDoc) : null);
    },
    (error) => {
      console.warn('[Firestore] Preferences subscription error:', error.message);
      onError?.(error);
    }
  );
}

// =========================================================================
// 10. Report Pagination (server-side cursor)
// =========================================================================

export interface PaginatedReportsResult {
  reports: MedicalReportDoc[];
  hasMore: boolean;
  lastTimestamp: Timestamp | null;
}

/**
 * Fetches a paginated page of medical reports for a user, ordered by upload date.
 * Pass lastTimestamp from the previous result to get the next page.
 */
export async function getUserReportsPaginated(
  userId: string,
  pageSize = 20,
  afterTimestamp?: Timestamp | null
): Promise<PaginatedReportsResult> {
  requireOwner(userId);
  try {
    const constraints: QueryConstraint[] = [
      where('ownerId', '==', userId),
      orderBy('uploadDate', 'desc'),
      limit(pageSize + 1), // fetch one extra to detect hasMore
    ];
    if (afterTimestamp) {
      constraints.splice(2, 0, startAfter(afterTimestamp));
    }
    const q = query(collection(db, REPORTS_COL), ...constraints);
    const snap = await getDocs(q);
    const hasMore = snap.docs.length > pageSize;
    const docs = snap.docs
      .slice(0, pageSize)
      .map((d) => ({ ...d.data(), id: d.id }) as MedicalReportDoc);
    const lastTimestamp = docs.length > 0 ? (docs[docs.length - 1].uploadDate ?? null) : null;
    return { reports: docs, hasMore, lastTimestamp };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, REPORTS_COL);
  }
}

// =========================================================================
// 11. User Profile Update (from Settings)
// =========================================================================

/**
 * Updates the user's display name in both Firebase Auth profile and Firestore.
 * Does not touch email (Firebase Auth email change requires re-authentication).
 */
export async function updateUserProfileName(
  userId: string,
  fullName: string
): Promise<void> {
  if (!fullName || fullName.trim().length < 1 || fullName.trim().length > 100) {
    throw new Error('Display name must be between 1 and 100 characters.');
  }
  const userRef = doc(db, USERS_COL, userId);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      throw new Error('User profile not found. Please sign out and sign in again.');
    }
    if (snap.data()?.userId !== userId) {
      throw new Error('Profile ownership mismatch.');
    }
    await updateDoc(userRef, {
      fullName: fullName.trim(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
  }
}

// =========================================================================
// 12. Full Account Data Export (Privacy: GDPR-style)
// =========================================================================

export interface UserDataExport {
  profile: UserProfileDoc | null;
  preferences: UserPreferencesDoc | null;
  reports: MedicalReportDoc[];
  parameters: ReportParameterDoc[];
  analysisResults: AnalysisResultDoc[];
  chatSessions: ChatSessionDoc[];
  activityRecords: ActivityRecord[];
  exportedAt: string;
}

/**
 * Exports all Firestore data for a user (for privacy/GDPR compliance).
 * Returns a structured JSON-serializable object.
 */
export async function exportAllUserData(userId: string): Promise<UserDataExport> {
  requireOwner(userId);

  const [profile, preferences, reportDocs, paramSnap, analysisSnap, chatSnap, activitySnap] =
    await Promise.all([
      getUserProfile(userId),
      getUserPreferences(userId),
      getUserMedicalReports(userId),
      getDocs(query(collection(db, PARAMS_COL), where('ownerId', '==', userId))),
      getDocs(query(collection(db, ANALYSIS_COL), where('ownerId', '==', userId))),
      getDocs(query(collection(db, CHATS_COL), where('ownerId', '==', userId))),
      getDocs(query(collection(db, ACTIVITY_COL), where('ownerId', '==', userId), orderBy('timestamp', 'desc'), limit(500))),
    ]);

  return {
    profile,
    preferences,
    reports: reportDocs,
    parameters: paramSnap.docs.map((d) => d.data() as ReportParameterDoc),
    analysisResults: analysisSnap.docs.map((d) => d.data() as AnalysisResultDoc),
    chatSessions: chatSnap.docs.map((d) => d.data() as ChatSessionDoc),
    activityRecords: activitySnap.docs.map((d) => d.data() as ActivityRecord),
    exportedAt: new Date().toISOString(),
  };
}

// =========================================================================
// 13. Report Search & Filter (Firestore-side where possible)
// =========================================================================

/**
 * Searches reports by category using Firestore-side filtering.
 * Title/lab/date filtering is performed client-side (no full-text index).
 */
export async function getUserReportsByCategory(
  userId: string,
  category: string
): Promise<MedicalReportDoc[]> {
  requireOwner(userId);
  try {
    const q = query(
      collection(db, REPORTS_COL),
      where('ownerId', '==', userId),
      where('category', '==', category),
      orderBy('uploadDate', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...d.data(), id: d.id }) as MedicalReportDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, REPORTS_COL);
  }
}

// =========================================================================
// 14. Complete Account Data Purge (Account Deletion)
// =========================================================================

/**
 * Purges all Firestore documents owned by the user (reports, parameters,
 * analyses, chat sessions, activity records, preferences, and user profile).
 * Must be called while the user is still authenticated before deleteUser().
 */
export async function purgeAllUserFirestoreData(userId: string): Promise<void> {
  requireOwner(userId);
  await clearAllUserReports(userId);

  const [chatsSnap, activitySnap] = await Promise.all([
    getDocs(query(collection(db, CHATS_COL), where('ownerId', '==', userId))),
    getDocs(query(collection(db, ACTIVITY_COL), where('ownerId', '==', userId))),
  ]);

  const toDelete = [...chatsSnap.docs, ...activitySnap.docs];
  for (let offset = 0; offset < toDelete.length; offset += 450) {
    const batch = writeBatch(db);
    toDelete.slice(offset, offset + 450).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }

  await Promise.all([
    deleteDoc(doc(db, PREFS_COL, userId)).catch(() => undefined),
    deleteDoc(doc(db, USERS_COL, userId)).catch(() => undefined),
  ]);
}

