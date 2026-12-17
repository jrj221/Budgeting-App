import { GetCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLES } from './ddb';
import { HttpError } from './errors';

export type BudgetRole = 'owner' | 'member';

export type BudgetMember = {
  budgetId: string;
  userId: string;
  role: BudgetRole;
  joinedAt: string;
};

/** Throws 403 if the caller is not a member of the budget. Returns their membership row otherwise. */
export async function requireMembership(budgetId: string, userId: string): Promise<BudgetMember> {
  const result = await ddb.send(
    new GetCommand({
      TableName: TABLES.BUDGET_MEMBERS,
      Key: { budgetId, userId },
    })
  );
  if (!result.Item) {
    throw new HttpError(403, 'Not a member of this budget');
  }
  return result.Item as BudgetMember;
}

/** Throws 403 unless the caller is the budget's owner. */
export async function requireOwner(budgetId: string, userId: string): Promise<BudgetMember> {
  const member = await requireMembership(budgetId, userId);
  if (member.role !== 'owner') {
    throw new HttpError(403, 'Only the budget owner can do this');
  }
  return member;
}
