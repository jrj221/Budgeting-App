import Constants from 'expo-constants';

// Base URL of the deployed backend's HTTP API (see web-apps/Budget/packages/backend/README.md
// for how to get this from `sam deploy`'s stack outputs).
// In production builds this must be explicitly configured and must be HTTPS — falling back to
// plaintext localhost would silently send auth tokens and financial data unencrypted if a
// release build is ever shipped without EXPO_PUBLIC_API_BASE_URL set.
function resolveApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (!__DEV__) {
    if (!configured) {
      throw new Error('EXPO_PUBLIC_API_BASE_URL must be set in production builds');
    }
    if (!configured.startsWith('https://')) {
      throw new Error('EXPO_PUBLIC_API_BASE_URL must use https:// in production builds');
    }
    return configured;
  }
  if (configured) return configured;
  // No override set for a dev/dev-client build — fall back to the same LAN IP Metro is
  // already using to serve the JS bundle to this device, instead of "localhost" (which
  // resolves to the device itself on a physical phone, not the developer's machine).
  const debuggerHost = Constants.expoConfig?.hostUri;
  const host = debuggerHost?.split(':')[0];
  return host ? `http://${host}:3000` : 'http://localhost:3000';
}

export const API_BASE_URL = resolveApiBaseUrl();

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
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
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
