export type NavRoute =
  | 'landing'
  | 'auth'
  | 'overview'
  | 'upload'
  | 'analysis'
  | 'anatomy'
  | 'insights'
  | 'assistant'
  | 'trends'
  | 'compare'
  | 'vault'
  | 'settings'
  | 'privacy'
  | 'terms';

export type AnatomicalSystemId =
  | 'cardiovascular'
  | 'hepatic'
  | 'renal'
  | 'pulmonary'
  | 'endocrine'
  | 'hematologic'
  | 'metabolic'
  | 'neurological'
  | 'musculoskeletal'
  | 'immune';

export type ParameterStatus = 'optimal' | 'borderline' | 'high' | 'low' | 'critical';

export type ReferenceClassification =
  | 'within_range'
  | 'above_range'
  | 'below_range'
  | 'outside_range'
  | 'unclassified'
  | 'requires_verification';

export type ReportCategory =
  | 'Complete Blood Count'
  | 'Lipid Profile'
  | 'Kidney Function Test'
  | 'Liver Function Test'
  | 'Thyroid Function Test'
  | 'Blood Glucose Test'
  | 'Vitamin Test'
  | 'Urinalysis'
  | 'General Laboratory Report'
  | 'Other Reports';

export const REPORT_CATEGORIES: ReportCategory[] = [
  'Complete Blood Count',
  'Lipid Profile',
  'Kidney Function Test',
  'Liver Function Test',
  'Thyroid Function Test',
  'Blood Glucose Test',
  'Vitamin Test',
  'Urinalysis',
  'General Laboratory Report',
  'Other Reports',
];

export type LaboratoryCategory =
  | 'Complete Blood Count'
  | 'Blood glucose tests'
  | 'Lipid profile'
  | 'Liver function tests'
  | 'Kidney function tests'
  | 'Thyroid function tests'
  | 'Electrolyte tests'
  | 'Vitamin tests'
  | 'Urinalysis'
  | 'General Clinical Chemistry';

export interface ParameterExplanation {
  terminology: string;
  normalFunction: string;
  implication: string;
}

export interface UnitConversionDetail {
  originalValue: number;
  originalUnit: string;
  convertedValue: number;
  targetUnit: string;
  factor: number;
}

export interface LabParameter {
  verificationStatus?: 'unverified' | 'verified' | 'flagged';
  id: string;
  name: string;
  canonicalName?: string;
  abbreviation?: string;
  category?: LaboratoryCategory;
  value: number | null;
  displayValue: string;
  unit: string;
  referenceRange: string;
  referenceMin?: number | null;
  referenceMax?: number | null;
  status: ParameterStatus;
  classification?: ReferenceClassification;
  qualitativeResult?: string;
  conversion?: UnitConversionDetail;
  system: AnatomicalSystemId;
  organTarget: string;
  clinicalNote: string;
  explanation?: ParameterExplanation;
  sourcePage?: number | string;
  whatItMeasures?: string;
  whyTested?: string;
  influencingFactors?: string[];
  simpleExplanation?: string;
  technicalExplanation?: string;
}

export interface ParameterInterpretationItem {
  parameterName: string;
  canonicalName?: string;
  value: string;
  unit: string;
  referenceRange: string;
  status: ParameterStatus;
  classification: ReferenceClassification;
  system: AnatomicalSystemId;
  organTarget: string;
  sourcePage?: number | string;
  whatItMeasures: string;
  whyTested: string;
  influencingFactors: string[];
  simpleExplanation: string;
  technicalExplanation: string;
  physicianGuidance: string;
}

export interface ReportAiInterpretation {
  reportId: string;
  mode: 'simple' | 'technical';
  executiveSummary: string;
  keyFindings: string[];
  abnormalFindingsSummary: string[];
  parameterExplanations: ParameterInterpretationItem[];
  generalHealthEducation: Array<{
    title: string;
    category: string;
    content: string;
    systems: AnatomicalSystemId[];
  }>;
  physicianDiscussionQuestions: Array<{
    category: string;
    question: string;
  }>;
  reportLimitations: string[];
  uncertainFindings: string[];
  generatedAt: string;
}

export interface MedicalInsight {
  id: string;
  title: string;
  severity: 'informational' | 'attention' | 'priority';
  system: AnatomicalSystemId;
  summary: string;
  relatedParameters: string[];
  physicianQuestions: string[];
}

