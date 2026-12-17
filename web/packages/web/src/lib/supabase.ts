import type { Category, Goal, Transaction } from '@budget/shared';

/**
 * Minimal PostgREST client for the Supabase project (plain fetch — no SDK needed).
 *
 * There is no user login. The shared passcode is sent as an `x-app-passcode` header on every
 * request; the database's RLS policies (see supabase/schema.sql at the repo root) compare it to a
 * bcrypt hash stored in the `app_secret` table. Only the public anon/publishable key is ever
 * embedded, and the passcode itself is entered at runtime — never bundled.
 */
const SUPABASE_URL = ((import.meta.env.EXPO_PUBLIC_SUPABASE_URL as string | undefined) ?? '').replace(/\/$/, '');
const SUPABASE_ANON_KEY = (import.meta.env.EXPO_PUBLIC_SUPABASE_ANON_KEY as string | undefined) ?? '';

/** False when no Supabase project is configured — the app then runs purely in this browser. */
export const isSyncConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

let passcode: string | null = null;
export function setPasscode(value: string | null) {
  passcode = value;
}

export class SyncError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request(path: string, init: RequestInit & { prefer?: string } = {}): Promise<Response> {
  const { prefer, headers, ...rest } = init;
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...rest,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
      'x-app-passcode': passcode ?? '',
      ...(prefer ? { Prefer: prefer } : {}),
      ...(headers as Record<string, string> | undefined),
    },
  });
  if (!response.ok) {
    let message = response.statusText;
    try {
      const body = await response.json();
      message = body?.message ?? message;
    } catch {
      // non-JSON error body
    }
    throw new SyncError(response.status, message);
  }
  return response;
}

/** True when the passcode matches. Throws on network failure (so callers can tell offline from wrong). */
export async function checkPasscode(candidate: string): Promise<boolean> {
  const previous = passcode;
  passcode = candidate;
  try {
    const res = await request('rpc/check_passcode', { method: 'POST', body: '{}' });
    return (await res.json()) === true;
  } finally {
    passcode = previous;
  }
}

// --- row mapping (camelCase app types <-> snake_case columns) ---

const toSnake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toCamel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

function mapKeys<T>(obj: Record<string, unknown>, fn: (k: string) => string): T {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [fn(k), v])) as T;
}

export type SyncTable = 'transactions' | 'categories' | 'goals';
export type SyncEntity = Transaction | Category | Goal;

export type RemoteSnapshot = {
  transactions: Transaction[];
  categories: Category[];
  goals: Goal[];
};

const PAGE_SIZE = 1000; // PostgREST's default max rows per response

async function fetchAll<T>(table: SyncTable): Promise<T[]> {
  const out: T[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const res = await request(`${table}?select=*&order=id&limit=${PAGE_SIZE}&offset=${offset}`);
    const rows = (await res.json()) as Record<string, unknown>[];
    out.push(...rows.map((r) => mapKeys<T>(r, toCamel)));
    if (rows.length < PAGE_SIZE) return out;
  }
}

export async function fetchSnapshot(): Promise<RemoteSnapshot> {
  const [transactions, categories, goals] = await Promise.all([
    fetchAll<Transaction>('transactions'),
    fetchAll<Category>('categories'),
    fetchAll<Goal>('goals'),
  ]);
  return { transactions, categories, goals };
}

/** Insert-or-replace by primary key. With `ignoreExisting`, rows already on the server are left alone. */
export async function upsertRows(table: SyncTable, rows: SyncEntity[], ignoreExisting = false): Promise<void> {
  if (rows.length === 0) return;
  const prefer = ignoreExisting ? 'resolution=ignore-duplicates,return=minimal' : 'resolution=merge-duplicates,return=minimal';
  for (let i = 0; i < rows.length; i += PAGE_SIZE) {
    const body = JSON.stringify(
      rows.slice(i, i + PAGE_SIZE).map((r) => mapKeys(r as unknown as Record<string, unknown>, toSnake)),
    );
    await request(`${table}?on_conflict=id`, { method: 'POST', body, prefer });
  }
}

export async function deleteRow(table: SyncTable, id: string): Promise<void> {
  await request(`${table}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', prefer: 'return=minimal' });
}

/** One shared setting (see the `settings` table); null when it has never been set. */
export async function fetchSetting(id: string): Promise<string | null> {
  const res = await request(`settings?id=eq.${encodeURIComponent(id)}&select=value`);
  const rows = (await res.json()) as { value: string }[];
  return rows.length > 0 ? rows[0].value : null;
}

export async function putSetting(id: string, value: string): Promise<void> {
  await request('settings?on_conflict=id', {
    method: 'POST',
    body: JSON.stringify([{ id, value }]),
    prefer: 'resolution=merge-duplicates,return=minimal',
  });
}
