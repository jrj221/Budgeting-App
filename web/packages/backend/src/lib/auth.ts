import type { APIGatewayProxyEventV2WithJWTAuthorizer } from 'aws-lambda';
import { HttpError } from './errors';

export function getUserId(event: APIGatewayProxyEventV2WithJWTAuthorizer): string {
  const sub = event.requestContext.authorizer?.jwt?.claims?.sub;
  if (typeof sub !== 'string' || !sub) {
    throw new HttpError(401, 'Unauthorized');
  }
  return sub;
}

export function getEmail(event: APIGatewayProxyEventV2WithJWTAuthorizer): string | undefined {
  const email = event.requestContext.authorizer?.jwt?.claims?.email;
  return typeof email === 'string' ? email : undefined;
}

export function getUsername(event: APIGatewayProxyEventV2WithJWTAuthorizer): string | undefined {
  const username = event.requestContext.authorizer?.jwt?.claims?.['custom:username'];
  return typeof username === 'string' ? username : undefined;
}
