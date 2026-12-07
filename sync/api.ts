import { Category, Transaction } from '@/components/add-transaction-card.presenter';
import { Goal } from '@/utils/goal-calc';
import { apiRequest } from '@/api/client';

export type BudgetRole = 'owner' | 'member';

export type BudgetSummary = {
  id: string;
  ownerUserId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  requireNamedTransactions: boolean;
  schemeId: string;
  role: BudgetRole;
};

export type BudgetMember = {
  budgetId: string;
  userId: string;
  role: BudgetRole;
  joinedAt: string;
  username: string | null;
  email: string | null;
};

export type BudgetInvite = {
  id: string;
  budgetId: string;
  budgetName?: string | null;
  invitedEmail: string;
  invitedByUserId: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
  respondedAt: string | null;
};

export type BudgetDataSnapshot = {
  transactions: (Transaction & { budgetId: string; updatedAt: string; updatedByUserId: string })[];
  categories: (Category & { budgetId: string; updatedAt: string })[];
  goals: (Goal & { budgetId: string; updatedAt: string })[];
  updatedAt: string;
};

export function createBudget(name: string) {
  return apiRequest<BudgetSummary>('/budgets', { method: 'POST', body: { name }, auth: true });
}

export function listMyBudgets() {
  return apiRequest<{ budgets: BudgetSummary[] }>('/budgets/mine', { auth: true });
}

export function getBudget(budgetId: string) {
  return apiRequest<BudgetSummary & { members: BudgetMember[] }>(`/budgets/${budgetId}`, { auth: true });
}

export function renameBudget(budgetId: string, name: string) {
  return apiRequest<{ name: string; updatedAt: string }>(`/budgets/${budgetId}/name`, {
    method: 'PATCH',
    body: { name },
    auth: true,
  });
}

export function deleteBudget(budgetId: string) {
  return apiRequest<{ deleted: true }>(`/budgets/${budgetId}`, { method: 'DELETE', auth: true });
}

export function listMembers(budgetId: string) {
  return apiRequest<{ members: BudgetMember[] }>(`/budgets/${budgetId}/members`, { auth: true });
}

export function removeMember(budgetId: string, userId: string) {
  return apiRequest<{ removed: true }>(`/budgets/${budgetId}/members/${userId}`, { method: 'DELETE', auth: true });
}

export function leaveBudget(budgetId: string) {
  return apiRequest<{ left: true }>(`/budgets/${budgetId}/leave`, { method: 'POST', auth: true });
}

export function createInvite(budgetId: string, email: string) {
  return apiRequest<BudgetInvite>(`/budgets/${budgetId}/invites`, { method: 'POST', body: { email }, auth: true });
}

export function listMyInvites() {
  return apiRequest<{ invites: BudgetInvite[] }>('/invites/mine', { auth: true });
}

export function acceptInvite(inviteId: string) {
  return apiRequest<{ budgetId: string; role: BudgetRole }>(`/invites/${inviteId}/accept`, { method: 'POST', auth: true });
}

export function declineInvite(inviteId: string) {
  return apiRequest<{ declined: true }>(`/invites/${inviteId}/decline`, { method: 'POST', auth: true });
}

export function getBudgetData(budgetId: string) {
  return apiRequest<BudgetDataSnapshot>(`/budgets/${budgetId}/data`, { auth: true });
}

export function createTransaction(budgetId: string, tx: Transaction) {
  return apiRequest(`/budgets/${budgetId}/transactions`, { method: 'POST', body: tx, auth: true });
}

export function updateTransaction(budgetId: string, id: string, tx: Omit<Transaction, 'id'>) {
  return apiRequest(`/budgets/${budgetId}/transactions/${id}`, { method: 'PUT', body: tx, auth: true });
}

export function deleteTransaction(budgetId: string, id: string) {
  return apiRequest(`/budgets/${budgetId}/transactions/${id}`, { method: 'DELETE', auth: true });
}

export function createCategory(budgetId: string, cat: Category) {
  return apiRequest(`/budgets/${budgetId}/categories`, { method: 'POST', body: cat, auth: true });
}

export function updateCategory(budgetId: string, id: string, cat: Omit<Category, 'id'>) {
  return apiRequest(`/budgets/${budgetId}/categories/${id}`, { method: 'PUT', body: cat, auth: true });
}

export function deleteCategory(budgetId: string, id: string) {
  return apiRequest(`/budgets/${budgetId}/categories/${id}`, { method: 'DELETE', auth: true });
}

export function createGoal(budgetId: string, goal: Goal) {
  return apiRequest(`/budgets/${budgetId}/goals`, { method: 'POST', body: goal, auth: true });
}

export function updateGoal(budgetId: string, id: string, goal: Omit<Goal, 'id'>) {
  return apiRequest(`/budgets/${budgetId}/goals/${id}`, { method: 'PUT', body: goal, auth: true });
}

export function deleteGoal(budgetId: string, id: string) {
  return apiRequest(`/budgets/${budgetId}/goals/${id}`, { method: 'DELETE', auth: true });
}

export function updatePreferences(budgetId: string, prefs: { requireNamedTransactions: boolean; schemeId: string }) {
  return apiRequest(`/budgets/${budgetId}/preferences`, { method: 'PUT', body: prefs, auth: true });
}

export function deleteAccount() {
  return apiRequest<{ deleted: true }>('/me', { method: 'DELETE', auth: true });
}
