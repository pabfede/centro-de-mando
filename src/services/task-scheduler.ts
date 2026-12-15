import { supabase } from '../lib/supabase';

export type BackgroundJobAction = 'sync_queue' | 'update_stats' | 'send_weekly_summary' | 'send_monthly_report';
export type JobStatus = 'pending' | 'running' | 'success' | 'failed';

export interface BackgroundJob {
  id: string;
  user_id: string;
  action: BackgroundJobAction;
  habit_id?: string;
  scheduled_time: string;
  retry_count: number;
  max_retries: number;
  status: JobStatus;
  error_message?: string;
  created_at: string;
  updated_at: string;
}

export interface NotificationPreferences {
  id: string;
  user_id: string;
  reminder_enabled: boolean;
  reminder_time: string; // HH:MM format
  weekly_summary_enabled: boolean;
  weekly_summary_day: number; // 0-6 (Sunday-Saturday)
  weekly_summary_time: string;
  monthly_report_enabled: boolean;
  monthly_report_day: number; // 1-31
  monthly_report_time: string;
  paused_until?: string;
}

export class TaskScheduler {
  static async scheduleJob(
    userId: string,
    action: BackgroundJobAction,
    scheduledTime: Date,
    habitId?: string
  ): Promise<BackgroundJob> {
    const { data, error } = await supabase
      .from('job_schedule')
      .insert({
        user_id: userId,
        action,
        habit_id: habitId,
        scheduled_time: scheduledTime.toISOString(),
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  static async getPendingJobs(userId: string): Promise<BackgroundJob[]> {
    const { data, error } = await supabase
      .from('job_schedule')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'pending')
      .lte('scheduled_time', new Date().toISOString())
      .order('scheduled_time', { ascending: true });

    if (error) throw error;
    return data || [];
  }

  static async getScheduledJobs(userId: string): Promise<BackgroundJob[]> {
    const { data, error } = await supabase
      .from('job_schedule')
      .select('*')
      .eq('user_id', userId)
      .order('scheduled_time', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  static async updateJobStatus(jobId: string, status: JobStatus, errorMessage?: string): Promise<void> {
    const { error } = await supabase
      .from('job_schedule')
      .update({
        status,
        error_message: errorMessage,
        updated_at: new Date().toISOString(),
      })
      .eq('id', jobId);

    if (error) throw error;
  }

  static async retryJob(jobId: string): Promise<BackgroundJob> {
    const { data: job, error: fetchError } = await supabase
      .from('job_schedule')
      .select('*')
      .eq('id', jobId)
      .single();

    if (fetchError) throw fetchError;

    if (job.retry_count >= job.max_retries) {
      throw new Error('Max retries exceeded');
    }

    // Calculate exponential backoff: 1s, 2s, 4s, 8s
    const backoffMs = [1000, 2000, 4000, 8000][Math.min(job.retry_count, 3)];
    const nextRetryTime = new Date(Date.now() + backoffMs);

    const { data, error } = await supabase
      .from('job_schedule')
      .update({
        retry_count: job.retry_count + 1,
        status: 'pending',
        scheduled_time: nextRetryTime.toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', jobId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  static async removeJob(jobId: string): Promise<void> {
    const { error } = await supabase.from('job_schedule').delete().eq('id', jobId);
    if (error) throw error;
  }

  // Notification Preferences
  static async getNotificationPreferences(userId: string): Promise<NotificationPreferences | null> {
    const { data, error } = await supabase
      .from('notification_preferences')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error && error.code !== 'PGRST116') throw error; // PGRST116 = no rows
    return data || null;
  }

  static async createNotificationPreferences(userId: string): Promise<NotificationPreferences> {
    const { data, error } = await supabase
      .from('notification_preferences')
      .insert({
        user_id: userId,
        reminder_enabled: true,
        reminder_time: '09:00',
        weekly_summary_enabled: true,
        weekly_summary_day: 0,
        weekly_summary_time: '20:00',
        monthly_report_enabled: true,
        monthly_report_day: 1,
        monthly_report_time: '09:00',
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  static async updateNotificationPreferences(
    userId: string,
    updates: Partial<Omit<NotificationPreferences, 'id' | 'user_id' | 'created_at' | 'updated_at'>>
  ): Promise<NotificationPreferences> {
    const { data, error } = await supabase
      .from('notification_preferences')
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  static async snoozeNotifications(userId: string, until: Date): Promise<NotificationPreferences> {
    return this.updateNotificationPreferences(userId, {
      paused_until: until.toISOString(),
    });
  }

  static async isNotificationSnoozed(userId: string): Promise<boolean> {
    const prefs = await this.getNotificationPreferences(userId);
    if (!prefs || !prefs.paused_until) return false;
    return new Date(prefs.paused_until) > new Date();
  }
}
