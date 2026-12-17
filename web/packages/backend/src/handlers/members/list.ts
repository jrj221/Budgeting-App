import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { BatchGetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLES } from '../../lib/ddb';
import { getEmail, getUserId, getUsername } from '../../lib/auth';
import { errorResponse, jsonResponse, HttpError } from '../../lib/errors';
import { requireMembership } from '../../lib/membership';
import { ensureUserExists } from '../../lib/users';

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> {
  try {
    const userId = getUserId(event);
    const budgetId = event.pathParameters?.budgetId;
    if (!budgetId) throw new HttpError(400, 'budgetId is required');

    // Self-heals the requester's own Users row with their latest username on every view —
    // the ID token's custom:username claim only updates after a session refresh post-rename
    // (see AuthContext's changeUsername), and this is one of the most common authenticated
    // actions, so it's a reasonable place to keep the DynamoDB copy from going stale.
    await ensureUserExists(userId, getEmail(event), getUsername(event));

    await requireMembership(budgetId, userId);

    const result = await ddb.send(
      new QueryCommand({
        TableName: TABLES.BUDGET_MEMBERS,
        KeyConditionExpression: 'budgetId = :budgetId',
        ExpressionAttributeValues: { ':budgetId': budgetId },
      })
    );
    const members = result.Items ?? [];

    const memberIds = members.map((m) => m.userId as string);
    const emailById = new Map<string, string>();
    const usernameById = new Map<string, string>();
    if (memberIds.length > 0) {
      const batch = await ddb.send(
        new BatchGetCommand({
          RequestItems: { [TABLES.USERS]: { Keys: memberIds.map((id) => ({ id })) } },
        })
      );
      for (const u of batch.Responses?.[TABLES.USERS] ?? []) {
        if (typeof u.id !== 'string') continue;
        if (typeof u.email === 'string') emailById.set(u.id, u.email);
        if (typeof u.username === 'string') usernameById.set(u.id, u.username);
      }
    }

    return jsonResponse(200, {
      members: members.map((m) => ({
        ...m,
        email: emailById.get(m.userId as string) ?? null,
        username: usernameById.get(m.userId as string) ?? null,
      })),
    });
  } catch (err) {
    return errorResponse(err);
  }
}
