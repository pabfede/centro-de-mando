import { useEffect, useRef, useCallback } from 'react';
import * as Notifications from 'expo-notifications';
import { AppState, AppStateStatus } from 'react-native';
import { supabase } from '../lib/supabase';
import { TaskScheduler, BackgroundJob } from '../services/task-scheduler';
import { getHabitsWithTodayLogs, getWeeklyStats, getHabitMonthlyStats } from '../features/habits/api';

export function useBackgroundTasks(onSync?: () => Promise<void>) {
  const appState = useRef<AppStateStatus>('active');
  const processingRef = useRef(false);
  const notificationListeners = useRef<Notifications.EventSubscription[]>([]);

  // Register background notification handler
  useEffect(() => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
  }, []);

  const executeJob = useCallback(async (job: BackgroundJob) => {
    try {
      await TaskScheduler.updateJobStatus(job.id, 'running');

      switch (job.action) {
        case 'sync_queue':
          if (onSync) {
            await onSync();
          }
          break;

        case 'update_stats':
          // Recalculate streaks, weekly stats in background
          const habits = await getHabitsWithTodayLogs();
          for (const habit of habits) {
            await getWeeklyStats(habit.id);
          }
          break;

        case 'send_weekly_summary':
          // Weekly stats summary (Sunday 8 PM)
          await sendWeeklySummaryNotification(job.user_id);
          break;

        case 'send_monthly_report':
          // Monthly report (1st of month 9 AM)
          await sendMonthlyReportNotification(job.user_id);
          break;

        default:
          throw new Error(`Unknown action: ${job.action}`);
      }

      await TaskScheduler.updateJobStatus(job.id, 'success');
      await TaskScheduler.removeJob(job.id);
    } catch (error) {
      const errorMsg = (error as Error).message;
      const nextJob = await TaskScheduler.retryJob(job.id).catch(() => null);

      if (!nextJob) {
        await TaskScheduler.updateJobStatus(job.id, 'failed', errorMsg);
      }
    }
  }, [onSync]);

  const processPendingJobs = useCallback(async () => {
    if (processingRef.current) return;
    processingRef.current = true;

    try {
      const { data: authUser } = await supabase.auth.getUser();
      if (!authUser.user) return;

      const jobs = await TaskScheduler.getPendingJobs(authUser.user.id);
      for (const job of jobs) {
        await executeJob(job);
      }
    } catch (error) {
      console.error('Error processing pending jobs:', error);
    } finally {
      processingRef.current = false;
    }
  }, [executeJob]);

  // Sync on app resume
  useEffect(() => {
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription.remove();
  }, []);

  const handleAppStateChange = useCallback(
    (nextAppState: AppStateStatus) => {
      if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
        processPendingJobs();
      }
      appState.current = nextAppState;
    },
    [processPendingJobs]
  );

  // Schedule reminder notifications based on user preferences
  const scheduleReminders = useCallback(async () => {
    try {
      const { data: authUser } = await supabase.auth.getUser();
      if (!authUser.user) return;

      const prefs = await TaskScheduler.getNotificationPreferences(authUser.user.id);
      if (!prefs) {
        await TaskScheduler.createNotificationPreferences(authUser.user.id);
        return;
      }

      const isSnoozed = await TaskScheduler.isNotificationSnoozed(authUser.user.id);
      if (isSnoozed) return;

      // Schedule daily reminder
      if (prefs.reminder_enabled) {
        const [hours, minutes] = prefs.reminder_time.split(':').map(Number);
        const reminderTime = new Date();
        reminderTime.setHours(hours, minutes, 0, 0);

        // If time already passed today, schedule for tomorrow
        if (reminderTime < new Date()) {
          reminderTime.setDate(reminderTime.getDate() + 1);
        }

        // Check if user logged today
        const habits = await getHabitsWithTodayLogs();
        const hasLoggedToday = habits.some((h) => h.today_log?.completed);

        if (!hasLoggedToday) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: 'Time to log your habits',
              body: `${habits.length} habits waiting for today's log`,
              data: { action: 'daily_reminder' },
            },
            trigger: reminderTime,
          });
        }
      }

      // Schedule weekly summary (Sunday at specified time)
      if (prefs.weekly_summary_enabled) {
        const now = new Date();
        const daysUntilTarget = (prefs.weekly_summary_day - now.getDay() + 7) % 7 || 7;
        const summaryTime = new Date(now.getTime() + daysUntilTarget * 24 * 60 * 60 * 1000);
        const [hours, minutes] = prefs.weekly_summary_time.split(':').map(Number);
        summaryTime.setHours(hours, minutes, 0, 0);

        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Weekly Summary',
            body: 'Your habit summary is ready',
            data: { action: 'weekly_summary' },
          },
          trigger: summaryTime,
        });
      }

      // Schedule monthly report (1st of month at specified time)
      if (prefs.monthly_report_enabled) {
        const now = new Date();
        let reportTime = new Date(now.getFullYear(), now.getMonth() + 1, prefs.monthly_report_day);
        if (reportTime <= now) {
          reportTime = new Date(now.getFullYear(), now.getMonth() + 2, prefs.monthly_report_day);
        }
        const [hours, minutes] = prefs.monthly_report_time.split(':').map(Number);
        reportTime.setHours(hours, minutes, 0, 0);

        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Monthly Report',
            body: 'Your monthly habit report is ready',
            data: { action: 'monthly_report' },
          },
          trigger: reportTime,
        });
      }
    } catch (error) {
      console.error('Error scheduling reminders:', error);
    }
  }, []);

  // Listen for notification responses
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const action = response.notification.request.content.data?.action;
      if (action === 'daily_reminder' || action === 'weekly_summary' || action === 'monthly_report') {
        processPendingJobs();
      }
    });

    return () => sub.remove();
  }, [processPendingJobs]);

  return {
    processPendingJobs,
    scheduleReminders,
    executeJob,
  };
}

async function sendWeeklySummaryNotification(userId: string) {
  try {
    const habits = await getHabitsWithTodayLogs();
    let completedCount = 0;

    for (const habit of habits) {
      const stats = await getWeeklyStats(habit.id);
      if (stats.week_completion_pct > 0) completedCount++;
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Weekly Summary',
        body: `${completedCount}/${habits.length} habits completed this week`,
        data: { action: 'view_stats' },
      },
      trigger: { seconds: 10 },
    });
  } catch (error) {
    console.error('Error sending weekly summary:', error);
  }
}

async function sendMonthlyReportNotification(userId: string) {
  try {
    const habits = await getHabitsWithTodayLogs();
    let totalCompletions = 0;
    const now = new Date();

    for (const habit of habits) {
      const stats = await getHabitMonthlyStats(habit.id, now.getFullYear(), now.getMonth() + 1);
      totalCompletions += stats.weeks.reduce((sum, week) => sum + week.days_completed, 0);
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Monthly Report',
        body: `${totalCompletions} habit completions this month`,
        data: { action: 'view_monthly_stats' },
      },
      trigger: { seconds: 10 },
    });
  } catch (error) {
    console.error('Error sending monthly report:', error);
  }
}
