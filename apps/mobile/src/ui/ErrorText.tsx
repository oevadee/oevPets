import { Text } from 'oev-design-system/native';

/** What went wrong, read out by VoiceOver. Nothing when nothing did. */
export function ErrorText({ children }: { children?: string | null }) {
  if (!children) return null;
  return <Text variant="caption" color="danger" accessibilityRole="alert">{children}</Text>;
}
