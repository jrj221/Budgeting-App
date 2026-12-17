import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLES } from '../../lib/ddb';
import { getEmail, getUserId, getUsername } from '../../lib/auth';
import { errorResponse, jsonResponse, HttpError } from '../../lib/errors';
import { ensureUserExists } from '../../lib/users';

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> {
  try {
    const userId = getUserId(event);
    const email = getEmail(event);
    await ensureUserExists(userId, email, getUsername(event));

    const inviteId = event.pathParameters?.inviteId;
    if (!inviteId) throw new HttpError(400, 'inviteId is required');
    if (!email) throw new HttpError(400, 'Account has no email on file');

    const inviteResult = await ddb.send(
      new GetCommand({ TableName: TABLES.BUDGET_INVITES, Key: { id: inviteId } })
    );
    const invite = inviteResult.Item;
    if (!invite) throw new HttpError(404, 'Invite not found');
    if (invite.invitedEmail !== email.toLowerCase()) {
      throw new HttpError(403, 'This invite was not sent to your account');
    }
    if (invite.status !== 'pending') {
      throw new HttpError(400, `Invite is already ${invite.status}`);
    }

    const now = new Date().toISOString();

    try {
      await ddb.send(
        new PutCommand({
          TableName: TABLES.BUDGET_MEMBERS,
          Item: { budgetId: invite.budgetId, userId, role: 'member', joinedAt: now },
          ConditionExpression: 'attribute_not_exists(budgetId)',
        })
      );
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) {
        throw new HttpError(400, 'You are already a member of this budget');
      }
      throw err;
    }

    try {
      await ddb.send(
        new UpdateCommand({
          TableName: TABLES.BUDGET_INVITES,
          Key: { id: inviteId },
          UpdateExpression: 'SET #status = :status, respondedAt = :respondedAt',
          ConditionExpression: '#status = :pending',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: { ':status': 'accepted', ':respondedAt': now, ':pending': 'pending' },
        })
      );
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) {
        throw new HttpError(400, `Invite is already ${invite.status}`);
      }
      throw err;
    }

    return jsonResponse(200, { budgetId: invite.budgetId, role: 'member' });
  } catch (err) {
    return errorResponse(err);
  }
}
