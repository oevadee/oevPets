'use client';

import { AVATAR_SIZE, CloudError } from '@oevpets/core';
import { useData, useProfileStats } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Profile } from 'oev-design-system/web';
import { useState, useTransition } from 'react';

import { account } from '@/lib/browser';
import { squarePhoto, UNREADABLE } from '@/lib/photo';

/** Who this is in every oev app, and a few numbers from this one. */
export function MyProfile() {
  const router = useRouter();
  const { profile, newId } = useData();
  const stats = useProfileStats();
  const [busy, change] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);

  const save = (picture: () => Promise<Blob> | null) =>
    change(async () => {
      setProblem(null);
      try {
        await account.savePicture(profile.userId, newId(), await picture());
        change(() => router.refresh()); // Busy until the new picture is there.
      } catch (error) {
        setProblem(error instanceof CloudError ? error.message : UNREADABLE);
      }
    });

  return (
    <Profile
      person={{ id: profile.userId, name: profile.displayName, username: profile.username, pictureUrl: profile.pictureUrl }}
      stats={stats}
      photo={{ onPick: (file) => save(() => squarePhoto(file, AVATAR_SIZE)), onRemove: () => save(() => null), busy, problem }}
    />
  );
}
