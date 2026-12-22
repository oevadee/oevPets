import { NativeTabs } from 'expo-router/native-tabs';
import { useTheme } from 'oev-design-system/native';

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <NativeTabs tintColor={colors.accentText} backgroundColor={colors.background} shadowColor={colors.line}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf="pawprint.fill" />
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Icon sf="gearshape.fill" />
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
