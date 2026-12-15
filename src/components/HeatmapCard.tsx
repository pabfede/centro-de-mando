import React from 'react';
import { View, Text, Dimensions, StyleSheet } from 'react-native';
import type { WeeklyStatsDetail } from '../features/habits/types';

interface HeatmapCardProps {
  habitName: string;
  stats: WeeklyStatsDetail;
}

export function HeatmapCard({ habitName, stats }: HeatmapCardProps) {
  const { width } = Dimensions.get('window');
  const isMobile = width < 768;
  const cellSize = isMobile ? 32 : 48;
  const gap = isMobile ? 4 : 8;

  const getColor = (completed: boolean): string => {
    return completed ? '#10b981' : '#f3f4f6';
  };

  const trendIcon = stats.trend === 'up' ? '↑' : stats.trend === 'down' ? '↓' : '→';

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>{habitName}</Text>
          <Text style={styles.stat}>{stats.completion_pct}% esta semana</Text>
        </View>
        <Text style={styles.trend}>{trendIcon}</Text>
      </View>

      <View style={[styles.heatmap, { gap }]}>
        {stats.days.map((day, idx) => (
          <View key={idx} style={styles.dayColumn}>
            <View
              style={[
                styles.cell,
                {
                  width: cellSize,
                  height: cellSize,
                  backgroundColor: getColor(day.completed),
                },
              ]}
            >
              {day.completed && <Text style={styles.checkmark}>✓</Text>}
            </View>
            <Text style={styles.dayLabel}>{day.day_of_week}</Text>
          </View>
        ))}
      </View>

      <View style={styles.footer}>
        {stats.best_day && (
          <Text style={styles.footerText}>
            Mejor: <Text style={styles.footerBold}>{stats.best_day}</Text>
          </Text>
        )}
        {stats.worst_day && (
          <Text style={styles.footerText}>
            Peor: <Text style={styles.footerBold}>{stats.worst_day}</Text>
          </Text>
        )}
      </View>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  stat: {
    fontSize: 14,
    color: '#6b7280',
  },
  trend: {
    fontSize: 24,
    color: '#3b82f6',
  },
  heatmap: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginBottom: 12,
  },
  dayColumn: {
    alignItems: 'center',
  },
  cell: {
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  checkmark: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  dayLabel: {
    fontSize: 11,
    color: '#9ca3af',
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    gap: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  footerText: {
    fontSize: 12,
    color: '#6b7280',
  },
  footerBold: {
    fontWeight: '600',
    color: '#374151',
  },
});
