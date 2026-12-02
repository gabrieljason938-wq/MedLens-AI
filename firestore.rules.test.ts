/**
 * Security Rules Verification Specification for MedLens AI 3D Annotations
 * Verifies the "Dirty Dozen" adversarial payloads against firestore.rules.
 *
 * Run against Firebase Emulator Suite with @firebase/rules-unit-testing:
 *   firebase emulators:exec --only firestore "npx tsx firestore.rules.test.ts"
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: { uid: string; emailVerified: boolean } | null;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const VALID_ANNOTATION_BASE = {
  visibility: 'shared',
  authorId: 'user_alice',
  authorName: 'Dr. Alice Chen',
  meshName: 'Left_ventricle',
  organDisplayName: 'Left ventricle',
  layerId: 'cardiovascular',
  system: 'cardiovascular',
  position: { x: 0.04, y: 1.26, z: 0.08 },
  title: 'Left Ventricular Apex',
  note: 'Thickest myocardial wall responsible for systemic arterial ejection.',
  category: 'anatomy',
  status: 'open',
  reviewedBy: '',
};

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unverified Email Spoofing',
    actor: { uid: 'user_alice', emailVerified: false },
    operation: 'create',
    path: 'annotations/ann_001',
    payload: { ...VALID_ANNOTATION_BASE },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Author Identity Spoofing',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'create',
    path: 'annotations/ann_002',
    payload: { ...VALID_ANNOTATION_BASE, authorId: 'user_bob' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Ghost Field on Create',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'create',
    path: 'annotations/ann_003',
    payload: { ...VALID_ANNOTATION_BASE, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Ghost Field on Update',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'update',
    path: 'annotations/ann_existing_open',
    payload: { title: 'Updated', isVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Client Timestamp Forgery',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'create',
    path: 'annotations/ann_005',
    payload: {
      ...VALID_ANNOTATION_BASE,
      createdAt: new Date('2020-01-01T00:00:00Z'),
      updatedAt: new Date('2020-01-01T00:00:00Z'),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Path Variable ID Poisoning',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'create',
    path: 'annotations/bad$id!with@chars',
    payload: { ...VALID_ANNOTATION_BASE },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Oversized Note Denial of Wallet',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'create',
    path: 'annotations/ann_007',
    payload: { ...VALID_ANNOTATION_BASE, note: 'A'.repeat(2500) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Cross-User Private Annotation Read',
    actor: { uid: 'user_bob', emailVerified: true },
    operation: 'get',
    path: 'annotations/ann_alice_private',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Unauthorized Tier-1 Edit by Collaborator',
    actor: { uid: 'user_bob', emailVerified: true },
    operation: 'update',
    path: 'annotations/ann_alice_shared_open',
    payload: { title: 'Tampered Title', note: 'Tampered Note' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Terminal State Tampering After Reviewed',
    actor: { uid: 'user_alice', emailVerified: true },
    operation: 'update',
    path: 'annotations/ann_alice_reviewed',
    payload: { title: 'Post-Review Edit' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value Poisoning on Collaborator Review',
    actor: { uid: 'user_bob', emailVerified: true },
    operation: 'update',
    path: 'annotations/ann_alice_shared_open',
    payload: { status: 'reviewed', reviewedBy: 12345 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Orphaned or Mismatched Comment Parent',
    actor: { uid: 'user_bob', emailVerified: true },
    operation: 'create',
    path: 'annotations/nonexistent_parent/comments/c_001',
    payload: {
      annotationId: 'nonexistent_parent',
      annotationVisibility: 'shared',
      annotationAuthorId: 'user_alice',
      authorId: 'user_bob',
      authorName: 'Dr. Bob Patel',
      body: 'Orphaned reply attempt',
    },
    expected: 'PERMISSION_DENIED',
  },
];
