export type HabitCategory = 'exercise' | 'learning' | 'wellness' | 'other' | 'general';

export interface Habit {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  category: HabitCategory;
  streak_count: number;
  created_at: string;
  updated_at: string;
}

export interface HabitLog {
  id: string;
  user_id: string;
  habit_id: string;
  logged_date: string;
  completed: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface HabitWithTodayLog extends Habit {
  today_log?: HabitLog;
}

export interface WeeklyStats {
  habit_id: string;
  week_completion_pct: number;
}

export interface StreakInfo {
  current_streak: number;
  longest_streak: number;
  last_logged: string | null;
}

export interface DailyCompletion {
  date: string;
  completed: boolean;
  day_of_week: string;
}

export interface WeeklyStatsDetail {
  days: DailyCompletion[];
  completion_pct: number;
  best_day: string | null;
  worst_day: string | null;
  trend: 'up' | 'down' | 'flat';
}

export interface MonthlyStatsDetail {
  weeks: Array<{
    week_num: number;
    start_date: string;
    completion_pct: number;
    days_completed: number;
  }>;
  month_completion_pct: number;
  month_over_month_change: number;
}

export interface HabitComparisonResult {
  habit_id: string;
  habit_name: string;
  week_completion_pct: number;
  total_completions: number;
  streak: number;
}
