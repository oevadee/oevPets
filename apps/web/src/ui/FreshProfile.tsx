'use client';

import { useData } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { account } from '@/lib/browser';

const WAIT = 60_000;

/**
 * Shows a name or picture that was changed in another oev app, once somebody comes back to this page. The page is asked
 * for again only when there is a change, as asking without a connection would lose what is being typed.
 */
export function FreshProfile() {
  const router = useRouter();
  const { profile } = useData();
  const checked = useRef<number | null>(null);

  useEffect(() => {
    checked.current ??= Date.now(); // The page came with a fresh one.
    async function check() {
      if (document.visibilityState !== 'visible' || Date.now() - checked.current! < WAIT) return;
      checked.current = Date.now();
      const now = await account.profile(profile.userId).catch(() => profile); // Without an answer it can wait.
      if (now?.displayName !== profile.displayName || now.username !== profile.username || now.pictureUrl !== profile.pictureUrl) {
        router.refresh();
      }
    }
    const listen = () => void check();
    document.addEventListener('visibilitychange', listen);
    window.addEventListener('focus', listen); // A window behind another one was visible all along.
    return () => {
      document.removeEventListener('visibilitychange', listen);
      window.removeEventListener('focus', listen);
    };
  }, [profile, router]);

  return null;
}
