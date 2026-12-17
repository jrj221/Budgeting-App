import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { DeleteCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLES } from '../../lib/ddb';
import { getUserId } from '../../lib/auth';
import { errorResponse, jsonResponse, HttpError } from '../../lib/errors';
import { requireOwner } from '../../lib/membership';

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> {
  try {
    const userId = getUserId(event);
    const budgetId = event.pathParameters?.budgetId;
    const targetUserId = event.pathParameters?.userId;
    if (!budgetId || !targetUserId) throw new HttpError(400, 'budgetId and userId are required');

    await requireOwner(budgetId, userId);

    if (targetUserId === userId) {
      throw new HttpError(400, 'Owner cannot remove themselves — delete the budget or transfer ownership instead');
    }

    await ddb.send(
      new DeleteCommand({ TableName: TABLES.BUDGET_MEMBERS, Key: { budgetId, userId: targetUserId } })
    );

    return jsonResponse(200, { removed: true });
  } catch (err) {
    return errorResponse(err);
  }
}
