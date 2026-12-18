// In-memory auth token store (never stored in localStorage/sessionStorage for security)
let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export async function api<T = unknown>(
  action: string,
  data: Record<string, unknown> = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (memoryToken) {
    headers['Authorization'] = `Bearer ${memoryToken}`;
  }

  const res = await fetch('/api/action', {
    method: 'POST',
    headers,
    body: JSON.stringify({ action, data }),
  });

  const json = (await res.json()) as {
    ok: boolean;
    data?: T;
    error?: string;
    message?: string;
  };

  if (!json.ok) {
    throw new Error(json.message || 'Permintaan ke server gagal.');
  }

  return json.data as T;
}
