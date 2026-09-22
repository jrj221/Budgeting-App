// SOURCE OF TRUTH: web-apps/Budget/packages/web/src/storage/outbox-types.ts — port changes here manually.

import type { Category, Transaction } from '@/components/add-transaction-card.presenter';
import type { Goal } from '@/utils/goal-calc';

export type OutboxEntry =
  | { id: string; queuedAt: string; budgetId: string; kind: 'addTransaction'; payload: Transaction }
  | { id: string; queuedAt: string; budgetId: string; kind: 'updateTransaction'; entityId: string; patch: Partial<Transaction> }
  | { id: string; queuedAt: string; budgetId: string; kind: 'deleteTransaction'; entityId: string }
  | { id: string; queuedAt: string; budgetId: string; kind: 'addCategory'; payload: Category }
  | { id: string; queuedAt: string; budgetId: string; kind: 'updateCategory'; entityId: string; patch: Partial<Category> }
  | { id: string; queuedAt: string; budgetId: string; kind: 'deleteCategory'; entityId: string }
  | { id: string; queuedAt: string; budgetId: string; kind: 'addGoal'; payload: Goal }
  | { id: string; queuedAt: string; budgetId: string; kind: 'updateGoal'; entityId: string; patch: Partial<Goal> }
  | { id: string; queuedAt: string; budgetId: string; kind: 'deleteGoal'; entityId: string };
