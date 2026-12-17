import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLES } from '../../lib/ddb';
import { getEmail, getUserId } from '../../lib/auth';
import { errorResponse, jsonResponse, HttpError } from '../../lib/errors';

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> {
  try {
    getUserId(event);
    const email = getEmail(event);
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
    await ddb.send(
      new UpdateCommand({
        TableName: TABLES.BUDGET_INVITES,
        Key: { id: inviteId },
        UpdateExpression: 'SET #status = :status, respondedAt = :respondedAt',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':status': 'declined', ':respondedAt': now },
      })
    );

    return jsonResponse(200, { declined: true });
  } catch (err) {
    return errorResponse(err);
  }
}
