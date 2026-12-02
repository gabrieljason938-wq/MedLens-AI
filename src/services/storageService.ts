import { deleteObject, getBlob, ref, uploadBytes } from 'firebase/storage';
import { auth, storage } from '../firebase';

export function validateDocumentPath(storagePath: string, reportId?: string): void {
  const uid = auth.currentUser?.uid;
  const parts = storagePath.split('/');
  if (!uid || parts.length !== 5 || parts[0] !== 'users' || parts[1] !== uid ||
      parts[2] !== 'reports' || !parts[3] || !parts[4] ||
      parts.some(part => part === '.' || part === '..') || (reportId && parts[3] !== reportId)) {
    throw new Error('Document not found or permission denied.');
  }
}

export interface StorageUploadResult {
  storagePath: string;
  fileName: string;
  sizeBytes: number;
  contentType: string;
}

/**
 * Uploads an original medical document file to the user's private scoped storage folder.
 * Storage path: users/{userId}/reports/{reportId}/{sanitizedFileName}
 *
 * Scoped strictly by storage.rules so only the authenticated owner can access it.
 */
export async function uploadReportDocument(
  userId: string,
  reportId: string,
  file: File
): Promise<StorageUploadResult> {
  if (!userId || auth.currentUser?.uid !== userId) {
    throw new Error('Authentication required to upload report document.');
  }
  if (!reportId) {
    throw new Error('Report identifier required for document storage.');
  }

  // Sanitize filename to prevent directory traversal
  const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `users/${userId}/reports/${reportId}/${sanitizedName}`;
  validateDocumentPath(storagePath, reportId);
  const fileRef = ref(storage, storagePath);

  const metadata = {
    contentType: file.type || 'application/octet-stream',
    customMetadata: {
      ownerId: userId,
      reportId,
      originalName: file.name,
      uploadedAt: new Date().toISOString(),
    },
  };

  const uploadSnapshot = await Promise.race([
    uploadBytes(fileRef, file, metadata),
    new Promise<never>((_, reject) =>
      setTimeout(
        () =>
          reject(
            new Error(
              'Cloud Storage upload timed out after 15 seconds. Uncheck "Retain original file" to save structured parameters directly to Firestore.'
            )
          ),
        15000
      )
    ),
  ]);

  return {
    storagePath,
    fileName: sanitizedName,
    sizeBytes: uploadSnapshot.metadata.size,
    contentType: uploadSnapshot.metadata.contentType || file.type,
  };
}

/**
 * Generates an authorized download URL for the authenticated document owner.
 * Note: Storage rules strictly enforce ownership.
 */
export async function getSecureDocumentDownloadUrl(storagePath: string, reportId?: string): Promise<string> {
  validateDocumentPath(storagePath, reportId);
  // Authenticated SDK read; never expose a reusable Firebase download token.
  return URL.createObjectURL(await getBlob(ref(storage, storagePath)));
}

/**
 * Permanently deletes a medical document from Cloud Storage when a report is deleted.
 */
export async function deleteReportDocument(storagePath: string): Promise<void> {
  if (!storagePath) return;
  validateDocumentPath(storagePath);
  try {
    const fileRef = ref(storage, storagePath);
    await deleteObject(fileRef);
  } catch (error) {
    // If the file does not exist, consider it already deleted
    const code = (error as { code?: string })?.code;
    if (code === 'storage/object-not-found') {
      return;
    }
    throw error;
  }
}
