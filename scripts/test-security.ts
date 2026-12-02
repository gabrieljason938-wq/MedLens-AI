import assert from 'node:assert/strict';
import {
  detectAndValidateFileType,
  deidentifyClinicalText,
  redactPotentialCredentials,
  sanitizeInputString,
  enforceRateLimit,
  verifyFirebaseToken,
} from '../server';

console.log('🛡️ Starting MedLens AI Comprehensive Security & Privacy Verification Suite...\n');

// ---------------------------------------------------------------------------
// Test 1: File Upload Security & Magic Byte Validation
// ---------------------------------------------------------------------------
console.log('--- Test 1: File Upload Security & Magic Byte Inspection ---');

// Valid PDF buffer (%PDF-)
const validPdfBuffer = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
const pdfResult = detectAndValidateFileType(validPdfBuffer, 'lab_results.pdf');
assert.equal(pdfResult.valid, true, 'Valid PDF buffer must be accepted');
assert.equal(pdfResult.mimeType, 'application/pdf');

// Valid PNG buffer
const validPngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const pngResult = detectAndValidateFileType(validPngBuffer, 'scan.png');
assert.equal(pngResult.valid, true, 'Valid PNG buffer must be accepted');
assert.equal(pngResult.mimeType, 'image/png');

// Valid JPEG buffer
const validJpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const jpegResult = detectAndValidateFileType(validJpegBuffer, 'report.jpg');
assert.equal(jpegResult.valid, true, 'Valid JPEG buffer must be accepted');
assert.equal(jpegResult.mimeType, 'image/jpeg');

// Valid WebP buffer (RIFF....WEBP)
const validWebPBuffer = Buffer.from('RIFF\x00\x00\x00\x00WEBPVP8 ');
const webpResult = detectAndValidateFileType(validWebPBuffer, 'panel.webp');
assert.equal(webpResult.valid, true, 'Valid WebP buffer must be accepted');
assert.equal(webpResult.mimeType, 'image/webp');

// Valid Plain Text & CSV
const validTextBuffer = Buffer.from('GLUCOSE: 95 mg/dL (70-99)\nHEMOGLOBIN: 14.2 g/dL');
const textResult = detectAndValidateFileType(validTextBuffer, 'report.txt');
assert.equal(textResult.valid, true, 'Valid text buffer must be accepted');

// ADVERSARIAL: Malicious Windows Executable (.exe) disguised with .pdf extension (MZ header)
const maliciousExeDisguisedAsPdf = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
const blockedExeResult = detectAndValidateFileType(maliciousExeDisguisedAsPdf, 'exploit.pdf');
assert.equal(blockedExeResult.valid, false, 'Malicious executable disguised as PDF must be rejected');

// ADVERSARIAL: Empty 0-byte file
const emptyBuffer = Buffer.alloc(0);
const emptyResult = detectAndValidateFileType(emptyBuffer, 'empty.pdf');
assert.equal(emptyResult.valid, false, 'Empty 0-byte file must be rejected');

console.log('✅ File format & magic byte inspections verified.');

// ---------------------------------------------------------------------------
// Test 2: Sensitive Patient De-identification & Minimization
// ---------------------------------------------------------------------------
console.log('\n--- Test 2: De-identification & PII Scrubbing ---');

const clinicalTextWithPii = `
Patient: Johnathan Doe
MRN: 94820147
Contact: (555) 234-5678 or +1 800 555 1234
Email: patient.johndoe@healthcare-network.org
SSN: 987-65-4321
Findings: Serum Creatinine 1.8 mg/dL, eGFR 42 mL/min/1.73m2.
`;

const deidentified = deidentifyClinicalText(clinicalTextWithPii);
assert.equal(deidentified.includes('555) 234-5678'), false, 'Phone numbers must be scrubbed');
assert.equal(deidentified.includes('patient.johndoe@healthcare-network.org'), false, 'Email addresses must be scrubbed');
assert.equal(deidentified.includes('987-65-4321'), false, 'SSNs / National IDs must be scrubbed');
assert.equal(deidentified.includes('94820147'), false, 'MRNs must be scrubbed');
assert.equal(deidentified.includes('Johnathan Doe'), false, 'Patient names must be scrubbed');
assert.equal(deidentified.includes('Creatinine 1.8 mg/dL'), true, 'Medical laboratory values must be preserved');

console.log('✅ Automated de-identification pipeline verified.');

// ---------------------------------------------------------------------------
// Test 3: AI Credential Leak Prevention
// ---------------------------------------------------------------------------
console.log('\n--- Test 3: Credential Leak Prevention ---');

