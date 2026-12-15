import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { getHabitLeaderboard } from '../features/habits/api';
import type { LeaderboardEntry } from '../features/habits/types';

interface CollaboratorsListProps {
  habitId: string;
}

export function CollaboratorsList({ habitId }: CollaboratorsListProps) {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLeaderboard();
  }, [habitId]);

  const loadLeaderboard = async () => {
    try {
      const data = await getHabitLeaderboard(habitId);
      setLeaderboard(data);
    } catch (error) {
      console.error('Failed to load leaderboard:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <ActivityIndicator size="large" color="#0000ff" />;
  }

  if (leaderboard.length === 0) {
    return <Text style={styles.emptyText}>No collaborators yet</Text>;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Leaderboard</Text>
      <FlatList
        data={leaderboard}
        keyExtractor={(item) => item.user_id}
        scrollEnabled={false}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.rank}>#{item.rank}</Text>
            <View style={styles.nameColumn}>
              <Text style={styles.name}>{item.user_name}</Text>
              <Text style={styles.stats}>{item.week_completion_pct}% this week</Text>
            </View>
            <View style={styles.streakColumn}>
              <Text style={styles.streak}>{item.current_streak}</Text>
              <Text style={styles.streakLabel}>day streak</Text>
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
  emptyText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    padding: 20,
  },
  row: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    alignItems: 'center',
  },
  rank: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#007AFF',
    width: 40,
  },
  nameColumn: {
    flex: 1,
  },
  name: {
    fontSize: 14,
    fontWeight: '600',
  },
  stats: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  streakColumn: {
    alignItems: 'center',
  },
  streak: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FF9500',
  },
  streakLabel: {
    fontSize: 11,
    color: '#666',
  },
});
