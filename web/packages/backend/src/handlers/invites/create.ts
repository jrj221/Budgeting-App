import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { BatchGetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLES } from '../../lib/ddb';
import { generateId } from '../../lib/ids';
import { getUserId } from '../../lib/auth';
import { errorResponse, jsonResponse, HttpError } from '../../lib/errors';
import { requireOwner } from '../../lib/membership';

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> {
  try {
    const userId = getUserId(event);
    const budgetId = event.pathParameters?.budgetId;
    if (!budgetId) throw new HttpError(400, 'budgetId is required');

    await requireOwner(budgetId, userId);

    const body = JSON.parse(event.body ?? '{}');
    const { email } = body;
    if (!email || typeof email !== 'string') {
      throw new HttpError(400, 'email is required');
    }
    const invitedEmail = email.toLowerCase();

    await assertEmailNotAlreadyMember(budgetId, invitedEmail);
    await assertNoPendingInvite(budgetId, invitedEmail);

    const now = new Date().toISOString();
    const invite = {
      id: generateId(),
      budgetId,
      invitedEmail,
      invitedByUserId: userId,
      status: 'pending' as const,
      createdAt: now,
      respondedAt: null,
    };

    await ddb.send(new PutCommand({ TableName: TABLES.BUDGET_INVITES, Item: invite }));

    return jsonResponse(201, invite);
  } catch (err) {
    return errorResponse(err);
  }
}

async function assertNoPendingInvite(budgetId: string, invitedEmail: string): Promise<void> {
  const result = await ddb.send(
    new QueryCommand({
      TableName: TABLES.BUDGET_INVITES,
      IndexName: 'byInvitedEmail',
      KeyConditionExpression: 'invitedEmail = :email AND #status = :pending',
      FilterExpression: 'budgetId = :budgetId',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':email': invitedEmail, ':pending': 'pending', ':budgetId': budgetId },
    })
  );
  if ((result.Items ?? []).length > 0) {
    throw new HttpError(409, 'There is already a pending invite for this email on this budget');
  }
}

async function assertEmailNotAlreadyMember(budgetId: string, invitedEmail: string): Promise<void> {
  const members = await ddb.send(
    new QueryCommand({
      TableName: TABLES.BUDGET_MEMBERS,
      KeyConditionExpression: 'budgetId = :budgetId',
      ExpressionAttributeValues: { ':budgetId': budgetId },
    })
  );
  const memberIds = (members.Items ?? []).map((m) => m.userId as string);
  if (memberIds.length === 0) return;

  const batch = await ddb.send(
    new BatchGetCommand({
      RequestItems: { [TABLES.USERS]: { Keys: memberIds.map((id) => ({ id })) } },
    })
  );
  const memberEmails = (batch.Responses?.[TABLES.USERS] ?? []).map((u) => (u.email as string | undefined)?.toLowerCase());
  if (memberEmails.includes(invitedEmail)) {
    throw new HttpError(400, 'This person is already a member of the budget');
  }
}
