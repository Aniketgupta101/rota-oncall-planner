import { Tabs, useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { signOut } from '../../src/lib/auth';
import { color, space } from '../../src/lib/theme';

export default function TabsLayout() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: color.surface },
        headerTitleStyle: { fontSize: 16, fontWeight: '600', color: color.ink },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: color.canvas },
        tabBarActiveTintColor: color.accent,
        tabBarInactiveTintColor: color.inkFaint,
        tabBarStyle: {
          backgroundColor: color.surface,
          borderTopColor: color.line,
          height: Platform.OS === 'ios' ? 88 : 66,
          paddingTop: space(2),
          paddingBottom: Platform.OS === 'ios' ? space(6) : space(2),
        },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        /*
         * Three tabs, named in plain words. A generic glyph above each would
         * add a font download and say less than the word already does, so the
         * active tab is marked with a rule instead.
         */
        tabBarIcon: ({ focused }) => (
          <View
            style={[styles.marker, { backgroundColor: focused ? color.accent : 'transparent' }]}
          />
        ),
        headerRight: () => (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void signOut().then(() => {
                queryClient.clear();
                router.replace('/sign-in');
              });
            }}
            style={styles.signOut}
          >
            <Text style={styles.signOutText}>Sign out</Text>
          </Pressable>
        ),
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'My shifts', tabBarLabel: 'Mine' }} />
      <Tabs.Screen name="rota" options={{ title: 'Team rota', tabBarLabel: 'Team' }} />
      <Tabs.Screen name="swaps" options={{ title: 'Swaps', tabBarLabel: 'Swaps' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  marker: { width: 18, height: 2 },
  signOut: { paddingHorizontal: space(4), paddingVertical: space(2) },
  signOutText: { fontSize: 13, fontWeight: '600', color: color.inkMuted },
});
