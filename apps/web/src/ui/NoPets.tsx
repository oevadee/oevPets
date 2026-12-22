import Link from 'next/link';
import { buttonClass, Card } from 'oev-design-system/web';

export function NoPets() {
  return (
    <Card title="No pets yet">
      <p className="oev-muted">Add your first pet to start.</p>
      <div className="row">
        <Link href="/pets/new" className={buttonClass({ variant: 'primary' })}>Add a pet</Link>
      </div>
    </Card>
  );
}
