/** localStorage key namespace. Independent from the mobile app's AsyncStorage keys. */
export const STORAGE_KEYS = {
  SCHEMA_VERSION: 'budget-web:schema_version',
  TRANSACTIONS: 'budget-web:transactions',
  CATEGORIES: 'budget-web:categories',
  GOALS: 'budget-web:goals',
  SCHEME_ID: 'budget-web:scheme_id',
  HAS_SEEN_WELCOME: 'budget-web:has-seen-welcome',
  RETIRED_GOAL_CATEGORY_IDS: 'budget-web:retired-goal-category-ids',
  PREFERENCES: 'budget-web:preferences',
  OUTBOX: 'budget-web:sync-outbox',
  INITIAL_PUSH_DONE: 'budget-web:initial-push-done',
  BUDGET_CARD_VIEW: 'budget-web:budget-card-view',
  BALANCE_OFFSET: 'budget-web:balance-offset-cents',
  HISTORY_VIEW: 'budget-web:history-view',
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];
