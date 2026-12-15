import { supabase } from '../../lib/supabase';
import type {
  Habit,
  HabitLog,
  HabitWithTodayLog,
  WeeklyStats,
  StreakInfo,
  WeeklyStatsDetail,
  MonthlyStatsDetail,
  HabitComparisonResult,
  HabitCollaborator,
  HabitComment,
  HabitShare,
  ActivityFeedItem,
  LeaderboardEntry,
  UserProfile,
  InviteToken,
  Notification,
  Badge,
  HabitChallenge,
  ChallengeParticipant,
  HabitGoal,
  AchievementShare,
  HabitClub,
  ClubMember,
  ClubActivity,
  ClubBadge,
} from './types';
import { calculateStreaks, calculateWeeklyStatsDetail, calculateMonthlyStatsDetail, normalizeHabitsForComparison, calculateHealthScore, predictNextMilestone, calculateHabitCorrelations, compareMonthYoY } from './stats';
import { generateShareToken, validateShareToken, getShareUrl } from './sharing';

export async function listHabits(): Promise<Habit[]> {
  const { data, error } = await supabase.from('habits').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getHabitsWithTodayLogs(): Promise<HabitWithTodayLog[]> {
  const habits = await listHabits();
  const today = new Date().toISOString().split('T')[0];

  const logs = await Promise.all(
    habits.map(async (h) => {
      const { data } = await supabase
        .from('habit_logs')
        .select('*')
        .eq('habit_id', h.id)
        .eq('logged_date', today)
        .single();
      return { ...h, today_log: data || undefined };
    })
  );
  return logs;
}

export async function createHabit(name: string, description: string, category: string): Promise<Habit> {
  const { data, error } = await supabase
    .from('habits')
    .insert({ name, description, category })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function logHabit(habitId: string, completed: boolean, notes?: string): Promise<HabitLog> {
  const today = new Date().toISOString().split('T')[0];
  const { data, error } = await supabase
    .from('habit_logs')
    .upsert({ habit_id: habitId, logged_date: today, completed, notes }, { onConflict: 'habit_id,logged_date' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getWeeklyStats(habitId: string): Promise<WeeklyStats> {
  const today = new Date();
  const weekAgo = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('habit_logs')
    .select('completed')
    .eq('habit_id', habitId)
    .gte('logged_date', weekAgo)
    .lte('logged_date', today.toISOString().split('T')[0]);

  if (error) throw error;

  const completed = (data || []).filter((log) => log.completed).length;
  const total = (data || []).length || 7;
  const pct = Math.round((completed / total) * 100);

  return { habit_id: habitId, week_completion_pct: pct };
}

export async function deleteHabit(habitId: string): Promise<void> {
  const { error } = await supabase.from('habits').delete().eq('id', habitId);
  if (error) throw error;
}

export async function getHabitStreak(habitId: string): Promise<StreakInfo> {
  const { data, error } = await supabase
    .from('habit_logs')
    .select('*')
    .eq('habit_id', habitId)
    .order('logged_date', { ascending: true });

  if (error) throw error;

  return calculateStreaks(data || []);
}

export async function getHabitWeeklyStats(habitId: string): Promise<WeeklyStatsDetail> {
  const { data, error } = await supabase
    .from('habit_logs')
    .select('*')
    .eq('habit_id', habitId)
    .gte('logged_date', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0])
    .order('logged_date', { ascending: true });

  if (error) throw error;

  return calculateWeeklyStatsDetail(data || []);
}

export async function getHabitMonthlyStats(habitId: string, year: number, month: number): Promise<MonthlyStatsDetail> {
  const { data, error } = await supabase
    .from('habit_logs')
    .select('*')
    .eq('habit_id', habitId)
    .gte('logged_date', `${year}-${String(month).padStart(2, '0')}-01`)
    .lt('logged_date', `${year}-${String(month + 1).padStart(2, '0')}-01`)
    .order('logged_date', { ascending: true });

  if (error) throw error;

  return calculateMonthlyStatsDetail(data || [], year, month);
}

export async function compareHabits(habitIds: string[]): Promise<HabitComparisonResult[]> {
  const habitsWithLogs = await Promise.all(
    habitIds.map(async (id) => {
      const { data: habit } = await supabase.from('habits').select('*').eq('id', id).single();
      const { data: logs } = await supabase
        .from('habit_logs')
        .select('*')
        .eq('habit_id', id)
        .gte('logged_date', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0])
        .order('logged_date', { ascending: true });
      return { habit: habit || { id, name: 'Unknown' }, logs: logs || [] };
    })
  );

  return normalizeHabitsForComparison(habitsWithLogs);
}

// ===== SOCIAL FEATURES =====

// Share Habit: Generate shareable link with 7-day expiry
export async function generateShareLink(habitId: string): Promise<HabitShare> {
  const { token, expiresAt } = generateShareToken(habitId);
  const share_link = getShareUrl(token);
  return { share_link, expires_at: expiresAt.toISOString() };
}

// Get habit by share token (read-only view)
export async function getSharedHabit(token: string): Promise<Habit | null> {
  const decoded = validateShareToken(token);
  if (!decoded) return null;

  const { data, error } = await supabase.from('habits').select('*').eq('id', decoded.habitId).single();
  if (error) return null;
  return data;
}

// Get shared habit logs (7-day completion)
export async function getSharedHabitLogs(token: string): Promise<HabitLog[]> {
  const decoded = validateShareToken(token);
  if (!decoded) return [];

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const { data, error } = await supabase
    .from('habit_logs')
    .select('*')
    .eq('habit_id', decoded.habitId)
    .gte('logged_date', sevenDaysAgo)
    .order('logged_date', { ascending: true });

  if (error) return [];
  return data || [];
}

// Invite collaborator (by email)
export async function inviteCollaborator(habitId: string, email: string): Promise<HabitCollaborator> {
  // Get user ID from email
  const { data: users, error: userError } = await supabase.auth.admin?.listUsers() || { data: null, error: null };
  if (!users) {
    // For MVP: use a placeholder. In production, integrate with user lookup service
    throw new Error('User lookup not available. Use accept-invite-link approach instead.');
  }

  const user = users.find((u) => u.email === email);
  if (!user) throw new Error('User not found');

  const { data, error } = await supabase
    .from('habit_collaborators')
    .insert({
      habit_id: habitId,
      collaborator_id: user.id,
      invited_by: (await supabase.auth.getUser()).data.user?.id,
      status: 'pending',
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Accept collaboration invite
export async function acceptCollaboratorInvite(habitId: string): Promise<HabitCollaborator> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('habit_collaborators')
    .update({ status: 'accepted', accepted_at: new Date().toISOString() })
    .eq('habit_id', habitId)
    .eq('collaborator_id', authUser.user.id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Get collaborators for habit
export async function getCollaborators(habitId: string): Promise<HabitCollaborator[]> {
  const { data, error } = await supabase
    .from('habit_collaborators')
    .select('*')
    .eq('habit_id', habitId)
    .eq('status', 'accepted')
    .order('accepted_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

// Get leaderboard for a habit (all collaborators sorted by streak)
export async function getHabitLeaderboard(habitId: string): Promise<LeaderboardEntry[]> {
  // Get habit collaborators
  const { data: collaborators, error: collabError } = await supabase
    .from('habit_collaborators')
    .select('collaborator_id')
    .eq('habit_id', habitId)
    .eq('status', 'accepted');

  if (collabError) throw collabError;

  // Get habit owner
  const { data: habit, error: habitError } = await supabase.from('habits').select('user_id, name').eq('id', habitId).single();

  if (habitError) throw habitError;

  const userIds = [habit.user_id, ...(collaborators?.map((c) => c.collaborator_id) || [])];

  // Get streaks for all users
  const entries: LeaderboardEntry[] = [];
  for (const userId of userIds) {
    const { data: logs, error: logsError } = await supabase
      .from('habit_logs')
      .select('completed, logged_date')
      .eq('habit_id', habitId)
      .eq('user_id', userId)
      .order('logged_date', { ascending: false });

    if (!logsError && logs) {
      const streakInfo = calculateStreaks(logs);

      // Calculate week completion for this user
      const today = new Date();
      const weekAgo = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      const { data: weekLogs } = await supabase
        .from('habit_logs')
        .select('completed')
        .eq('habit_id', habitId)
        .eq('user_id', userId)
        .gte('logged_date', weekAgo)
        .lte('logged_date', today.toISOString().split('T')[0]);

      const weekCompleted = (weekLogs || []).filter((log) => log.completed).length;
      const weekTotal = (weekLogs || []).length || 7;
      const weekPct = Math.round((weekCompleted / weekTotal) * 100);

      entries.push({
        habit_id: habitId,
        habit_name: habit.name || 'Unknown',
        user_id: userId,
        user_name: `User ${userId.slice(0, 8)}`, // Placeholder
        current_streak: streakInfo.current_streak,
        week_completion_pct: weekPct,
        rank: 0,
      });
    }
  }

  // Sort by streak descending and assign ranks
  return entries
    .sort((a, b) => b.current_streak - a.current_streak)
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}

// Add comment to habit
export async function addComment(habitId: string, text: string): Promise<HabitComment> {
  const { data, error } = await supabase
    .from('habit_comments')
    .insert({ habit_id: habitId, text })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Get comments for habit
export async function getComments(habitId: string): Promise<HabitComment[]> {
  const { data, error } = await supabase
    .from('habit_comments')
    .select('*')
    .eq('habit_id', habitId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

// Get activity feed (recent events from collaborators)
export async function getActivityFeed(habitId?: string): Promise<ActivityFeedItem[]> {
  let query = supabase.from('habit_comments').select('*');

  if (habitId) {
    query = query.eq('habit_id', habitId);
  }

  const { data: comments, error } = await query.order('created_at', { ascending: false }).limit(20);

  if (error) throw error;

  // Convert comments to activity feed items
  return (comments || []).map((comment) => ({
    id: comment.id,
    type: 'comment' as const,
    habit_id: comment.habit_id,
    habit_name: 'Unknown', // Would need to join with habits table
    user_id: comment.user_id,
    user_name: `User ${comment.user_id.slice(0, 8)}`, // Placeholder
    content: comment.text,
    created_at: comment.created_at,
  }));
}

// Update habit visibility
export async function updateHabitVisibility(habitId: string, visibility: 'private' | 'public' | 'collaborators'): Promise<Habit> {
  const { data, error } = await supabase
    .from('habits')
    .update({ visibility, is_public: visibility === 'public' })
    .eq('id', habitId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ===== PHASE 5: EMAIL INVITES =====

// Invite collaborator by email (generates invite token, sends email)
export async function inviteCollaboratorByEmail(
  habitId: string,
  email: string,
  appUrl: string = 'https://app.local'
): Promise<InviteToken> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  const { data: habit } = await supabase.from('habits').select('name, user_id').eq('id', habitId).single();
  if (!habit || habit.user_id !== authUser.user.id) throw new Error('Unauthorized');

  // Generate invite token
  const token = crypto.getRandomValues(new Uint8Array(32)).reduce((a, b) => a + String.fromCharCode(b), '');
  const tokenBase64 = btoa(token).substring(0, 32);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  // Create invite token record
  const { data: inviteToken, error: tokenError } = await supabase
    .from('invite_tokens')
    .insert({
      habit_id: habitId,
      email,
      invited_by: authUser.user.id,
      token: tokenBase64,
      expires_at: expiresAt.toISOString(),
    })
    .select()
    .single();

  if (tokenError) throw tokenError;

  // Send email via Edge Function
  try {
    const inviterName = authUser.user.user_metadata?.name || authUser.user.email || 'Someone';
    await supabase.functions.invoke('send-habit-invite', {
      body: {
        habitId,
        email,
        habitName: habit.name,
        inviterName,
        appUrl,
        inviteToken: tokenBase64,
      },
    });
  } catch (err) {
    console.warn('Failed to send email (may be in dev mode)', err);
  }

  return inviteToken;
}

// Get invite token by token string
export async function getInviteByToken(token: string): Promise<InviteToken | null> {
  const { data, error } = await supabase
    .from('invite_tokens')
    .select('*')
    .eq('token', token)
    .single();

  if (error || !data) return null;

  // Check expiry
  if (new Date(data.expires_at) < new Date()) return null;

  return data;
}

// Accept email invite (creates collaborator record and updates token)
export async function acceptEmailInvite(token: string): Promise<HabitCollaborator> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  const invite = await getInviteByToken(token);
  if (!invite) throw new Error('Invite not found or expired');

  // Create collaborator record
  const { data: collab, error: collabError } = await supabase
    .from('habit_collaborators')
    .insert({
      habit_id: invite.habit_id,
      collaborator_id: authUser.user.id,
      invited_by: invite.invited_by,
      status: 'accepted',
      accepted_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (collabError) {
    if (collabError.code === '23505') {
      // Duplicate - already a collaborator
      return collab;
    }
    throw collabError;
  }

  // Mark token as claimed
  await supabase
    .from('invite_tokens')
    .update({ claimed_by: authUser.user.id, claimed_at: new Date().toISOString() })
    .eq('id', invite.id);

  return collab;
}

// ===== PHASE 5: USER PROFILES =====

// Get user profile
export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();

  if (error && error.code === 'PGRST116') {
    // Profile doesn't exist, create default
    const defaultProfile: UserProfile = {
      id: userId,
      name: null,
      bio: null,
      avatar_emoji: '👤',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    await supabase.from('profiles').insert(defaultProfile).select().single();
    return defaultProfile;
  }

  if (error) throw error;
  return data || null;
}

// Update user profile
export async function updateUserProfile(profile: Partial<UserProfile>): Promise<UserProfile> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('profiles')
    .update({ ...profile, updated_at: new Date().toISOString() })
    .eq('id', authUser.user.id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Get habits created and joined by user (for profile summary)
export async function getUserHabitsSummary(userId: string): Promise<{ created: number; joined: number }> {
  const [created, joined] = await Promise.all([
    supabase.from('habits').select('id', { count: 'exact' }).eq('user_id', userId),
    supabase
      .from('habit_collaborators')
      .select('id', { count: 'exact' })
      .eq('collaborator_id', userId)
      .eq('status', 'accepted'),
  ]);

  return {
    created: created.count || 0,
    joined: joined.count || 0,
  };
}

// ===== PHASE 5: NOTIFICATIONS =====

// Create notification
export async function createNotification(
  userId: string,
  type: 'invite' | 'comment' | 'joined' | 'logged',
  message: string,
  habitId?: string,
  relatedUserId?: string
): Promise<Notification> {
  const { data, error } = await supabase
    .from('notifications')
    .insert({
      user_id: userId,
      type,
      message,
      habit_id: habitId,
      related_user_id: relatedUserId,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Get user notifications
export async function getNotifications(limit: number = 20): Promise<Notification[]> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', authUser.user.id)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data || [];
}

// Mark notification as read
export async function markNotificationAsRead(notificationId: string): Promise<Notification> {
  const { data, error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', notificationId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Get unread notification count
export async function getUnreadNotificationCount(): Promise<number> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) return 0;

  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact' })
    .eq('user_id', authUser.user.id)
    .is('read_at', null);

  if (error) return 0;
  return count || 0;
}

// Mark all notifications as read
export async function markAllNotificationsAsRead(): Promise<void> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', authUser.user.id)
    .is('read_at', null);

  if (error) throw error;
}

// ===== PHASE 6: EXPORT HABITS =====

// Export habits to CSV
export async function exportHabitsAsCSV(): Promise<string> {
  const habits = await listHabits();

  if (habits.length === 0) {
    return 'ID,Name,Description,Category,Created\n';
  }

  const headers = 'ID,Name,Description,Category,Created\n';
  const rows = habits
    .map((h) => `"${h.id}","${h.name.replace(/"/g, '""')}","${(h.description || '').replace(/"/g, '""')}","${h.category}","${h.created_at}"`)
    .join('\n');

  return headers + rows;
}

// Export habits to JSON
export async function exportHabitsAsJSON(): Promise<string> {
  const habits = await listHabits();
  const logsPerHabit = await Promise.all(
    habits.map(async (h) => {
      const { data: logs } = await supabase.from('habit_logs').select('*').eq('habit_id', h.id);
      return { ...h, logs: logs || [] };
    })
  );

  return JSON.stringify(logsPerHabit, null, 2);
}

// Export single habit with detailed stats
export async function exportHabitAsJSON(habitId: string): Promise<string> {
  const { data: habit } = await supabase.from('habits').select('*').eq('id', habitId).single();
  if (!habit) throw new Error('Habit not found');

  const { data: logs } = await supabase.from('habit_logs').select('*').eq('habit_id', habitId);
  const { data: collaborators } = await supabase
    .from('habit_collaborators')
    .select('*')
    .eq('habit_id', habitId)
    .eq('status', 'accepted');

  const streak = await getHabitStreak(habitId);
  const weeklyStats = await getWeeklyStats(habitId);

  return JSON.stringify(
    {
      habit,
      logs: logs || [],
      collaborators: collaborators || [],
      stats: {
        streak,
        weeklyStats,
      },
    },
    null,
    2
  );
}

// Get the filename with current date
export function getExportFilename(format: 'csv' | 'json', habitId?: string): string {
  const date = new Date().toISOString().split('T')[0];
  const filename = habitId ? `habit-${habitId}-${date}` : `habits-${date}`;
  return `${filename}.${format}`;
}

// ===== PHASE 6: PUSH NOTIFICATIONS =====

// Trigger push notification for user
export async function sendPushNotification(
  userId: string,
  title: string,
  body: string,
  eventType?: 'milestone' | 'collaborator_joined' | 'comment_added' | 'deadline_approaching',
  habitId?: string,
  relatedUserId?: string
): Promise<boolean> {
  try {
    const { data, error } = await supabase.functions.invoke('send-push-notification', {
      body: {
        user_id: userId,
        title,
        body,
        event_type: eventType,
        habit_id: habitId,
        related_user_id: relatedUserId,
      },
    });

    if (error) {
      console.error('Push notification error:', error);
      return false;
    }

    return data?.success || false;
  } catch (err) {
    console.error('Failed to send push notification:', err);
    return false;
  }
}

// Send milestone notifications (7, 14, 30, 90 day streaks)
export async function checkAndSendMilestoneNotifications(habitId: string) {
  try {
    const streak = await getHabitStreak(habitId);
    const { data: habit } = await supabase.from('habits').select('user_id, name').eq('id', habitId).single();

    if (!habit) return;

    const milestones = [7, 14, 30, 90];
    if (milestones.includes(streak.current_streak)) {
      await sendPushNotification(
        habit.user_id,
        '🎉 Milestone Reached!',
        `${streak.current_streak}-day streak on "${habit.name}"`,
        'milestone',
        habitId
      );
    }
  } catch (err) {
    console.error('Failed to check milestones:', err);
  }
}

// ===== PHASE 7: READING LIST & OFFLINE MUTATIONS =====

export async function getSavedHabits(): Promise<HabitWithTodayLog[]> {
  const habits = await getHabitsWithTodayLogs();
  return habits.filter((h) => (h as any).is_saved);
}

export async function toggleSaveHabit(habitId: string, save: boolean): Promise<Habit> {
  const { data, error } = await supabase
    .from('habits')
    .update({ is_saved: save, saved_at: save ? new Date().toISOString() : null })
    .eq('id', habitId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function bulkToggleSave(habitIds: string[], save: boolean): Promise<void> {
  const { error } = await supabase
    .from('habits')
    .update({ is_saved: save, saved_at: save ? new Date().toISOString() : null })
    .in('id', habitIds);

  if (error) throw error;
}

// Estimate reading time based on average log frequency (simple calc)
export function estimateReadingTime(logsCount: number, days: number): number {
  if (logsCount === 0 || days === 0) return 0;
  const avgLogsPerDay = logsCount / days;
  // 1 min per log on average
  return Math.ceil(avgLogsPerDay * 1 * days * 0.1);
}

// ===== PHASE 8: BACKGROUND SYNC & NOTIFICATIONS =====

import { TaskScheduler, BackgroundJob, NotificationPreferences } from '../../services/task-scheduler';

export async function getBackgroundJobs(): Promise<BackgroundJob[]> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');
  return TaskScheduler.getScheduledJobs(authUser.user.id);
}

export async function createBackgroundJob(action: 'sync_queue' | 'update_stats' | 'send_weekly_summary' | 'send_monthly_report', scheduledTime: Date, habitId?: string): Promise<BackgroundJob> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');
  return TaskScheduler.scheduleJob(authUser.user.id, action, scheduledTime, habitId);
}

export async function getNotificationPreferences(): Promise<NotificationPreferences | null> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');
  return TaskScheduler.getNotificationPreferences(authUser.user.id);
}

export async function updateNotificationPreferences(prefs: Partial<Omit<NotificationPreferences, 'id' | 'user_id' | 'created_at' | 'updated_at'>>): Promise<NotificationPreferences> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  let existing = await TaskScheduler.getNotificationPreferences(authUser.user.id);
  if (!existing) {
    existing = await TaskScheduler.createNotificationPreferences(authUser.user.id);
  }

  return TaskScheduler.updateNotificationPreferences(authUser.user.id, prefs);
}

export async function snoozeNotifications(until: Date): Promise<NotificationPreferences> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');
  return TaskScheduler.snoozeNotifications(authUser.user.id, until);
}

// ===== PHASE 9: ADVANCED ANALYTICS =====

// Get habit health score
export async function getHabitHealthScore(habitId: string): Promise<number> {
  const { data: logs, error } = await supabase
    .from('habit_logs')
    .select('*')
    .eq('habit_id', habitId)
    .order('logged_date', { ascending: true });

  if (error) throw error;
  return calculateHealthScore(logs || []);
}

// Get all habits health scores
export async function getHealthScores(): Promise<Array<{ habit_id: string; habit_name: string; score: number }>> {
  const habits = await listHabits();
  const scores = await Promise.all(
    habits.map(async (h) => {
      const { data: logs } = await supabase.from('habit_logs').select('*').eq('habit_id', h.id);
      return { habit_id: h.id, habit_name: h.name, score: calculateHealthScore(logs || []) };
    })
  );
  return scores.sort((a, b) => b.score - a.score);
}

// Predict streak milestone
export async function getStreakMilestonePrediction(habitId: string): Promise<{ days: number; milestone: number } | null> {
  const { data: logs, error } = await supabase
    .from('habit_logs')
    .select('*')
    .eq('habit_id', habitId)
    .order('logged_date', { ascending: true });

  if (error) return null;

  const streak = calculateStreaks(logs || []);
  return predictNextMilestone(logs || [], streak.current_streak);
}

// Get month-over-month comparison
export async function getMonthComparisonYoY(habitId: string): Promise<{
  currentPct: number;
  lastYearPct: number;
  improvement: number;
}> {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const lastYear = year - 1;

  const [currentMonth, lastYearMonth] = await Promise.all([
    supabase
      .from('habit_logs')
      .select('*')
      .eq('habit_id', habitId)
      .gte('logged_date', `${year}-${String(month).padStart(2, '0')}-01`)
      .lt('logged_date', `${year}-${String(month + 1).padStart(2, '0')}-01`),
    supabase
      .from('habit_logs')
      .select('*')
      .eq('habit_id', habitId)
      .gte('logged_date', `${lastYear}-${String(month).padStart(2, '0')}-01`)
      .lt('logged_date', `${lastYear}-${String(month + 1).padStart(2, '0')}-01`),
  ]);

  return compareMonthYoY(currentMonth.data || [], lastYearMonth.data || []);
}

// Get habit correlations
export async function getHabitCorrelations(habitIds?: string[]): Promise<Array<{ habit_a: string; habit_b: string; correlation: number }>> {
  const habits = habitIds
    ? (await Promise.all(habitIds.map((id) => supabase.from('habits').select('*').eq('id', id).single()))).map((r) => r.data)
    : await listHabits();

  const habitsWithLogs = await Promise.all(
    habits.map(async (h) => {
      const { data: logs } = await supabase.from('habit_logs').select('*').eq('habit_id', h!.id);
      return { habit: { id: h!.id, name: h!.name }, logs: logs || [] };
    })
  );

  return calculateHabitCorrelations(habitsWithLogs);
}

// Get public leaderboard (global top habits)
export async function getPublicLeaderboard(limit: number = 20): Promise<LeaderboardEntry[]> {
  const { data: topHabits } = await supabase.rpc('get_top_habits_by_completion', { limit_count: limit });

  if (!topHabits || topHabits.length === 0) return [];

  const entries: LeaderboardEntry[] = topHabits.map((habit: any, idx: number) => ({
    habit_id: habit.id,
    habit_name: habit.name,
    user_id: habit.user_id,
    user_name: habit.user_name || `User ${habit.user_id.slice(0, 8)}`,
    current_streak: habit.current_streak || 0,
    week_completion_pct: habit.week_completion_pct || 0,
    rank: idx + 1,
  }));

  return entries;
}

// ===== PHASE 9: CHALLENGES & BADGES =====

// Create habit challenge
export async function createChallenge(
  habitId: string,
  name: string,
  description: string | null,
  durationDays: number,
  goalCompletionPct: number
): Promise<HabitChallenge> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  const startDate = new Date().toISOString().split('T')[0];
  const endDate = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('habit_challenges')
    .insert({
      created_by: authUser.user.id,
      habit_id: habitId,
      name,
      description,
      start_date: startDate,
      end_date: endDate,
      goal_completion_pct: goalCompletionPct,
      status: 'active',
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Join challenge
export async function joinChallenge(challengeId: string): Promise<ChallengeParticipant> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('challenge_participants')
    .insert({
      challenge_id: challengeId,
      user_id: authUser.user.id,
      current_completion_pct: 0,
      rank: 0,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Get active challenges
export async function getActiveChallenges(): Promise<HabitChallenge[]> {
  const { data, error } = await supabase
    .from('habit_challenges')
    .select('*')
    .eq('status', 'active')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

// Get challenge participants
export async function getChallengeParticipants(challengeId: string): Promise<ChallengeParticipant[]> {
  const { data, error } = await supabase
    .from('challenge_participants')
    .select('*')
    .eq('challenge_id', challengeId)
    .order('rank', { ascending: true });

  if (error) throw error;
  return data || [];
}

// Award badge
export async function awardBadge(userId: string, badgeType: Badge['type'], habitId?: string): Promise<Badge> {
  const { data, error } = await supabase
    .from('badges')
    .insert({
      user_id: userId,
      habit_id: habitId || null,
      type: badgeType,
      earned_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Get user badges
export async function getUserBadges(): Promise<Badge[]> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('badges')
    .select('*')
    .eq('user_id', authUser.user.id)
    .order('earned_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

// ===== PHASE 9: GOALS =====

// Create habit goal
export async function createHabitGoal(
  habitId: string,
  goalType: HabitGoal['goal_type'],
  targetValue: number,
  deadline?: string
): Promise<HabitGoal> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('habit_goals')
    .insert({
      user_id: authUser.user.id,
      habit_id: habitId,
      goal_type: goalType,
      target_value: targetValue,
      target_unit: goalType === 'streak' ? 'days' : goalType === 'frequency' ? 'times_per_week' : 'percent',
      deadline: deadline || null,
      status: 'active',
      progress: 0,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Get habit goals
export async function getHabitGoals(habitId?: string): Promise<HabitGoal[]> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  let query = supabase.from('habit_goals').select('*').eq('user_id', authUser.user.id);

  if (habitId) {
    query = query.eq('habit_id', habitId);
  }

  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

// Update goal progress
export async function updateGoalProgress(goalId: string, progress: number): Promise<HabitGoal> {
  const { data, error } = await supabase
    .from('habit_goals')
    .update({ progress })
    .eq('id', goalId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Mark goal as completed
export async function completeGoal(goalId: string): Promise<HabitGoal> {
  const { data, error } = await supabase
    .from('habit_goals')
    .update({ status: 'completed', completed_at: new Date().toISOString() })
    .eq('id', goalId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ===== PHASE 9: ACHIEVEMENT SHARING =====

// Share achievement
export async function shareAchievement(
  habitId: string,
  shareType: AchievementShare['share_type'],
  content: string,
  imageUrl?: string
): Promise<AchievementShare> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('achievement_shares')
    .insert({
      user_id: authUser.user.id,
      habit_id: habitId,
      share_type: shareType,
      content,
      image_url: imageUrl || null,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ===== PHASE 9: BACKUP & EXPORT =====

// Backup all habit data to Supabase storage
export async function backupHabitData(): Promise<{ success: boolean; backup_id?: string; error?: string }> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  try {
    const habits = await listHabits();
    const backupData = {
      user_id: authUser.user.id,
      timestamp: new Date().toISOString(),
      habits: await Promise.all(
        habits.map(async (h) => {
          const { data: logs } = await supabase.from('habit_logs').select('*').eq('habit_id', h.id);
          const { data: goals } = await supabase.from('habit_goals').select('*').eq('habit_id', h.id);
          return { ...h, logs: logs || [], goals: goals || [] };
        })
      ),
    };

    const filename = `habit-backup-${authUser.user.id}-${Date.now()}.json`;
    const { error } = await supabase.storage
      .from('backups')
      .upload(filename, JSON.stringify(backupData), {
        contentType: 'application/json',
        upsert: false,
      });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, backup_id: filename };
  } catch (err) {
    return { success: false, error: String(err) };
  }
}

// Export annual habit summary (all months of current year)
export async function exportAnnualSummary(year: number): Promise<string> {
  const habits = await listHabits();
  const summary: Record<string, any> = { year, habits: {} };

  for (const habit of habits) {
    const monthData: Record<number, any> = {};

    for (let month = 1; month <= 12; month++) {
      const monthStats = await getHabitMonthlyStats(habit.id, year, month);
      monthData[month] = {
        completion_pct: monthStats.month_completion_pct,
        days_completed: monthStats.weeks.reduce((sum, w) => sum + w.days_completed, 0),
      };
    }

    summary.habits[habit.name] = monthData;
  }

  return JSON.stringify(summary, null, 2);
}

// ===== PHASE 10: COMMUNITY CLUBS =====

// Create habit club
export async function createClub(name: string, description: string | null, category: string): Promise<HabitClub> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('habit_clubs')
    .insert({
      created_by: authUser.user.id,
      name,
      description,
      category,
      is_public: true,
    })
    .select()
    .single();

  if (error) throw error;

  // Auto-add creator as admin member
  await supabase
    .from('club_members')
    .insert({
      club_id: data.id,
      user_id: authUser.user.id,
      role: 'admin',
    });

  return data;
}

// Get all clubs
export async function getClubs(category?: string): Promise<HabitClub[]> {
  let query = supabase.from('habit_clubs').select('*').eq('is_public', true);

  if (category) {
    query = query.eq('category', category);
  }

  const { data, error } = await query.order('member_count', { ascending: false }).limit(50);

  if (error) throw error;
  return data || [];
}

// Get trending clubs (by member count)
export async function getTrendingClubs(limit: number = 10): Promise<HabitClub[]> {
  const { data, error } = await supabase
    .from('habit_clubs')
    .select('*')
    .eq('is_public', true)
    .order('member_count', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data || [];
}

// Join club
export async function joinClub(clubId: string): Promise<ClubMember> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('club_members')
    .insert({
      club_id: clubId,
      user_id: authUser.user.id,
      role: 'member',
    })
    .select()
    .single();

  if (error) throw error;

  // Update member count
  await supabase.rpc('increment_club_members', { club_id: clubId });

  return data;
}

// Leave club
export async function leaveClub(clubId: string): Promise<void> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  await supabase
    .from('club_members')
    .delete()
    .eq('club_id', clubId)
    .eq('user_id', authUser.user.id);

  // Update member count
  await supabase.rpc('decrement_club_members', { club_id: clubId }).catch(() => {});
}

// Get club members
export async function getClubMembers(clubId: string): Promise<ClubMember[]> {
  const { data, error } = await supabase
    .from('club_members')
    .select('*')
    .eq('club_id', clubId)
    .order('joined_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

// Post club activity
export async function postClubActivity(clubId: string, content: string): Promise<ClubActivity> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('club_activities')
    .insert({
      club_id: clubId,
      user_id: authUser.user.id,
      content,
    })
    .select()
    .single();

  if (error) throw error;

  // Create notification for club members
  const { data: members } = await supabase
    .from('club_members')
    .select('user_id')
    .eq('club_id', clubId)
    .neq('user_id', authUser.user.id);

  if (members) {
    for (const member of members) {
      await createNotification(
        member.user_id,
        'club_activity',
        `New activity in a club you joined`,
        undefined,
        authUser.user.id
      ).catch(() => {});
    }
  }

  return data;
}

// Get club activities (feed)
export async function getClubActivities(clubId: string, limit: number = 20): Promise<ClubActivity[]> {
  const { data, error } = await supabase
    .from('club_activities')
    .select('*')
    .eq('club_id', clubId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data || [];
}

// Get club leaderboard (top members by activity)
export async function getClubLeaderboard(clubId: string): Promise<Array<{ user_id: string; activity_count: number; badges: number }>> {
  const { data: activities, error: actError } = await supabase
    .from('club_activities')
    .select('user_id')
    .eq('club_id', clubId);

  if (actError) throw actError;

  const { data: badges, error: badError } = await supabase
    .from('club_badges')
    .select('user_id')
    .eq('club_id', clubId);

  if (badError) throw badError;

  // Group by user and count
  const activityCounts = (activities || []).reduce(
    (acc, act) => {
      acc[act.user_id] = (acc[act.user_id] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const badgeCounts = (badges || []).reduce(
    (acc, badge) => {
      acc[badge.user_id] = (acc[badge.user_id] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const leaderboard = Object.entries(activityCounts)
    .map(([userId, count]) => ({
      user_id: userId,
      activity_count: count,
      badges: badgeCounts[userId] || 0,
    }))
    .sort((a, b) => b.activity_count - a.activity_count);

  return leaderboard;
}

// Get user's clubs
export async function getUserClubs(): Promise<HabitClub[]> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) throw new Error('Not authenticated');

  const { data: memberships, error: memError } = await supabase
    .from('club_members')
    .select('club_id')
    .eq('user_id', authUser.user.id);

  if (memError) throw memError;

  if (!memberships || memberships.length === 0) return [];

  const clubIds = memberships.map((m) => m.club_id);
  const { data: clubs, error: clubError } = await supabase
    .from('habit_clubs')
    .select('*')
    .in('id', clubIds)
    .order('member_count', { ascending: false });

  if (clubError) throw clubError;
  return clubs || [];
}

// Award club badge
export async function awardClubBadge(clubId: string, userId: string, badgeType: ClubBadge['badge_type']): Promise<ClubBadge> {
  const { data, error } = await supabase
    .from('club_badges')
    .insert({
      club_id: clubId,
      user_id: userId,
      badge_type: badgeType,
    })
    .select()
    .single();

  if (error && error.code !== '23505') throw error; // 23505 = duplicate
  return data;
}

// Get trending habits (global)
export async function getTrendingHabits(limit: number = 10): Promise<Array<{ habit_id: string; name: string; user_count: number }>> {
  const { data: logs, error } = await supabase
    .from('habit_logs')
    .select('habit_id')
    .gte('logged_date', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);

  if (error) throw error;

  // Count by habit and get top habits
  const habitCounts = (logs || []).reduce(
    (acc, log) => {
      acc[log.habit_id] = (acc[log.habit_id] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const topHabitIds = Object.entries(habitCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);

  if (topHabitIds.length === 0) return [];

  const { data: habits } = await supabase
    .from('habits')
    .select('id, name')
    .in('id', topHabitIds);

  return (habits || []).map((h) => ({
    habit_id: h.id,
    name: h.name,
    user_count: habitCounts[h.id] || 0,
  }));
}
