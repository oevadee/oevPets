import { PetDetails } from './PetDetails';

export default async function PetPage({ params }: PageProps<'/pets/[id]'>) {
  return <PetDetails id={(await params).id} />;
}
