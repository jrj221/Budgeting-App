import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { AdminDeleteUserCommand } from '@aws-sdk/client-cognito-identity-provider';
import { TABLES } from '../../lib/ddb';
import { getEmail, getUserId } from '../../lib/auth';
import { errorResponse, jsonResponse, HttpError } from '../../lib/errors';
import { deleteAllDataForUser } from '../../lib/account';
import { cognito } from '../../lib/cognito';

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> {
  try {
    const userId = getUserId(event);
    const email = getEmail(event);
    if (!email) throw new HttpError(400, 'Email claim missing');

    await deleteAllDataForUser(TABLES, userId);

    // UsernameAttributes: [email] on the User Pool means the email claim IS the Cognito username.
    await cognito.send(
      new AdminDeleteUserCommand({ UserPoolId: process.env.USER_POOL_ID, Username: email })
    );

    return jsonResponse(200, { deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
