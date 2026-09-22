// Base URL of the deployed backend's HTTP API (see web-apps/Budget/packages/backend/README.md
// for how to get this from `sam deploy`'s stack outputs).
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:3000';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type TokenProvider = () => Promise<string | undefined>;
type RefreshFn = () => Promise<string | undefined>;

let getIdToken: TokenProvider = async () => undefined;
let refreshIdToken: RefreshFn = async () => undefined;

/** Wired up once by AuthContext on mount so the client can attach/refresh tokens. */
export function configureApiAuth(providers: { getIdToken: TokenProvider; refreshIdToken: RefreshFn }) {
  getIdToken = providers.getIdToken;
  refreshIdToken = providers.refreshIdToken;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  auth?: boolean; // attach the Cognito ID token
}

async function doFetch(path: string, options: RequestOptions, token: string | undefined) {
  return fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = options.auth ? await getIdToken() : undefined;
  let response = await doFetch(path, options, token);

  if (response.status === 401 && options.auth) {
    const refreshed = await refreshIdToken();
    if (refreshed) {
      response = await doFetch(path, options, refreshed);
    }
  }

  if (!response.ok) {
    let message = response.statusText;
    try {
      const body = await response.json();
      if (body?.error) message = body.error;
    } catch {
      // response body wasn't JSON — fall back to statusText
    }
    throw new ApiError(response.status, message);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
