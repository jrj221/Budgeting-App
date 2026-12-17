import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { QueryCommand, BatchGetCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLES } from '../../lib/ddb';
import { getUserId } from '../../lib/auth';
import { errorResponse, jsonResponse } from '../../lib/errors';
import type { BudgetMember } from '../../lib/membership';

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> {
  try {
    const userId = getUserId(event);

    const memberships = await ddb.send(
      new QueryCommand({
        TableName: TABLES.BUDGET_MEMBERS,
        IndexName: 'byUser',
        KeyConditionExpression: 'userId = :userId',
        ExpressionAttributeValues: { ':userId': userId },
      })
    );

    const members = (memberships.Items ?? []) as BudgetMember[];
    if (members.length === 0) {
      return jsonResponse(200, { budgets: [] });
    }

    const batch = await ddb.send(
      new BatchGetCommand({
        RequestItems: {
          [TABLES.BUDGETS]: {
            Keys: members.map((m) => ({ id: m.budgetId })),
          },
        },
      })
    );

    const budgetsById = new Map(
      (batch.Responses?.[TABLES.BUDGETS] ?? []).map((b) => [b.id as string, b])
    );

    const budgets = members
      .map((m) => {
        const budget = budgetsById.get(m.budgetId);
        if (!budget) return null;
        return { ...budget, role: m.role };
      })
      .filter((b): b is NonNullable<typeof b> => b !== null);

    return jsonResponse(200, { budgets });
  } catch (err) {
    return errorResponse(err);
  }
}
