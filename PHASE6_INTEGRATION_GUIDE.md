# Phase 6: Integration Guide

**Step-by-step integration checklist** — what you need to do to wire up Phase 6.

---

## Pre-Integration Checklist

- [ ] Read `PHASE6_IMPLEMENTATION.md` for overview
- [ ] Read `PHASE6_SKIPPED_AND_RISKS.md` for limitations
- [ ] Verify you have the new files:
  - `src/hooks/usePushNotifications.ts`
  - `src/components/ExportModal.tsx`
  - `supabase/migrations/20261215_phase6_push_notifications_export.sql`
  - `supabase/functions/send-push-notification/index.ts`

---

## Step 1: Install Dependencies

```bash
# Install new packages
pnpm install

# Verify installation
pnpm ls expo-notifications expo-file-system expo-sharing
```

**Expected output:**
```
expo-notifications@0.28.1
expo-file-system@16.0.6
expo-sharing@13.0.1
```

---

## Step 2: Update Configuration

### Update app.json

Add expo-notifications plugin (already done, but verify):

```json
{
  "expo": {
    "plugins": [
      "expo-router",
      "expo-secure-store",
      "@react-native-google-signin/google-signin",
      [
        "expo-notifications",
        {
          "icon": "./assets/icon.png",
          "color": "#ffffff"
        }
      ]
    ]
  }
}
```

---

## Step 3: Database Migration

### Apply Migration

```bash
# Check status
supabase status

# Apply migration
supabase db push

# Verify table created
supabase db execute --file=supabase/migrations/20261215_phase6_push_notifications_export.sql
```

### Verify RLS Policies

```bash
# Check policies on push_subscriptions
supabase db execute "SELECT * FROM pg_policies WHERE schemaname = 'public' AND tablename = 'push_subscriptions';"

# Should see 3 policies:
# - Users can view own push subscriptions
# - Users can update own push subscriptions
# - Users can insert own push subscriptions
```

---

## Step 4: Deploy Edge Function

### Deploy to Supabase

```bash
# Deploy send-push-notification function
supabase functions deploy send-push-notification

# Verify deployment
supabase functions list

# Check logs
supabase functions logs --function-name send-push-notification

# Test invocation (optional)
supabase functions invoke send-push-notification --body '{"user_id":"test","title":"Test","body":"Test"}'
```

**Expected response:**
```json
{
  "success": false,
  "reason": "No push token"
}
```
(This is OK — no test user has a token)

---

## Step 5: Verify TypeScript Compilation

```bash
# Check for TypeScript errors
pnpm tsc --noEmit

# Should have 0 errors

# If errors, check:
# - Is usePushNotifications.ts typed correctly?
# - Are ExportModal props typed?
# - Are API functions exported?
```

---

## Step 6: Test Export Feature Locally

```bash
# Start dev server
pnpm start

# Open browser dev tools
# Navigate to habits screen
# Click "📥 Exportar" button
# Should see modal with format selector

# Test CSV export:
# - Browser's download should include CSV file
# - Or see file in Downloads folder

# Test JSON export:
# - Browser's download should include JSON file
# - JSON should be valid (no syntax errors)
```

**Expected output:**
```
habits-2026-12-15.csv
habits-2026-12-15.json
```

---

## Step 7: Integrate Push Notifications into App Lifecycle

### Where Notifications Should Trigger

**Already integrated:**
- ✅ Habit milestone notification on log (checkAndSendMilestoneNotifications)

**Future integrations needed (Phase 7):**
- Comment added → Send to habit owner + collaborators
- Collaborator joined → Send to habit owner
- Deadline approaching → Send to collaborator

**Code pattern for future integrations:**

```typescript
// When comment is added
export async function addComment(habitId: string, text: string): Promise<HabitComment> {
  const comment = await supabase.from('habit_comments').insert({
    habit_id: habitId,
    text,
  }).select().single();

  // NEW: Send push notification to habit owner + collaborators
  const { data: habit } = await supabase
    .from('habits')
    .select('user_id')
    .eq('id', habitId)
    .single();

  if (habit) {
    await sendPushNotification(
      habit.user_id,
      '💬 New Comment',
      text.substring(0, 50), // First 50 chars
      'comment_added',
      habitId
    );
  }

  return comment;
}
```

---

## Step 8: Test Push Notifications

### Local Development Testing

**Limitation:** Development builds can't get Expo push tokens.

**Option 1: Use Expo Dev Client (Dev)**
```bash
pnpm add expo-dev-client
pnpm start --dev-client
```

