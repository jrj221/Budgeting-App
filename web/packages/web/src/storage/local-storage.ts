import { applyMigrations, CURRENT_VERSION, type StoredData } from '@budget/shared';
import { STORAGE_KEYS } from './keys';

/**
 * Load all persisted app data from localStorage, applying any pending schema migrations.
 * Mirrors ios-apps/Budget/storage/index.ts's loadStorageData, adapted from AsyncStorage's
 * async multiGet to localStorage's synchronous API.
 */
export function loadStorageData(): StoredData {
  try {
    const schemaVersionRaw = window.localStorage.getItem(STORAGE_KEYS.SCHEMA_VERSION);
    const schemaVersion = schemaVersionRaw ? parseInt(schemaVersionRaw, 10) : 0;

    const raw: Partial<StoredData> = {
      schemaVersion,
      transactions: parseJson(window.localStorage.getItem(STORAGE_KEYS.TRANSACTIONS), []),
      categories: parseJson(window.localStorage.getItem(STORAGE_KEYS.CATEGORIES), []),
      goals: parseJson(window.localStorage.getItem(STORAGE_KEYS.GOALS), []),
      schemeId: window.localStorage.getItem(STORAGE_KEYS.SCHEME_ID) ?? null,
    };

    const migrated = applyMigrations(raw);

    if (migrated.schemaVersion !== schemaVersion) {
      saveStorageData(migrated);
    }

    return migrated;
  } catch {
    return applyMigrations({});
  }
}

/** Persist the full app state to localStorage. */
export function saveStorageData(data: Partial<StoredData>): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.SCHEMA_VERSION, String(CURRENT_VERSION));

    if (data.transactions !== undefined) {
      window.localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(data.transactions));
    }
    if (data.categories !== undefined) {
      window.localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(data.categories));
    }
    if (data.goals !== undefined) {
      window.localStorage.setItem(STORAGE_KEYS.GOALS, JSON.stringify(data.goals));
    }
    if (data.schemeId !== undefined) {
      window.localStorage.setItem(STORAGE_KEYS.SCHEME_ID, data.schemeId ?? '');
    }
  } catch (err) {
    // Most commonly QuotaExceededError (localStorage full, e.g. a very large seeded history) —
    // silently swallowing this used to mean in-memory state looked correct right up until the
    // next reload/migration re-read from disk and found stale or missing data, with nothing in
    // the UI ever indicating why. Surfacing it in the console at least makes that failure mode
    // debuggable instead of invisible.
    console.error('saveStorageData failed — data may not have been persisted', err);
  }
}

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
