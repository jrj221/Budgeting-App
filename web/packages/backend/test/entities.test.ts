import { beforeEach, describe, expect, it } from 'vitest';
import { resetTables, makeEvent, testDdb, TABLE_NAMES } from './helpers';
import { GetCommand } from '@aws-sdk/lib-dynamodb';

import { handler as createBudget } from '../src/handlers/budgets/create';
import { handler as createTransaction } from '../src/handlers/transactions/create';
import { handler as updateTransaction } from '../src/handlers/transactions/update';
import { handler as deleteTransaction } from '../src/handlers/transactions/delete';
import { handler as createCategory } from '../src/handlers/categories/create';
import { handler as createGoal } from '../src/handlers/goals/create';
import { handler as getBudgetData } from '../src/handlers/data/get';
import { handler as updatePreferences } from '../src/handlers/preferences/update';

beforeEach(resetTables);

function body(res: { body?: string }) {
  return JSON.parse(res.body ?? '{}');
}

async function makeBudget(ownerId = 'owner-1') {
  const res = await createBudget(makeEvent({ userId: ownerId, email: `${ownerId}@example.com`, body: { name: 'Household' } }));
  return body(res);
}

describe('POST /budgets/{budgetId}/transactions (create)', () => {
  it('creates a transaction scoped to the budget, stamped with the author', async () => {
    const budget = await makeBudget();
    const res = await createTransaction(
      makeEvent({
        userId: 'owner-1',
        pathParameters: { budgetId: budget.id },
        body: { id: 'tx-1', mode: 'spent', amountCents: 1200, title: 'Lunch', date: '2026-01-05' },
      }),
    );
    expect(res.statusCode).toBe(201);
    const tx = body(res);
    expect(tx.budgetId).toBe(budget.id);
    expect(tx.updatedByUserId).toBe('owner-1');
    expect(tx.amountCents).toBe(1200);
  });

  it('rejects a non-member from creating a transaction', async () => {
    const budget = await makeBudget();
    const res = await createTransaction(
      makeEvent({
        userId: 'stranger',
        pathParameters: { budgetId: budget.id },
        body: { id: 'tx-1', mode: 'spent', amountCents: 1200, title: 'Lunch', date: '2026-01-05' },
      }),
    );
    expect(res.statusCode).toBe(403);
  });

  it('rejects a missing id', async () => {
    const budget = await makeBudget();
    const res = await createTransaction(
      makeEvent({
        userId: 'owner-1',
        pathParameters: { budgetId: budget.id },
        body: { mode: 'spent', amountCents: 1200, title: 'Lunch', date: '2026-01-05' },
      }),
    );
    expect(res.statusCode).toBe(400);
  });

  it('rejects an invalid mode', async () => {
    const budget = await makeBudget();
    const res = await createTransaction(
      makeEvent({
        userId: 'owner-1',
        pathParameters: { budgetId: budget.id },
        body: { id: 'tx-1', mode: 'sideways', amountCents: 1200, title: 'Lunch', date: '2026-01-05' },
      }),
    );
    expect(res.statusCode).toBe(400);
  });

  it('rejects creating a transaction with an id that already exists', async () => {
    const budget = await makeBudget();
    const create = () =>
      createTransaction(
        makeEvent({
          userId: 'owner-1',
          pathParameters: { budgetId: budget.id },
          body: { id: 'tx-1', mode: 'spent', amountCents: 1200, title: 'Lunch', date: '2026-01-05' },
        }),
      );
    const first = await create();
    expect(first.statusCode).toBe(201);
    const second = await create();
    expect(second.statusCode).toBe(409);
  });

  it('scopes transactions to their own budget: a member of budget A cannot create in budget B', async () => {
    const budgetA = await makeBudget('owner-a');
    const budgetB = await makeBudget('owner-b');
    const res = await createTransaction(
      makeEvent({
        userId: 'owner-a',
        pathParameters: { budgetId: budgetB.id },
        body: { id: 'tx-1', mode: 'spent', amountCents: 100, title: 'x', date: '2026-01-01' },
      }),
    );
    expect(res.statusCode).toBe(403);
  });
});

describe('PUT /budgets/{budgetId}/transactions/{id} (update)', () => {
  it('updates an existing transaction and re-stamps the author', async () => {
    const budget = await makeBudget();
    await createTransaction(
      makeEvent({
        userId: 'owner-1',
        pathParameters: { budgetId: budget.id },
        body: { id: 'tx-1', mode: 'spent', amountCents: 1200, title: 'Lunch', date: '2026-01-05' },
      }),
    );
    const res = await updateTransaction(
      makeEvent({
        userId: 'owner-1',
        pathParameters: { budgetId: budget.id, id: 'tx-1' },
        body: { mode: 'spent', amountCents: 1500, title: 'Lunch (updated)', date: '2026-01-05' },
      }),
    );
    expect(res.statusCode).toBe(200);
    expect(body(res).amountCents).toBe(1500);

    const stored = await testDdb.send(new GetCommand({ TableName: TABLE_NAMES.TRANSACTIONS, Key: { budgetId: budget.id, id: 'tx-1' } }));
    expect(stored.Item?.amountCents).toBe(1500);
  });

  it('rejects a non-member from updating', async () => {
    const budget = await makeBudget();
    await createTransaction(
      makeEvent({
        userId: 'owner-1',
        pathParameters: { budgetId: budget.id },
        body: { id: 'tx-1', mode: 'spent', amountCents: 1200, title: 'Lunch', date: '2026-01-05' },
      }),
    );
    const res = await updateTransaction(
      makeEvent({
        userId: 'stranger',
        pathParameters: { budgetId: budget.id, id: 'tx-1' },
        body: { mode: 'spent', amountCents: 999, title: 'Hacked', date: '2026-01-05' },
      }),
    );
    expect(res.statusCode).toBe(403);
  });
});

