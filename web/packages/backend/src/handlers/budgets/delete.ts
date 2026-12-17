import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { DeleteCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLES } from '../../lib/ddb';
import { getUserId } from '../../lib/auth';
import { errorResponse, jsonResponse, HttpError } from '../../lib/errors';
import { requireOwner } from '../../lib/membership';
import { cascadeDeleteBudget } from '../../lib/cascade';

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> {
  try {
    const userId = getUserId(event);
    const budgetId = event.pathParameters?.budgetId;
    if (!budgetId) throw new HttpError(400, 'budgetId is required');

    await requireOwner(budgetId, userId);
    await cascadeDeleteBudget(TABLES, budgetId);
    await ddb.send(new DeleteCommand({ TableName: TABLES.BUDGETS, Key: { id: budgetId } }));

    return jsonResponse(200, { deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