export interface MedicalReport {
  ownerId?: string;
  retainOriginalFile?: boolean;
  id: string;
  title: string;
  reportDate: string;
  uploadedAt: string;
  sourceFileName: string;
  sourceMimeType: string;
  category?: ReportCategory | string;
  storageRef?: string | null;
  processingStatus?: 'pending' | 'processing' | 'completed' | 'failed' | 'verified' | 'attention';
  laboratoryName?: string;
  patientReference?: string;
  patientAge?: number;
  patientSex?: 'male' | 'female' | 'other';
  overallSummary: string;
  unclassifiedNotes?: string;
  systemsAffected: AnatomicalSystemId[];
  parameters: LabParameter[];
  insights: MedicalInsight[];
  followUpRecommendations: string[];
  interpretations?: {
    simple?: ReportAiInterpretation;
    technical?: ReportAiInterpretation;
  };
  activeInterpretationMode?: 'simple' | 'technical';
}

export interface ComparisonDelta {
  name: string;
  unit: string;
  system: AnatomicalSystemId;
  baselineValue: string;
  currentValue: string;
  baselineStatus: ParameterStatus | 'unknown';
  currentStatus: ParameterStatus | 'unknown';
  deltaText: string;
  direction: 'improved' | 'worsened' | 'unchanged' | 'changed';
}

export interface ComparisonResult {
  baselineReportId: string;
  currentReportId: string;
  executiveSummary: string;
  systemShifts: Array<{
    system: AnatomicalSystemId;
    trend: 'improved' | 'stable' | 'attention';
    note: string;
  }>;
  parameterDeltas: ComparisonDelta[];
}

export interface AnatomyModelAsset {
  id: string;
  name: string;
  url: string;
  source: 'uploaded' | 'configured' | 'server';
  sizeBytes?: number;
  loadedAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  type: 'analysis' | 'alert' | 'system';
  read: boolean;
  targetRoute?: NavRoute;
}

export interface WorkspaceSettings {
  clinicianName: string;
  clinicianRole: string;
  institution: string;
  unitPreference: 'conventional' | 'si';
  modelAssetUrl: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  referencedParameters?: string[];
  isStreaming?: boolean;
  isUrgent?: boolean;
  error?: boolean;
}

export interface SelectedOrganInfo {
  rawName: string;
  displayName: string;
  layerId: string;
  system: AnatomicalSystemId;
  meshUuid: string;
  center: [number, number, number];
  radius: number;
}

export interface AnatomicalLayerState {
  id: string;
  label: string;
  visible: boolean;
  opacity: number;
  meshCount: number;
  loaded: boolean;
  loading: boolean;
  error: string | null;
}

export type AnnotationVisibility = 'shared' | 'private';
export type AnnotationCategory = 'anatomy' | 'clinical' | 'pathology' | 'question';
export type AnnotationStatus = 'open' | 'reviewed';

export interface AnatomicalAnnotation {
  id: string;
  visibility: AnnotationVisibility;
  authorId: string;
  authorName: string;
  meshName: string;
  organDisplayName: string;
  layerId: string;
  system: AnatomicalSystemId;
  position: {
    x: number;
    y: number;
    z: number;
  };
  title: string;
  note: string;
  category: AnnotationCategory;
  status: AnnotationStatus;
  reviewedBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AnnotationComment {
  id: string;
  annotationId: string;
  annotationVisibility: AnnotationVisibility;
  annotationAuthorId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PinDraftAnchor {
  meshName: string;
  organDisplayName: string;
  layerId: string;
  system: AnatomicalSystemId;
  position: {
    x: number;
    y: number;
    z: number;
  };
}

export interface DetailedParameterDelta {
  name: string;
  canonicalName: string;
  category: LaboratoryCategory | string;
  system: AnatomicalSystemId;
  organTarget: string;
  unit: string;
  previousValue: number | null;
  currentValue: number | null;
  displayPreviousValue: string;
  displayCurrentValue: string;
  absoluteChange: number | null;
  percentageChange: number | null;
  direction: 'increased' | 'decreased' | 'unchanged' | 'newly_available' | 'missing' | 'non_comparable';
  previousReferenceRange: string;
  currentReferenceRange: string;
  referenceRangeChanged: boolean;
  previousStatus: ParameterStatus;
  currentStatus: ParameterStatus;
  statusShift: 'stable_normal' | 'improved' | 'worsened' | 'stable_abnormal' | 'new' | 'omitted' | 'unclassified';
  nonComparableReason?: string;
  unitConversion?: UnitConversionDetail;
}

export interface DetailedReportComparison {
  earlierReport: MedicalReport;
  laterReport: MedicalReport;
  comparedAt: string;
  totalEarlierParameters: number;
  totalLaterParameters: number;
  comparableCount: number;
  increasedCount: number;
  decreasedCount: number;
  unchangedCount: number;
  newlyAvailableCount: number;
  missingCount: number;
  nonComparableCount: number;
  deltas: DetailedParameterDelta[];
  aiSummary: {
    executiveOverview: string;
    keyDifferences: string[];
    statusTransitionsSummary: string;
    physicianDiscussionQuestions: string[];
  };
}