describe('DELETE /budgets/{budgetId}/transactions/{id} (delete)', () => {
  it('deletes an existing transaction', async () => {
    const budget = await makeBudget();
    await createTransaction(
      makeEvent({
        userId: 'owner-1',
        pathParameters: { budgetId: budget.id },
        body: { id: 'tx-1', mode: 'spent', amountCents: 1200, title: 'Lunch', date: '2026-01-05' },
      }),
    );
    const res = await deleteTransaction(makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id, id: 'tx-1' } }));
    expect(res.statusCode).toBe(200);

    const stored = await testDdb.send(new GetCommand({ TableName: TABLE_NAMES.TRANSACTIONS, Key: { budgetId: budget.id, id: 'tx-1' } }));
    expect(stored.Item).toBeUndefined();
  });

  it('rejects a non-member from deleting', async () => {
    const budget = await makeBudget();
    await createTransaction(
      makeEvent({
        userId: 'owner-1',
        pathParameters: { budgetId: budget.id },
        body: { id: 'tx-1', mode: 'spent', amountCents: 1200, title: 'Lunch', date: '2026-01-05' },
      }),
    );
    const res = await deleteTransaction(makeEvent({ userId: 'stranger', pathParameters: { budgetId: budget.id, id: 'tx-1' } }));
    expect(res.statusCode).toBe(403);
  });
});

describe('categories/goals validation (same makeCreateHandler pattern)', () => {
  it('rejects a category missing required fields', async () => {
    const budget = await makeBudget();
    const res = await createCategory(
      makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { id: 'cat-1', name: 'Food' } }),
    );
    expect(res.statusCode).toBe(400);
  });

  it('creates a well-formed category', async () => {
    const budget = await makeBudget();
    const res = await createCategory(
      makeEvent({
        userId: 'owner-1',
        pathParameters: { budgetId: budget.id },
        body: { id: 'cat-1', name: 'Food', color: '#ef4444', icon: 'utensils', isGoal: false },
      }),
    );
    expect(res.statusCode).toBe(201);
  });

  it('rejects a goal with an invalid creationMode', async () => {
    const budget = await makeBudget();
    const res = await createGoal(
      makeEvent({
        userId: 'owner-1',
        pathParameters: { budgetId: budget.id },
        body: { id: 'goal-1', name: 'Trip', targetCents: 100000, categoryId: 'cat-1', creationMode: 'bogus' },
      }),
    );
    expect(res.statusCode).toBe(400);
  });
});

describe('GET /budgets/{budgetId}/data (snapshot)', () => {
  it('returns transactions, categories, and goals scoped to the budget only', async () => {
    const budgetA = await makeBudget('owner-a');
    const budgetB = await makeBudget('owner-b');

    await createTransaction(
      makeEvent({
        userId: 'owner-a',
        pathParameters: { budgetId: budgetA.id },
        body: { id: 'tx-a', mode: 'spent', amountCents: 100, title: 'A', date: '2026-01-01' },
      }),
    );
    await createTransaction(
      makeEvent({
        userId: 'owner-b',
        pathParameters: { budgetId: budgetB.id },
        body: { id: 'tx-b', mode: 'spent', amountCents: 200, title: 'B', date: '2026-01-01' },
      }),
    );

    const res = await getBudgetData(makeEvent({ userId: 'owner-a', pathParameters: { budgetId: budgetA.id } }));
    expect(res.statusCode).toBe(200);
    const data = body(res);
    expect(data.transactions).toHaveLength(1);
    expect(data.transactions[0].id).toBe('tx-a');
  });

  it('rejects a non-member from reading the snapshot', async () => {
    const budget = await makeBudget();
    const res = await getBudgetData(makeEvent({ userId: 'stranger', pathParameters: { budgetId: budget.id } }));
    expect(res.statusCode).toBe(403);
  });
});

describe('PUT /budgets/{budgetId}/preferences (update)', () => {
  it('updates requireNamedTransactions and schemeId for a member', async () => {
    const budget = await makeBudget();
    const res = await updatePreferences(
      makeEvent({
        userId: 'owner-1',
        pathParameters: { budgetId: budget.id },
        body: { requireNamedTransactions: false, schemeId: 'midnight' },
      }),
    );
    expect(res.statusCode).toBe(200);

    const stored = await testDdb.send(new GetCommand({ TableName: TABLE_NAMES.BUDGETS, Key: { id: budget.id } }));
    expect(stored.Item?.requireNamedTransactions).toBe(false);
    expect(stored.Item?.schemeId).toBe('midnight');
  });

  it('rejects a non-member from updating preferences', async () => {
    const budget = await makeBudget();
    const res = await updatePreferences(
      makeEvent({
        userId: 'stranger',
        pathParameters: { budgetId: budget.id },
        body: { requireNamedTransactions: false, schemeId: 'midnight' },
      }),
    );
    expect(res.statusCode).toBe(403);
  });
});
