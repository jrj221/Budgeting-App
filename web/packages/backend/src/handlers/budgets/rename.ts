import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLES } from '../../lib/ddb';
import { getUserId } from '../../lib/auth';
import { errorResponse, jsonResponse, HttpError } from '../../lib/errors';
import { requireOwner } from '../../lib/membership';
import { requireBoundedString } from '../../lib/validation';

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> {
  try {
    const userId = getUserId(event);
    const budgetId = event.pathParameters?.budgetId;
    if (!budgetId) throw new HttpError(400, 'budgetId is required');
    await requireOwner(budgetId, userId);

    const body = JSON.parse(event.body ?? '{}');
    const name = requireBoundedString(body.name, 'name', 200);

    const now = new Date().toISOString();
    try {
      await ddb.send(
        new UpdateCommand({
          TableName: TABLES.BUDGETS,
          Key: { id: budgetId },
          UpdateExpression: 'SET #name = :name, updatedAt = :updatedAt',
          ConditionExpression: 'attribute_exists(id)',
          ExpressionAttributeNames: { '#name': 'name' },
          ExpressionAttributeValues: { ':name': name, ':updatedAt': now },
        })
      );
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) {
        throw new HttpError(404, 'Budget not found');
      }
      throw err;
    }

    return jsonResponse(200, { name, updatedAt: now });
  } catch (err) {
    return errorResponse(err);
  }
}
