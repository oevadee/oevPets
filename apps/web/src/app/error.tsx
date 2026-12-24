'use client';

import { PageFailed, type PageFailedProps } from '@/ui/PageFailed';

/** Also for the part around the pages of `(app)`, such as when the profile does not load. Then there is no bar. */
export default function RootError(props: PageFailedProps) {
  return <main className="narrow"><PageFailed {...props} /></main>;
}
