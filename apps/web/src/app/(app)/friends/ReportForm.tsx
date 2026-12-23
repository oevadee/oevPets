'use client';

import { REPORT_NOTE, reportReasons, type ReportReason } from '@oevpets/core';
import { useReport } from '@oevpets/data';
import { Button } from 'oev-design-system/web';

/** Asks why. The post or comment then goes from the screen. */
export function ReportForm({ postId, commentId, onCancel }: { postId: string; commentId: string | null; onCancel: () => void }) {
  const report = useReport(postId);
  return (
    <div role="group" aria-label="Report" className="stack">
      <p className="oev-muted">Why do you report this? {REPORT_NOTE}</p>
      <div className="row">
        {(Object.keys(reportReasons) as ReportReason[]).map((reason) => (
          <Button key={reason} small variant="soft" label={reportReasons[reason]} disabled={report.isPending} onPress={() => report.mutate({ commentId, reason })} />
        ))}
        <Button small variant="secondary" label="Cancel" onPress={onCancel} />
      </div>
      {report.error ? <p role="alert" className="oev-error">{report.error.message}</p> : null}
    </div>
  );
}
