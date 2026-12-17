import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({
  endpoint: process.env.DDB_ENDPOINT,
});

export const ddb = DynamoDBDocumentClient.from(client, {
  marshallOptions: { removeUndefinedValues: true },
});

export const TABLES = {
  USERS: process.env.USERS_TABLE ?? '',
  BUDGETS: process.env.BUDGETS_TABLE ?? '',
  BUDGET_MEMBERS: process.env.BUDGET_MEMBERS_TABLE ?? '',
  BUDGET_INVITES: process.env.BUDGET_INVITES_TABLE ?? '',
  TRANSACTIONS: process.env.TRANSACTIONS_TABLE ?? '',
  CATEGORIES: process.env.CATEGORIES_TABLE ?? '',
  GOALS: process.env.GOALS_TABLE ?? '',
};
