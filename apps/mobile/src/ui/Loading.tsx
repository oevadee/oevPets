import { useTheme } from 'oev-design-system/native';
import { ActivityIndicator } from 'react-native';

export function Loading() {
  const { colors } = useTheme();
  return <ActivityIndicator color={colors.accentText} accessibilityLabel="Loading" />;
}
