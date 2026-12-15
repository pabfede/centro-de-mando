import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, useSegments } from 'expo-router';
import { View } from 'react-native';
import { FloatingNotesButton } from '../src/components/FloatingNotesButton';
import { AuthProvider, useSession } from '../src/lib/auth-context';
import { useBackgroundTasks } from '../src/hooks/useBackgroundTasks';
import { useOfflineSync } from '../src/hooks/useOfflineSync';
import { supabase } from '../src/lib/supabase';

const queryClient = new QueryClient();

function RootNavigator() {
  const { session, isLoading } = useSession();
  const segments = useSegments();

  // Initialize background tasks and offline sync
  useOfflineSync(async (item) => {
    const { toggleSaveHabit } = await import('../src/features/habits/api');
    if (item.action === 'save') await toggleSaveHabit(item.habitId, true);
    if (item.action === 'unsave') await toggleSaveHabit(item.habitId, false);
  });

  useBackgroundTasks();

  if (isLoading) return null;

  const showFloatingNotesButton = !!session && segments[0] !== 'notas';

  return (
    <View style={{ flex: 1 }}>
      <Stack>
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="notas" options={{ presentation: 'modal', headerShown: false }} />
        </Stack.Protected>

        <Stack.Protected guard={!session}>
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
      {showFloatingNotesButton ? <FloatingNotesButton /> : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </QueryClientProvider>
  );
}
