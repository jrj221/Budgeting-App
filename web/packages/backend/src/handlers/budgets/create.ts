import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { PutCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLES } from '../../lib/ddb';
import { generateId } from '../../lib/ids';
import { getEmail, getUserId, getUsername } from '../../lib/auth';
import { errorResponse, jsonResponse, HttpError } from '../../lib/errors';
import { ensureUserExists } from '../../lib/users';

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> {
  try {
    const userId = getUserId(event);
    await ensureUserExists(userId, getEmail(event), getUsername(event));
    const body = JSON.parse(event.body ?? '{}');
    const { name, schemeId } = body;

    if (!name || typeof name !== 'string') {
      throw new HttpError(400, 'name is required');
    }
    if (schemeId !== undefined && typeof schemeId !== 'string') {
      throw new HttpError(400, 'schemeId must be a string');
    }

    const now = new Date().toISOString();
    const budgetId = generateId();

    const budget = {
      id: budgetId,
      ownerUserId: userId,
      name,
      createdAt: now,
      updatedAt: now,
      requireNamedTransactions: true,
      schemeId: schemeId ?? 'default',
    };

    await ddb.send(new PutCommand({ TableName: TABLES.BUDGETS, Item: budget }));
    await ddb.send(
      new PutCommand({
        TableName: TABLES.BUDGET_MEMBERS,
        Item: { budgetId, userId, role: 'owner', joinedAt: now },
      })
    );

    return jsonResponse(201, budget);
  } catch (err) {
    return errorResponse(err);
  }
}
