import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { AppIcon } from 'oev-design-system/app-icon';
import { ThemeProvider, useTheme } from 'oev-design-system/native';
import { useEffect, useMemo } from 'react';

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
  const { colors, scheme } = useTheme();
  const { status } = useSession();

  const theme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        primary: colors.accentText,
        background: colors.background,
        card: colors.background,
        text: colors.text,
        border: colors.line,
        notification: colors.danger,
      },
    };
  }, [colors, scheme]);

  useEffect(() => {
    if (status !== 'loading') SplashScreen.hide();
  }, [status]);

  if (status === 'loading') return null; // The splash screen still covers it.
  return (
    <NavigationThemeProvider value={theme}>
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
