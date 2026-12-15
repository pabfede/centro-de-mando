import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, Dimensions } from 'react-native';
import type { MonthlyStatsDetail } from '../features/habits/types';

interface MonthlyCalendarProps {
  habitName: string;
  stats: MonthlyStatsDetail;
  onMonthChange?: (year: number, month: number) => void;
}

export function MonthlyCalendar({ habitName, stats }: MonthlyCalendarProps) {
  const { width } = Dimensions.get('window');
  const isMobile = width < 768;

  const getWeekColor = (pct: number): string => {
    if (pct >= 80) return '#10b981';
    if (pct >= 50) return '#3b82f6';
    if (pct >= 25) return '#f59e0b';
    return '#ef4444';
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{habitName}</Text>
        <Text style={styles.monthStat}>{stats.month_completion_pct}% este mes</Text>
      </View>

      <View style={isMobile ? styles.weeksGridMobile : styles.weeksGridDesktop}>
        {stats.weeks.map((week) => (
          <View key={week.week_num} style={styles.weekBox}>
            <View
              style={[
                styles.weekIndicator,
                {
                  backgroundColor: getWeekColor(week.completion_pct),
                },
              ]}
            >
              <Text style={styles.weekNumber}>W{week.week_num}</Text>
            </View>
            <View style={styles.weekDetails}>
              <Text style={styles.weekPct}>{week.completion_pct}%</Text>
              <Text style={styles.weekDays}>
                {week.days_completed} días
              </Text>
              <Text style={styles.weekDate}>{formatDate(week.start_date)}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.legend}>
        <LegendItem color="#10b981" label="80-100%" />
        <LegendItem color="#3b82f6" label="50-79%" />
        <LegendItem color="#f59e0b" label="25-49%" />
        <LegendItem color="#ef4444" label="0-24%" />
      </View>
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendBox, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('es-ES', { month: 'short', day: 'numeric' });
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
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  monthStat: {
    fontSize: 14,
    color: '#6b7280',
  },
  weeksGridMobile: {
    gap: 8,
    marginBottom: 12,
  },
  weeksGridDesktop: {
    gap: 12,
    marginBottom: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  weekBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#f9fafb',
    borderRadius: 8,
  },
  weekIndicator: {
    width: 56,
    height: 56,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  weekNumber: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  weekDetails: {
    flex: 1,
  },
  weekPct: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  weekDays: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  weekDate: {
    fontSize: 11,
    color: '#9ca3af',
    marginTop: 2,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendBox: {
    width: 12,
    height: 12,
    borderRadius: 2,
  },
  legendLabel: {
    fontSize: 12,
    color: '#6b7280',
  },
});
