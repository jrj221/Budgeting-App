import { QueryCommand, BatchWriteCommand } from '@aws-sdk/lib-dynamodb';
import { ddb } from './ddb';

const BATCH_SIZE = 25;

export async function deleteBatch(table: string, keys: Record<string, unknown>[]): Promise<void> {
  for (let i = 0; i < keys.length; i += BATCH_SIZE) {
    const chunk = keys.slice(i, i + BATCH_SIZE);
    await ddb.send(
      new BatchWriteCommand({
        RequestItems: {
          [table]: chunk.map((key) => ({ DeleteRequest: { Key: key } })),
        },
      })
    );
  }
}

/** Deletes every item in `table` whose partition key `pkName` equals `budgetId`, keyed by `pkName`+`skName`. */
async function deleteAllByBudget(table: string, pkName: string, skName: string, budgetId: string): Promise<void> {
  let lastKey: Record<string, unknown> | undefined;

  do {
    const result = await ddb.send(
      new QueryCommand({
        TableName: table,
        KeyConditionExpression: `${pkName} = :budgetId`,
        ExpressionAttributeValues: { ':budgetId': budgetId },
        ExclusiveStartKey: lastKey,
      })
    );

    const items = result.Items ?? [];
    await deleteBatch(
      table,
      items.map((item) => ({ [pkName]: item[pkName], [skName]: item[skName] }))
    );

    lastKey = result.LastEvaluatedKey;
  } while (lastKey);
}

/** Deletes every BudgetInvites item for a budget via its `byBudget` GSI (invites are keyed by their own `id`, not `budgetId`). */
async function deleteAllInvitesForBudget(table: string, budgetId: string): Promise<void> {
  let lastKey: Record<string, unknown> | undefined;

  do {
    const result = await ddb.send(
      new QueryCommand({
        TableName: table,
        IndexName: 'byBudget',
        KeyConditionExpression: 'budgetId = :budgetId',
        ExpressionAttributeValues: { ':budgetId': budgetId },
        ExclusiveStartKey: lastKey,
      })
    );

    const items = result.Items ?? [];
    await deleteBatch(
      table,
      items.map((item) => ({ id: item.id }))
    );

    lastKey = result.LastEvaluatedKey;
  } while (lastKey);
}

/** Removes every Transaction/Category/Goal/Member/Invite item scoped to a budget. Call before deleting the Budget item itself. */
export async function cascadeDeleteBudget(
  tables: {
    TRANSACTIONS: string;
    CATEGORIES: string;
    GOALS: string;
    BUDGET_MEMBERS: string;
    BUDGET_INVITES: string;
  },
  budgetId: string
): Promise<void> {
  await Promise.all([
    deleteAllByBudget(tables.TRANSACTIONS, 'budgetId', 'id', budgetId),
    deleteAllByBudget(tables.CATEGORIES, 'budgetId', 'id', budgetId),
    deleteAllByBudget(tables.GOALS, 'budgetId', 'id', budgetId),
    deleteAllByBudget(tables.BUDGET_MEMBERS, 'budgetId', 'userId', budgetId),
    deleteAllInvitesForBudget(tables.BUDGET_INVITES, budgetId),
  ]);
}
