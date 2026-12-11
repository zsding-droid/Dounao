import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import * as authService from './service';
import type { Account, AuthInput } from './types';

type AuthContextValue = {
  account: Account | null;
  ready: boolean;
  backend: 'firebase' | 'demo';
  signUp: (input: AuthInput) => Promise<void>;
  signIn: (input: AuthInput) => Promise<void>;
  signInGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  setMinor: (minor: boolean) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    authService.subscribeAuth((next) => {
      if (!active) return;
      setAccount(next);
      setReady(true);
    }).then((stop) => {
      if (active) unsubscribe = stop;
      else stop();
    }).catch(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const signUp = useCallback(async (input: AuthInput) => {
    const next = await authService.signUp(input);
    setAccount(next);
  }, []);

  const signIn = useCallback(async (input: AuthInput) => {
    const next = await authService.signIn(input);
    setAccount(next);
  }, []);

  const signInGoogle = useCallback(async () => {
    const next = await authService.signInGoogle();
    if (next) setAccount(next);
  }, []);

  const signOut = useCallback(async () => {
    await authService.signOut();
    setAccount(null);
  }, []);

  const setMinor = useCallback(async (minor: boolean) => {
    if (!account) return;
    await authService.setMinorAccount(account.uid, minor);
    setAccount({ ...account, minor });
  }, [account]);

  const value = useMemo(() => ({
    account,
    ready,
    backend: authService.authBackend(),
    signUp,
    signIn,
    signInGoogle,
    signOut,
    setMinor,
  }), [account, ready, signUp, signIn, signInGoogle, signOut, setMinor]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth doit être utilisé dans AuthProvider.');
  return context;
}
