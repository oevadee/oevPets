import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { minTouch, useTheme } from 'oev-design-system/native';
import { Pressable, StyleSheet } from 'react-native';

/** In the header of Today, left of the profile. Plain like that button, as iOS puts both on glass. */
export function FriendsButton() {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Friends"
      onPress={() => router.push('/friends')}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Image source="sf:person.2" tintColor={colors.text} style={styles.icon} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  icon: { width: 28, height: 22 },
});
