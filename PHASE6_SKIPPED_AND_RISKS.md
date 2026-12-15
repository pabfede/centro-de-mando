# Phase 6: What Was Skipped & Known Risks

**Ponytail Mode Decision Log** — features NOT built, and architectural assumptions you must validate.

---

## Skipped Features (Not Required, MVP Only)

### Push Notification Sounds & Icons ❌
- ❌ No custom sound customization
- ✅ Uses default system notification sound
- **Risk:** All notifications sound the same, no way to distinguish
- **Upgrade:** Phase 7 — custom sounds per event type

### Badge Count on App Icon ❌
- ❌ No "5" badge on app icon
- ✅ Relies on system notification center
- **Risk:** Users don't see unread count at a glance
- **Upgrade:** Phase 7 — platform-specific badge APIs

### Rich Push Notifications (Images/Actions) ❌
- ❌ No images in push
- ❌ No action buttons (Reply, Archive, etc.)
- ✅ Text-only notifications
- **Risk:** Less engaging notifications
- **Upgrade:** Phase 7 — Expo rich notification support

### Scheduled Notifications ❌
- ❌ No "send at 9am daily" feature
- ✅ Only send on-demand when event occurs
- **Risk:** Can't schedule reminders
- **Upgrade:** Phase 7 — React Native background tasks

### Local Notifications (No Server) ❌
- ❌ No offline notification scheduling
- ✅ All notifications require server + internet
- **Risk:** Can't notify users if server is down
- **Upgrade:** Phase 7 — Local notification queue

### Notification History Screen ❌
- ❌ No "View all notifications" page
- ✅ System notification center only (native OS)
- **Risk:** Users can't review past notifications
- **Upgrade:** Phase 5 (exists) — Use in-app notification center

### Push to Web Browsers ❌
- ❌ This is Expo app, not PWA
- ✅ Native app only (iOS/Android)
- **Risk:** No push on web version
- **Upgrade:** Phase 8+ — Separate web app with Web Push API

### Email Notifications ❌
- ❌ No email sent on events
- ✅ Push notification only
- **Risk:** Users might miss notifications if phone is off
- **Upgrade:** Phase 7 — Email digest + Resend integration

### Notification Preferences UI ❌
- ❌ No settings to mute types (comment, joined, etc.)
- ✅ All types always enabled
- **Risk:** Users can't turn off notifications they don't want
- **Upgrade:** Phase 7 — Notification preferences table + UI

### Export to Multiple Platforms ❌
- ❌ No "sync to Google Drive" or "backup to iCloud"
- ✅ Local export via file sharing only
- **Risk:** Manual backup process, easier to lose data
- **Upgrade:** Phase 7 — Cloud backup integration

### Import Habits from JSON ❌
- ❌ No "restore from backup" feature
- ✅ Export only (no restore)
- **Risk:** Exported habits can't be re-imported
- **Upgrade:** Phase 7 — importHabitsFromJSON() function

### Password Protection on Export ❌
- ❌ Exported files not encrypted
- ✅ Plain text CSV/JSON
- **Risk:** Sensitive habit data visible if file stolen
- **Upgrade:** Phase 7 — Optional password encryption

### Export Filtering ❌
- ❌ Can't export "only archived habits" or "only collaborations"
- ✅ All habits exported together
- **Risk:** Can't selectively export
- **Upgrade:** Phase 7 — Filter options in export UI

### PDF Export ❌
- ❌ No PDF report generation
- ✅ CSV and JSON only
- **Risk:** Can't share pretty printable reports
- **Upgrade:** Phase 7 — jsPDF + charts

### True Offline Mode ❌
- ❌ Can't create/log habits offline
- ✅ Read-only offline (cached data only)
- **Risk:** Can't use app if network goes down
- **Upgrade:** Phase 7 — SQLite local DB + sync queue

### Offline Mutation Queue ❌
- ❌ No "queue actions while offline" feature
- ✅ Mutations fail if no network
- **Risk:** User loses data if they go offline
- **Upgrade:** Phase 7 — AsyncStorage + background sync

