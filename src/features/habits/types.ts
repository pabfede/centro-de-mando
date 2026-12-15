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
  type: 'invite' | 'comment' | 'joined' | 'logged' | 'club_invite' | 'club_activity' | 'challenge_joined' | 'achievement_shared';
  message: string;
  habit_id: string | null;
  related_user_id: string | null;
  club_id?: string | null;
  read_at: string | null;
  created_at: string;
}

export interface Badge {
  id: string;
  user_id: string;
  habit_id: string | null;
  type: 'streak_7' | 'streak_30' | 'streak_100' | 'perfect_week' | 'social_butterfly' | 'comeback';
  earned_at: string;
  created_at: string;
}

export interface HabitChallenge {
  id: string;
  created_by: string;
  name: string;
  description: string | null;
  habit_id: string;
  start_date: string;
  end_date: string;
  goal_completion_pct: number;
  status: 'active' | 'completed' | 'cancelled';
  created_at: string;
  updated_at: string;
}

export interface ChallengeParticipant {
  id: string;
  challenge_id: string;
  user_id: string;
  joined_at: string;
  current_completion_pct: number;
  rank: number;
}

export interface HabitGoal {
  id: string;
  user_id: string;
  habit_id: string;
  goal_type: 'streak' | 'frequency' | 'completion_rate';
  target_value: number;
  target_unit: 'days' | 'times_per_week' | 'percent';
  deadline: string | null;
  status: 'active' | 'completed' | 'failed' | 'paused';
  progress: number;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface AchievementShare {
  id: string;
  user_id: string;
  habit_id: string;
  share_type: 'streak_milestone' | 'goal_complete' | 'leaderboard_first' | 'challenge_won';
  content: string;
  image_url: string | null;
  shared_at: string;
  created_at: string;
}

// Phase 10: Community & Social
export interface HabitClub {
  id: string;
  created_by: string;
  name: string;
  description: string | null;
  category: string;
  member_count: number;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface ClubMember {
  id: string;
  club_id: string;
  user_id: string;
  joined_at: string;
  role: 'admin' | 'member';
  user_name?: string;
  avatar_emoji?: string;
}

export interface ClubActivity {
  id: string;
  club_id: string;
  user_id: string;
  content: string;
  reaction: 'like' | 'love' | 'fire' | null;
  created_at: string;
  user_name?: string;
}

export interface ClubBadge {
  id: string;
  club_id: string;
  user_id: string;
  badge_type: 'founder' | 'active' | 'top_contributor' | 'consecutive';
  earned_at: string;
}
