import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

// Configure notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export function usePushNotifications() {
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    registerPushNotifications();
  }, []);

  async function registerPushNotifications() {
    try {
      setIsLoading(true);

      // Request notification permissions
      const { granted } = await Notifications.requestPermissionsAsync();
      if (!granted) {
        setError('Notification permission denied');
        setIsLoading(false);
        return;
      }

      // Get push token
      const token = await Notifications.getExpoPushTokenAsync({
        projectId: Constants.expoConfig?.extra?.eas?.projectId || '',
      });

      setPushToken(token.data);

      // Save token to database for current user
      const { data: authUser } = await supabase.auth.getUser();
      if (authUser.user) {
        await savePushToken(authUser.user.id, token.data);
      }

      setIsLoading(false);
    } catch (err) {
      setError((err as Error).message);
      setIsLoading(false);
    }
  }

  async function savePushToken(userId: string, token: string) {
    try {
      const { error } = await supabase.from('push_subscriptions').upsert(
        { user_id: userId, expo_push_token: token, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' }
      );

      if (error) throw error;
    } catch (err) {
      console.error('Failed to save push token:', err);
    }
  }

  async function requestPermissionAndRegister() {
    await registerPushNotifications();
  }

  return {
    pushToken,
    isLoading,
    error,
    requestPermissionAndRegister,
  };
}

// Hook for notification response handler (when user taps notification)
export function useNotificationResponse(onNotificationPress?: (notification: Notifications.Notification) => void) {
  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      if (onNotificationPress) {
        onNotificationPress(response.notification);
      }
    });

    return () => subscription.remove();
  }, [onNotificationPress]);
}

// Hook for notification receive handler (when app is in foreground)
export function useNotificationReceived(onNotificationReceived?: (notification: Notifications.Notification) => void) {
  useEffect(() => {
    const subscription = Notifications.addNotificationReceivedListener((notification) => {
      if (onNotificationReceived) {
        onNotificationReceived(notification);
      }
    });

    return () => subscription.remove();
  }, [onNotificationReceived]);
}
