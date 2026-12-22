import { Screen, spacing, Text } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

import { ProfileForm } from '@/ui/ProfileForm';

/** Between creating an account and the app: everybody has a username, so that friends can find them later. */
export default function WelcomeScreen() {
  return (
    <Screen scroll style={styles.screen}>
      <Text variant="title">Welcome</Text>
      <Text color="textMuted">Choose how other people see you.</Text>
      <ProfileForm submitLabel="Continue" />
    </Screen>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
