import { PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { ddb, TABLES } from './ddb';

/**
 * Idempotent upsert - safe to call on every authenticated action, not just first-time signup.
 * Also keeps `username` in DynamoDB in sync with the JWT's `custom:username` claim, since
 * that's the copy joined against for display in member lists (members/list.ts) - Cognito's
 * own copy is updated separately by AuthContext's changeUsername, and its ID token only
 * carries the new value after the client refreshes its session, so this call (made on
 * every authenticated request) is what eventually reconciles the DynamoDB copy.
 */
export async function ensureUserExists(userId: string, email: string | undefined, username?: string): Promise<void> {
  try {
    await ddb.send(
      new PutCommand({
        TableName: TABLES.USERS,
        Item: { id: userId, email, username, createdAt: new Date().toISOString() },
        ConditionExpression: 'attribute_not_exists(id)',
      })
    );
    return;
  } catch (err) {
    if (!(err instanceof ConditionalCheckFailedException)) throw err;
  }

  if (username === undefined) return;
  await ddb.send(
    new UpdateCommand({
      TableName: TABLES.USERS,
      Key: { id: userId },
      UpdateExpression: 'SET username = :username',
      ExpressionAttributeValues: { ':username': username },
    })
  );
}
