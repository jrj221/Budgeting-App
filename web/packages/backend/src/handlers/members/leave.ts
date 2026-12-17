import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { DeleteCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLES } from '../../lib/ddb';
import { getUserId } from '../../lib/auth';
import { errorResponse, jsonResponse, HttpError } from '../../lib/errors';
import { requireMembership } from '../../lib/membership';

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> {
  try {
    const userId = getUserId(event);
    const budgetId = event.pathParameters?.budgetId;
    if (!budgetId) throw new HttpError(400, 'budgetId is required');

    const membership = await requireMembership(budgetId, userId);
    if (membership.role === 'owner') {
      throw new HttpError(400, 'Owner cannot leave — delete the budget instead');
    }

    await ddb.send(new DeleteCommand({ TableName: TABLES.BUDGET_MEMBERS, Key: { budgetId, userId } }));

    return jsonResponse(200, { left: true });
  } catch (err) {
    return errorResponse(err);
  }
}
