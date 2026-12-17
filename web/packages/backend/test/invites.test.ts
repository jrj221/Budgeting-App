import { beforeEach, describe, expect, it } from 'vitest';
import { resetTables, makeEvent, testDdb, TABLE_NAMES } from './helpers';
import { GetCommand } from '@aws-sdk/lib-dynamodb';

import { handler as createBudget } from '../src/handlers/budgets/create';
import { handler as createInvite } from '../src/handlers/invites/create';
import { handler as listMyInvites } from '../src/handlers/invites/listMine';
import { handler as acceptInvite } from '../src/handlers/invites/accept';
import { handler as declineInvite } from '../src/handlers/invites/decline';

beforeEach(resetTables);

function body(res: { body?: string }) {
  return JSON.parse(res.body ?? '{}');
}

async function makeBudget(ownerId: string, email: string, name = 'Household') {
  const res = await createBudget(makeEvent({ userId: ownerId, email, body: { name } }));
  return body(res);
}

describe('POST /budgets/{budgetId}/invites (create)', () => {
  it('lets the owner invite an email to the budget', async () => {
    const budget = await makeBudget('owner-1', 'owner@example.com');
    const res = await createInvite(
      makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'friend@example.com' } }),
    );
    expect(res.statusCode).toBe(201);
    const invite = body(res);
    expect(invite.status).toBe('pending');
    expect(invite.invitedEmail).toBe('friend@example.com');
    expect(invite.budgetId).toBe(budget.id);
  });

  it('lowercases the invited email so lookups by email are case-insensitive', async () => {
    const budget = await makeBudget('owner-1', 'owner@example.com');
    const res = await createInvite(
      makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'Friend@Example.com' } }),
    );
    expect(body(res).invitedEmail).toBe('friend@example.com');
  });

  it('rejects a non-owner member from creating invites', async () => {
    const budget = await makeBudget('owner-1', 'owner@example.com');
    // member-1 joins via a direct invite/accept round trip
    const inviteRes = await createInvite(
      makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'member@example.com' } }),
    );
    const invite = body(inviteRes);
    await acceptInvite(makeEvent({ userId: 'member-1', email: 'member@example.com', pathParameters: { inviteId: invite.id } }));

    const res = await createInvite(
      makeEvent({ userId: 'member-1', pathParameters: { budgetId: budget.id }, body: { email: 'someone-else@example.com' } }),
    );
    expect(res.statusCode).toBe(403);
  });

  it('rejects a stranger (non-member) from creating invites', async () => {
    const budget = await makeBudget('owner-1', 'owner@example.com');
    const res = await createInvite(
      makeEvent({ userId: 'stranger', pathParameters: { budgetId: budget.id }, body: { email: 'x@example.com' } }),
    );
    expect(res.statusCode).toBe(403);
  });

  it('rejects a missing email', async () => {
    const budget = await makeBudget('owner-1', 'owner@example.com');
    const res = await createInvite(makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: {} }));
    expect(res.statusCode).toBe(400);
  });

  it('does not allow creating a second pending invite for the same email on the same budget', async () => {
    const budget = await makeBudget('owner-1', 'owner@example.com');
    const first = await createInvite(
      makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'friend@example.com' } }),
    );
    expect(first.statusCode).toBe(201);

    const second = await createInvite(
      makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'friend@example.com' } }),
    );
    expect(second.statusCode).toBe(409);
  });

  it('does not allow inviting an email that already belongs to a member of the budget', async () => {
    const budget = await makeBudget('owner-1', 'owner@example.com');
    const res = await createInvite(
      makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'owner@example.com' } }),
    );
    expect(res.statusCode).toBe(400);
  });
});

describe('GET /invites/mine (listMine)', () => {
  it('returns only pending invites addressed to the caller\'s email, with budget names attached', async () => {
    const budget = await makeBudget('owner-1', 'owner@example.com', 'Shared Household');
    await createInvite(makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'friend@example.com' } }));

    const res = await listMyInvites(makeEvent({ userId: 'friend-1', email: 'friend@example.com' }));
    expect(res.statusCode).toBe(200);
    const { invites } = body(res);
    expect(invites).toHaveLength(1);
    expect(invites[0].budgetName).toBe('Shared Household');
    expect(invites[0].status).toBe('pending');
  });

  it('does not return invites addressed to a different email', async () => {
    const budget = await makeBudget('owner-1', 'owner@example.com');
    await createInvite(makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'friend@example.com' } }));

    const res = await listMyInvites(makeEvent({ userId: 'other', email: 'other@example.com' }));
    expect(body(res).invites).toEqual([]);
  });

  it('does not return invites that have already been accepted or declined', async () => {
    const budget = await makeBudget('owner-1', 'owner@example.com');
    const inviteRes = await createInvite(
      makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'friend@example.com' } }),
    );
    const invite = body(inviteRes);
    await acceptInvite(makeEvent({ userId: 'friend-1', email: 'friend@example.com', pathParameters: { inviteId: invite.id } }));

    const res = await listMyInvites(makeEvent({ userId: 'friend-1', email: 'friend@example.com' }));
    expect(body(res).invites).toEqual([]);
  });
});

