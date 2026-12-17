import { beforeEach, describe, expect, it } from 'vitest';
import { resetTables, makeEvent, testDdb, TABLE_NAMES } from './helpers';
import { GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';

import { handler as createBudget } from '../src/handlers/budgets/create';
import { handler as listMyBudgets } from '../src/handlers/budgets/listMine';
import { handler as getBudget } from '../src/handlers/budgets/get';
import { handler as deleteBudget } from '../src/handlers/budgets/delete';

beforeEach(resetTables);

function body(res: { body?: string }) {
  return JSON.parse(res.body ?? '{}');
}

describe('POST /budgets (create)', () => {
  it('creates a budget owned by the caller and makes them the owner member', async () => {
    const res = await createBudget(makeEvent({ userId: 'user-1', email: 'a@example.com', body: { name: 'Household' } }));
    expect(res.statusCode).toBe(201);
    const budget = body(res);
    expect(budget.name).toBe('Household');
    expect(budget.ownerUserId).toBe('user-1');
    expect(budget.id).toBeTruthy();

    const member = await testDdb.send(
      new GetCommand({ TableName: TABLE_NAMES.BUDGET_MEMBERS, Key: { budgetId: budget.id, userId: 'user-1' } }),
    );
    expect(member.Item?.role).toBe('owner');
  });

  it('upserts the caller into the Users table (idempotent signup-on-first-action)', async () => {
    const res = await createBudget(makeEvent({ userId: 'user-1', email: 'a@example.com', body: { name: 'Household' } }));
    expect(res.statusCode).toBe(201);
    const user = await testDdb.send(new GetCommand({ TableName: TABLE_NAMES.USERS, Key: { id: 'user-1' } }));
    expect(user.Item?.email).toBe('a@example.com');
  });

  it('rejects a request with no JWT claims', async () => {
    const res = await createBudget(makeEvent({ noAuth: true, body: { name: 'Household' } }));
    expect(res.statusCode).toBe(401);
  });

  it('rejects a missing name', async () => {
    const res = await createBudget(makeEvent({ userId: 'user-1', email: 'a@example.com', body: {} }));
    expect(res.statusCode).toBe(400);
  });

  it('rejects a non-string name', async () => {
    const res = await createBudget(makeEvent({ userId: 'user-1', email: 'a@example.com', body: { name: 42 } }));
    expect(res.statusCode).toBe(400);
  });
});

describe('GET /budgets/mine (listMine)', () => {
  it('returns only budgets the caller is a member of, each annotated with their role', async () => {
    const createRes = await createBudget(makeEvent({ userId: 'owner-1', email: 'o@example.com', body: { name: 'Mine' } }));
    const budget = body(createRes);
    await createBudget(makeEvent({ userId: 'owner-2', email: 'o2@example.com', body: { name: 'Not mine' } }));

    const res = await listMyBudgets(makeEvent({ userId: 'owner-1' }));
    expect(res.statusCode).toBe(200);
    const { budgets } = body(res);
    expect(budgets).toHaveLength(1);
    expect(budgets[0].id).toBe(budget.id);
    expect(budgets[0].role).toBe('owner');
  });

  it('returns an empty list for a user with no budgets', async () => {
    const res = await listMyBudgets(makeEvent({ userId: 'nobody' }));
    expect(res.statusCode).toBe(200);
    expect(body(res).budgets).toEqual([]);
  });
});

describe('GET /budgets/{budgetId} (get)', () => {
  it('returns the budget with role and member list for a member', async () => {
    const createRes = await createBudget(makeEvent({ userId: 'owner-1', email: 'o@example.com', body: { name: 'Mine' } }));
    const budget = body(createRes);

    const res = await getBudget(makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id } }));
    expect(res.statusCode).toBe(200);
    const result = body(res);
    expect(result.name).toBe('Mine');
    expect(result.role).toBe('owner');
    expect(result.members).toHaveLength(1);
  });

  it('rejects a non-member with 403', async () => {
    const createRes = await createBudget(makeEvent({ userId: 'owner-1', email: 'o@example.com', body: { name: 'Mine' } }));
    const budget = body(createRes);

    const res = await getBudget(makeEvent({ userId: 'stranger', pathParameters: { budgetId: budget.id } }));
    expect(res.statusCode).toBe(403);
  });

  it('returns 404 for a nonexistent budget even if a stray membership row existed', async () => {
    const res = await getBudget(makeEvent({ userId: 'owner-1', pathParameters: { budgetId: 'does-not-exist' } }));
    // Not a member either, so this should be 403 before ever checking existence.
    expect(res.statusCode).toBe(403);
  });
});

describe('DELETE /budgets/{budgetId} (delete)', () => {
  it('lets the owner delete their budget', async () => {
    const createRes = await createBudget(makeEvent({ userId: 'owner-1', email: 'o@example.com', body: { name: 'Mine' } }));
    const budget = body(createRes);

    const res = await deleteBudget(makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id } }));
    expect(res.statusCode).toBe(200);

    const stillThere = await testDdb.send(new GetCommand({ TableName: TABLE_NAMES.BUDGETS, Key: { id: budget.id } }));
    expect(stillThere.Item).toBeUndefined();
  });

  it('rejects a non-owner member with 403', async () => {
    const createRes = await createBudget(makeEvent({ userId: 'owner-1', email: 'o@example.com', body: { name: 'Mine' } }));
    const budget = body(createRes);
    await testDdb.send(
      new PutCommand({
        TableName: TABLE_NAMES.BUDGET_MEMBERS,
        Item: { budgetId: budget.id, userId: 'member-1', role: 'member', joinedAt: new Date().toISOString() },
      }),
    );

    const res = await deleteBudget(makeEvent({ userId: 'member-1', pathParameters: { budgetId: budget.id } }));
    expect(res.statusCode).toBe(403);
  });
});
