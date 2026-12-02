// Service integration tests with a deterministic Firestore/Storage adapter.
// These exercise orchestration and failure handling, not deployed Security Rules.
import { build } from 'esbuild';
import assert from 'node:assert/strict';
process.on('uncaughtException', error => { console.error(error.message); process.exit(1); });

const state = globalThis.vaultTest = { uid: 'alice', records: new Map(), commits: [], storageDeleted: [], failStorage: false, failCommit: false };
const mock = `
const s = globalThis.vaultTest;
export const auth = { get currentUser() { return { uid: s.uid }; } };
export const db = {};
export const OperationType = {};
export function handleFirestoreError(error) { throw error; }
export const Timestamp = {};
export const serverTimestamp = () => ({ toDate: () => new Date('2026-11-25T10:00:00Z'), toMillis: () => 1 });
export const collection = (_, name) => name;
export const doc = (_, name, id) => name + '/' + id;
export const where = (field, op, value) => ({field, value});
export const query = (name, ...filters) => ({name, filters});
export const getDoc = async ref => ({ exists: () => s.records.has(ref), data: () => s.records.get(ref) });
export const getDocFromServer = getDoc;
export const getDocs = async q => { const docs = [...s.records.entries()].filter(([key, data]) => key.startsWith(q.name + '/') && q.filters.every(f => data[f.field] === f.value)).map(([ref, data]) => ({ ref, id: ref.split('/')[1], data: () => data })); return {docs, empty: docs.length === 0}; };
export const updateDoc = async (ref, patch) => { if (!s.records.has(ref)) throw new Error('missing'); s.records.set(ref, {...s.records.get(ref), ...patch}); };
export const setDoc = async (ref, data) => s.records.set(ref, data);
export const deleteDoc = async ref => s.records.delete(ref);
export const writeBatch = () => { const ops = []; return { set: (ref, data) => ops.push(['set', ref, data]), delete: ref => ops.push(['delete', ref]), commit: async () => { if (s.failCommit) throw new Error('commit failed'); s.commits.push(ops.length); for (const [op, ref, data] of ops) op === 'set' ? s.records.set(ref, data) : s.records.delete(ref); } }; };
export const validateDocumentPath = (path, reportId) => { if (!path.startsWith('users/' + s.uid + '/reports/' + (reportId ? reportId + '/' : ''))) throw new Error('unauthorized storage'); };
export const deleteReportDocument = async path => { if (s.failStorage) throw new Error('storage failed'); s.storageDeleted.push(path); };
`;
const bundled = await build({ entryPoints: ['src/services/firestoreService.ts'], bundle: true, write: false, format: 'esm', platform: 'node', plugins: [{ name: 'test-adapter', setup(builder) {
  builder.onResolve({ filter: /^(firebase\/firestore|\.\.\/firebase|\.\/storageService)$/ }, () => ({ path: 'mock', namespace: 'test' }));
  builder.onLoad({ filter: /.*/, namespace: 'test' }, () => ({ contents: mock, loader: 'js' }));
} }] });
const service = await import('data:text/javascript;base64,' + Buffer.from(bundled.outputFiles[0].text).toString('base64'));
const ref = 'medicalReports/report-1';
const storageRef = 'users/alice/reports/report-1/original.pdf';
const report = { id: 'report-1', ownerId: 'alice', title: 'CBC', category: 'Complete Blood Count', reportDate: '2026-11-20', uploadDate: { toDate: () => new Date('2026-11-21') }, storageRef, retainOriginalFile: true, sourceMimeType: 'application/pdf', originalFilename: 'original.pdf', processingStatus: 'completed', overallSummary: '', systemsAffected: [] };
state.records.set(ref, report);
await service.updateMedicalReportMetadata('report-1', 'alice', { title: 'Renamed CBC', notes: 'Discuss at appointment', reportCategory: 'Other Reports' });
let refreshed = await service.getUserFullReports('alice');
assert.equal(refreshed[0].title, 'Renamed CBC');
assert.equal(refreshed[0].unclassifiedNotes, 'Discuss at appointment');
assert.equal(refreshed[0].category, 'Other Reports');
state.uid = 'bob';
assert.equal((await service.getUserFullReports('bob')).length, 0);
await assert.rejects(service.updateMedicalReportMetadata('report-1', 'bob', { title: 'hacked' }));
await assert.rejects(service.deleteMedicalReportRecord('report-1', 'bob'));
state.uid = 'alice';
assert.equal((await service.getUserFullReports('alice'))[0].title, 'Renamed CBC');
await assert.rejects(service.updateMedicalReportMetadata('report-1', 'alice', { title: '' }));
for (let i = 0; i < 501; i++) state.records.set('reportParameters/p' + i, { ownerId: 'alice', reportId: 'report-1' });
state.records.set('analysisResults/a', { ownerId: 'alice', reportId: 'report-1' });
state.records.set('chatSessions/c', { ownerId: 'alice', reportId: 'report-1' });
state.records.set('medicalReports/other', { ...report, id: 'other', ownerId: 'bob' });
state.failStorage = true;
await assert.rejects(service.deleteMedicalReportRecord('report-1', 'alice'));
assert.ok(state.records.has(ref));
assert.ok(state.records.has('analysisResults/a'));
state.failStorage = false;
state.failCommit = true;
await assert.rejects(service.deleteMedicalReportRecord('report-1', 'alice'));
assert.ok(state.records.has(ref));
state.failCommit = false;
await service.deleteMedicalReportRecord('report-1', 'alice');
assert.deepEqual(state.commits, [450, 53]);
assert.equal(state.records.size, 1);
assert.ok(state.records.has('medicalReports/other'));
assert.ok(state.storageDeleted.includes(storageRef));
assert.equal((await service.getUserFullReports('alice')).length, 0);
console.log('Vault service tests passed: persisted rename/notes/category, account isolation, invalid metadata, cascading deletion over 500 records, storage failure, database failure and retry.');

