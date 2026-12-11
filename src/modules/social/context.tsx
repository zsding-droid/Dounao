import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '../auth/context';
import { getFollowing, toggleFollow as toggleFollowService } from './service';

type SocialContextValue = {
  following: string[];
  ready: boolean;
  isFollowing: (uid: string) => boolean;
  toggle: (uid: string) => Promise<boolean>;
  reload: () => void;
};

const SocialContext = createContext<SocialContextValue | null>(null);

export function SocialProvider({ children }: { children: ReactNode }) {
  const { account } = useAuth();
  const [following, setFollowing] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [revision, setRevision] = useState(0);

  const reload = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    setReady(false);
    if (!account?.uid) {
      setFollowing([]);
      setReady(true);
      return () => { active = false; };
    }
    getFollowing(account.uid)
      .then((ids) => {
        if (!active) return;
        setFollowing(ids);
        setReady(true);
      })
      .catch(() => {
        if (!active) return;
        setFollowing([]);
        setReady(true);
      });
    return () => { active = false; };
  }, [account?.uid, revision]);

  const toggle = useCallback(async (uid: string) => {
    if (!account) return false;
    const active = await toggleFollowService(account.uid, uid);
    setFollowing(await getFollowing(account.uid));
    return active;
  }, [account]);

  const isFollowing = useCallback((uid: string) => following.includes(uid), [following]);

  const value = useMemo(() => ({
    following,
    ready,
    isFollowing,
    toggle,
    reload,
  }), [following, ready, isFollowing, toggle, reload]);

  return <SocialContext.Provider value={value}>{children}</SocialContext.Provider>;
}

export function useSocial(): SocialContextValue {
  const context = useContext(SocialContext);
  if (!context) throw new Error('useSocial doit être utilisé dans SocialProvider.');
  return context;
}
