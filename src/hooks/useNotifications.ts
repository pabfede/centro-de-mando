import { useEffect, useState, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { getNotifications, markNotificationAsRead, markAllNotificationsAsRead, getUnreadNotificationCount } from '../features/habits/api';
import type { Notification } from '../features/habits/types';

/**
 * Hook to manage user notifications with real-time updates
 */
export function useNotifications() {
  const [unreadCount, setUnreadCount] = useState(0);

  // Fetch notifications
  const { data: notifications = [], isLoading, refetch } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => getNotifications(20),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Update unread count
  useEffect(() => {
    setUnreadCount(notifications.filter((n) => !n.read_at).length);
  }, [notifications]);

  // Subscribe to real-time notification changes
  useEffect(() => {
    const { data: authUser } = supabase.auth.getUser();
    if (!authUser.user?.id) return;

    const channel = supabase
      .channel(`notifications:${authUser.user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${authUser.user.id}` },
        () => {
          refetch();
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'notifications', filter: `user_id=eq.${authUser.user.id}` },
        () => {
          refetch();
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [refetch]);

  const markAsRead = useCallback(
    async (notificationId: string) => {
      await markNotificationAsRead(notificationId);
      refetch();
    },
    [refetch]
  );

  const markAllAsRead = useCallback(
    async () => {
      await markAllNotificationsAsRead();
      refetch();
    },
    [refetch]
  );

  return {
    notifications,
    isLoading,
    unreadCount,
    markAsRead,
    markAllAsRead,
    refetch,
  };
}
