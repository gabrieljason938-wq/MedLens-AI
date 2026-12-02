# MedLens AI — Cloud Firestore & Document Storage Architecture

This document defines the genuine database architecture, Cloud Storage integration, security rules, and data governance for **MedLens AI**.

## Personal vault and permanent deletion policy

The signed-in vault loads only `medicalReports` whose `ownerId` equals the current Firebase Auth UID, along with that owner's parameters and analysis. Demo reports appear only in an explicitly selected demo session. Shared legacy `data/reports.json` records have no trustworthy owner and are neither served nor automatically imported. Analysis API routes are stateless; authenticated clients save reviewed results through Firestore rules. Signing out clears the in-memory workspace, not the database. Renames, category, report date, laboratory and notes are saved before the interface reports success.

Original files are retained only when requested, at `users/{uid}/reports/{reportId}/{filename}`. The report stores the actual path, retention flag and MIME type. Preview and download use authenticated Storage SDK blob reads and short-lived browser object URLs; the vault never guesses paths or substitutes extracted JSON for an original document. Configure the bucket's CORS policy to allow GET requests from the application's exact deployed origins when using browser SDK downloads. Browser object URLs are released when no longer needed.

Permanent deletion requires confirmation. The service validates the active identity and stored owner, marks the report `deletionPending`, then removes its retained original. A missing original counts as already removed; other storage errors stop deletion and preserve the database reference. After storage succeeds, the service removes every owner-scoped parameter, analysis result and linked chat session in batches of at most 450, then deletes the report metadata last. Rules reject new parameters, analysis and linked chat writes while deletion is pending. Unrelated reports and chats without that report ID remain untouched.

Storage and Firestore cannot be deleted in one atomic transaction. Interrupted deletion may leave a pending report, possibly with its original or some dependent records already removed. Retry permanent deletion to complete cleanup; the interface does not report success or remove the report from its state until every step finishes. There is no trash or restore feature. Already downloaded copies, provider backups, and storage retention/soft-delete policies are outside this application deletion operation; configure provider lifecycle and backup retention separately. Failed report saves attempt to remove any just-uploaded original.

### Validation and deployment

Run `pnpm test:vault`, `pnpm lint`, `pnpm build`, and `pnpm exec eslint firestore.rules storage.rules`. The service tests use a deterministic Firestore/Storage adapter and cover metadata reload, identity changes, ownership rejection, cleanup exceeding 500 records, failures and retries. They do not replace deployed-rule or authenticated browser acceptance tests.

The existing project configuration identifies the database as Enterprise with Firestore Native access. Existing owner-scoped standard queries are retained for the app's cached workspace reads; filtering and pagination operate over the loaded personal records. For very large vaults, move filtering and pagination to indexed backend queries.

After Firebase CLI sign-in, deploy `firestore.rules` and `storage.rules` to the configured project and named database. The CLI expects the named database under the `database` key in `firebase.json`. Validate with two test accounts that one cannot read, edit, download or delete the other's records; verify saved metadata and deletion after refresh and sign-out/sign-in. Live validation and rule deployment require an authenticated Firebase CLI session.

---

## 1. Cloud Firestore Database Overview

