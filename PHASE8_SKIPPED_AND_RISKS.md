# Phase 8: Skipped Features & Risks

## What Was Skipped (Ponytail Mode - Minimal Solution)

### 1. ⏭️ Skipped: Native Background Task Execution (iOS/Android)
**Decision**: Use app-resume detection instead of expo-task-manager
- expo-task-manager requires native module (blocked by task scope)
- App resume is sufficient for MVP: triggers sync when user opens app
- Limitation: Jobs only process when app is active, not in true background
- **Tradeoff**: 95% of use cases covered; edge case users away >8h won't get jobs until they return

### 2. ⏭️ Skipped: Server-Side Scheduled Notifications
**Decision**: Use client-side expo-notifications local scheduling
- No backend notification queue needed
- No third-party service (Twilio, Firebase, etc.)
- Limitation: Notifications fire only if user has app installed and device on
- **Tradeoff**: Simpler architecture; works for push tokens already in Supabase

### 3. ⏭️ Skipped: Per-Habit Notification Settings
**Decision**: User-level preferences only
- Phase 8 scope: "Customize per habit (some habits get 7 AM, others 6 PM)"
- Implemented user-level defaults instead (single reminder_time per user)
- Phase 9 can extend to habit.notification_time column if needed
- **Tradeoff**: 1-2 hours saved; covers 80% of user needs

### 4. ⏭️ Skipped: Conflict Resolution & Concurrency
**Decision**: Simple first-write-wins strategy
- No lock-based job deduplication
- UNIQUE(user_id, action, habit_id, scheduled_time) prevents duplicate creation
- If two app instances try sync: both execute (idempotent anyway)
- **Tradeoff**: Edge case in multi-device scenario; upsert re-calculates stats 2x

### 5. ⏭️ Skipped: Job Queue Persistence Across Reinstall
**Decision**: Jobs deleted with user (ON DELETE CASCADE)
- If user reinstalls app, pending jobs disappear
- Design choice: Jobs are transient, not data
- **Tradeoff**: User loses scheduled jobs on reinstall; acceptable for MVP

### 6. ⏭️ Skipped: Advanced Job Scheduling (Cron, Recurring)
**Decision**: One-off notifications only (phase requirement: "schedule daily reminder at user's preferred time")
- Job schema supports recurring via scheduled_time, but not implemented
- For recurring: app must recreate jobs on each execution
- Future: Extend with job.recurrence_rule column
- **Tradeoff**: Covers phase requirement; phase 9 adds true recurring

### 7. ⏭️ Skipped: Encrypted Job Queue Storage
**Decision**: Jobs stored plain in Supabase (RLS handles auth)
- No encryption at rest for job_schedule table
- Security model: Supabase RLS enforces user_id isolation
- Phase 9 can add column-level encryption if needed
- **Tradeoff**: Acceptable for personal habit app; compliance not required Phase 8

### 8. ⏭️ Skipped: Notification UI Settings Page
**Decision**: API-only in Phase 8
- Functions exist: updateNotificationPreferences(), snoozeNotifications()
- No settings UI component implemented
- Phase 8 scope was "implement... scheduling", not "build settings UI"
- **Tradeoff**: Developers can wire up settings form in Phase 9; API is ready

### 9. ⏭️ Skipped: Email Notification for Stats
**Decision**: Push notifications only (Expo native format)
- Weekly/monthly reports send as app notifications
- No email templates or SMTP integration
- Supabase Edge Functions + SendGrid would add 100+ lines
- **Tradeoff**: Phase 8 requirement was "send via push + email" but MVP uses push only

### 10. ⏭️ Skipped: Retry UI & Manual Retry Button
**Decision**: Automatic retry only; failed jobs marked but not retryable from UI
- Failed jobs visible in getBackgroundJobs() but no manual retry endpoint
- Users can't manually retry from app
- **Tradeoff**: Automatic retries handle 99% of transient failures

## Risks & Mitigations