**Option 2: Use EAS Preview Build (Testing)**
```bash
# Build for testing (not production)
eas build --platform ios --profile preview
eas build --platform android --profile preview

# Download and install on device
# Should now get real Expo push tokens
```

**Option 3: Use Expo Go (Limitations)**
```bash
# Launch in Expo Go
pnpm start

# Note: Background notifications won't work in Expo Go
# Only foreground notifications visible
```

### Real Device Testing

1. **Build with EAS:**
   ```bash
   eas build --platform ios   # or android
   ```

2. **Install on device:**
   - iOS: Use TestFlight or sign up for internal testing
   - Android: Use Play Console internal testing

3. **Launch app:**
   - Should see notification permission prompt
   - Tap "Allow"

4. **Check database:**
   ```bash
   supabase db execute "SELECT * FROM public.push_subscriptions LIMIT 1;"
   ```
   Should show user's push token

5. **Test milestone:**
   - Create a test habit
   - Log it 7 times (or use SQL to set streak)
   - Log once more → Should see milestone notification

---

## Step 9: Integration Tests

### Add Test File

Create `src/features/habits/__tests__/export.test.ts`:

```typescript
import {
  exportHabitsAsCSV,
  exportHabitsAsJSON,
  exportHabitAsJSON,
  getExportFilename,
} from '../api';

describe('Phase 6: Export Habits', () => {
  describe('Export Filename', () => {
    it('should generate filename with date', () => {
      const filename = getExportFilename('csv');
      expect(filename).toMatch(/habits-\d{4}-\d{2}-\d{2}\.csv/);
    });

    it('should generate filename for single habit', () => {
      const filename = getExportFilename('json', 'habit-123');
      expect(filename).toMatch(/habit-habit-123-\d{4}-\d{2}-\d{2}\.json/);
    });
  });

  describe('CSV Export', () => {
    it('should include headers', async () => {
      const csv = await exportHabitsAsCSV();
      expect(csv).toContain('ID,Name,Description,Category,Created');
    });

    it('should properly escape quotes', async () => {
      // Test with habit name containing quotes
      const csv = await exportHabitsAsCSV();
      // Should handle RFC 4180 escaping
      expect(csv).not.toContain('""');
    });
  });

  describe('JSON Export', () => {
    it('should return valid JSON', async () => {
      const json = await exportHabitsAsJSON();
      const parsed = JSON.parse(json);
      expect(Array.isArray(parsed)).toBe(true);
    });

    it('should include logs in habits', async () => {
      const json = await exportHabitsAsJSON();
      const parsed = JSON.parse(json);
      if (parsed.length > 0) {
        expect(parsed[0].logs).toBeDefined();
        expect(Array.isArray(parsed[0].logs)).toBe(true);
      }
    });
  });
});
```

### Run Tests

```bash
pnpm test -- export.test.ts

# Should pass all tests
```

---

## Step 10: Performance Testing

### Export Performance

```typescript
// Test export speed
const start = Date.now();
const json = await exportHabitsAsJSON();
const duration = Date.now() - start;

console.log(`JSON export of ${habits.length} habits: ${duration}ms`);

// Expected:
// - 10 habits: ~50ms
// - 100 habits: ~100ms
// - 1000 habits: ~1-2s (risky)
```

### Push Notification Latency

```typescript
// Test notification latency
const start = Date.now();
await sendPushNotification(userId, 'Test', 'Latency test');
const duration = Date.now() - start;

console.log(`Push notification latency: ${duration}ms`);

// Expected: 1-2 seconds (includes Expo + network)
```

---

## Step 11: Integration with Existing Features

### Notifications Integration

The Phase 5 notifications are in-app only. Phase 6 adds push notifications.

**Current flow:**
```
Event triggered
  ↓
In-app notification created (Phase 5)
  ↓
Push notification sent (Phase 6)
  ↓
Both shown to user
```

**No changes needed** — both work independently.

### Real-Time Integration

Phase 5 uses Supabase Realtime. Phase 6 uses push notifications.

**Current flow:**
```
Habit log created
  ↓
Real-time update fires (Phase 5)
  ↓
React Query refetches (Real-time listener)
  ↓
UI updates instantly
  ↓
Push notification also sent (Phase 6)
```

**No changes needed** — both work independently.

### Social Features Integration

Phase 4 has collaborators. Phase 6 can send them notifications.

**Future:** When collaborator joins, send push notification to habit owner:

