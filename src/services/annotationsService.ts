import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AnatomicalAnnotation,
  AnatomicalSystemId,
  AnnotationCategory,
  AnnotationComment,
  AnnotationVisibility,
} from '../types/medical';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const ANNOTATION_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]{1,128}$/,
  authorNameMax: 80,
  meshNameMax: 160,
  organDisplayNameMax: 120,
  titleMax: 100,
  noteMax: 1000,
  reviewedByMax: 80,
  commentBodyMax: 600,
  coordMin: -10,
  coordMax: 10,
} as const;

const VALID_LAYERS = new Set([
  'visceral',
  'cardiovascular',
  'lymphoid',
  'joints',
  'body',
  'skeletal',
  'nervous',
  'muscular',
  'custom',
]);

const VALID_SYSTEMS = new Set<AnatomicalSystemId>([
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

const VALID_CATEGORIES = new Set<AnnotationCategory>([
  'anatomy',
  'clinical',
  'pathology',
  'question',
]);

function generateSafeId(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}_${raw}`.slice(0, 64);
}

function clampCoord(val: number): number {
  if (!Number.isFinite(val)) return 0;
  const clamped = Math.max(ANNOTATION_LIMITS.coordMin, Math.min(ANNOTATION_LIMITS.coordMax, val));
  return Math.round(clamped * 10000) / 10000;
}

function sanitizeText(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function getSafeAuthorName(user: User, fallbackName?: string): string {
  const candidate = (user.displayName || fallbackName || 'Clinical Reviewer').trim();
  const safe = candidate.slice(0, ANNOTATION_LIMITS.authorNameMax);
  return safe.length > 0 ? safe : 'Clinical Reviewer';
}

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function parseAnnotationDoc(id: string, data: Record<string, unknown>): AnatomicalAnnotation {
  const pos = (data.position as { x?: unknown; y?: unknown; z?: unknown } | undefined) || {};
  const rawSys = String(data.system || 'metabolic') as AnatomicalSystemId;
  const rawCat = String(data.category || 'anatomy') as AnnotationCategory;
  const rawVis = data.visibility === 'private' ? 'private' : 'shared';
  const rawStatus = data.status === 'reviewed' ? 'reviewed' : 'open';

  return {
    id,
    visibility: rawVis,
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'Clinical Reviewer'),
    meshName: String(data.meshName || 'Structure'),
    organDisplayName: String(data.organDisplayName || 'Anatomical Structure'),
    layerId: String(data.layerId || 'visceral'),
    system: VALID_SYSTEMS.has(rawSys) ? rawSys : 'metabolic',
    position: {
      x: typeof pos.x === 'number' && Number.isFinite(pos.x) ? pos.x : 0,
      y: typeof pos.y === 'number' && Number.isFinite(pos.y) ? pos.y : 1,
      z: typeof pos.z === 'number' && Number.isFinite(pos.z) ? pos.z : 0,
    },
    title: String(data.title || 'Untitled Annotation'),
    note: String(data.note || ''),
    category: VALID_CATEGORIES.has(rawCat) ? rawCat : 'anatomy',
    status: rawStatus,
    reviewedBy: String(data.reviewedBy || ''),
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

function parseCommentDoc(id: string, data: Record<string, unknown>): AnnotationComment {
  return {
    id,
    annotationId: String(data.annotationId || ''),
    annotationVisibility: data.annotationVisibility === 'private' ? 'private' : 'shared',
    annotationAuthorId: String(data.annotationAuthorId || ''),
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'Clinical Reviewer'),
    body: String(data.body || ''),
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export function subscribeToAnnotations(
  userId: string,
  onUpdate: (annotations: AnatomicalAnnotation[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const sharedMap = new Map<string, AnatomicalAnnotation>();
  const mineMap = new Map<string, AnatomicalAnnotation>();

  const emitMerged = () => {
    const merged = new Map<string, AnatomicalAnnotation>();
    for (const [k, v] of sharedMap.entries()) merged.set(k, v);
    for (const [k, v] of mineMap.entries()) merged.set(k, v);
    const list = Array.from(merged.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
    onUpdate(list);
  };

  const sharedQuery = query(collection(db, 'annotations'), where('visibility', '==', 'shared'));
  const mineQuery = query(collection(db, 'annotations'), where('authorId', '==', userId));

  const unsubShared = onSnapshot(
    sharedQuery,
    (snapshot) => {
      sharedMap.clear();
      snapshot.forEach((docSnap) => {
        sharedMap.set(docSnap.id, parseAnnotationDoc(docSnap.id, docSnap.data()));
      });
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'annotations');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  const unsubMine = onSnapshot(
    mineQuery,
    (snapshot) => {
      mineMap.clear();
      snapshot.forEach((docSnap) => {
        mineMap.set(docSnap.id, parseAnnotationDoc(docSnap.id, docSnap.data()));
      });
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'annotations');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  return () => {
    unsubShared();
    unsubMine();
  };
}

export interface CreateAnnotationInput {
  user: User;
  fallbackAuthorName?: string;
  visibility: AnnotationVisibility;
  meshName: string;
  organDisplayName: string;
  layerId: string;
  system: AnatomicalSystemId;
  position: { x: number; y: number; z: number };
  title: string;
  note: string;
  category: AnnotationCategory;
}

export async function createAnnotation(input: CreateAnnotationInput): Promise<string> {
  const title = sanitizeText(input.title, ANNOTATION_LIMITS.titleMax);
  const note = sanitizeText(input.note, ANNOTATION_LIMITS.noteMax);
  if (!title) throw new Error('Annotation title is required.');
  if (!note) throw new Error('Educational note text is required.');

  const meshName = sanitizeText(input.meshName || 'Structure', ANNOTATION_LIMITS.meshNameMax) || 'Structure';
  const organDisplayName =
    sanitizeText(input.organDisplayName || 'Anatomical Structure', ANNOTATION_LIMITS.organDisplayNameMax) ||
    'Anatomical Structure';
  const layerId = VALID_LAYERS.has(input.layerId) ? input.layerId : 'custom';
  const system: AnatomicalSystemId = VALID_SYSTEMS.has(input.system) ? input.system : 'metabolic';
  const category: AnnotationCategory = VALID_CATEGORIES.has(input.category) ? input.category : 'anatomy';
  const visibility: AnnotationVisibility = input.visibility === 'private' ? 'private' : 'shared';

  const annotationId = generateSafeId('ann');
  const path = `annotations/${annotationId}`;

  const payload = {
    visibility,
    authorId: input.user.uid,
    authorName: getSafeAuthorName(input.user, input.fallbackAuthorName),
    meshName,
    organDisplayName,
    layerId,
    system,
    position: {
      x: clampCoord(input.position.x),
      y: clampCoord(input.position.y),
      z: clampCoord(input.position.z),
    },
    title,
    note,
    category,
    status: 'open' as const,
    reviewedBy: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'annotations', annotationId), payload);
    return annotationId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAnnotationContent(
  annotationId: string,
  updates: {
    title: string;
    note: string;
    category: AnnotationCategory;
  }
): Promise<void> {
  const title = sanitizeText(updates.title, ANNOTATION_LIMITS.titleMax);
  const note = sanitizeText(updates.note, ANNOTATION_LIMITS.noteMax);
  if (!title) throw new Error('Annotation title cannot be empty.');
  if (!note) throw new Error('Educational note cannot be empty.');
  const category: AnnotationCategory = VALID_CATEGORIES.has(updates.category) ? updates.category : 'anatomy';

  const path = `annotations/${annotationId}`;
  try {
    await updateDoc(doc(db, 'annotations', annotationId), {
      title,
      note,
      category,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAnnotationReviewed(
  annotationId: string,
  user: User,
  fallbackAuthorName?: string
): Promise<void> {
  const reviewedBy = getSafeAuthorName(user, fallbackAuthorName).slice(
    0,
    ANNOTATION_LIMITS.reviewedByMax
  );
  const path = `annotations/${annotationId}`;
  try {
    await updateDoc(doc(db, 'annotations', annotationId), {
      status: 'reviewed',
      reviewedBy,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAnnotationWithComments(
  annotation: AnatomicalAnnotation,
  userId: string
): Promise<void> {
  const commentsPath = `annotations/${annotation.id}/comments`;
  try {
    const commentsQuery =
      annotation.visibility === 'shared'
        ? query(collection(db, 'annotations', annotation.id, 'comments'), where('annotationVisibility', '==', 'shared'))
        : query(collection(db, 'annotations', annotation.id, 'comments'), where('annotationAuthorId', '==', userId));

    const snap = await getDocs(commentsQuery);
    for (const cDoc of snap.docs) {
      await deleteDoc(doc(db, 'annotations', annotation.id, 'comments', cDoc.id));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, commentsPath);
  }

  const annotationPath = `annotations/${annotation.id}`;
  try {
    await deleteDoc(doc(db, 'annotations', annotation.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, annotationPath);
  }
}

export function subscribeToAnnotationComments(
  annotation: AnatomicalAnnotation,
  userId: string,
  onUpdate: (comments: AnnotationComment[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const commentsPath = `annotations/${annotation.id}/comments`;
  const commentsQuery =
    annotation.visibility === 'shared'
      ? query(
          collection(db, 'annotations', annotation.id, 'comments'),
          where('annotationVisibility', '==', 'shared')
        )
      : query(
          collection(db, 'annotations', annotation.id, 'comments'),
          where('annotationAuthorId', '==', userId)
        );

  return onSnapshot(
    commentsQuery,
    (snapshot) => {
      const list: AnnotationComment[] = [];
      snapshot.forEach((docSnap) => {
        list.push(parseCommentDoc(docSnap.id, docSnap.data()));
      });
      list.sort((a, b) => a.createdAtMs - b.createdAtMs);
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, commentsPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createAnnotationComment(input: {
  annotation: AnatomicalAnnotation;
  user: User;
  fallbackAuthorName?: string;
  body: string;
}): Promise<string> {
  const body = sanitizeText(input.body, ANNOTATION_LIMITS.commentBodyMax);
  if (!body) throw new Error('Review comment cannot be empty.');

  const commentId = generateSafeId('cmt');
  const path = `annotations/${input.annotation.id}/comments/${commentId}`;

  const payload = {
    annotationId: input.annotation.id,
    annotationVisibility: input.annotation.visibility,
    annotationAuthorId: input.annotation.authorId,
    authorId: input.user.uid,
    authorName: getSafeAuthorName(input.user, input.fallbackAuthorName),
    body,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'annotations', input.annotation.id, 'comments', commentId), payload);
    return commentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAnnotationComment(
  annotationId: string,
  commentId: string
): Promise<void> {
  const path = `annotations/${annotationId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'annotations', annotationId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
