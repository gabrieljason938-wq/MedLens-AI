# Security Specification — MedLens AI Collaborative 3D Anatomical Annotations

## 1. Data Invariants

1. **Verified Authentication Required**: Every read and write operation requires a signed-in user with `request.auth.token.email_verified == true`.
2. **No PII in Shared Documents**: Shared annotations and comments store only `authorId` (opaque UID) and `authorName` (display name), never emails, phone numbers, or addresses.
3. **Strict Visibility Isolation**: Private annotations (`visibility == 'private'`) and their comments (`annotationVisibility == 'private'`) are readable and writable exclusively by their `authorId`. Shared annotations (`visibility == 'shared'`) are collaboratively readable by verified users.
4. **Master Gate Relational Integrity**: A comment under `/annotations/{annotationId}/comments/{commentId}` cannot be created unless the parent `/annotations/{annotationId}` exists and the comment's `annotationId`, `annotationVisibility`, and `annotationAuthorId` match the parent document verbatim.
5. **Immutable Provenance & Anchoring**: `authorId`, `visibility`, `meshName`, `organDisplayName`, `layerId`, `system`, `position`, and `createdAt` cannot be altered after creation.
6. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must strictly equal `request.time`.
7. **Terminal State Locking**: Once an annotation transitions from `status: 'open'` to `status: 'reviewed'`, no further updates are permitted.
8. **Strict Schema & Size Bounds**: Every string has explicit `.size()` bounds matching `firebase-blueprint.json`, every document ID satisfies `^[a-zA-Z0-9_\-]+$` (<= 128 chars), and zero undeclared ghost fields are permitted.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Unverified Email Spoofing**: Authenticated token with `email_verified: false` attempts to create an annotation. -> MUST BE `PERMISSION_DENIED`.
2. **Author Identity Spoofing**: User A (`uidA`) creates an annotation with `authorId: "uidB"`. -> MUST BE `PERMISSION_DENIED`.
3. **Shadow / Ghost Field Injection (Create)**: User A creates an annotation with extra field `isAdmin: true`. -> MUST BE `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection (Update)**: User A updates their open annotation with extra field `isVerified: true`. -> MUST BE `PERMISSION_DENIED`.
5. **Client Timestamp Forgery**: User A creates an annotation with a hardcoded client `createdAt` instead of `request.time`. -> MUST BE `PERMISSION_DENIED`.
6. **ID Poisoning Attack**: User A attempts to write to `/annotations/../../invalid$id` or a 200-char ID. -> MUST BE `PERMISSION_DENIED`.
7. **Denial-of-Wallet Oversized Note**: User A creates an annotation with a 2,500-character `note` (exceeding `maxLength: 1000`). -> MUST BE `PERMISSION_DENIED`.
8. **Cross-User Private Read**: User B attempts to `get` or `list` User A's annotation where `visibility: "private"`. -> MUST BE `PERMISSION_DENIED`.
9. **Unauthorized Tier-1 Edit by Collaborator**: User B attempts to modify `title` or `note` on User A's shared annotation. -> MUST BE `PERMISSION_DENIED`.
10. **Terminal State Tampering**: User A or User B attempts to update an annotation after `status` is already `"reviewed"`. -> MUST BE `PERMISSION_DENIED`.
11. **Value Poisoning on Collaborator Review**: User B attempts to mark an open annotation reviewed with `reviewedBy: 12345` (number instead of string) or `status: "invalid"`. -> MUST BE `PERMISSION_DENIED`.
12. **Orphaned / Forged Comment Parent**: User B attempts to create a comment under a non-existent `/annotations/nonexistent_id/comments/c1` or with `annotationVisibility: "shared"` on a private parent annotation. -> MUST BE `PERMISSION_DENIED`.
