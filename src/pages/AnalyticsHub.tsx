import { useQuery } from '@tanstack/react-query';
import { View, ScrollView, Text, StyleSheet, Dimensions, ActivityIndicator } from 'react-native';
import {
  getHealthScores,
  getStreakMilestonePrediction,
  getHabitCorrelations,
  getMonthComparisonYoY,
} from '../features/habits/api';
import { listHabits } from '../features/habits/api';

export function AnalyticsHub() {
  const { width } = Dimensions.get('window');
  const isCompact = width < 600;

  const { data: habits = [] } = useQuery({
    queryKey: ['habits_list'],
    queryFn: listHabits,
  });

  const { data: healthScores = [], isLoading: scoresLoading } = useQuery({
    queryKey: ['health_scores'],
    queryFn: getHealthScores,
  });

  const { data: correlations = [], isLoading: correlationsLoading } = useQuery({
    queryKey: ['habit_correlations'],
    queryFn: () => getHabitCorrelations(habits.map((h) => h.id)),
    enabled: habits.length > 1,
  });

  const { data: milestones = {}, isLoading: milestonesLoading } = useQuery({
    queryKey: ['streak_milestones', habits.map((h) => h.id).join(',')],
    queryFn: async () => {
      const result: Record<string, any> = {};
      for (const habit of habits) {
        try {
          const prediction = await getStreakMilestonePrediction(habit.id);
          if (prediction) {
            result[habit.id] = prediction;
          }
        } catch (err) {
          console.error('Error fetching milestone:', err);
        }
      }
      return result;
    },
    enabled: habits.length > 0,
  });

  const getHealthStatusEmoji = (score: number) => {
    if (score >= 80) return '🟢';
    if (score >= 60) return '🟡';
    if (score >= 40) return '🟠';
    return '🔴';
  };

  if (scoresLoading || milestonesLoading) {
    return <ActivityIndicator size="large" />;
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Analytics Hub</Text>

      {/* Health Scores */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>💪 Habit Health Scores</Text>
        <Text style={styles.sectionDesc}>Based on streak, consistency, and recency</Text>
        {healthScores.length === 0 ? (
          <Text style={styles.empty}>No habits to analyze yet</Text>
        ) : (
          healthScores.slice(0, 5).map((item) => (
            <View key={item.habit_id} style={styles.scoreCard}>
              <View style={styles.scoreHeader}>
                <Text style={styles.habitName} numberOfLines={1}>
                  {getHealthStatusEmoji(item.score)} {item.habit_name}
                </Text>
                <Text style={styles.scoreValue}>{item.score}</Text>
              </View>
              <View style={styles.scoreBar}>
                <View
                  style={[
                    styles.scoreFill,
                    {
                      width: `${item.score}%`,
                      backgroundColor:
                        item.score >= 80
                          ? '#4CAF50'
                          : item.score >= 60
                            ? '#FFC107'
                            : item.score >= 40
                              ? '#FF9800'
                              : '#F44336',
                    },
                  ]}
                />
              </View>
            </View>
          ))
        )}
      </View>

      {/* Streak Milestones */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🎯 Upcoming Milestones</Text>
        <Text style={styles.sectionDesc}>Days until your next streak milestone</Text>
        {Object.entries(milestones).length === 0 ? (
          <Text style={styles.empty}>No milestones in view</Text>
        ) : (
          Object.entries(milestones).map(([habitId, milestone]: any) => {
            const habit = habits.find((h) => h.id === habitId);
            if (!milestone) return null;
            return (
              <View key={habitId} style={styles.milestoneCard}>
                <View style={styles.milestoneContent}>
                  <Text style={styles.milestoneName}>{habit?.name}</Text>
                  <Text style={styles.milestoneText}>
                    {milestone.days} days until {milestone.milestone}-day streak
                  </Text>
                </View>
                <Text style={styles.milestoneIcon}>{milestone.days <= 7 ? '⚡' : '⏳'}</Text>
              </View>
            );
          })
        )}
      </View>

      {/* Habit Correlations */}
      {correlations.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🔗 Habit Correlations</Text>
          <Text style={styles.sectionDesc}>Which habits you complete together</Text>
          {correlations.map((corr, idx) => (
            <View key={idx} style={styles.correlationCard}>
              <View style={styles.correlationHeader}>
                <Text style={styles.correlationText} numberOfLines={1}>
                  {corr.habit_a} ↔ {corr.habit_b}
                </Text>
                <Text style={styles.correlationScore}>{corr.correlation}%</Text>
              </View>
              <View style={styles.correlationBar}>
                <View
                  style={[
                    styles.correlationFill,
                    { width: `${corr.correlation}%` },
                  ]}
                />
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Year-over-Year Comparison */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>📈 Year-over-Year Progress</Text>
        <Text style={styles.sectionDesc}>This month vs last year</Text>
        <View style={styles.empty}>
          <Text style={styles.note}>Detailed YoY comparison available for individual habits</Text>
        </View>
      </View>

      {/* Summary Stats */}
      <View style={styles.summarySection}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{habits.length}</Text>
          <Text style={styles.statLabel}>Habits</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{healthScores.filter((s) => s.score >= 80).length}</Text>
          <Text style={styles.statLabel}>Healthy</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{correlations.length}</Text>
          <Text style={styles.statLabel}>Correlations</Text>
        </View>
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
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  sectionDesc: {
    fontSize: 12,
    color: '#999',
    marginBottom: 12,
  },
  empty: {
    textAlign: 'center',
    color: '#ccc',
    paddingVertical: 16,
  },
  note: {
    color: '#999',
  },
  scoreCard: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  scoreHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  habitName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  scoreValue: {
    fontSize: 18,
    fontWeight: 'bold',
    minWidth: 40,
    textAlign: 'right',
  },
  scoreBar: {
    height: 6,
    backgroundColor: '#e0e0e0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  scoreFill: {
    height: '100%',
  },
  milestoneCard: {
    flexDirection: 'row',
    backgroundColor: '#f0f8ff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    alignItems: 'center',
  },
  milestoneContent: {
    flex: 1,
  },
  milestoneName: {
    fontWeight: 'bold',
    marginBottom: 4,
  },
  milestoneText: {
    fontSize: 12,
    color: '#666',
  },
  milestoneIcon: {
    fontSize: 20,
    marginLeft: 8,
  },
  correlationCard: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  correlationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  correlationText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  correlationScore: {
    fontWeight: 'bold',
    color: '#2196F3',
  },
  correlationBar: {
    height: 4,
    backgroundColor: '#e0e0e0',
    borderRadius: 2,
    overflow: 'hidden',
  },
  correlationFill: {
    height: '100%',
    backgroundColor: '#2196F3',
  },
  summarySection: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 24,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  statCard: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2196F3',
  },
  statLabel: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
});