MedLens AI connects to a native Cloud Firestore database instance configured in [`firebase-applet-config.json`](file:///C:/Users/Jason/antigravity/MedLens-AI/firebase-applet-config.json) and [`firebase.json`](file:///C:/Users/Jason/antigravity/MedLens-AI/firebase.json):

- **Project ID**: `daring-zenith-4g33w`
- **Database Instance ID**: `ai-studio-medlensai-5e6e7fbc-c60e-44ec-b9a8-eea19cb734e7`
- **Database Edition**: `ENTERPRISE` (`FIRESTORE_NATIVE`)
- **Storage Bucket**: `daring-zenith-4g33w.firebasestorage.app`

---

## 2. Database Collections & Data Models

### 1. `users` Collection
**Path:** `/users/{userId}`  
Stores authenticated workstation profile metadata. Scoped strictly to the document owner (`request.auth.uid == userId`).

| Field | Type | Required | Description / Constraints |
| :--- | :--- | :--- | :--- |
| `userId` | `string` | Yes | Unique Firebase Auth UID (immutable) |
| `fullName` | `string` | Yes | Clinician or patient full display name (1–100 chars) |
| `email` | `string` | Yes | Verified email address format |
| `preferredLanguage` | `string` | Yes | IETF language code (e.g. `'en'`) |
| `themePreference` | `string` | Yes | `'dark'` \| `'light'` \| `'system'` |
| `createdAt` | `timestamp` | Yes | Server-generated account creation timestamp (immutable) |
| `updatedAt` | `timestamp` | Yes | Server-generated last update timestamp |

---

### 2. `medicalReports` Collection
**Path:** `/medicalReports/{reportId}`  
Top-level metadata for parsed medical documents.

| Field | Type | Required | Description / Constraints |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Yes | Alphanumeric report ID |
| `ownerId` | `string` | Yes | Creator UID (`request.auth.uid`, immutable) |
| `title` | `string` | Yes | Report display title (1–160 chars) |
| `category` | `string` | Yes | Clinical panel category (e.g. `'laboratory'`, `'lipid'`, `'metabolic'`) |
| `originalFilename` | `string` | Yes | Original source filename (1–255 chars) |
| `storageRef` | `string` \| `null` | Yes | Cloud Storage path if retention enabled, or `null` |
| `retainOriginalFile` | `boolean` | Yes | User preference indicating if original PDF was retained |
| `aiConsentGiven` | `boolean` | Yes | Explicit user consent for AI biomarker extraction |
| `reportDate` | `string` | Yes | Collection/specimen date in `YYYY-MM-DD` ISO format |
| `uploadDate` | `timestamp` | Yes | Server timestamp when uploaded (immutable) |
| `processingStatus` | `string` | Yes | `'pending'` \| `'processing'` \| `'completed'` \| `'failed'` |
| `laboratoryName` | `string` | No | Reference laboratory name (&le; 120 chars) |
| `patientReference` | `string` | No | Anonymized patient ID tag (&le; 80 chars) |
| `overallSummary` | `string` | Yes | Plain-language synthesized summary (&le; 3000 chars) |
| `systemsAffected` | `string[]` | Yes | Correlated anatomical systems list (&le; 15 items) |
| `totalBiomarkers` | `number` | Yes | Count of extracted parameters (&ge; 0) |
| `flaggedBiomarkers` | `number` | Yes | Count of abnormal/flagged parameters (&ge; 0) |
| `updatedAt` | `timestamp` | Yes | Server timestamp of last update |

---

### 3. `reportParameters` Collection
**Path:** `/reportParameters/{parameterId}`  
Granular biomarker entities correlated with anatomical organs and systems.

| Field | Type | Required | Description / Constraints |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Yes | Parameter identifier (e.g. `param-rep-101-1`) |
| `reportId` | `string` | Yes | Foreign key referencing `medicalReports/{reportId}` |
| `ownerId` | `string` | Yes | Creator UID (`request.auth.uid`, immutable) |
| `name` | `string` | Yes | Parameter name (e.g. `'Alanine Aminotransferase (ALT)'`) |
| `abbreviation` | `string` | No | Medical abbreviation (e.g. `'ALT'`, &le; 20 chars) |
| `value` | `number` \| `null` | Yes | Numeric measured value |
| `displayValue` | `string` | Yes | Human-readable string representation (&le; 80 chars) |
| `unit` | `string` | Yes | Standard laboratory unit (e.g. `'U/L'`, `'mg/dL'`) |
| `referenceRange` | `string` | Yes | Standard clinical reference range (e.g. `'7 - 56 U/L'`) |
| `referenceMin` | `number` \| `null` | No | Numerical lower reference boundary |
| `referenceMax` | `number` \| `null` | No | Numerical upper reference boundary |
| `status` | `string` | Yes | `'optimal'` \| `'borderline'` \| `'high'` \| `'low'` \| `'critical'` |
| `confidence` | `number` | Yes | Extraction confidence score between `0.0` and `1.0` |
| `sourcePage` | `number` | Yes | Page number in original document (&ge; 1) |
| `verificationStatus` | `string` | Yes | `'unverified'` \| `'verified'` \| `'flagged'` |
| `system` | `string` | Yes | Physiological system identifier |
| `organTarget` | `string` | Yes | Target anatomical organ (e.g. `'Liver'`) |
| `clinicalNote` | `string` | Yes | Plain-language clinical explanation (&le; 1000 chars) |
| `createdAt` | `timestamp` | Yes | Server creation timestamp (immutable) |
| `updatedAt` | `timestamp` | Yes | Server last modified timestamp |

---

### 4. `analysisResults` Collection
**Path:** `/analysisResults/{analysisId}`  
Clinical AI reasoning syntheses, physician questions, and follow-up guidance.

| Field | Type | Required | Description / Constraints |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Yes | Analysis record ID |
| `reportId` | `string` | Yes | Foreign key referencing parent report |
| `ownerId` | `string` | Yes | Creator UID (`request.auth.uid`, immutable) |
| `totalParameters` | `number` | Yes | Total biomarker count |
| `normalParameters` | `number` | Yes | Count of biomarkers within optimal range |
| `highParameters` | `number` | Yes | Count of biomarkers above reference limit |
| `lowParameters` | `number` | Yes | Count of biomarkers below reference limit |
| `unclassifiedParameters`| `number` | Yes | Biomarkers without standard numerical ranges |
| `aiSummary` | `string` | Yes | Contextual clinical analysis (&le; 5000 chars) |
| `insights` | `map[]` | Yes | Structured insights with `physicianQuestions` |
| `followUpRecommendations` | `string[]` | Yes | Clinical discussion recommendations list |
| `analyzedAt` | `timestamp` | Yes | Server analysis timestamp (immutable) |
| `updatedAt` | `timestamp` | Yes | Server modification timestamp |

---

### 5. `chatSessions` Collection
**Path:** `/chatSessions/{sessionId}`  
Persisted clinical AI conversational threads.

| Field | Type | Required | Description / Constraints |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Yes | Unique session identifier |
| `ownerId` | `string` | Yes | Creator UID (`request.auth.uid`, immutable) |
| `reportId` | `string` \| `null`| Yes | Linked report ID or `null` for general reference |
| `messages` | `map[]` | Yes | Array of `{ id, role, content, timestamp, referencedParameters }` |
| `createdAt` | `timestamp` | Yes | Server creation timestamp (immutable) |
| `updatedAt` | `timestamp` | Yes | Server last message timestamp |

---

### 6. `userPreferences` Collection
**Path:** `/userPreferences/{userId}`  
Workstation visualization, theme, and privacy configurations.

| Field | Type | Required | Description / Constraints |
| :--- | :--- | :--- | :--- |
| `userId` | `string` | Yes | Matches `request.auth.uid` |
| `theme` | `string` | Yes | `'dark'` \| `'light'` \| `'system'` |
| `language` | `string` | Yes | IETF language code (e.g. `'en'`) |
| `anatomicalPreferences` | `map` | Yes | `{ defaultMode, transparentSkin, showLabels, explodedDistance }` |
| `privacyPreferences` | `map` | Yes | `{ retainOriginalFiles, allowAiAnalysis, enableLocalVaultOnly }` |
| `updatedAt` | `timestamp` | Yes | Server last modified timestamp |

---

## 3. Cloud Storage Security Architecture

Configured in [`storage.rules`](file:///C:/Users/Jason/antigravity/MedLens-AI/storage.rules):

```javascript
rules_version = '2';

service firebase.storage {
  match /b/{bucket}/o {
    // Default-deny all unmapped storage objects
    match /{allPaths=**} {
      allow read, write: if false;
    }

    // Scoped strictly to authenticated owner: /users/{userId}/reports/{reportId}/{fileName}
    match /users/{userId}/reports/{reportId}/{fileName} {
      allow read, delete: if request.auth != null && request.auth.uid == userId;

      allow write: if request.auth != null
        && request.auth.uid == userId
        && request.resource.size <= 25 * 1024 * 1024
        && (
          request.resource.contentType.matches('application/pdf')
          || request.resource.contentType.matches('image/.*')
          || request.resource.contentType.matches('text/.*')
          || request.resource.contentType.matches('application/json')
        );
    }
  }
}
```

### Security Guarantees:
- **No Public URLs**: Medical reports cannot be accessed without an active Firebase ID Token belonging to the file owner.
- **Strict User Scoping**: Files are stored exclusively under `users/{userId}/...`. Cross-user access is impossible.
- **Type & Size Boundaries**: Maximum 25 MB per document, restricted to valid clinical document MIME types.

---

## 4. Reusable Services Reference

### `firestoreService.ts` ([`src/services/firestoreService.ts`](file:///C:/Users/Jason/antigravity/MedLens-AI/src/services/firestoreService.ts))
- `checkFirestoreConnection()`: Evaluates genuine server latency to Cloud Firestore.
- `saveUserProfile(userId, data)`: Creates or updates user profile in `/users/{userId}`.
- `getUserProfile(userId)`: Reads user profile.
- `saveUserPreferences(userId, prefs)`: Writes preferences to `/userPreferences/{userId}`.
- `getUserPreferences(userId)`: Reads preferences.
- `createMedicalReportRecord(payload)`: Executes an **atomic Firestore batch write** across `medicalReports`, `reportParameters`, and `analysisResults`.
- `getUserMedicalReports(userId)`: Queries reports owned by user.
- `getUserFullReports(userId)`: Retrieves all reports with their child parameters and analysis, formatted for the MedLens UI.
- `updateParameterVerification(paramId, userId, status)`: Updates verification state.
- `deleteMedicalReportRecord(reportId, userId)`: **Retryable permanent deletion** of the retained original, all child parameters, analysis results, linked chat sessions, and finally the report document. Storage and Firestore do not share a transaction; see the policy below.
- `clearAllUserReports(userId)`: Sanitizes the entire user vault.
- `saveChatSession(sessionId, userId, reportId, messages)`: Persists chat threads to `/chatSessions`.
- `getUserChatSessions(userId, reportId)`: Loads past chat sessions.

### `storageService.ts` ([`src/services/storageService.ts`](file:///C:/Users/Jason/antigravity/MedLens-AI/src/services/storageService.ts))
- `uploadReportDocument(userId, reportId, file)`: Uploads to scoped storage path.
- `getSecureDocumentDownloadUrl(storagePath)`: Generates an authorized download URL.
- `deleteReportDocument(storagePath)`: Deletes file from Cloud Storage.

---

## 5. Security & Privacy Compliance Checklist

- [x] **Zero-Knowledge Principle**: Unauthenticated users run in a synthetic sandbox with zero patient data exposure.
- [x] **File Retention Toggle**: Users can choose whether their original uploaded files are retained in Cloud Storage or discarded after in-memory parsing.
- [x] **Mandatory AI Consent**: Requires explicit user consent before transmitting medical document text to external AI services (Gemini).
- [x] **Server Timestamps**: Uses Firestore `serverTimestamp()` on client mutations and `request.time` in security rules.
- [x] **Cascading Permanent Deletion**: Deleting a report purges documents across all collections and removes storage assets.
- [x] **Anti-Tampering Rules**: Owner fields (`ownerId`, `userId`) and creation timestamps are immutable.

---

## 6. Firebase CLI Deployment Commands

To deploy Firestore security rules and Cloud Storage rules:

```bash
# Deploy Firestore security rules
npx -y firebase-tools@latest deploy --only firestore:rules

# Deploy Cloud Storage security rules
npx -y firebase-tools@latest deploy --only storage

# Verify active Firestore database instances
npx -y firebase-tools@latest firestore:databases:list
```
