import { Text } from 'oev-design-system/native';
import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';

/** What went wrong. Nothing when nothing did. */
export function ErrorText({ children }: { children?: string | null }) {
  useAnnounce(children);
  if (!children) return null;
  return <Text variant="caption" color="danger" accessibilityRole="alert">{children}</Text>;
}

/** Has VoiceOver read a problem out as it appears. On iOS the role `alert` alone does not. */
export function useAnnounce(problem: string | null | undefined): void {
  useEffect(() => {
    // In a queue, as a form can have several.
    if (problem) AccessibilityInfo.announceForAccessibilityWithOptions(problem, { queue: true });
  }, [problem]);
}
