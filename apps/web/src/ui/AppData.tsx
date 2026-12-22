'use client';

import type { Profile } from '@oevpets/core';
import { DataProvider } from '@oevpets/data';
import type { ReactNode } from 'react';

import { client } from '@/lib/browser';

/** `getRandomValues`, as `randomUUID` is missing when the page is opened over http from another device. */
function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

export function AppData({ profile, children }: { profile: Profile; children: ReactNode }) {
  return <DataProvider client={client} profile={profile} newId={newId}>{children}</DataProvider>;
}
