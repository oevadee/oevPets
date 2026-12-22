'use client';

import { Button } from 'oev-design-system/web';
import { useRef, useState, type ChangeEvent } from 'react';

import { squarePhoto } from '@/lib/photo';

/** Lets somebody pick the picture of a pet or a thing. */
export function PhotoButton({ has, saving, problem, onChoose }: {
  has: boolean;
  saving: boolean;
  problem: string | undefined;
  onChoose: (jpeg: Blob) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [unreadable, setUnreadable] = useState(false);

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; // So that the same picture can be chosen again.
    if (!file) return;
    setUnreadable(false);
    try {
      onChoose(await squarePhoto(file));
    } catch {
      setUnreadable(true);
    }
  }

  const shown = unreadable ? 'This picture cannot be opened. Try a JPEG or PNG.' : problem;
  return (
    <div>
      <input ref={input} type="file" accept="image/*" hidden aria-label="Photo" onChange={choose} />
      <Button small variant="soft" label={has ? 'Change photo' : 'Add photo'} loading={saving} onPress={() => input.current?.click()} />
      {shown ? <p role="alert" className="oev-error">{shown}</p> : null}
    </div>
  );
}