const storageBundle = await build({ entryPoints: ['src/services/storageService.ts'], bundle: true, write: false, format: 'esm', platform: 'node', plugins: [{ name: 'storage-test-adapter', setup(builder) {
  builder.onResolve({ filter: /^(firebase\/storage|\.\.\/firebase)$/ }, () => ({ path: 'storage-mock', namespace: 'test' }));
  builder.onLoad({ filter: /.*/, namespace: 'test' }, () => ({ contents: `
    export const auth = { currentUser: { uid: 'alice' } }; export const storage = {};
    export const ref = (_, path) => path;
    export const getBlob = async () => new Blob(['original']);
    export const deleteObject = async () => { const code = globalThis.vaultTest.storageError; if (code) throw Object.assign(new Error('Storage error'), {code}); };
    export const uploadBytes = async () => ({metadata: {size: 1, contentType: 'application/pdf'}});
  `, loader: 'js' }));
} }] });
const storageService = await import('data:text/javascript;base64,' + Buffer.from(storageBundle.outputFiles[0].text).toString('base64'));
for (const path of ['users/bob/reports/report-1/file.pdf', 'https://example.com/file.pdf', 'users/alice/reports/../file.pdf', 'users/alice/reports/report-1/nested/file.pdf']) {
  assert.throws(() => storageService.validateDocumentPath(path, 'report-1'));
}
assert.throws(() => storageService.validateDocumentPath(storageRef, 'other'));
const blobUrl = await storageService.getSecureDocumentDownloadUrl(storageRef, 'report-1');
assert.ok(blobUrl.startsWith('blob:'));
URL.revokeObjectURL(blobUrl);
state.storageError = 'storage/object-not-found';
await storageService.deleteReportDocument(storageRef);
state.storageError = 'storage/unauthorized';
await assert.rejects(storageService.deleteReportDocument(storageRef));
console.log('Storage tests passed: owner/report path validation, authenticated blob previews, missing-file idempotence and error propagation.');
