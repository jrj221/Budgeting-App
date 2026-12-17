import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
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

    const [budgetResult, membersResult] = await Promise.all([
      ddb.send(new GetCommand({ TableName: TABLES.BUDGETS, Key: { id: budgetId } })),
      ddb.send(
        new QueryCommand({
          TableName: TABLES.BUDGET_MEMBERS,
          KeyConditionExpression: 'budgetId = :budgetId',
          ExpressionAttributeValues: { ':budgetId': budgetId },
        })
      ),
    ]);

    if (!budgetResult.Item) throw new HttpError(404, 'Budget not found');

    return jsonResponse(200, {
      ...budgetResult.Item,
      role: membership.role,
      members: membersResult.Items ?? [],
    });
  } catch (err) {
    return errorResponse(err);
  }
}
