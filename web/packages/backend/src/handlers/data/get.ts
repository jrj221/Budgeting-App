import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { QueryCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLES } from '../../lib/ddb';
import { getUserId } from '../../lib/auth';
import { errorResponse, jsonResponse, HttpError } from '../../lib/errors';
import { requireMembership } from '../../lib/membership';

async function queryAll(table: string, budgetId: string) {
  const items: Record<string, unknown>[] = [];
  let lastKey: Record<string, unknown> | undefined;

  do {
    const result = await ddb.send(
      new QueryCommand({
        TableName: table,
        KeyConditionExpression: 'budgetId = :budgetId',
        ExpressionAttributeValues: { ':budgetId': budgetId },
        ExclusiveStartKey: lastKey,
      })
    );
    items.push(...(result.Items ?? []));
    lastKey = result.LastEvaluatedKey;
  } while (lastKey);

  return items;
}

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> {
  try {
    const userId = getUserId(event);
    const budgetId = event.pathParameters?.budgetId;
    if (!budgetId) throw new HttpError(400, 'budgetId is required');

    await requireMembership(budgetId, userId);

    const [transactions, categories, goals] = await Promise.all([
      queryAll(TABLES.TRANSACTIONS, budgetId),
      queryAll(TABLES.CATEGORIES, budgetId),
      queryAll(TABLES.GOALS, budgetId),
    ]);

    return jsonResponse(200, {
      transactions,
      categories,
      goals,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    return errorResponse(err);
  }
}
