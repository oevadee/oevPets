import { AVATAR_SIZE, CloudError } from '@oevpets/core';
import { useData } from '@oevpets/data';
import type { ProfilePhoto } from 'oev-design-system/native';
import { useRef, useState } from 'react';

import { choosePhoto } from '@/photo/choosePhoto';

import { account } from './client';
import { useSession } from './SessionProvider';

/** Changing the picture that this person has in every oev app. */
export function useProfilePhoto(): ProfilePhoto {
  const { profile, newId } = useData();
  const { reload } = useSession();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // State updates too late to stop a second tap in the same frame.
  const running = useRef(false);

  /** `choose` gives undefined when somebody changed their mind, and null for no picture. */
  async function change(choose: () => Promise<ArrayBuffer | null | undefined>, failed: string) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setProblem(null);
    try {
      const jpeg = await choose();
      if (jpeg === undefined) return;
      await account.savePicture(profile.userId, newId(), jpeg);
      await reload();
    } catch (error) {
      setProblem(error instanceof CloudError ? error.message : failed);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return {
    busy,
    problem,
    onPick: (from) => void change(
      async () => (await choosePhoto({ from, size: AVATAR_SIZE }))?.jpeg,
      from === 'camera' ? 'The camera did not give a picture. Try again.' : 'This picture cannot be opened. Try another one.',
    ),
    onRemove: () => void change(async () => null, 'Could not remove the photo. Try again.'),
  };
}
