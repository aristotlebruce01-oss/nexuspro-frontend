const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/$/, '');

function resolveApiUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  const normalizedPath = url.startsWith('/') ? url : `/${url}`;
  if (API_BASE_URL) return `${API_BASE_URL}${normalizedPath}`;
  if (import.meta.env.PROD) {
    throw new Error('The app API URL is not configured. Set VITE_API_BASE_URL in Vercel to your NexusPro Render backend URL, then redeploy the frontend.');
  }
  return normalizedPath;
}

export async function apiRequest<T>(
  url: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
    headers?: Record<string, string>;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.headers) Object.assign(headers, options.headers);

  let res: Response;
  try {
    res = await fetch(resolveApiUrl(url), {
      method: options.method ?? 'GET',
      headers,
      cache: 'no-store',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new Error('Unable to reach the server. Please refresh the page and try again.');
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
