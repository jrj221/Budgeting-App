import { DeleteCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLES } from './ddb';
import { cascadeDeleteBudget, deleteBatch } from './cascade';

/**
 * Removes everything owned by or attached to a user, in preparation for deleting their
 * Cognito account: every budget they own is fully cascaded and deleted (same as
 * handlers/budgets/delete.ts, run once per owned budget), every budget they're merely a
 * member of just loses their membership row (the budget and its data are untouched for
 * the owner/other members), and finally their own Users row is removed.
 *
 * Order matters: owned budgets are cascaded first, which also deletes their BudgetMembers
 * rows (including this user's own owner row) — only after that do we query byUser for the
 * *remaining* rows, so every row that query returns is guaranteed to be membership-only.
 */
export async function deleteAllDataForUser(tables: typeof TABLES, userId: string): Promise<void> {
  const ownedBudgetIds = await listOwnedBudgetIds(tables, userId);
  for (const budgetId of ownedBudgetIds) {
    await cascadeDeleteBudget(tables, budgetId);
    await ddb.send(new DeleteCommand({ TableName: tables.BUDGETS, Key: { id: budgetId } }));
  }

  const remainingMemberships = await listMembershipsByUser(tables, userId);
  await deleteBatch(
    tables.BUDGET_MEMBERS,
    remainingMemberships.map((m) => ({ budgetId: m.budgetId, userId: m.userId }))
  );

  await ddb.send(new DeleteCommand({ TableName: tables.USERS, Key: { id: userId } }));
}

async function listOwnedBudgetIds(tables: typeof TABLES, userId: string): Promise<string[]> {
  const ids: string[] = [];
  let lastKey: Record<string, unknown> | undefined;

  do {
    const result = await ddb.send(
      new QueryCommand({
        TableName: tables.BUDGETS,
        IndexName: 'byOwner',
        KeyConditionExpression: 'ownerUserId = :userId',
        ExpressionAttributeValues: { ':userId': userId },
        ExclusiveStartKey: lastKey,
      })
    );
    for (const item of result.Items ?? []) ids.push(item.id as string);
    lastKey = result.LastEvaluatedKey;
  } while (lastKey);

  return ids;
}

async function listMembershipsByUser(
  tables: typeof TABLES,
  userId: string
): Promise<{ budgetId: string; userId: string }[]> {
  const rows: { budgetId: string; userId: string }[] = [];
  let lastKey: Record<string, unknown> | undefined;

  do {
    const result = await ddb.send(
      new QueryCommand({
        TableName: tables.BUDGET_MEMBERS,
        IndexName: 'byUser',
        KeyConditionExpression: 'userId = :userId',
        ExpressionAttributeValues: { ':userId': userId },
        ExclusiveStartKey: lastKey,
      })
    );
    for (const item of result.Items ?? []) {
      rows.push({ budgetId: item.budgetId as string, userId: item.userId as string });
    }
    lastKey = result.LastEvaluatedKey;
  } while (lastKey);

  return rows;
}
