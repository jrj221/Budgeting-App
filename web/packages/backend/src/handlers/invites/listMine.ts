import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { QueryCommand, BatchGetCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLES } from '../../lib/ddb';
import { getEmail, getUserId } from '../../lib/auth';
import { errorResponse, jsonResponse, HttpError } from '../../lib/errors';

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> {
  try {
    getUserId(event);
    const email = getEmail(event);
    if (!email) throw new HttpError(400, 'Account has no email on file');

    const result = await ddb.send(
      new QueryCommand({
        TableName: TABLES.BUDGET_INVITES,
        IndexName: 'byInvitedEmail',
        KeyConditionExpression: 'invitedEmail = :email AND #status = :pending',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':email': email.toLowerCase(), ':pending': 'pending' },
      })
    );

    const invites = result.Items ?? [];
    if (invites.length === 0) {
      return jsonResponse(200, { invites: [] });
    }

    const budgetIds = [...new Set(invites.map((i) => i.budgetId as string))];
    const batch = await ddb.send(
      new BatchGetCommand({
        RequestItems: {
          [TABLES.BUDGETS]: { Keys: budgetIds.map((id) => ({ id })) },
        },
      })
    );
    const budgetNameById = new Map(
      (batch.Responses?.[TABLES.BUDGETS] ?? []).map((b) => [b.id as string, b.name as string])
    );

    return jsonResponse(200, {
      invites: invites.map((invite) => ({
        ...invite,
        budgetName: budgetNameById.get(invite.budgetId as string) ?? null,
      })),
    });
  } catch (err) {
    return errorResponse(err);
  }
}
