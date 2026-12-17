import { CreateTableCommand, DeleteTableCommand, DynamoDBClient, ResourceInUseException, ResourceNotFoundException } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2WithJWTAuthorizer } from 'aws-lambda';
import { tableDefinitions } from './tableDefinitions';

const TABLE_NAMES = {
  USERS: process.env.USERS_TABLE!,
  BUDGETS: process.env.BUDGETS_TABLE!,
  BUDGET_MEMBERS: process.env.BUDGET_MEMBERS_TABLE!,
  BUDGET_INVITES: process.env.BUDGET_INVITES_TABLE!,
  TRANSACTIONS: process.env.TRANSACTIONS_TABLE!,
  CATEGORIES: process.env.CATEGORIES_TABLE!,
  GOALS: process.env.GOALS_TABLE!,
};

const rawClient = new DynamoDBClient({ endpoint: process.env.DDB_ENDPOINT });
export const testDdb = DynamoDBDocumentClient.from(rawClient, { marshallOptions: { removeUndefinedValues: true } });

/** Drops and recreates every table fresh. Call from beforeEach so tests never see leftover state. */
export async function resetTables(): Promise<void> {
  for (const def of tableDefinitions(TABLE_NAMES)) {
    try {
      await rawClient.send(new DeleteTableCommand({ TableName: def.TableName }));
    } catch (err) {
      if (!(err instanceof ResourceNotFoundException)) throw err;
    }
  }
  for (const def of tableDefinitions(TABLE_NAMES)) {
    await createTableWithRetry(def);
  }
}

async function createTableWithRetry(def: Parameters<typeof CreateTableCommand>[0], attempt = 0): Promise<void> {
  try {
    await rawClient.send(new CreateTableCommand(def));
  } catch (err) {
    // DynamoDB Local can briefly still report a just-deleted table as in use.
    if (err instanceof ResourceInUseException && attempt < 10) {
      await new Promise((r) => setTimeout(r, 100));
      return createTableWithRetry(def, attempt + 1);
    }
    throw err;
  }
}

/** Builds a fake API Gateway v2 event with a Cognito JWT authorizer context, as the real HTTP API would attach. */
export function makeEvent(opts: {
  userId?: string;
  email?: string;
  pathParameters?: Record<string, string>;
  body?: unknown;
  noAuth?: boolean;
}): APIGatewayProxyEventV2WithJWTAuthorizer {
  const claims: Record<string, string> = {};
  if (opts.userId) claims.sub = opts.userId;
  if (opts.email) claims.email = opts.email;

  return {
    version: '2.0',
    routeKey: '$default',
    rawPath: '/',
    rawQueryString: '',
    headers: {},
    requestContext: {
      accountId: 'test',
      apiId: 'test',
      domainName: 'test',
      domainPrefix: 'test',
      http: { method: 'POST', path: '/', protocol: 'HTTP/1.1', sourceIp: '127.0.0.1', userAgent: 'vitest' },
      requestId: 'test-request-id',
      routeKey: '$default',
      stage: 'test',
      time: new Date().toISOString(),
      timeEpoch: Date.now(),
      authorizer: opts.noAuth ? ({} as never) : { jwt: { claims, scopes: [] } },
    },
    pathParameters: opts.pathParameters,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    isBase64Encoded: false,
  };
}

export { TABLE_NAMES };
