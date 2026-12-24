import { Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { AppIcon } from 'oev-design-system/app-icon';
import { ThemeProvider, useTheme } from 'oev-design-system/native';
import { useNavigationTheme } from 'oev-design-system/navigation';
import { useEffect } from 'react';

import { SessionProvider, useSession } from '@/session/SessionProvider';
import { themeSync } from '@/theme/storage';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  return (
    <ThemeProvider storage={themeSync}>
      <AppIcon />
      <SessionProvider>
        <Navigation />
      </SessionProvider>
    </ThemeProvider>
  );
}

function Navigation() {
  const { scheme } = useTheme();
  const navigationTheme = useNavigationTheme();
  const { status } = useSession();

  useEffect(() => {
    if (status !== 'loading') SplashScreen.hide();
  }, [status]);

  if (status === 'loading') return null; // The splash screen still covers it.
  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={status === 'ready'}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signed-out'}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'needs-profile'}>
          <Stack.Screen name="welcome" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'unknown'}>
          <Stack.Screen name="offline" />
        </Stack.Protected>
      </Stack>
    </NavigationThemeProvider>
  );
}
