import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { useNotifications } from '../hooks/useNotifications';
import type { Notification } from '../features/habits/types';

const notificationIcons: Record<string, string> = {
  invite: '📨',
  comment: '💬',
  joined: '👥',
  logged: '✅',
  club_invite: '🏘️',
  club_activity: '🌟',
  challenge_joined: '🏆',
  achievement_shared: '🎉',
};

export function NotificationBell() {
  const { unreadCount } = useNotifications();

  return (
    <View className="relative">
      <Text className="text-2xl">🔔</Text>
      {unreadCount > 0 && (
        <View className="absolute -top-1 -right-2 bg-red-500 rounded-full w-5 h-5 flex items-center justify-center">
          <Text className="text-white text-xs font-bold">{unreadCount > 9 ? '9+' : unreadCount}</Text>
        </View>
      )}
    </View>
  );
}

interface NotificationCenterProps {
  onClose?: () => void;
}

export function NotificationCenter({ onClose }: NotificationCenterProps) {
  const { notifications, isLoading, markAsRead, markAllAsRead } = useNotifications();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const handleMarkAsRead = async (id: string) => {
    await markAsRead(id);
  };

  const handleMarkAllAsRead = async () => {
    await markAllAsRead();
  };

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color="#0000ff" />
      </View>
    );
  }

  if (notifications.length === 0) {
    return (
      <View className="flex-1 items-center justify-center p-4">
        <Text className="text-gray-500 text-lg">No notifications</Text>
      </View>
    );
  }

  return (
    <View className="flex-1">
      <View className="flex-row justify-between items-center p-4 border-b border-gray-200">
        <Text className="text-lg font-bold">Notifications</Text>
        {notifications.some((n) => !n.read_at) && (
          <Pressable onPress={handleMarkAllAsRead}>
            <Text className="text-blue-500 text-sm">Mark all as read</Text>
          </Pressable>
        )}
      </View>

      <ScrollView className="flex-1">
        {notifications.map((notif) => (
          <NotificationItem
            key={notif.id}
            notification={notif}
            isExpanded={expandedId === notif.id}
            onToggle={() => setExpandedId(expandedId === notif.id ? null : notif.id)}
            onMarkAsRead={() => handleMarkAsRead(notif.id)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

interface NotificationItemProps {
  notification: Notification;
  isExpanded: boolean;
  onToggle: () => void;
  onMarkAsRead: () => void;
}

function NotificationItem({ notification, isExpanded, onToggle, onMarkAsRead }: NotificationItemProps) {
  const icon = notificationIcons[notification.type] || '📢';
  const date = new Date(notification.created_at);
  const timeAgo = getTimeAgo(date);
  const isUnread = !notification.read_at;

  return (
    <Pressable
      onPress={onToggle}
      className={`p-4 border-b border-gray-100 ${isUnread ? 'bg-blue-50' : ''}`}
    >
      <View className="flex-row items-start justify-between">
        <View className="flex-row items-center flex-1">
          <Text className="text-2xl mr-3">{icon}</Text>
          <View className="flex-1">
            <Text className={`text-sm ${isUnread ? 'font-semibold' : 'font-normal'}`}>
              {notification.message}
            </Text>
            <Text className="text-xs text-gray-500 mt-1">{timeAgo}</Text>
          </View>
        </View>
        {isUnread && (
          <Pressable onPress={onMarkAsRead} className="ml-2">
            <Text className="text-blue-500 text-xs">Mark read</Text>
          </Pressable>
        )}
      </View>
    </Pressable>
  );
}

function getTimeAgo(date: Date): string {
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return date.toLocaleDateString();
}
