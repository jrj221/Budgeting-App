import {
  AuthenticationDetails,
  CognitoRefreshToken,
  CognitoUser,
  CognitoUserAttribute,
  type CognitoUserSession,
  type ICognitoUserData,
} from 'amazon-cognito-identity-js';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { configureApiAuth } from '@/api/client';
import * as syncApi from '@/sync/api';
import { isCognitoConfigured, userPool } from './cognito';

const REFRESH_TOKEN_KEY = 'budget:cognitoRefreshToken';
const USERNAME_KEY = 'budget:cognitoUsername';

interface AuthUser {
  email: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  initializing: boolean;
  /** False when the app has no Cognito backend configured — sign-in/up UI should hide itself. */
  authAvailable: boolean;
  signUp: (email: string, password: string) => Promise<void>;
  confirmSignUp: (email: string, code: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function sessionToUser(session: CognitoUserSession): AuthUser {
  const email = session.getIdToken().payload.email as string;
  return { email };
}

function requirePool() {
  if (!userPool) throw new Error('No Cognito backend is configured for this build');
  return userPool;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [initializing, setInitializing] = useState(isCognitoConfigured);
  const idTokenRef = useRef<string | undefined>(undefined);

  const getCurrentCognitoUser = useCallback((email?: string): CognitoUser | null => {
    const pool = requirePool();
    if (email) {
      const data: ICognitoUserData = { Username: email, Pool: pool };
      return new CognitoUser(data);
    }
    return pool.getCurrentUser();
  }, []);

  const refreshIdToken = useCallback(async (): Promise<string | undefined> => {
    if (!isCognitoConfigured) return undefined;
    const username = await SecureStore.getItemAsync(USERNAME_KEY);
    const refreshTokenStr = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    if (!username || !refreshTokenStr) return undefined;

    const cognitoUser = getCurrentCognitoUser(username);
    if (!cognitoUser) return undefined;

    return new Promise((resolve) => {
      cognitoUser.refreshSession(new CognitoRefreshToken({ RefreshToken: refreshTokenStr }), (err, session: CognitoUserSession) => {
        if (err || !session) {
          resolve(undefined);
          return;
        }
        const idToken = session.getIdToken().getJwtToken();
        idTokenRef.current = idToken;
        setUser(sessionToUser(session));
        resolve(idToken);
      });
    });
  }, [getCurrentCognitoUser]);

  const getIdToken = useCallback(async (): Promise<string | undefined> => {
    if (idTokenRef.current) return idTokenRef.current;
    return refreshIdToken();
  }, [refreshIdToken]);

  useEffect(() => {
    configureApiAuth({ getIdToken, refreshIdToken });
  }, [getIdToken, refreshIdToken]);

  useEffect(() => {
    if (!isCognitoConfigured) return;
    (async () => {
      await refreshIdToken();
      setInitializing(false);
    })();
  }, [refreshIdToken]);

  const signUp = useCallback(
    (email: string, password: string) =>
      new Promise<void>((resolve, reject) => {
        const pool = requirePool();
        const attributes = [new CognitoUserAttribute({ Name: 'email', Value: email })];
        pool.signUp(email, password, attributes, [], (err) => {
          if (err) reject(err);
          else resolve();
        });
      }),
    [],
  );

  const confirmSignUp = useCallback(
    (email: string, code: string) =>
      new Promise<void>((resolve, reject) => {
        const cognitoUser = getCurrentCognitoUser(email)!;
        cognitoUser.confirmRegistration(code, true, (err) => {
          if (err) reject(err);
          else resolve();
        });
      }),
    [getCurrentCognitoUser],
  );

  const signIn = useCallback(
    (email: string, password: string) =>
      new Promise<void>((resolve, reject) => {
        const cognitoUser = getCurrentCognitoUser(email)!;
        const authDetails = new AuthenticationDetails({ Username: email, Password: password });
        cognitoUser.authenticateUser(authDetails, {
          onSuccess: async (session) => {
            idTokenRef.current = session.getIdToken().getJwtToken();
            await SecureStore.setItemAsync(USERNAME_KEY, email);
            await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, session.getRefreshToken().getToken());
            setUser(sessionToUser(session));
            resolve();
          },
          onFailure: (err) => reject(err),
        });
      }),
    [getCurrentCognitoUser],
  );

  const signOut = useCallback(async () => {
    if (isCognitoConfigured) {
      const cognitoUser = userPool!.getCurrentUser();
      cognitoUser?.signOut();
    }
    idTokenRef.current = undefined;
    await SecureStore.deleteItemAsync(USERNAME_KEY);
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    setUser(null);
  }, []);

  const deleteAccount = useCallback(async () => {
    await syncApi.deleteAccount();
    idTokenRef.current = undefined;
    await SecureStore.deleteItemAsync(USERNAME_KEY);
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, initializing, authAvailable: isCognitoConfigured, signUp, confirmSignUp, signIn, signOut, deleteAccount }),
    [user, initializing, signUp, confirmSignUp, signIn, signOut, deleteAccount],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
