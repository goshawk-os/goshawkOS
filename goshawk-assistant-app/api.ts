import type {
  AssistantStatus,
  AuditEntry,
  BuilderAppInfo,
  ChatMessage,
  DisksResponse,
  GeminiModelInfo,
  PendingAction,
  ProviderId,
  ProvidersOverview,
  SessionInfo,
  WorkspaceMode,
} from './types';

// Extract local per-session token from URL fragment into tab-scoped sessionStorage (survives Ctrl+R reload, cleared on window close)
const SESSION_TOKEN_KEY = 'merlin_session_token';
let sessionToken = '';

function initSessionToken(): string {
  if (sessionToken) return sessionToken;
  const rawHash = window.location.hash.replace(/^#/, '');
  const params = new URLSearchParams(rawHash);
  const tok = params.get('token') || '';
  if (tok) {
    sessionToken = tok;
    try {
      window.sessionStorage.setItem(SESSION_TOKEN_KEY, tok);
    } catch {
      // Ignore storage errors
    }
    // Strip token from address bar immediately
    const cleanUrl = window.location.pathname + window.location.search;
    window.history.replaceState(null, '', cleanUrl);
    return sessionToken;
  }
  try {
    const cached = window.sessionStorage.getItem(SESSION_TOKEN_KEY) || '';
    if (cached) {
      sessionToken = cached;
    }
  } catch {
    // Ignore storage errors
  }
  return sessionToken;
}

initSessionToken();

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = initSessionToken();
  const headers: Record<string, string> = {
    'X-Goshawk-Token': token,
    ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
  };
  const res = await fetch(path, {
    ...init,
    cache: 'no-store',
    headers: {
      ...headers,
      ...(init?.headers as Record<string, string> | undefined),
    },
  });
  const text = await res.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || `HTTP ${res.status}` };
  }
  if (!res.ok) {
    const errMsg =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error: unknown }).error)
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export const api = {
  ping(): Promise<{ ok: boolean }> {
    return fetch('/api/ping', { cache: 'no-store' }).then((r) => r.json());
  },

  getStatus(): Promise<AssistantStatus> {
    return request<AssistantStatus>('/api/status');
  },

  getProviders(): Promise<ProvidersOverview> {
    return request<ProvidersOverview>('/api/providers');
  },

  selectProvider(payload: {
    provider?: ProviderId;
    ollama_url?: string;
    custom_url?: string;
    custom_model?: string;
    default_model?: string;
  }): Promise<{
    ok: boolean;
    provider: ProviderId;
    models: GeminiModelInfo[];
    default_model: string;
    providers_overview: ProvidersOverview;
  }> {
    return request('/api/providers/select', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  setupProviderKey(provider: ProviderId): Promise<{
    ok: boolean;
    cancelled?: boolean;
    provider?: ProviderId;
    configured?: boolean;
    message?: string;
    error?: string;
    models?: GeminiModelInfo[];
    default_model?: string;
    providers_overview?: ProvidersOverview;
  }> {
    return request('/api/providers/setup-key', {
      method: 'POST',
      body: JSON.stringify({ provider }),
    });
  },

  getModels(provider?: ProviderId): Promise<{ provider: ProviderId; models: GeminiModelInfo[]; default_model: string }> {
    const q = provider ? `?provider=${encodeURIComponent(provider)}` : '';
    return request<{ provider: ProviderId; models: GeminiModelInfo[]; default_model: string }>(`/api/models${q}`);
  },

  getDisks(): Promise<DisksResponse> {
    return request<DisksResponse>('/api/disks');
  },

  getApps(): Promise<{ apps_dir: string; apps: BuilderAppInfo[] }> {
    return request<{ apps_dir: string; apps: BuilderAppInfo[] }>('/api/apps');
  },

  launchApp(name: string): Promise<{ ok: boolean; message?: string; error?: string }> {
    return request('/api/apps/launch', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  openAppsFolder(name = ''): Promise<{ ok: boolean }> {
    return request('/api/apps/open-folder', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  getAudit(): Promise<{ entries: AuditEntry[] }> {
    return request<{ entries: AuditEntry[] }>('/api/audit');
  },

  listSessions(): Promise<{ sessions: SessionInfo[] }> {
    return request<{ sessions: SessionInfo[] }>('/api/sessions');
  },

  createSession(
    mode: WorkspaceMode,
    model: string,
    title = 'New Session',
    provider?: ProviderId,
  ): Promise<{ session: SessionInfo }> {
    return request<{ session: SessionInfo }>('/api/sessions', {
      method: 'POST',
      body: JSON.stringify({ mode, model, title, ...(provider ? { provider } : {}) }),
    });
  },

  getSession(id: string): Promise<{ session: SessionInfo; messages: ChatMessage[] }> {
    return request<{ session: SessionInfo; messages: ChatMessage[] }>(`/api/sessions/${encodeURIComponent(id)}`);
  },

  updateSession(
    id: string,
    patch: Partial<Pick<SessionInfo, 'title' | 'mode' | 'model' | 'provider'>>,
  ): Promise<{ session: SessionInfo }> {
    return request<{ session: SessionInfo }>(`/api/sessions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  deleteSession(id: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(`/api/sessions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  sendMessage(
    sessionId: string,
    text: string,
    mode: WorkspaceMode,
    model: string,
    provider?: ProviderId,
  ): Promise<{ session: SessionInfo; user_message: ChatMessage; assistant_message: ChatMessage }> {
    return request(`/api/sessions/${encodeURIComponent(sessionId)}/messages`, {
      method: 'POST',
      body: JSON.stringify({ text, mode, model, ...(provider ? { provider } : {}) }),
    });
  },

  resolveAction(
    actionId: string,
    approved: boolean,
    takeSnapshot?: boolean,
  ): Promise<{
    action: PendingAction;
    waiting_for_other_actions: boolean;
    assistant_message: ChatMessage | null;
  }> {
    return request(`/api/actions/${encodeURIComponent(actionId)}/resolve`, {
      method: 'POST',
      body: JSON.stringify({
        approved,
        ...(takeSnapshot !== undefined ? { take_snapshot: takeSnapshot } : {}),
      }),
    });
  },
  importKeyFromDrive(): Promise<{ ok: boolean; source?: string; message?: string; error?: string }> {
    return request('/api/live/import-key', { method: 'POST', body: JSON.stringify({}) });
  },
};

export function formatRelativeTime(unixSec: number): string {
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - unixSec);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return new Date(unixSec * 1000).toLocaleDateString();
}