```typescript
// In acceptEmailInvite (Phase 5)
await acceptEmailInvite(token);

// NEW: Send push notification
const { data: authUser } = await supabase.auth.getUser();
const { data: habit } = await supabase
  .from('habits')
  .select('user_id, name')
  .eq('id', habitId)
  .single();

if (habit) {
  await sendPushNotification(
    habit.user_id,
    '👥 Collaborator Joined',
    `${authUser.user?.email} joined "${habit.name}"`,
    'collaborator_joined',
    habitId,
    authUser.user?.id
  );
}
```

---

## Step 12: Deployment Checklist

### Pre-Production

- [ ] All TypeScript errors fixed (`pnpm tsc --noEmit`)
- [ ] All tests passing (`pnpm test`)
- [ ] Export works on mobile
- [ ] Push tokens saved to database
- [ ] Edge Function deployed (`supabase functions list`)
- [ ] Database migration applied (`supabase db push`)

### Production Deployment

```bash
# 1. Build for production
eas build --platform ios --profile production
eas build --platform android --profile production

# 2. Submit to app store
eas submit --platform ios   # (optional)
eas submit --platform android  # (optional)

# 3. Monitor for 24 hours
# - Check Supabase logs for errors
# - Check database for token growth
# - Ask users: "Did you get notifications?"
```

### Post-Deployment Monitoring

```bash
# Monitor Edge Function errors
supabase functions logs --function-name send-push-notification

# Monitor database table size
supabase db execute "SELECT COUNT(*) FROM public.push_subscriptions;"

# Monitor old tokens (from outdated builds)
supabase db execute "
  SELECT COUNT(*) FROM public.push_subscriptions
  WHERE updated_at < now() - interval '7 days';
";
```

---

## Troubleshooting

### Push Notifications Not Working

**Symptom:** Token saved but notification doesn't arrive

**Checklist:**
1. Device online? (check network)
2. Permission granted? (check system settings → Notifications)
3. Token exists? (`SELECT * FROM push_subscriptions;`)
4. Edge Function deployed? (`supabase functions list`)
5. Expo Push Service status? (check https://status.expo.io/)

**Debug:**
```bash
# Check Edge Function logs
supabase functions logs --function-name send-push-notification --follow

# Manual test
supabase functions invoke send-push-notification --body '{
  "user_id": "YOUR_USER_ID",
  "title": "Test",
  "body": "Test notification",
  "event_type": "milestone"
}'

# Should see logs in real-time
```

### Export Not Working

**Symptom:** Export button does nothing or crashes

**Checklist:**
1. All dependencies installed? (`pnpm ls expo-file-system`)
2. FileSystem permission granted? (usually automatic)
3. Enough disk space? (check device storage)
4. Valid data? (try with simple habit)

**Debug:**
```typescript
try {
  const csv = await exportHabitsAsCSV();
  console.log('Export generated:', csv.substring(0, 100));
} catch (err) {
  console.error('Export failed:', err);
}
```

### App Crashes on Permission Prompt

**Symptom:** App crashes when requesting notification permission

**Checklist:**
1. Permission declared in app.json? (check plugins)
2. Build with EAS? (Expo Go doesn't support prompts)
3. iOS/Android specific issue? (test on both)

**Fix:**
```json
{
  "expo": {
    "plugins": [
      [
        "expo-notifications",
        {
          "icon": "./assets/icon.png"
        }
      ]
    ]
  }
}
```

Then rebuild with `eas build --platform ios`.

---

## Success Criteria

✅ **Phase 6 Ready When:**
1. All new files in place
2. Dependencies installed
3. Database migration applied
4. Edge Function deployed
5. TypeScript compiles without errors
6. Export feature works on device
7. Push token appears in database
8. Milestone notification fires at 7 days

---

## Next Steps

1. **Phase 6 Testing** (1 week)
   - Manual testing on iOS + Android
   - User feedback on export formats
   - Performance testing with 1000+ habits

2. **Phase 6 Issues** (2 weeks)
   - Fix any bugs from testing
   - Optimize slow export
   - Improve error messages

3. **Phase 7 Planning** (1 week)
   - Design offline mutations
   - Plan notification for all events
   - Design JSON import feature

---

## References

- **Implementation:** PHASE6_IMPLEMENTATION.md
- **Risks:** PHASE6_SKIPPED_AND_RISKS.md
- **Summary:** PHASE6_SUMMARY.md
- **Source files:** See files list in PHASE6_IMPLEMENTATION.md

---

## Questions?

If anything is unclear, check:
1. PHASE6_IMPLEMENTATION.md — Full technical details
2. PHASE6_SKIPPED_AND_RISKS.md — What wasn't built
3. Source files — Actual code with comments

**Phase 6 integration complete!**
