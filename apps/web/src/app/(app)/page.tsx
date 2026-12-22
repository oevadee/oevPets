import { Card } from 'oev-design-system/web';

import { getProfile } from '@/lib/server';

export default async function TodayPage() {
  const profile = await getProfile();
  return (
    <>
      <h1 className="title">Hi {profile?.displayName}</h1>
      <Card title="No pets yet">
        <p className="oev-muted">Your pets and what they need today will show here.</p>
      </Card>
    </>
  );
}
