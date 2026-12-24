import type { ReactNode } from 'react';

/** The title of a page, with its actions on the right. */
export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="row between page-head">
      <h1 className="oev-title">{title}</h1>
      {children ? <div className="row">{children}</div> : null}
    </div>
  );
}
