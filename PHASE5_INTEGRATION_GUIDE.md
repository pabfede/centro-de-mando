# Phase 5 Integration Guide: How to Use in Existing Pages

This guide shows how to integrate Phase 5 features (email invites, real-time updates, profiles, notifications) into existing app pages.

## 1. Add Real-Time Subscriptions to Habit Pages

In any page showing habit data (leaderboard, comments, activity feed):

```typescript
import { useRealtimeHabitUpdates } from '../hooks/useRealtimeUpdates';

export function HabitDetailPage({ habitId }) {
  // Subscribe to real-time updates for this habit
  useRealtimeHabitUpdates(habitId);
  
  // Your existing code (useQuery hooks remain the same)
  // React Query will automatically refetch on changes
  const { data: comments } = useQuery({
    queryKey: ['comments', habitId],
    queryFn: () => getComments(habitId),
  });

  return (
    // Comments will update instantly when new comment is posted
    <CommentsThread comments={comments} />
  );
}
```

**What it does:** Automatically invalidates React Query caches when:
- Habit logs change (streak/stats updated)
- Comments added (activity feed updated)
- Collaborators join (leaderboard updated)

## 2. Add Notification Bell to Header/Navigation

In your app header/tab navigation:

```typescript
import { NotificationBell } from '../components/NotificationCenter';
import { useNotifications } from '../hooks/useNotifications';

export function AppHeader() {
  const [showNotifications, setShowNotifications] = useState(false);

  return (
    <View className="flex-row justify-between items-center p-4">
      <Text className="text-2xl font-bold">Centro de Mando</Text>
      
      <Pressable onPress={() => setShowNotifications(true)}>
        <NotificationBell />
      </Pressable>

      <Modal visible={showNotifications} transparent>
        <View className="flex-1 bg-white">
          <NotificationCenter onClose={() => setShowNotifications(false)} />
        </View>
      </Modal>
    </View>
  );
}
```

## 3. Add Email Invite Button to Habit Detail

In habit detail page (where collaborators are shown):

```typescript
import { EmailInviteModal } from '../components/EmailInviteModal';
import { ShareModal } from '../components/ShareModal';  // Phase 4

export function HabitDetailPage({ habitId, habitName }) {
  const [showShareModal, setShowShareModal] = useState(false);
  const [showEmailInvite, setShowEmailInvite] = useState(false);

  return (
    <View>
      {/* Phase 4: Share link button */}
      <Pressable onPress={() => setShowShareModal(true)}>
        <Text>Share Link</Text>
      </Pressable>
      <ShareModal habitId={habitId} visible={showShareModal} onClose={() => setShowShareModal(false)} />

      {/* Phase 5: Email invite button */}
      <Pressable onPress={() => setShowEmailInvite(true)}>
        <Text>Invite by Email</Text>
      </Pressable>
      <EmailInviteModal
        habitId={habitId}
        habitName={habitName}
        visible={showEmailInvite}
        onClose={() => setShowEmailInvite(false)}
        onSuccess={() => {
          // Refresh collaborators list
          queryClient.invalidateQueries({ queryKey: ['collaborators', habitId] });
        }}
      />
    </View>
  );
}
```

## 4. Add User Profile Page

Create a new tab or profile screen:

```typescript
import { UserProfileCard } from '../components/UserProfileCard';
import { useAuthContext } from '../contexts/AuthContext';

export function ProfilePage() {
  const { user } = useAuthContext();

  return (
    <ScrollView className="flex-1 bg-gray-50">
      <View className="p-4">
        {/* Current user's profile (editable) */}
        <UserProfileCard userId={user?.id} editable={true} />

        {/* Other sections */}
        <View className="mt-6">
          <Text className="text-lg font-bold mb-4">Account Settings</Text>
          {/* ... settings options ... */}
        </View>
      </View>
    </ScrollView>
  );
}
```

Or view another user's profile:

```typescript
export function OtherUserProfilePage({ userId }) {
  return (
    <View className="flex-1 p-4">
      {/* Read-only profile view */}
      <UserProfileCard userId={userId} editable={false} />
    </View>
  );
}
```

## 5. Update CollaboratorsList to Show Profiles

Enhance Phase 4's leaderboard to link to profiles:

```typescript
import { UserProfileCard } from '../components/UserProfileCard';

export function CollaboratorsListWithProfiles({ collaborators, habitId }) {
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  if (selectedUserId) {
    return (
      <View>
        <Pressable onPress={() => setSelectedUserId(null)}>
          <Text>← Back</Text>
        </Pressable>
        <UserProfileCard userId={selectedUserId} editable={false} />
      </View>
    );
  }

  return (
    <ScrollView>
      {collaborators.map((collab) => (
        <Pressable
          key={collab.user_id}
          onPress={() => setSelectedUserId(collab.user_id)}
          className="p-4 border-b border-gray-200"
        >
          <View className="flex-row justify-between items-center">
            <Text>{collab.user_name}</Text>
            <Text>#{collab.rank} - {collab.current_streak}d 🔥</Text>
          </View>
          <Text className="text-sm text-gray-600">{collab.week_completion_pct}% this week</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
```

## 6. Auto-Create Notifications on Actions

When certain actions happen, create notifications for collaborators:

