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
