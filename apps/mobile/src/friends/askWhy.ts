import { REPORT_NOTE, reportReasons, type ReportReason } from '@oevpets/core';
import { Alert } from 'react-native';

/** Asks why somebody reports a post or a comment. */
export function askWhy(onChoose: (reason: ReportReason) => void): void {
  Alert.alert('Why do you report this?', REPORT_NOTE, [
    { text: 'Cancel', style: 'cancel' },
    ...(Object.keys(reportReasons) as ReportReason[]).map((reason) => ({ text: reportReasons[reason], onPress: () => onChoose(reason) })),
  ]);
}
