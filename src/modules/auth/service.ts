import { getFirebaseAuth, getFirebaseDb, isFirebaseConfigured } from '../../services/firebase';
import type { Account, AuthInput } from './types';

const ACCOUNT_KEY = 'dounao.account.v1';

export function normalizeHandle(value: string): string {
  const cleaned = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 20);
  return cleaned.length >= 3 ? cleaned : `joueur${cleaned || '1'}`.slice(0, 20);
}

function demoUid(email: string): string {
  let hash = 2166136261;
  for (const char of email.toLowerCase()) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return `demo-${(hash >>> 0).toString(36)}`;
}

export function loadDemoAccount(): Account | null {
  try {
    const raw = window.localStorage.getItem(ACCOUNT_KEY);
    return raw ? (JSON.parse(raw) as Account) : null;
  } catch {
    return null;
  }
}

function saveDemoAccount(account: Account): Account {
  window.localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
  return account;
}

async function ensureProfile(account: Account): Promise<void> {
  const db = await getFirebaseDb();
  if (!db) return;
  const { doc, serverTimestamp, setDoc } = await import('firebase/firestore');
  await setDoc(doc(db, 'userProfiles', account.uid), {
    uid: account.uid,
    handle: account.handle,
    displayName: account.displayName,
    minor: account.minor,
    createdAt: serverTimestamp(),
  }, { merge: true });
}

async function minorFromProfile(uid: string): Promise<boolean> {
  const db = await getFirebaseDb();
  if (!db) return false;
  const { doc, getDoc } = await import('firebase/firestore');
  const snapshot = await getDoc(doc(db, 'userProfiles', uid));
  return snapshot.get('minor') === true;
}

export async function setMinorAccount(uid: string, minor: boolean): Promise<void> {
  const current = loadDemoAccount();
  if (current && current.uid === uid && current.provider === 'demo') {
    saveDemoAccount({ ...current, minor });
    return;
  }
  const db = await getFirebaseDb();
  if (!db) return;
  const { doc, updateDoc } = await import('firebase/firestore');
  await updateDoc(doc(db, 'userProfiles', uid), { minor });
}

function assertInput(input: AuthInput): void {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    throw new Error('Adresse e-mail invalide.');
  }
  if (input.password.length < 6) {
    throw new Error('Le mot de passe doit contenir au moins 6 caractères.');
  }
}

/** Mode local explicite : aucun serveur, uniquement pour la démo sans .env.local. */
export function signInDemo(email: string, displayName?: string, minor = false): Account {
  const safeEmail = email.trim().toLowerCase();
  assertInput({ email: safeEmail, password: 'demolocal' });
  const base = displayName?.trim() || safeEmail.split('@')[0];
  return saveDemoAccount({
    uid: demoUid(safeEmail),
    email: safeEmail,
    displayName: base.slice(0, 30),
    handle: normalizeHandle(base),
    provider: 'demo',
    createdAt: new Date().toISOString(),
    minor,
  });
}

export async function signUp(input: AuthInput): Promise<Account> {
  assertInput(input);
  const auth = await getFirebaseAuth();
  if (!auth) return signInDemo(input.email, input.displayName, input.minor === true);

  const { createUserWithEmailAndPassword, updateProfile } = await import('firebase/auth');
  const credential = await createUserWithEmailAndPassword(auth, input.email.trim(), input.password);
  const displayName = (input.displayName?.trim() || input.email.split('@')[0]).slice(0, 30);
  await updateProfile(credential.user, { displayName });
  const account: Account = {
    uid: credential.user.uid,
    email: credential.user.email,
    displayName,
    handle: normalizeHandle(displayName),
    provider: 'firebase',
    createdAt: new Date().toISOString(),
    minor: input.minor === true,
  };
  await ensureProfile(account);
  return account;
}

export async function signIn(input: AuthInput): Promise<Account> {
  assertInput(input);
  const auth = await getFirebaseAuth();
  if (!auth) return signInDemo(input.email);

  const { signInWithEmailAndPassword } = await import('firebase/auth');
  const credential = await signInWithEmailAndPassword(auth, input.email.trim(), input.password);
  const displayName = credential.user.displayName || credential.user.email?.split('@')[0] || 'Joueur';
  const account: Account = {
    uid: credential.user.uid,
    email: credential.user.email,
    displayName,
    handle: normalizeHandle(displayName),
    provider: 'firebase',
    createdAt: new Date().toISOString(),
    minor: await minorFromProfile(credential.user.uid),
  };
  await ensureProfile(account);
  return account;
}

export async function signInGoogle(): Promise<Account | null> {
  const auth = await getFirebaseAuth();
  if (!auth) return null;
  const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
  const credential = await signInWithPopup(auth, new GoogleAuthProvider());
  const displayName = credential.user.displayName || 'Joueur';
  const account: Account = {
    uid: credential.user.uid,
    email: credential.user.email,
    displayName,
    handle: normalizeHandle(displayName),
    provider: 'firebase',
    createdAt: new Date().toISOString(),
    minor: await minorFromProfile(credential.user.uid),
  };
  await ensureProfile(account);
  return account;
}

export async function signOut(): Promise<void> {
  window.localStorage.removeItem(ACCOUNT_KEY);
  const auth = await getFirebaseAuth();
  if (!auth) return;
  const { signOut: firebaseSignOut } = await import('firebase/auth');
  await firebaseSignOut(auth);
}

export function authBackend(): 'firebase' | 'demo' {
  return isFirebaseConfigured ? 'firebase' : 'demo';
}

/** Écoute l'état de connexion. En mode local, retourne immédiatement le compte démo. */
export async function subscribeAuth(listener: (account: Account | null) => void): Promise<() => void> {
  const auth = await getFirebaseAuth();
  if (!auth) {
    listener(loadDemoAccount());
    return () => {};
  }
  const { onAuthStateChanged } = await import('firebase/auth');
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      listener(null);
      return;
    }
    const displayName = user.displayName || user.email?.split('@')[0] || 'Joueur';
    void minorFromProfile(user.uid).then((minor) => {
      listener({
        uid: user.uid,
        email: user.email,
        displayName,
        handle: normalizeHandle(displayName),
        provider: 'firebase',
        createdAt: user.metadata.creationTime || new Date().toISOString(),
        minor,
      });
    }).catch(() => listener(null));
  });
}