const simulatedAiLeak = `
Based on your findings, your glucose is normal.
Debug info: API Key: AIzaSyApQiXzu1vX5tbtgyi6PkMmQS1fymAbDc0
Authorization: Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.dummy.sig
`;

const redactedAiOutput = redactPotentialCredentials(simulatedAiLeak);
assert.equal(redactedAiOutput.includes('AIzaSyApQiXzu1vX5tbtgyi6PkMmQS1fymAbDc0'), false, 'Google API key must be redacted');
assert.equal(redactedAiOutput.includes('[REDACTED_API_KEY]'), true, 'Redaction placeholder must be inserted');
assert.equal(redactedAiOutput.includes('Bearer [REDACTED_TOKEN]'), true, 'Bearer tokens must be redacted');

console.log('✅ AI output credential leak defense verified.');

// ---------------------------------------------------------------------------
// Test 4: Input Sanitization & Anti-XSS
// ---------------------------------------------------------------------------
console.log('\n--- Test 4: Input Sanitization & Anti-XSS ---');

const maliciousInput = '<script>alert("XSS")</script>\0Payload';
const sanitized = sanitizeInputString(maliciousInput, 100);
assert.equal(sanitized.includes('<script>'), false, 'Raw script tags must be escaped');
assert.equal(sanitized.includes('&lt;script&gt;'), true, 'Angle brackets must be converted to HTML entities');
assert.equal(sanitized.includes('\0'), false, 'Null bytes must be eliminated');

console.log('✅ Input sanitization and anti-XSS verified.');

// ---------------------------------------------------------------------------
// Test 5: Firebase ID Token Claims Verification
// ---------------------------------------------------------------------------
console.log('\n--- Test 5: Firebase Token Claims Validation ---');

// Rejects non-bearer or empty
assert.equal(verifyFirebaseToken(undefined), null, 'Undefined auth header returns null');
assert.equal(verifyFirebaseToken('Basic dXNlcjpwYXNz'), null, 'Non-Bearer auth returns null');
assert.equal(verifyFirebaseToken('Bearer invalid.jwt'), null, 'Malformed JWT returns null');

// Valid JWT structure simulation
const validPayload = {
  aud: 'daring-zenith-4g33w',
  iss: 'https://securetoken.google.com/daring-zenith-4g33w',
  sub: 'user_alice_123',
  email: 'alice@example.com',
  email_verified: true,
  exp: Math.floor(Date.now() / 1000) + 3600, // Valid for 1 hour
};
const headerB64 = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
const payloadB64 = Buffer.from(JSON.stringify(validPayload)).toString('base64url');
const mockValidToken = `Bearer ${headerB64}.${payloadB64}.fakesignature`;

const decoded = verifyFirebaseToken(mockValidToken);
assert(decoded !== null, 'Valid Firebase claims must decode successfully');
assert.equal(decoded?.uid, 'user_alice_123', 'UID must match sub claim');
assert.equal(decoded?.emailVerified, true, 'emailVerified must match');

// Expired JWT rejection
const expiredPayload = { ...validPayload, exp: Math.floor(Date.now() / 1000) - 1000 };
const expiredPayloadB64 = Buffer.from(JSON.stringify(expiredPayload)).toString('base64url');
const mockExpiredToken = `Bearer ${headerB64}.${expiredPayloadB64}.fakesignature`;
assert.equal(verifyFirebaseToken(mockExpiredToken), null, 'Expired token must be rejected');

// Mismatched Project ID Audience rejection
const wrongAudPayload = { ...validPayload, aud: 'attacker-project-999' };
const wrongAudB64 = Buffer.from(JSON.stringify(wrongAudPayload)).toString('base64url');
const mockWrongAudToken = `Bearer ${headerB64}.${wrongAudB64}.fakesignature`;
assert.equal(verifyFirebaseToken(mockWrongAudToken), null, 'Token with mismatched project aud must be rejected');

console.log('✅ Firebase ID token claims and boundaries verified.');

// ---------------------------------------------------------------------------
// Test 6: Rate Limiting Enforcement
// ---------------------------------------------------------------------------
console.log('\n--- Test 6: Rate Limiting Enforcement ---');

const testIp = '192.168.1.100';
let allowedCount = 0;
// Test with max 5 requests
for (let i = 0; i < 7; i++) {
  if (enforceRateLimit(testIp, 5, 10000)) {
    allowedCount++;
  }
}
assert.equal(allowedCount, 5, 'Rate limiter must allow exactly up to maxRequests');
assert.equal(enforceRateLimit(testIp, 5, 10000), false, '6th request must be rejected');

console.log('✅ Rate limiting sliding window verified.');

console.log('\n🎉 ALL SECURITY & PRIVACY VERIFICATION SUITES PASSED CLEANLY!');
process.exit(0);
