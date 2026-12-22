import { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createClient, TRPCProvider } from '../src/lib/trpc';
import { readToken } from '../src/lib/session';
import { color } from '../src/lib/theme';

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
      }),
  );
  const [trpcClient] = useState(createClient);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
          <StatusBar style="dark" />
          <Gate />
        </TRPCProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

/**
 * Sends anyone without a stored token to sign-in, and anyone with one away
 * from it. The API enforces this too; this only decides which screen opens.
 */
function Gate() {
  const router = useRouter();
  const segments = useSegments();
  const [checked, setChecked] = useState(false);
  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    let active = true;
    void readToken()
      .then((token) => {
        if (active) setHasToken(Boolean(token));
      })
      .finally(() => {
        // Checked either way: a storage failure means no session, not a
        // screen that waits forever.
        if (active) setChecked(true);
      });
    return () => {
      active = false;
    };
  }, [segments]);

  useEffect(() => {
    if (!checked) return;
    const onSignIn = segments[0] === 'sign-in';
    if (!hasToken && !onSignIn) router.replace('/sign-in');
    if (hasToken && onSignIn) router.replace('/');
  }, [checked, hasToken, segments, router]);

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: color.surface },
        headerTitleStyle: { fontSize: 16, fontWeight: '600', color: color.ink },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: color.canvas },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="sign-in" options={{ headerShown: false }} />
    </Stack>
  );
}
