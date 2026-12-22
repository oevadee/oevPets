import type { Metadata } from 'next';

import { MedicineDetails } from './MedicineDetails';

export const metadata: Metadata = { title: 'Medicine' };

export default async function MedicinePage({ params }: PageProps<'/meds/[id]'>) {
  return <MedicineDetails id={(await params).id} />;
}
