import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { DeleteCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { ddb } from './ddb';
import { getUserId } from './auth';
import { errorResponse, jsonResponse, HttpError } from './errors';
import { requireMembership } from './membership';

/**
 * Shared shape for the Transactions/Categories/Goals endpoints: each is a plain
 * item keyed by (budgetId, id), created/replaced/deleted after a membership check.
 * `validate` throws HttpError(400, ...) on a malformed body and otherwise returns
 * nothing — handlers just narrow/trust the body's own required fields.
 */

export function makeCreateHandler(table: string, validate: (body: Record<string, unknown>) => void) {
  return async function handler(
    event: APIGatewayProxyEventV2WithJWTAuthorizer
  ): Promise<APIGatewayProxyResultV2> {
    try {
      const userId = getUserId(event);
      const budgetId = event.pathParameters?.budgetId;
      if (!budgetId) throw new HttpError(400, 'budgetId is required');
      await requireMembership(budgetId, userId);

      const body = JSON.parse(event.body ?? '{}');
      if (!body.id || typeof body.id !== 'string') throw new HttpError(400, 'id is required');
      validate(body);

      const now = new Date().toISOString();
      const item = { ...body, budgetId, updatedAt: now, updatedByUserId: userId };

      try {
        await ddb.send(
          new PutCommand({
            TableName: table,
            Item: item,
            ConditionExpression: 'attribute_not_exists(id)',
          })
        );
      } catch (err) {
        if (err instanceof ConditionalCheckFailedException) {
          throw new HttpError(409, 'Already exists');
        }
        throw err;
      }

      return jsonResponse(201, item);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export function makeUpdateHandler(table: string, validate: (body: Record<string, unknown>) => void) {
  return async function handler(
    event: APIGatewayProxyEventV2WithJWTAuthorizer
  ): Promise<APIGatewayProxyResultV2> {
    try {
      const userId = getUserId(event);
      const budgetId = event.pathParameters?.budgetId;
      const id = event.pathParameters?.id;
      if (!budgetId || !id) throw new HttpError(400, 'budgetId and id are required');
      await requireMembership(budgetId, userId);

      const body = JSON.parse(event.body ?? '{}');
      validate(body);

      const now = new Date().toISOString();
      const item = { ...body, id, budgetId, updatedAt: now, updatedByUserId: userId };

      try {
        await ddb.send(
          new PutCommand({
            TableName: table,
            Item: item,
            ConditionExpression: 'attribute_exists(id)',
          })
        );
      } catch (err) {
        if (err instanceof ConditionalCheckFailedException) {
          throw new HttpError(404, 'Not found');
        }
        throw err;
      }

      return jsonResponse(200, item);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export function makeDeleteHandler(table: string) {
  return async function handler(
    event: APIGatewayProxyEventV2WithJWTAuthorizer
  ): Promise<APIGatewayProxyResultV2> {
    try {
      const userId = getUserId(event);
      const budgetId = event.pathParameters?.budgetId;
      const id = event.pathParameters?.id;
      if (!budgetId || !id) throw new HttpError(400, 'budgetId and id are required');
      await requireMembership(budgetId, userId);

      await ddb.send(new DeleteCommand({ TableName: table, Key: { budgetId, id } }));

      return jsonResponse(200, { deleted: true });
    } catch (err) {
      return errorResponse(err);
    }
  };
}