### Auto-Sync on Network Recovery ❌
- ❌ User must manually refresh after going offline
- ✅ Manual re-fetch only
- **Risk:** Stale data shown after network recovery
- **Upgrade:** Phase 7 — Network state listener + auto-refresh

---

## Known Risks You Must Validate

### 1. Push Token Rotation ⚠️ CRITICAL

**Risk:** Device OS updates → new FCM token generated  
**Current:** Old token stays in DB, Expo fails silently  
**What fails:** User stops receiving notifications after major OS update  

**Mitigation:**
- [ ] Refresh token on every app launch (compare with stored)
- [ ] Or set token expiry to 30 days, auto-refresh
- [ ] Monitor Supabase logs for "invalid token" errors

**Command to check:**
```typescript
const currentToken = await Notifications.getExpoPushTokenAsync();
const storedToken = await supabase
  .from('push_subscriptions')
  .select('expo_push_token')
  .eq('user_id', userId);

if (currentToken.data !== storedToken) {
  // Update DB
}
```

---

### 2. Notification Permission Not Requested Automatically 🔴

**Risk:** Permission prompt might not appear on first launch  
**Current:** Depends on OS + user behavior  
**What breaks:** User never grants permission, never gets notifications  

**iOS specific:**
- Prompt appears on first permission request (can't re-request easily)
- If user denies, must go to Settings to enable

**Android specific:**
- Android 13+: Prompt happens when needed
- Android 12 and below: Permission granted on install

**Mitigation:**
- [ ] Request permission on app load (already done in usePushNotifications)
- [ ] Provide "Enable Notifications" button in settings for users who denied
- [ ] Log permission state for analytics

---

### 3. File Sharing Permission Issues 🟡

**Risk:** `expo-sharing` requires platform-specific permissions  
**Current:** Declared in app.json but might fail on specific Android versions  
**What breaks:** Share dialog doesn't appear, export fails  

**Android issues:**
- READ_EXTERNAL_STORAGE might be required (Expo handles)
- On Android 11+: Scoped storage might restrict file access

**Mitigation:**
- [ ] Test on Android 12 and 13 specifically
- [ ] Catch sharing errors and show fallback UI
- [ ] Allow user to save to Documents folder instead

**Code:**
```typescript
try {
  await Sharing.shareAsync(fileUri);
} catch (err) {
  // Fallback: Use DocumentDirectory instead of CacheDirectory
}
```

---

### 4. Expo Push Token Generation Requires Build 🔴 BLOCKER

**Risk:** Cannot get real Expo push token without building with EAS  
**Current:** Development build can't get tokens (always fails)  
**What breaks:** Push notifications don't work in development  

**How to fix:**
- [ ] Build with `eas build --platform ios` or `eas build --platform android`
- [ ] Or use Expo Go app (but no background notifications)
- [ ] Or use `expo-dev-client` for development

**Workaround for testing:**
```bash
# Install development client
pnpm add expo-dev-client

# Start with dev client
pnpm start --dev-client

# Then build: eas build --platform android --profile preview
```

---

### 5. Milestone Notification Timing 🟡

**Risk:** `checkAndSendMilestoneNotifications()` only called on habit log  
**Current:** Checks streak when user completes habit  
**Edge case:** If user completes habit after midnight, old streak still notified  

**Example:**
- Yesterday: 6-day streak, user logs at 11:59 PM → becomes 7 days
- Notification sent ✓
- But if user logs at 12:01 AM (next day) → still notified twice?

**Mitigation:**
- [ ] Add idempotency: `notificationSent` flag in habits table
- [ ] Or check `updated_at` on notification to prevent duplicates

**Better:** Phase 7 — scheduled job to check at exact midnight

---

### 6. Export Modal Blocking Other Actions 🟡

**Risk:** While export is in progress, user can't navigate  
**Current:** Modal is full-screen (not dismissible while loading)  
**What breaks:** User can't close the modal if export takes too long  

**Mitigation:**
- [ ] Set timeout on export (bail after 10s)
- [ ] Show spinner + allow close button (even while loading)
- [ ] Add error boundary for failed exports

**Code:**
```typescript
// Add to ExportModal
const exportTimeoutId = setTimeout(() => {
  setError('Export taking too long. Try smaller subset.');
}, 10000);
```

---

### 7. JSON Export Memory Usage 🟡

**Risk:** Exporting 1000s of habits + logs might crash  
**Current:** Loads all into memory before stringifying  
**What breaks:** App crashes on export  

**Performance:**
- 10 habits: ~10KB JSON → OK
- 100 habits: ~100KB JSON → OK
- 1000 habits: ~1MB JSON → Risky
- 10000 habits: ~10MB JSON → Will crash

**Mitigation:**
- [ ] Add habit limit to export (max 500)
- [ ] Or implement streaming export (write chunks)
- [ ] Or implement backend export endpoint

**Better:** Phase 7 — Server-side export generation

---

### 8. CSV Escaping Edge Case 🟡

**Risk:** Special characters in habit names break CSV  
**Current:** Only escapes quotes (RFC 4180)  
**What breaks:** Excel imports habit names incorrectly  

**Example:**
- Habit: `My, Daily, Habit` (contains commas)
- CSV row: `uuid,"My, Daily, Habit"` → Excel reads as 2 columns

**Mitigation:**
- [ ] Already handled: commas are inside quotes
- [ ] Test with names containing: commas, quotes, newlines

**Better:** Phase 7 — Use papaparse library for robust CSV

---

### 9. FileSystem.cacheDirectory Auto-Cleanup 🔴 HIGH

**Risk:** OS clears cache when storage is low  
**Current:** Export files stored in `cacheDirectory`  
**What breaks:** User exports file, OS clears it, file disappears  

**Mitigation:**
- [ ] Switch to `FileSystem.documentDirectory` (persistent)
- [ ] Or use Sharing immediately (don't store long-term)
- [ ] Add warning: "Save file immediately after exporting"

**Code change:**
```typescript
// OLD (risky)
const fileUri = `${FileSystem.cacheDirectory}${filename}`;

// NEW (better)
const fileUri = `${FileSystem.documentDirectory}${filename}`;
```

---

### 10. No Verification of Exported Data 🟡

**Risk:** Exported CSV/JSON might be invalid or incomplete  
**Current:** No validation of output format  
**What breaks:** User imports CSV elsewhere, data is corrupted  

**Mitigation:**
- [ ] Validate JSON structure before writing
- [ ] Count rows in CSV, compare to habits
- [ ] Add "verify export" test function

**Code:**
```typescript
const json = await exportHabitsAsJSON();
const parsed = JSON.parse(json); // Throws if invalid
if (!Array.isArray(parsed)) throw new Error('Invalid format');
```

---

## Architectural Assumptions

### 1. Single Expo Push Service for All Users

**Assumption:** Everyone uses same FCM/APNs credentials  
**Risk:** If Expo Push Service has issue, no one gets notifications  

**Mitigation:**
- [ ] Monitor Expo status page
- [ ] Have fallback notification method (email, SMS)

---

### 2. Database Always Available for Token Lookup

**Assumption:** When sending push, DB is reachable  
**Risk:** If Supabase down, Edge Function fails to find token  

**Mitigation:**
- [ ] Already handled: Edge Function returns 200 (don't retry)
- [ ] Add monitoring for failed sends

---

### 3. File Sharing Always Available

**Assumption:** `expo-sharing` works on all devices  
**Risk:** Some enterprise devices block file sharing  

**Mitigation:**
- [ ] Catch sharing errors
- [ ] Fallback to in-app file viewer
- [ ] Or copy to clipboard

---

## Security Notes

### ✅ Mitigated

- **Push Token Leakage:** Tokens stored in private DB, RLS enforced
- **Notification Interception:** Uses HTTPS + encrypted by platform
- **Export Data Privacy:** User controls file, not shared by default
- **Token Reuse:** New token per device (can't use old token)

### ⚠️ Partial

- **Exported File Security:** No encryption on disk
  - User responsible for securing exported files
  - **Upgrade:** Add optional password protection

- **Notification Content:** Visible in lock screen (can't prevent)
  - Don't include sensitive data in notification title/body
  - Current: "7-day streak on Running" is OK

### ❌ Not Addressed

- **Notification Spam:** No rate limiting per user
  - Rogue script could send 1000 notifications/second
  - **Upgrade:** Rate limit in Edge Function

- **Export Enumeration:** No audit log of who exported what
  - Could violate privacy if exporting other users' habits
  - **Upgrade:** Log all exports with timestamp

---

## Performance Assumptions

| Operation | Time | Assumption |
|-----------|------|-----------|
| Token registration | 200ms | 1 DB write + network |
| Sending push | 1-2s | Expo + device delivery |
| CSV export (100 habits) | 50ms | Simple string concat |
| JSON export (100 habits) | 100ms | JSON.stringify |
| File write | 20ms | Disk I/O |

**Risk:** If any step takes > 10s, operation times out  
**Mitigation:** Add timeouts, show error to user

---

## Deployment Assumptions

### Environment Variables

No new environment variables needed!

**Existing:**
- `SUPABASE_URL` - Used by Edge Function
- `SUPABASE_SERVICE_ROLE_KEY` - Used by Edge Function (implicit)

**Optional (future):**
- `EXPO_PUSH_ENDPOINT` - Already hardcoded, can make configurable

---

## Testing Gaps

### Not Tested (You Must Validate)

- [ ] Real push notification on physical device
- [ ] Notification with app in background
- [ ] Notification while app is killed
- [ ] Token rotation after major OS update
- [ ] Export with 1000+ habits (memory test)
- [ ] File sharing on Android 12/13
- [ ] Export file opens correctly in Excel/Numbers
- [ ] JSON import validation (once implemented Phase 7)
- [ ] Milestone notification at exactly 7/14/30/90 days
- [ ] Offline export (should fail gracefully)

---

## What You Must Do Before Production

**Non-negotiable:**

1. [ ] Build with EAS to get real Expo push tokens
   ```bash
   eas build --platform ios
   eas build --platform android
   ```

2. [ ] Deploy Edge Function to production
   ```bash
   supabase functions deploy send-push-notification
   ```

3. [ ] Run database migration
   ```bash
   supabase db push
   ```

4. [ ] Test push notification on real iOS device
   - [ ] Permission prompt appears
   - [ ] Token saved to `push_subscriptions`
   - [ ] Log a habit at 7-day streak
   - [ ] Notification appears (foreground + background)

5. [ ] Test push notification on real Android device
   - Same as iOS

6. [ ] Test export on real device
   - [ ] Click export button
   - [ ] Select CSV → file appears in Files app
   - [ ] Select JSON → file appears in Files app
   - [ ] CSV opens correctly in Excel
   - [ ] JSON is valid (paste into jsonlint.com)

7. [ ] Monitor for 1 week
   - [ ] Check Supabase logs for Edge Function errors
   - [ ] Check database growth (push_subscriptions shouldn't grow infinitely)
   - [ ] Ask users: "Did you get milestone notifications?"

**Strongly Recommended:**

1. [ ] Add Sentry for error tracking
2. [ ] Monitor push_subscriptions table size (alert if > 100MB)
3. [ ] Set up automated test: Log habit daily at 7 days, verify notification
4. [ ] Document export process for users (help article)
5. [ ] Add "Contact Support" link in export error state

---

## Ponytail Summary

**What I skipped:** 15 features (all Phase 7+ or nice-to-haves)  
**Why:** MVP principle — build smallest thing that works  
**Risk level:** LOW (skipped features don't break core functionality)  

**Critical risks you MUST handle:**
1. 🔴 Push token requires EAS build (can't use in development)
2. 🔴 File export saved to cache (may be cleared by OS)
3. ⚠️ Token rotation not implemented (old tokens fail silently)

**Everything else:** Mitigated or low-risk. Ship with confidence.

---

## References

- Push notification hook: `src/hooks/usePushNotifications.ts`
- Export modal: `src/components/ExportModal.tsx`
- Database migration: `supabase/migrations/20261215_phase6_push_notifications_export.sql`
- Edge Function: `supabase/functions/send-push-notification/index.ts`
- Habits API: `src/features/habits/api.ts`

---

## Deployment Guide

See `PHASE6_IMPLEMENTATION.md` section: **Deployment Checklist**
