'use client';

import { today } from '@oevpets/core';
import { useExportData } from '@oevpets/data';
import Link from 'next/link';
import { Button, Card } from 'oev-design-system/web';

/** Taking everything along, and leaving. */
export function DataSettings() {
  const data = useExportData();
  return (
    <Card title="Your data">
      <div className="stack">
        <p className="oev-muted">One file with everything in your households, for other programs to read. Photos are not in it.</p>
        {data.error ? <p role="alert" className="oev-error">{data.error.message}</p> : null}
        <Button
          variant="secondary"
          label="Export my data"
          loading={data.isPending}
          onPress={() => data.mutate(undefined, { onSuccess: (json) => download(json, `oevpets-${today()}.json`) })}
        />
        <Link href="/settings/delete-account">Delete account</Link>
      </div>
    </Card>
  );
}

function download(json: string, name: string) {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000); // Safari reads it only after the click.
}
