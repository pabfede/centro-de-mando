import { calculateHealthScore, predictNextMilestone, calculateHabitCorrelations, compareMonthYoY } from './stats';
import type { HabitLog } from './types';

describe('Phase 9: Advanced Analytics', () => {
  describe('calculateHealthScore', () => {
    test('empty logs returns 0', () => {
      expect(calculateHealthScore([])).toBe(0);
    });

    test('recent 10-day streak with 100% completion scores high', () => {
      const today = new Date();
      const logs: HabitLog[] = [];
      for (let i = 0; i < 10; i++) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        logs.push({
          id: String(i),
          user_id: '1',
          habit_id: '1',
          logged_date: date.toISOString().split('T')[0],
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }
      const score = calculateHealthScore(logs);
      expect(score).toBeGreaterThan(60); // Should be healthy
    });

    test('old logs with no recent activity score low', () => {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const logs: HabitLog[] = [
        {
          id: '1',
          user_id: '1',
          habit_id: '1',
          logged_date: thirtyDaysAgo.toISOString().split('T')[0],
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ];
      const score = calculateHealthScore(logs);
      expect(score).toBeLessThan(20); // Low due to age
    });
  });

  describe('predictNextMilestone', () => {
    test('returns null with insufficient data', () => {
      const logs: HabitLog[] = [];
      expect(predictNextMilestone(logs, 5)).toBeNull();
    });

    test('predicts 7-day milestone for new habit', () => {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const logs: HabitLog[] = [];
      for (let i = 0; i < 20; i++) {
        const date = new Date(thirtyDaysAgo);
        date.setDate(date.getDate() + i);
        logs.push({
          id: String(i),
          user_id: '1',
          habit_id: '1',
          logged_date: date.toISOString().split('T')[0],
          completed: i < 10, // 50% completion
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }
      const prediction = predictNextMilestone(logs, 3);
      expect(prediction).not.toBeNull();
      if (prediction) {
        expect(prediction.milestone).toBe(7);
        expect(prediction.days).toBeGreaterThan(0);
      }
    });
  });

  describe('calculateHabitCorrelations', () => {
    test('returns empty with one habit', () => {
      const habits = [{ habit: { id: '1', name: 'Exercise' }, logs: [] as HabitLog[] }];
      expect(calculateHabitCorrelations(habits)).toEqual([]);
    });

    test('detects high correlation when habits completed same days', () => {
      const today = new Date();
      const logs1: HabitLog[] = [];
      const logs2: HabitLog[] = [];

      for (let i = 0; i < 7; i++) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];

        // Both completed on same days
        logs1.push({
          id: `h1-${i}`,
          user_id: '1',
          habit_id: '1',
          logged_date: dateStr,
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
        logs2.push({
          id: `h2-${i}`,
          user_id: '1',
          habit_id: '2',
          logged_date: dateStr,
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }

      const habits = [
        { habit: { id: '1', name: 'Exercise' }, logs: logs1 },
        { habit: { id: '2', name: 'Meditate' }, logs: logs2 },
      ];

      const correlations = calculateHabitCorrelations(habits);
      expect(correlations.length).toBe(1);
      expect(correlations[0].correlation).toBe(100); // Perfect correlation
    });

    test('detects no correlation when habits never overlap', () => {
      const today = new Date();
      const logs1: HabitLog[] = [];
      const logs2: HabitLog[] = [];

      for (let i = 0; i < 7; i++) {
        const date1 = new Date(today);
        date1.setDate(date1.getDate() - i);
        const date2 = new Date(today);
        date2.setDate(date2.getDate() - (i + 7)); // Different days

        logs1.push({
          id: `h1-${i}`,
          user_id: '1',
          habit_id: '1',
          logged_date: date1.toISOString().split('T')[0],
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
        logs2.push({
          id: `h2-${i}`,
          user_id: '1',
          habit_id: '2',
          logged_date: date2.toISOString().split('T')[0],
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }

      const habits = [
        { habit: { id: '1', name: 'Exercise' }, logs: logs1 },
        { habit: { id: '2', name: 'Meditate' }, logs: logs2 },
      ];

      const correlations = calculateHabitCorrelations(habits);
      expect(correlations.length).toBe(0); // No correlation
    });
  });

  describe('compareMonthYoY', () => {
    test('calculates improvement correctly', () => {
      const currentMonth: HabitLog[] = [];
      const lastYearMonth: HabitLog[] = [];

      // Current month: 15 out of 30 = 50%
      for (let i = 0; i < 30; i++) {
        currentMonth.push({
          id: `c${i}`,
          user_id: '1',
          habit_id: '1',
          logged_date: '2026-12-15',
          completed: i < 15,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }

      // Last year: 10 out of 30 = 33%
      for (let i = 0; i < 30; i++) {
        lastYearMonth.push({
          id: `l${i}`,
          user_id: '1',
          habit_id: '1',
          logged_date: '2025-12-15',
          completed: i < 10,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }

      const result = compareMonthYoY(currentMonth, lastYearMonth);
      expect(result.currentPct).toBe(50);
      expect(result.lastYearPct).toBeCloseTo(33, 0);
      expect(result.improvement).toBeGreaterThan(0);
    });
  });
});
