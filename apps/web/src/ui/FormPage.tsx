import type { ReactNode } from 'react';

/** A page that is a single form, title included: as narrow as signing in. */
export function FormPage({ children }: { children: ReactNode }) {
  return <div className="form-page stack">{children}</div>;
}
