import type { DuelPlayer } from '../duel/types';

const KEY = 'dounao.demo.uid';

/** Identité stable par onglet pour les modes démo, sans compte Firebase. */
export function demoPlayer(): DuelPlayer {
  let uid = sessionStorage.getItem(KEY);
  if (!uid) {
    uid = `demo-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(KEY, uid);
  }
  return { uid, handle: uid.slice(0, 12) };
}
