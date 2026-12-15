import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, Pressable } from 'react-native';
import { getActivityFeed } from '../features/habits/api';
import type { ActivityFeedItem } from '../features/habits/types';

interface ActivityFeedProps {
  habitId?: string;
  showFilters?: boolean;
}

export function ActivityFeed({ habitId, showFilters = false }: ActivityFeedProps) {
  const [activities, setActivities] = useState<ActivityFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<Set<string>>(new Set(['comment', 'joined', 'milestone']));

  useEffect(() => {
    loadActivity();
    // Refresh every 30 seconds (polling)
    const interval = setInterval(loadActivity, 30000);
    return () => clearInterval(interval);
  }, [habitId]);

  const loadActivity = async () => {
    try {
      const data = await getActivityFeed(habitId);
      setActivities(data);
    } catch (error) {
      console.error('Failed to load activity feed:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleFilter = (type: string) => {
    const newFilters = new Set(filters);
    if (newFilters.has(type)) {
      newFilters.delete(type);
    } else {
      newFilters.add(type);
    }
    setFilters(newFilters);
  };

  const filtered = activities.filter((a) => filters.has(a.type));

  if (loading) {
    return <ActivityIndicator size="large" color="#0000ff" />;
  }

  if (activities.length === 0) {
    return <Text style={styles.emptyText}>No recent activity</Text>;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Recent Activity</Text>
      {showFilters && (
        <View style={styles.filters}>
          {(['comment', 'joined', 'milestone'] as const).map((type) => (
            <Pressable
              key={type}
              style={[styles.filterBtn, filters.has(type) && styles.filterBtnActive]}
              onPress={() => toggleFilter(type)}
            >
              <Text style={[styles.filterBtnText, filters.has(type) && styles.filterBtnTextActive]}>
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        scrollEnabled={false}
        renderItem={({ item }) => (
          <View style={styles.activityItem}>
            <View style={styles.icon}>
              <Text>{item.type === 'comment' ? '💬' : item.type === 'joined' ? '👥' : '🔥'}</Text>
            </View>
            <View style={styles.content}>
              <Text style={styles.text}>
                <Text style={styles.userName}>{item.user_name}</Text>
                {item.type === 'comment' && ` commented: "${item.content}"`}
                {item.type === 'joined' && ` joined the habit`}
                {item.type === 'milestone' && ` reached a ${item.content} day streak!`}
              </Text>
              <Text style={styles.timestamp}>
                {new Date(item.created_at).toLocaleDateString()} {new Date(item.created_at).toLocaleTimeString()}
              </Text>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  filters: {
    flexDirection: 'row',
    marginBottom: 12,
    gap: 8,
  },
  filterBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  filterBtnActive: {
    backgroundColor: '#6366f1',
    borderColor: '#6366f1',
  },
  filterBtnText: {
    fontSize: 12,
    color: '#666',
  },
  filterBtnTextActive: {
    color: '#fff',
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    padding: 20,
  },
  activityItem: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  icon: {
    fontSize: 20,
    marginRight: 12,
    width: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  text: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
  userName: {
    fontWeight: '600',
  },
  timestamp: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
});
