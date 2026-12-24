import { PageMissing } from '@/ui/PageMissing';

/** Outside `(app)`, where there is no bar. */
export default function RootNotFound() {
  return <main className="narrow"><PageMissing /></main>;
}
