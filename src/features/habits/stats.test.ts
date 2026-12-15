import { calculateStreaks, calculateWeeklyStatsDetail, calculateMonthlyStatsDetail } from './stats';
import type { HabitLog } from './types';

describe('Habit Stats', () => {
  describe('calculateStreaks', () => {
    test('empty logs returns 0 streaks', () => {
      const result = calculateStreaks([]);
      expect(result.current_streak).toBe(0);
      expect(result.longest_streak).toBe(0);
      expect(result.last_logged).toBeNull();
    });

    test('single completion creates streak of 1', () => {
      const logs: HabitLog[] = [
        {
          id: '1',
          user_id: '1',
          habit_id: '1',
          logged_date: '2026-12-15',
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ];
      const result = calculateStreaks(logs);
      expect(result.longest_streak).toBe(1);
    });

    test('consecutive days create continuous streak', () => {
      const logs: HabitLog[] = [
        {
          id: '1',
          user_id: '1',
          habit_id: '1',
          logged_date: '2026-12-13',
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: '2',
          user_id: '1',
          habit_id: '1',
          logged_date: '2026-12-14',
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: '3',
          user_id: '1',
          habit_id: '1',
          logged_date: '2026-12-15',
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ];
      const result = calculateStreaks(logs);
      expect(result.longest_streak).toBe(3);
    });

    test('gap in streaks resets current streak', () => {
      const logs: HabitLog[] = [
        {
          id: '1',
          user_id: '1',
          habit_id: '1',
          logged_date: '2026-12-10',
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: '2',
          user_id: '1',
          habit_id: '1',
          logged_date: '2026-12-11',
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        // Gap
        {
          id: '3',
          user_id: '1',
          habit_id: '1',
          logged_date: '2026-12-13',
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ];
      const result = calculateStreaks(logs);
      expect(result.longest_streak).toBe(2);
    });

    test('incomplete completions ignored in streaks', () => {
      const logs: HabitLog[] = [
        {
          id: '1',
          user_id: '1',
          habit_id: '1',
          logged_date: '2026-12-13',
          completed: false,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: '2',
          user_id: '1',
          habit_id: '1',
          logged_date: '2026-12-14',
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: '3',
          user_id: '1',
          habit_id: '1',
          logged_date: '2026-12-15',
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ];
      const result = calculateStreaks(logs);
      expect(result.longest_streak).toBe(2);
    });
  });

  describe('calculateWeeklyStatsDetail', () => {
    test('empty logs returns 0% completion', () => {
      const result = calculateWeeklyStatsDetail([]);
      expect(result.completion_pct).toBe(0);
      expect(result.days.length).toBe(7);
    });

    test('all completed days returns 100%', () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const logs: HabitLog[] = [];

      // Create logs for the exact 7 days that getWeeklyStats will query for
      for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];

        logs.push({
          id: String(i),
          user_id: '1',
          habit_id: '1',
          logged_date: dateStr,
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }

      const result = calculateWeeklyStatsDetail(logs);
      expect(result.completion_pct).toBe(100);
      expect(result.days.every((d) => d.completed)).toBe(true);
    });

    test('partial week returns correct percentage', () => {
      const today = new Date();
      const logs: HabitLog[] = [];

      for (let i = 0; i < 7; i++) {
        const date = new Date(today);
        date.setDate(date.getDate() - (6 - i));
        const dateStr = date.toISOString().split('T')[0];

        logs.push({
          id: String(i),
          user_id: '1',
          habit_id: '1',
          logged_date: dateStr,
          completed: i < 3, // 3 out of 7 = 42-43%
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }

      const result = calculateWeeklyStatsDetail(logs);
      expect(result.completion_pct).toBe(43); // Math.round(3/7 * 100)
    });
  });

  describe('getMonthlyStats', () => {
    test('empty logs returns 0% for month', () => {
      const result = calculateMonthlyStatsDetail([], 2026, 12);
      expect(result.month_completion_pct).toBe(0);
    });

    test('calculates monthly completion percentage correctly', () => {
      const logs: HabitLog[] = [];

      // Add 15 completions in December 2026
      for (let i = 1; i <= 15; i++) {
        logs.push({
          id: String(i),
          user_id: '1',
          habit_id: '1',
          logged_date: `2026-12-${String(i).padStart(2, '0')}`,
          completed: true,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }

      const result = calculateMonthlyStatsDetail(logs, 2026, 12);
      expect(result.month_completion_pct).toBeGreaterThan(0);
      expect(result.weeks.length).toBeGreaterThan(0);
    });
  });
});
