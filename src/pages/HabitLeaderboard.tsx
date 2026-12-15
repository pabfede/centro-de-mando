import { useQuery } from '@tanstack/react-query';
import { View, ScrollView, Text, StyleSheet, Dimensions, ActivityIndicator } from 'react-native';
import { getPublicLeaderboard, getHabitLeaderboard } from '../features/habits/api';
import type { LeaderboardEntry } from '../features/habits/types';

interface LeaderboardProps {
  habitId?: string;
  title?: string;
}

export function HabitLeaderboard({ habitId, title = 'Leaderboard' }: LeaderboardProps) {
  const { width } = Dimensions.get('window');
  const isCompact = width < 600;

  const { data: entries = [], isLoading } = useQuery({
    queryKey: habitId ? ['habit_leaderboard', habitId] : ['public_leaderboard'],
    queryFn: () => (habitId ? getHabitLeaderboard(habitId) : getPublicLeaderboard(50)),
  });

  if (isLoading) return <ActivityIndicator size="large" />;

  const getMedalEmoji = (rank: number) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `${rank}`;
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.table}>
        {!isCompact && (
          <View style={[styles.row, styles.headerRow]}>
            <Text style={[styles.cell, styles.rankCell, styles.headerText]}>Rank</Text>
            <Text style={[styles.cell, styles.habitCell, styles.headerText]}>Habit</Text>
            <Text style={[styles.cell, styles.streakCell, styles.headerText]}>Streak</Text>
            <Text style={[styles.cell, styles.completionCell, styles.headerText]}>Week %</Text>
          </View>
        )}
        {entries.map((entry: LeaderboardEntry) => (
          <View key={`${entry.habit_id}-${entry.user_id}`} style={styles.row}>
            <Text style={[styles.cell, styles.rankCell, styles.medal]}>{getMedalEmoji(entry.rank)}</Text>
            {!isCompact ? (
              <>
                <Text style={[styles.cell, styles.habitCell]} numberOfLines={1}>
                  {entry.habit_name}
                </Text>
                <Text style={[styles.cell, styles.streakCell]}>{entry.current_streak}d</Text>
                <Text style={[styles.cell, styles.completionCell]}>{entry.week_completion_pct}%</Text>
              </>
            ) : (
              <View style={styles.compactInfo}>
                <Text style={styles.habitNameCompact} numberOfLines={1}>
                  {entry.habit_name}
                </Text>
                <Text style={styles.statsCompact}>
                  {entry.current_streak}d • {entry.week_completion_pct}%
                </Text>
              </View>
            )}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  table: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    alignItems: 'center',
  },
  headerRow: {
    backgroundColor: '#f9f9f9',
  },
  cell: {
    textAlign: 'center',
  },
  rankCell: {
    width: '15%',
  },
  habitCell: {
    width: '45%',
    textAlign: 'left',
  },
  streakCell: {
    width: '20%',
  },
  completionCell: {
    width: '20%',
  },
  headerText: {
    fontWeight: '600',
    fontSize: 12,
    color: '#666',
  },
  medal: {
    fontSize: 18,
  },
  compactInfo: {
    flex: 1,
    marginLeft: 8,
  },
  habitNameCompact: {
    fontWeight: '600',
    marginBottom: 4,
  },
  statsCompact: {
    fontSize: 12,
    color: '#666',
  },
});
