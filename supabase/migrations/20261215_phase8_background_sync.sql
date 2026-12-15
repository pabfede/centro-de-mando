-- Phase 8: Background Sync & Push Notification Scheduling
-- Adds job queue, notification preferences, and sync scheduling

-- Table for background job scheduling
CREATE TABLE IF NOT EXISTS public.job_schedule (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('sync_queue', 'update_stats', 'send_weekly_summary', 'send_monthly_report')),
  habit_id UUID REFERENCES public.habits(id) ON DELETE CASCADE,
  scheduled_time TIMESTAMPTZ NOT NULL,
  retry_count INT NOT NULL DEFAULT 0,
  max_retries INT NOT NULL DEFAULT 3,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'success', 'failed')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, action, habit_id, scheduled_time)
);

-- Table for user notification preferences
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  reminder_enabled BOOLEAN NOT NULL DEFAULT true,
  reminder_time TIME NOT NULL DEFAULT '09:00',
  weekly_summary_enabled BOOLEAN NOT NULL DEFAULT true,
  weekly_summary_day INT NOT NULL DEFAULT 0 CHECK (weekly_summary_day BETWEEN 0 AND 6),
  weekly_summary_time TIME NOT NULL DEFAULT '20:00',
  monthly_report_enabled BOOLEAN NOT NULL DEFAULT true,
  monthly_report_day INT NOT NULL DEFAULT 1 CHECK (monthly_report_day BETWEEN 1 AND 31),
  monthly_report_time TIME NOT NULL DEFAULT '09:00',
  paused_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.job_schedule ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can view their own jobs
CREATE POLICY "Users can view own job schedule"
  ON public.job_schedule
  FOR SELECT
  USING (auth.uid() = user_id);

-- RLS Policy: Users can update their own jobs
CREATE POLICY "Users can update own job schedule"
  ON public.job_schedule
  FOR UPDATE
  USING (auth.uid() = user_id);

-- RLS Policy: Authenticated users can insert their own jobs
CREATE POLICY "Users can insert own job schedule"
  ON public.job_schedule
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- RLS Policy: Users can view their own preferences
CREATE POLICY "Users can view own notification preferences"
  ON public.notification_preferences
  FOR SELECT
  USING (auth.uid() = user_id);

-- RLS Policy: Users can update their own preferences
CREATE POLICY "Users can update own notification preferences"
  ON public.notification_preferences
  FOR UPDATE
  USING (auth.uid() = user_id);

-- RLS Policy: Authenticated users can insert their own preferences
CREATE POLICY "Users can insert own notification preferences"
  ON public.notification_preferences
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_job_schedule_user_id ON public.job_schedule(user_id);
CREATE INDEX IF NOT EXISTS idx_job_schedule_status ON public.job_schedule(status);
CREATE INDEX IF NOT EXISTS idx_job_schedule_scheduled_time ON public.job_schedule(scheduled_time);
CREATE INDEX IF NOT EXISTS idx_job_schedule_user_status ON public.job_schedule(user_id, status);
CREATE INDEX IF NOT EXISTS idx_notification_preferences_user_id ON public.notification_preferences(user_id);

-- Comments
COMMENT ON TABLE public.job_schedule IS 'Persistent background job queue for sync, stats, and notifications';
COMMENT ON TABLE public.notification_preferences IS 'User preferences for notification scheduling and reminders';
