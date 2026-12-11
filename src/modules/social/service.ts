import { getFirebaseDb } from '../../services/firebase';
import type { Follow } from './types';

const FOLLOWS_KEY = 'dounao.follows.v1';

function followId(followerId: string, followedId: string): string {
  return `${followerId}_${followedId}`;
}

function loadLocal(): Follow[] {
  try {
    const raw = window.localStorage.getItem(FOLLOWS_KEY);
    return raw ? (JSON.parse(raw) as Follow[]) : [];
  } catch {
    return [];
  }
}

function saveLocal(follows: Follow[]): void {
  window.localStorage.setItem(FOLLOWS_KEY, JSON.stringify(follows));
}

export async function getFollowing(followerId: string): Promise<string[]> {
  const db = await getFirebaseDb();
  if (!db) {
    return loadLocal()
      .filter((follow) => follow.followerId === followerId)
      .map((follow) => follow.followedId);
  }
  const { collection, getDocs, query, where } = await import('firebase/firestore');
  const snapshot = await getDocs(query(collection(db, 'follows'), where('followerId', '==', followerId)));
  return snapshot.docs.map((item) => item.data().followedId as string);
}

export async function getFollowers(followedId: string): Promise<string[]> {
  const db = await getFirebaseDb();
  if (!db) {
    return loadLocal()
      .filter((follow) => follow.followedId === followedId)
      .map((follow) => follow.followerId);
  }
  const { collection, getDocs, query, where } = await import('firebase/firestore');
  const snapshot = await getDocs(query(collection(db, 'follows'), where('followedId', '==', followedId)));
  return snapshot.docs.map((item) => item.data().followerId as string);
}

/** Retourne true si le compte est désormais suivi. */
export async function toggleFollow(followerId: string, followedId: string): Promise<boolean> {
  if (followerId === followedId) return false;

  const db = await getFirebaseDb();
  if (!db) {
    const follows = loadLocal();
    const existing = follows.find(
      (follow) => follow.followerId === followerId && follow.followedId === followedId,
    );
    if (existing) {
      saveLocal(follows.filter((follow) => follow !== existing));
      return false;
    }
    follows.push({ followerId, followedId, createdAt: new Date().toISOString() });
    saveLocal(follows);
    return true;
  }

  const { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, where } = await import('firebase/firestore');
  const reference = doc(db, 'follows', followId(followerId, followedId));
  const existing = await getDoc(reference);
  if (existing.exists()) {
    await deleteDoc(reference);
    return false;
  }
  const limit = await getDocs(query(collection(db, 'follows'), where('followerId', '==', followerId)));
  if (limit.size >= 200) return false;
  await setDoc(reference, { followerId, followedId, createdAt: new Date().toISOString() });
  return true;
}
