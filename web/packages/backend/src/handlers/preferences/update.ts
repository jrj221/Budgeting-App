import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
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
    await requireMembership(budgetId, userId);

    const body = JSON.parse(event.body ?? '{}');
    const { requireNamedTransactions, schemeId } = body;
    if (typeof requireNamedTransactions !== 'boolean') {
      throw new HttpError(400, 'requireNamedTransactions is required');
    }
    if (typeof schemeId !== 'string') {
      throw new HttpError(400, 'schemeId is required');
    }

    const now = new Date().toISOString();
    try {
      await ddb.send(
        new UpdateCommand({
          TableName: TABLES.BUDGETS,
          Key: { id: budgetId },
          UpdateExpression: 'SET requireNamedTransactions = :rnt, schemeId = :schemeId, updatedAt = :updatedAt',
          ConditionExpression: 'attribute_exists(id)',
          ExpressionAttributeValues: {
            ':rnt': requireNamedTransactions,
            ':schemeId': schemeId,
            ':updatedAt': now,
          },
        })
      );
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) {
        throw new HttpError(404, 'Budget not found');
      }
      throw err;
    }

    return jsonResponse(200, { requireNamedTransactions, schemeId, updatedAt: now });
  } catch (err) {
    return errorResponse(err);
  }
}
