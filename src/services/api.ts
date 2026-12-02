import type {
  AnatomyModelAsset,
  ChatMessage,
  ComparisonResult,
  DetailedReportComparison,
  MedicalReport,
  WorkspaceSettings,
} from '../types/medical';
import { auth } from '../firebase';

export interface BootstrapResponse {
  reports: MedicalReport[];
  settings: WorkspaceSettings;
  modelAsset: AnatomyModelAsset | null;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  try {
    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }
  } catch {
    // Non-blocking fallback
  }
  return headers;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`Unexpected server response (${res.status}).`);
    }
  }
  if (!res.ok) {
    const msg =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error: unknown }).error)
        : `Request failed with status ${res.status}`;
    throw new Error(msg);
  }
  return data as T;
}

export async function fetchBootstrapData(): Promise<BootstrapResponse> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch('/api/bootstrap', { headers: authHeaders });
  return parseJsonOrThrow<BootstrapResponse>(res);
}

export async function analyzeReportUpload(payload: {
  file?: File;
  rawText?: string;
  title?: string;
  reportDate?: string;
}): Promise<{ report: MedicalReport; reports: MedicalReport[] }> {
  const formData = new FormData();
  if (payload.file) formData.append('file', payload.file);
  if (payload.rawText) formData.append('rawText', payload.rawText);
  if (payload.title) formData.append('title', payload.title);
  if (payload.reportDate) formData.append('reportDate', payload.reportDate);

  const authHeaders = await getAuthHeaders();
  const res = await fetch('/api/reports/analyze', {
    method: 'POST',
    headers: authHeaders,
    body: formData,
  });
  return parseJsonOrThrow<{ report: MedicalReport; reports: MedicalReport[] }>(res);
}

export async function updateReportMetadataApi(
  id: string,
  updates: Partial<MedicalReport>
): Promise<{ report: MedicalReport; reports: MedicalReport[] }> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(updates),
  });
  return parseJsonOrThrow<{ report: MedicalReport; reports: MedicalReport[] }>(res);
}

export async function deleteReportById(
  id: string
): Promise<{ reports: MedicalReport[] }> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders,
  });
  return parseJsonOrThrow<{ reports: MedicalReport[] }>(res);
}

export async function clearAllReports(): Promise<{ reports: MedicalReport[] }> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch('/api/reports', {
    method: 'DELETE',
    headers: authHeaders,
  });
  return parseJsonOrThrow<{ reports: MedicalReport[] }>(res);
}

export async function saveWorkspaceSettings(
  next: Partial<WorkspaceSettings>
): Promise<{ settings: WorkspaceSettings; modelAsset: AnatomyModelAsset | null }> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch('/api/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(next),
  });
  return parseJsonOrThrow<{
    settings: WorkspaceSettings;
    modelAsset: AnatomyModelAsset | null;
  }>(res);
}

export async function uploadAnatomyModelFile(
  file: File
): Promise<{ modelAsset: AnatomyModelAsset }> {
  const formData = new FormData();
  formData.append('model', file);
  const authHeaders = await getAuthHeaders();
  const res = await fetch('/api/anatomy/upload', {
    method: 'POST',
    headers: authHeaders,
    body: formData,
  });
  return parseJsonOrThrow<{ modelAsset: AnatomyModelAsset }>(res);
}

export async function compareReportsByIds(
  baselineId: string,
  currentId: string
): Promise<{ comparison: ComparisonResult & DetailedReportComparison }> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch('/api/reports/compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ baselineId, currentId }),
  });
  return parseJsonOrThrow<{ comparison: ComparisonResult & DetailedReportComparison }>(res);
}

export async function compareMedicalReportsApi(
  baseline: MedicalReport,
  current: MedicalReport
): Promise<{ comparison: DetailedReportComparison }> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch('/api/reports/compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ baselineReport: baseline, currentReport: current }),
  });
  return parseJsonOrThrow<{ comparison: DetailedReportComparison }>(res);
}

export async function sendClinicalChatMessage(payload: {
  reportId: string | null;
  reportData?: Partial<MedicalReport> | null;
  message: string;
  history: ChatMessage[];
  language?: string;
}): Promise<{ reply: string; referencedParameters: string[] }> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch('/api/assistant/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ reply: string; referencedParameters: string[] }>(res);
}

export async function streamClinicalChatMessage(
  payload: {
    reportId: string | null;
    reportData?: Partial<MedicalReport> | null;
    message: string;
    history: ChatMessage[];
    language?: string;
  },
  onChunk: (text: string) => void,
  signal?: AbortSignal
): Promise<{ reply: string; referencedParameters: string[] }> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch('/api/assistant/chat/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => null);
    throw new Error(errorData?.error || `Assistant stream failed (${res.status})`);
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new Error('ReadableStream not supported on response.');
  }

  const decoder = new TextDecoder();
  let fullReply = '';
  let referencedParameters: string[] = [];
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const jsonStr = line.slice(6).trim();
        if (!jsonStr) continue;
        try {
          const data = JSON.parse(jsonStr);
          if (data.error) {
            throw new Error(data.error);
          }
          if (data.text) {
            fullReply += data.text;
            onChunk(data.text);
          }
          if (data.done) {
            referencedParameters = data.referencedParameters || [];
          }
        } catch (parseErr) {
          if (parseErr instanceof Error && parseErr.message.includes('Rate limit')) {
            throw parseErr;
          }
        }
      }
    }
  }

  return { reply: fullReply, referencedParameters };
}