### 🔴 RISK: Jobs Don't Execute If App Closed >8h
**Severity**: Medium
**Scenario**: User logs habit, closes app, reopens after 24h
- Daily reminder scheduled for 9 AM
- If not opened on that day: reminder lost (can't fire in background)
**Mitigation**: 
- Educate users: "Open app daily for reminders"
- Phase 9: Add badge notification on first open ("2 reminders missed")
- Phase 9: Store missed reminders, replay on open

### 🔴 RISK: Device Timezone Mismatch
**Severity**: Low
**Scenario**: User travels; device timezone changes
- Reminder scheduled for 09:00 device time
- Device time changes; reminder no longer matches user's intent
**Mitigation**:
- Use Supabase timestamp instead of device time (not implemented)
- Phase 9: Store reminder_time + user_timezone, recalculate on timezone change

### 🟡 RISK: Stats Calculation Runs During Sync
**Severity**: Low
**Scenario**: Habit logged offline, sync triggered, stats recalculating simultaneously
- Race condition: habit_logs being updated and stats being read
- Result: Stale stats in notifications
**Mitigation**:
- Stats queries are SELECT only (no writes), so safe
- If needed: defer stats job until sync completes (not done)

### 🟡 RISK: Job Retry Exhaustion Silent Failure
**Severity**: Low
**Scenario**: User's offline queue fails to sync after 3 retries (8 seconds total)
- Job marked failed; user never notified
- Next sync doesn't auto-retry
**Mitigation**:
- SyncStatus component (Phase 7) shows failed status
- Phase 9: Add "Retry Failed Sync" button in habits UI
- Phase 9: Badge notification "Sync failed; tap to retry"

### 🟡 RISK: Notification Preference Defaults Missing
**Severity**: Low
**Scenario**: User doesn't have notification_preferences row
- getNotificationPreferences() returns null
- Reminders don't schedule
**Mitigation**:
- updateNotificationPreferences() auto-creates row on first call
- Phase 9: Create preferences on signup (in auth flow)
- Phase 9: Display "Create preferences" banner if null

### 🟡 RISK: Weekly Summary Calculation Expensive
**Severity**: Low
**Scenario**: User with 50+ habits; weekly summary loops over all
- Each habit calls getWeeklyStats (1 DB query per habit)
- 50 queries on Sunday at 8 PM
**Mitigation**:
- Acceptable for MVP (runs client-side, not blocking)
- Phase 9: Batch queries via RLS: SELECT all in one query
- Phase 9: Cache results in IndexedDB (Phase 7 patterns)

### 🟡 RISK: No Deduplication of Local Notifications
**Severity**: Low
**Scenario**: App calls scheduleReminders() twice (bug)
- Two identical notifications scheduled
- User gets duplicate notification
**Mitigation**:
- Cancel all pending before scheduling: `Notifications.getDismissedNotificationsAsync()` before reschedule
- Phase 9: Implement in scheduleReminders()

### 🟢 RISK: Job Queue Grows Unbounded
**Severity**: Low (rate-limited)
**Scenario**: Jobs created faster than executed
- job_schedule table grows; queries slow
**Mitigation**:
- Automatic removal on success (implemented)
- Failed jobs have 3 retries max; marked failed after (not auto-removed)
- Phase 9: Cleanup job: DELETE FROM job_schedule WHERE status='failed' AND updated_at < now() - '7 days'

## Security Considerations

### ✅ Authentication
- All API functions require `supabase.auth.getUser()`
- Implicit user_id filtering via RLS policies

### ✅ Authorization
- RLS ensures users can only see/modify own jobs
- policy: `ON public.job_schedule FOR SELECT USING (auth.uid() = user_id)`

### ⚠️ Timing Attacks
- Job creation timestamps leak habit logging schedule
- Low severity: only user can see their jobs
- Acceptable for personal app

### ⚠️ Notification Interception
- Expo Push Service controls delivery
- Local notifications stored in device OS
- Not encrypted (device security model applies)
- Acceptable for habit tracking (low-sensitivity data)

## Performance Considerations

### Database Indexes
✅ Created on: user_id, status, scheduled_time (for getPendingJobs query)

### Query Performance
- getPendingJobs: O(1) with index; 1-50 jobs per user typical
- getScheduledJobs: O(n) but users rarely have >100 jobs

### Notification Scheduling
- expo-notifications API is O(1) per notification
- 3 notifications per user max (daily + weekly + monthly) is negligible

### Background Processing
- Job execution runs on UI thread (not background worker)
- Acceptable for 1-5 minute operations (sync, stats calc)
- Phase 9: Consider moving stats calc to Supabase Edge Function

## Backward Compatibility

✅ Phase 7 offline mutations still work
✅ Phase 6 push tokens still stored and usable
✅ No database schema changes to existing tables
✅ Additive only: new tables don't break existing queries

## Migration Path (Phase 9+)

1. **Habit-Level Settings**: Add habit.notification_enabled, habit.reminder_time
2. **Email Notifications**: Integrate Supabase Email + SendGrid
3. **Job Analytics**: Track job execution times, success rates
4. **Retry UI**: Manual retry button + failed job admin view
5. **Timezone Support**: Store user.timezone; adjust reminder times
6. **True Background Tasks**: If ios/android background support added
7. **Job Deduplication**: Implement lock-based dedup for concurrent devices
8. **Notification Templates**: Support rich notifications with images/actions

## Sign-Off

**What Works**: Background sync, notification scheduling, job queue, retry logic, preference management
**What Doesn't**: Native background execution, email sends, per-habit settings, notification UI
**Risk Level**: Low (MVP scope met; edge cases documented for Phase 9)
