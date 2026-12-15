-- Phase 6: Push Notifications & Export
-- Adds push notification subscription tracking for Expo Push Notifications

-- Table for storing expo push tokens
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  expo_push_token TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can only see their own push subscriptions
CREATE POLICY "Users can view own push subscriptions"
  ON public.push_subscriptions
  FOR SELECT
  USING (auth.uid() = user_id);

-- RLS Policy: Users can update their own push subscriptions
CREATE POLICY "Users can update own push subscriptions"
  ON public.push_subscriptions
  FOR UPDATE
  USING (auth.uid() = user_id);

-- RLS Policy: Authenticated users can insert their own subscriptions
CREATE POLICY "Users can insert own push subscriptions"
  ON public.push_subscriptions
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id ON public.push_subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_updated_at ON public.push_subscriptions(updated_at);

-- Function to send push notifications (called via Edge Function)
-- This would be called from the send-push-notification Edge Function
-- Signature: send_push_notification(user_id UUID, title TEXT, body TEXT, data JSONB)
-- Returns: boolean (success or failure)

COMMENT ON TABLE public.push_subscriptions IS 'Stores Expo Push Notification tokens for sending notifications to devices';
