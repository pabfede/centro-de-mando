import React from 'react';
import { View, Text, ScrollView, StyleSheet, Dimensions } from 'react-native';
import type { HabitComparisonResult } from '../features/habits/types';

interface HabitComparisonProps {
  habits: HabitComparisonResult[];
}

export function HabitComparison({ habits }: HabitComparisonProps) {
  const { width } = Dimensions.get('window');
  const isMobile = width < 768;

  const maxCompletions = Math.max(...habits.map((h) => h.total_completions), 10);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Comparar hábitos</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, isMobile && styles.scrollContentMobile]}
      >
        {habits.map((habit) => (
          <View key={habit.habit_id} style={[styles.habitColumn, isMobile && styles.habitColumnMobile]}>
            <Text style={styles.habitName}>{habit.habit_name}</Text>

            <View style={styles.stat}>
              <Text style={styles.statLabel}>Semana</Text>
              <Text style={styles.statValue}>{habit.week_completion_pct}%</Text>
              <View style={[styles.barContainer, { overflow: 'hidden' }]}>
                <View
                  style={[
                    styles.bar,
                    {
                      width: `${habit.week_completion_pct}%`,
                      backgroundColor: '#3b82f6',
                    },
                  ]}
                />
              </View>
            </View>

            <View style={styles.stat}>
              <Text style={styles.statLabel}>Total</Text>
              <Text style={styles.statValue}>{habit.total_completions}</Text>
              <View style={[styles.barContainer, { overflow: 'hidden' }]}>
                <View
                  style={[
                    styles.bar,
                    {
                      width: `${(habit.total_completions / maxCompletions) * 100}%`,
                      backgroundColor: '#10b981',
                    },
                  ]}
                />
              </View>
            </View>

            <View style={styles.stat}>
              <Text style={styles.statLabel}>Racha</Text>
              <View style={styles.streakBadge}>
                <Text style={styles.streakEmoji}>🔥</Text>
                <Text style={styles.streakValue}>{habit.streak}</Text>
              </View>
            </View>
          </View>
        ))}
      </ScrollView>

      {habits.length > 1 && (
        <View style={styles.summary}>
          <Text style={styles.summaryLabel}>Mejor hábito:</Text>
          <Text style={styles.summaryValue}>
            {habits.reduce((best, h) => (h.week_completion_pct > best.week_completion_pct ? h : best)).habit_name}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
  },
  scrollContent: {
    gap: 12,
    paddingRight: 16,
    marginBottom: 12,
  },
  scrollContentMobile: {
    paddingRight: 8,
  },
  habitColumn: {
    minWidth: 140,
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: '#f9fafb',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  habitColumnMobile: {
    minWidth: 120,
    paddingHorizontal: 8,
  },
  habitName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 10,
  },
  stat: {
    marginBottom: 10,
  },
  statLabel: {
    fontSize: 11,
    color: '#9ca3af',
    fontWeight: '500',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 4,
  },
  barContainer: {
    height: 6,
    backgroundColor: '#f3f4f6',
    borderRadius: 3,
  },
  bar: {
    height: '100%',
    borderRadius: 3,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  streakEmoji: {
    fontSize: 16,
  },
  streakValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#374151',
  },
  summary: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#6b7280',
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginTop: 4,
  },
});
