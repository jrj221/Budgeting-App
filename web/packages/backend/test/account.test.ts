import { beforeEach, describe, expect, it } from 'vitest';
import { resetTables, makeEvent, testDdb, TABLE_NAMES } from './helpers';
import { GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';

import { handler as createBudget } from '../src/handlers/budgets/create';
import { handler as createInvite } from '../src/handlers/invites/create';
import { handler as acceptInvite } from '../src/handlers/invites/accept';
import { handler as createTransaction } from '../src/handlers/transactions/create';
import { deleteAllDataForUser } from '../src/lib/account';

beforeEach(resetTables);

function body(res: { body?: string }) {
  return JSON.parse(res.body ?? '{}');
}

describe('deleteAllDataForUser', () => {
  it('deletes every budget the user owns, including its transactions and members', async () => {
    const ownerRes = await createBudget(makeEvent({ userId: 'owner-1', email: 'owner@example.com', body: { name: 'Owned' } }));
    const budget = body(ownerRes);

    const inviteRes = await createInvite(
      makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'member@example.com' } }),
    );
    await acceptInvite(makeEvent({ userId: 'member-1', email: 'member@example.com', pathParameters: { inviteId: body(inviteRes).id } }));

    await createTransaction(
      makeEvent({
        userId: 'owner-1',
        pathParameters: { budgetId: budget.id },
        body: { id: 'tx-1', mode: 'spent', amountCents: 500, title: 'Coffee', date: '2026-01-01' },
      }),
    );

    await deleteAllDataForUser(TABLE_NAMES, 'owner-1');

    const budgetRow = await testDdb.send(new GetCommand({ TableName: TABLE_NAMES.BUDGETS, Key: { id: budget.id } }));
    expect(budgetRow.Item).toBeUndefined();

    const ownerMembership = await testDdb.send(
      new GetCommand({ TableName: TABLE_NAMES.BUDGET_MEMBERS, Key: { budgetId: budget.id, userId: 'owner-1' } }),
    );
    expect(ownerMembership.Item).toBeUndefined();

    const memberMembership = await testDdb.send(
      new GetCommand({ TableName: TABLE_NAMES.BUDGET_MEMBERS, Key: { budgetId: budget.id, userId: 'member-1' } }),
    );
    expect(memberMembership.Item).toBeUndefined();

    const txRow = await testDdb.send(new GetCommand({ TableName: TABLE_NAMES.TRANSACTIONS, Key: { budgetId: budget.id, id: 'tx-1' } }));
    expect(txRow.Item).toBeUndefined();

    const userRow = await testDdb.send(new GetCommand({ TableName: TABLE_NAMES.USERS, Key: { id: 'owner-1' } }));
    expect(userRow.Item).toBeUndefined();
  });

  it('only removes the membership row for budgets the user merely belongs to, leaving the budget and other members intact', async () => {
    const ownerRes = await createBudget(makeEvent({ userId: 'owner-1', email: 'owner@example.com', body: { name: 'Shared' } }));
    const budget = body(ownerRes);
    const inviteRes = await createInvite(
      makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'member@example.com' } }),
    );
    await acceptInvite(makeEvent({ userId: 'member-1', email: 'member@example.com', pathParameters: { inviteId: body(inviteRes).id } }));

    await deleteAllDataForUser(TABLE_NAMES, 'member-1');

    const budgetRow = await testDdb.send(new GetCommand({ TableName: TABLE_NAMES.BUDGETS, Key: { id: budget.id } }));
    expect(budgetRow.Item).toBeDefined();

    const ownerMembership = await testDdb.send(
      new GetCommand({ TableName: TABLE_NAMES.BUDGET_MEMBERS, Key: { budgetId: budget.id, userId: 'owner-1' } }),
    );
    expect(ownerMembership.Item?.role).toBe('owner');

    const memberMembership = await testDdb.send(
      new GetCommand({ TableName: TABLE_NAMES.BUDGET_MEMBERS, Key: { budgetId: budget.id, userId: 'member-1' } }),
    );
    expect(memberMembership.Item).toBeUndefined();

    const userRow = await testDdb.send(new GetCommand({ TableName: TABLE_NAMES.USERS, Key: { id: 'member-1' } }));
    expect(userRow.Item).toBeUndefined();
  });

  it('cascades correctly when a user both owns one budget and is a member of another', async () => {
    const ownedRes = await createBudget(makeEvent({ userId: 'user-1', email: 'u1@example.com', body: { name: 'Owned by user-1' } }));
    const owned = body(ownedRes);

    const otherOwnerRes = await createBudget(makeEvent({ userId: 'other-owner', email: 'o@example.com', body: { name: 'Owned by other' } }));
    const otherBudget = body(otherOwnerRes);
    const inviteRes = await createInvite(
      makeEvent({ userId: 'other-owner', pathParameters: { budgetId: otherBudget.id }, body: { email: 'u1@example.com' } }),
    );
    await acceptInvite(makeEvent({ userId: 'user-1', email: 'u1@example.com', pathParameters: { inviteId: body(inviteRes).id } }));

    await deleteAllDataForUser(TABLE_NAMES, 'user-1');

    const ownedRow = await testDdb.send(new GetCommand({ TableName: TABLE_NAMES.BUDGETS, Key: { id: owned.id } }));
    expect(ownedRow.Item).toBeUndefined();

    const otherBudgetRow = await testDdb.send(new GetCommand({ TableName: TABLE_NAMES.BUDGETS, Key: { id: otherBudget.id } }));
    expect(otherBudgetRow.Item).toBeDefined();

    const membershipInOther = await testDdb.send(
      new GetCommand({ TableName: TABLE_NAMES.BUDGET_MEMBERS, Key: { budgetId: otherBudget.id, userId: 'user-1' } }),
    );
    expect(membershipInOther.Item).toBeUndefined();
  });

  it('deletes all pending invites for a budget the user owned', async () => {
    const ownerRes = await createBudget(makeEvent({ userId: 'owner-1', email: 'owner@example.com', body: { name: 'Owned' } }));
    const budget = body(ownerRes);
    await createInvite(makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'pending@example.com' } }));

    await deleteAllDataForUser(TABLE_NAMES, 'owner-1');

    const invites = await testDdb.send(
      new QueryCommand({
        TableName: TABLE_NAMES.BUDGET_INVITES,
        IndexName: 'byBudget',
        KeyConditionExpression: 'budgetId = :budgetId',
        ExpressionAttributeValues: { ':budgetId': budget.id },
      }),
    );
    expect(invites.Items ?? []).toEqual([]);
  });
});