```typescript
import { createNotification } from '../features/habits/api';

// When someone logs a habit
export async function logHabitWithNotification(habitId: string, completed: boolean) {
  const { data: authUser } = await supabase.auth.getUser();
  
  // Log the habit
  await logHabit(habitId, completed);

  // Notify collaborators
  if (completed) {
    const { data: collaborators } = await supabase
      .from('habit_collaborators')
      .select('collaborator_id')
      .eq('habit_id', habitId)
      .eq('status', 'accepted');

    for (const collab of collaborators || []) {
      await createNotification(
        collab.collaborator_id,
        'logged',
        `${authUser.user?.email} logged the habit`,
        habitId,
        authUser.user?.id
      );
    }
  }
}

// When someone comments
export async function addCommentWithNotification(habitId: string, text: string) {
  const { data: authUser } = await supabase.auth.getUser();
  
  // Add comment
  const comment = await addComment(habitId, text);

  // Get habit owner
  const { data: habit } = await supabase.from('habits').select('user_id').eq('id', habitId).single();

  // Notify owner if not the comment author
  if (habit && habit.user_id !== authUser.user?.id) {
    await createNotification(
      habit.user_id,
      'comment',
      `${authUser.user?.email} commented: "${text.substring(0, 50)}..."`,
      habitId,
      authUser.user?.id
    );
  }

  return comment;
}
```

## 7. Enable Notifications on Accept Invite

When user accepts email invite:

```typescript
// In your accept-invite page or when saving
const collaborator = await acceptEmailInvite(token);

// Notify habit owner that someone joined
const { data: habit } = await supabase
  .from('habits')
  .select('user_id, name')
  .eq('id', collaborator.habit_id)
  .single();

if (habit) {
  await createNotification(
    habit.user_id,
    'joined',
    `${userEmail} accepted your invite for "${habit.name}"`,
    collaborator.habit_id,
    authUser.user?.id
  );
}
```

## 8. Update Existing Components to Use Profiles

In any place showing "User abc123", replace with profile data:

```typescript
// Before (Phase 4):
<Text>{collab.user_name || `User ${collab.user_id.slice(0, 8)}`}</Text>

// After (Phase 5):
import { getUserProfile } from '../features/habits/api';

const { data: profile } = useQuery({
  queryKey: ['profile', collab.user_id],
  queryFn: () => getUserProfile(collab.user_id),
});

<Text>{profile?.name || `User ${collab.user_id.slice(0, 8)}`}</Text>
```

## 9. Update App Router Configuration

Add routes for accept-invite page:

```typescript
// app.json or app.config.js
{
  "plugins": [
    ["expo-router", {
      "origin": "https://app.local"  // Update with your domain
    }]
  ]
}

// In app/_layout.tsx or root layout
import * as Linking from 'expo-linking';

const prefix = Linking.createURL('/');

const linking = {
  prefixes: [prefix, 'centro-de-mando://'],
  config: {
    screens: {
      '(tabs)': {
        screens: {
          'habits': 'habits/:id',
          'inbox': 'inbox',
          'index': '',
        },
      },
      'accept-invite': 'accept-invite/:token',  // Add this
    },
  },
};
```

## 10. Environment Variables

Add to `.env`:

```bash
# Resend API key (for email invites)
RESEND_API_KEY=re_xxxxxxxxxxxx

# App URL (for invite links)
EXPO_PUBLIC_APP_URL=https://app.local  # dev
# or
EXPO_PUBLIC_APP_URL=https://centro-de-mando.com  # prod
```

Then use in your component:

```typescript
const appUrl = process.env.EXPO_PUBLIC_APP_URL || 'https://app.local';

await inviteCollaboratorByEmail(habitId, email, appUrl);
```

## Migration Steps (Order Matters)

1. **Run database migration:**
   ```bash
   supabase migration up
   # or in local dev: supabase db push
   ```

2. **Deploy Edge Function:**
   ```bash
   supabase functions deploy send-habit-invite
   ```

3. **Install any new dependencies** (if needed - no new ones for Phase 5!)

4. **Copy new files** to your app:
   - `src/hooks/useRealtimeUpdates.ts`
   - `src/hooks/useNotifications.ts`
   - `src/components/NotificationCenter.tsx`
   - `src/components/UserProfileCard.tsx`
   - `src/components/EmailInviteModal.tsx`
   - `app/accept-invite/[token].tsx`

5. **Update existing files:**
   - `src/features/habits/api.ts` (add Phase 5 functions)
   - `src/features/habits/types.ts` (add Phase 5 types)

6. **Test each feature:**
   - Email invite workflow
   - Real-time updates
   - Profile editing
   - Notifications center

7. **Deploy to production**

## Troubleshooting

### Emails not sending
- Check `RESEND_API_KEY` is set in Supabase Edge Functions secrets
- Check Resend account has quota remaining (100/day on free tier)
- In dev mode, check console logs (emails are logged to stdout)

### Real-time not working
- Ensure `useRealtimeHabitUpdates()` is called with the habitId
- Check Supabase project has Realtime enabled
- Verify user has permissions (RLS policies)

### Profiles not appearing
- Run migration to create `profiles` table
- Profile is auto-created if missing (see `getUserProfile`)
- Check user_id matches auth.users.id

### Invite link not working
- Check token is not expired (24h window)
- Verify user is logged in before accepting
- Check invite hasn't already been claimed

## Performance Tips

1. **Lazy load profiles:** Don't fetch all collaborators' profiles at once
   ```typescript
   // Bad
   const profiles = await Promise.all(collab.map(c => getUserProfile(c.user_id)));
   
   // Good
   const profile = useQuery({
     queryKey: ['profile', userId],
     queryFn: () => getUserProfile(userId),
   });
   ```

2. **Batch real-time subscriptions:** Reuse channel for multiple tables
   ```typescript
   // Already optimized in useRealtimeHabitUpdates()
   ```

3. **Pagination for notifications:** Only load 20 at a time
   ```typescript
   const notifications = await getNotifications(20);
   ```

## Summary

Phase 5 is production-ready and integrates cleanly with Phase 4. All features are opt-in - add what you need to your existing pages. No breaking changes to Phase 1-4 code.