describe('POST /invites/{inviteId}/accept', () => {
  it('adds the accepting user as a member and marks the invite accepted', async () => {
    const budget = await makeBudget('owner-1', 'owner@example.com');
    const inviteRes = await createInvite(
      makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'friend@example.com' } }),
    );
    const invite = body(inviteRes);

    const res = await acceptInvite(makeEvent({ userId: 'friend-1', email: 'friend@example.com', pathParameters: { inviteId: invite.id } }));
    expect(res.statusCode).toBe(200);
    expect(body(res)).toMatchObject({ budgetId: budget.id, role: 'member' });

    const member = await testDdb.send(
      new GetCommand({ TableName: TABLE_NAMES.BUDGET_MEMBERS, Key: { budgetId: budget.id, userId: 'friend-1' } }),
    );
    expect(member.Item?.role).toBe('member');

    const storedInvite = await testDdb.send(new GetCommand({ TableName: TABLE_NAMES.BUDGET_INVITES, Key: { id: invite.id } }));
    expect(storedInvite.Item?.status).toBe('accepted');
  });

  it('rejects acceptance from an account whose email does not match the invite', async () => {
    const budget = await makeBudget('owner-1', 'owner@example.com');
    const inviteRes = await createInvite(
      makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'friend@example.com' } }),
    );
    const invite = body(inviteRes);

    const res = await acceptInvite(
      makeEvent({ userId: 'imposter', email: 'imposter@example.com', pathParameters: { inviteId: invite.id } }),
    );
    expect(res.statusCode).toBe(403);
  });

  it('rejects accepting an already-accepted invite', async () => {
    const budget = await makeBudget('owner-1', 'owner@example.com');
    const inviteRes = await createInvite(
      makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'friend@example.com' } }),
    );
    const invite = body(inviteRes);
    await acceptInvite(makeEvent({ userId: 'friend-1', email: 'friend@example.com', pathParameters: { inviteId: invite.id } }));

    const res = await acceptInvite(makeEvent({ userId: 'friend-1', email: 'friend@example.com', pathParameters: { inviteId: invite.id } }));
    expect(res.statusCode).toBe(400);
  });

  it('returns 404 for a nonexistent invite', async () => {
    const res = await acceptInvite(makeEvent({ userId: 'friend-1', email: 'friend@example.com', pathParameters: { inviteId: 'nope' } }));
    expect(res.statusCode).toBe(404);
  });

  it('does not let the owner demote themselves by accepting a stray invite addressed to their own email', async () => {
    const budget = await makeBudget('owner-1', 'owner@example.com');
    const inviteRes = await createInvite(
      makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'second-owner-account@example.com' } }),
    );
    const invite = body(inviteRes);

    // Same *person*, but authenticates under the owner's own userId/email against an invite
    // that (in a well-formed system) never should have been creatable for an existing member.
    // This directly exercises accept.ts's blind PutCommand overwrite behavior when the acceptor
    // is already a member (e.g. via a race, or a bug elsewhere) — it must not silently downgrade
    // an existing owner to 'member'.
    const res = await acceptInvite(
      makeEvent({ userId: 'owner-1', email: 'second-owner-account@example.com', pathParameters: { inviteId: invite.id } }),
    );
    // owner-1 is already a member (as owner) of this budget — accepting should be rejected,
    // not silently overwrite their membership row.
    expect(res.statusCode).toBe(400);

    const member = await testDdb.send(
      new GetCommand({ TableName: TABLE_NAMES.BUDGET_MEMBERS, Key: { budgetId: budget.id, userId: 'owner-1' } }),
    );
    expect(member.Item?.role).toBe('owner');
  });
});

describe('POST /invites/{inviteId}/decline', () => {
  it('marks the invite declined without creating a membership', async () => {
    const budget = await makeBudget('owner-1', 'owner@example.com');
    const inviteRes = await createInvite(
      makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'friend@example.com' } }),
    );
    const invite = body(inviteRes);

    const res = await declineInvite(makeEvent({ userId: 'friend-1', email: 'friend@example.com', pathParameters: { inviteId: invite.id } }));
    expect(res.statusCode).toBe(200);

    const storedInvite = await testDdb.send(new GetCommand({ TableName: TABLE_NAMES.BUDGET_INVITES, Key: { id: invite.id } }));
    expect(storedInvite.Item?.status).toBe('declined');

    const member = await testDdb.send(
      new GetCommand({ TableName: TABLE_NAMES.BUDGET_MEMBERS, Key: { budgetId: budget.id, userId: 'friend-1' } }),
    );
    expect(member.Item).toBeUndefined();
  });

  it('rejects decline from an account whose email does not match the invite', async () => {
    const budget = await makeBudget('owner-1', 'owner@example.com');
    const inviteRes = await createInvite(
      makeEvent({ userId: 'owner-1', pathParameters: { budgetId: budget.id }, body: { email: 'friend@example.com' } }),
    );
    const invite = body(inviteRes);

    const res = await declineInvite(
      makeEvent({ userId: 'imposter', email: 'imposter@example.com', pathParameters: { inviteId: invite.id } }),
    );
    expect(res.statusCode).toBe(403);
  });
});
