export type HabitCategory = 'exercise' | 'learning' | 'wellness' | 'other' | 'general';
export type HabitVisibility = 'private' | 'public' | 'collaborators';

export interface Habit {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  category: HabitCategory;
  streak_count: number;
  visibility?: HabitVisibility;
  is_public?: boolean;
  is_saved?: boolean;
  saved_at?: string | null;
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

export interface HabitCollaborator {
  id: string;
  habit_id: string;
  collaborator_id: string;
  invited_by: string;
  status: 'pending' | 'accepted' | 'rejected';
  invited_at: string;
  accepted_at: string | null;
  created_at: string;
  collaborator_name?: string;
  collaborator_email?: string;
}

export interface HabitComment {
  id: string;
  habit_id: string;
  user_id: string;
  text: string;
  created_at: string;
  updated_at: string;
  user_name?: string;
}

export interface HabitShare {
  share_link: string;
  expires_at: string;
}

export interface ActivityFeedItem {
  id: string;
  type: 'comment' | 'joined' | 'milestone';
  habit_id: string;
  habit_name: string;
  user_id: string;
  user_name: string;
  content: string;
  created_at: string;
}

export interface LeaderboardEntry {
  habit_id: string;
  habit_name: string;
  user_id: string;
  user_name: string;
  current_streak: number;
  week_completion_pct: number;
  rank: number;
}

export interface UserProfile {
  id: string;
  name: string | null;
  bio: string | null;
  avatar_emoji: string | null;
  created_at: string;
  updated_at: string;
}

export interface InviteToken {
  id: string;
  habit_id: string;
  email: string;
  invited_by: string;
  token: string;
  expires_at: string;
  claimed_by: string | null;
  claimed_at: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: 'invite' | 'comment' | 'joined' | 'logged';
  message: string;
  habit_id: string | null;
  related_user_id: string | null;
  read_at: string | null;
  created_at: string;
}
