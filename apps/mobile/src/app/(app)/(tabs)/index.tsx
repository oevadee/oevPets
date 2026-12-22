import { EmptyState, Screen, spacing, Text } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

import { useProfile } from '@/session/SessionProvider';

export default function TodayScreen() {
  const profile = useProfile();
  return (
    <Screen scroll style={styles.screen}>
      <Text variant="title">Hi {profile?.displayName}</Text>
      <EmptyState title="No pets yet" body="Your pets and what they need today will show here." />
    </Screen>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
