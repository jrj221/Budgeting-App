import { beforeEach, describe, expect, it } from 'vitest';
import { resetTables, makeEvent, testDdb, TABLE_NAMES } from './helpers';
import { GetCommand } from '@aws-sdk/lib-dynamodb';

import { handler as createBudget } from '../src/handlers/budgets/create';
import { handler as createInvite } from '../src/handlers/invites/create';
import { handler as acceptInvite } from '../src/handlers/invites/accept';
import { handler as listMembers } from '../src/handlers/members/list';
import { handler as removeMember } from '../src/handlers/members/remove';
import { handler as leaveBudget } from '../src/handlers/members/leave';

beforeEach(resetTables);

function body(res: { body?: string }) {
  return JSON.parse(res.body ?? '{}');
}

async function makeBudgetWithMember(ownerId = 'owner-1', memberId = 'member-1') {
  const budgetRes = await createBudget(makeEvent({ userId: ownerId, email: `${ownerId}@example.com`, body: { name: 'Household' } }));
  const budget = body(budgetRes);
  const inviteRes = await createInvite(
    makeEvent({ userId: ownerId, pathParameters: { budgetId: budget.id }, body: { email: `${memberId}@example.com` } }),
  );
  const invite = body(inviteRes);
  await acceptInvite(makeEvent({ userId: memberId, email: `${memberId}@example.com`, pathParameters: { inviteId: invite.id } }));
  return budget;
}

describe('GET /budgets/{budgetId}/members (list)', () => {
  it('lists both owner and members for a member of the budget', async () => {
    const budget = await makeBudgetWithMember();
    const res = await listMembers(makeEvent({ userId: 'member-1', pathParameters: { budgetId: budget.id } }));
    expect(res.statusCode).toBe(200);
    const { members } = body(res);
    expect(members).toHaveLength(2);
    expect(members.map((m: { role: string }) => m.role).sort()).toEqual(['member', 'owner']);
  });

  it('rejects a non-member', async () => {
    const budget = await makeBudgetWithMember();
    const res = await listMembers(makeEvent({ userId: 'stranger', pathParameters: { budgetId: budget.id } }));
    expect(res.statusCode).toBe(403);
  });
});

describe('DELETE /budgets/{budgetId}/members/{userId} (remove)', () => {
  it('lets the owner remove a member', async () => {
    const budget = await makeBudgetWithMember();
    const res = await removeMember(makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id, userId: 'member-1' } }));
    expect(res.statusCode).toBe(200);

    const member = await testDdb.send(
      new GetCommand({ TableName: TABLE_NAMES.BUDGET_MEMBERS, Key: { budgetId: budget.id, userId: 'member-1' } }),
    );
    expect(member.Item).toBeUndefined();
  });

  it('rejects a non-owner trying to remove someone', async () => {
    const budget = await makeBudgetWithMember();
    const res = await removeMember(makeEvent({ userId: 'member-1', pathParameters: { budgetId: budget.id, userId: 'owner-1' } }));
    expect(res.statusCode).toBe(403);
  });

  it('rejects the owner trying to remove themselves', async () => {
    const budget = await makeBudgetWithMember();
    const res = await removeMember(makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id, userId: 'owner-1' } }));
    expect(res.statusCode).toBe(400);

    const member = await testDdb.send(
      new GetCommand({ TableName: TABLE_NAMES.BUDGET_MEMBERS, Key: { budgetId: budget.id, userId: 'owner-1' } }),
    );
    expect(member.Item?.role).toBe('owner');
  });
});

describe('POST /budgets/{budgetId}/leave', () => {
  it('lets a non-owner member leave', async () => {
    const budget = await makeBudgetWithMember();
    const res = await leaveBudget(makeEvent({ userId: 'member-1', pathParameters: { budgetId: budget.id } }));
    expect(res.statusCode).toBe(200);

    const member = await testDdb.send(
      new GetCommand({ TableName: TABLE_NAMES.BUDGET_MEMBERS, Key: { budgetId: budget.id, userId: 'member-1' } }),
    );
    expect(member.Item).toBeUndefined();
  });

  it('rejects the owner trying to leave their own budget', async () => {
    const budget = await makeBudgetWithMember();
    const res = await leaveBudget(makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id } }));
    expect(res.statusCode).toBe(400);
  });

  it('rejects a non-member trying to leave', async () => {
    const budget = await makeBudgetWithMember();
    const res = await leaveBudget(makeEvent({ userId: 'stranger', pathParameters: { budgetId: budget.id } }));
    expect(res.statusCode).toBe(403);
  });
});
