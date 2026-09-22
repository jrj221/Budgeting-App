import { CognitoUserPool } from 'amazon-cognito-identity-js';

// Filled in from `sam deploy`'s stack outputs — see web-apps/Budget/packages/backend/README.md.
// Left unset, the app runs entirely in local (signed-out) mode: no backend deployed yet.
const USER_POOL_ID = process.env.EXPO_PUBLIC_COGNITO_USER_POOL_ID ?? '';
const USER_POOL_CLIENT_ID = process.env.EXPO_PUBLIC_COGNITO_CLIENT_ID ?? '';

export const isCognitoConfigured = Boolean(USER_POOL_ID && USER_POOL_CLIENT_ID);

// CognitoUserPool throws synchronously if either id is empty, so only construct it when
// configured — everything in AuthContext checks isCognitoConfigured before touching this.
export const userPool = isCognitoConfigured
  ? new CognitoUserPool({ UserPoolId: USER_POOL_ID, ClientId: USER_POOL_CLIENT_ID })
  : null;
