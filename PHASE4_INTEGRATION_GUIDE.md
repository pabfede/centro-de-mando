# Phase 4 Integration Guide: Using Social Features in Your App

## Quick Start: Adding Social Features to Habits Screen

### 1. Import Components

```typescript
import { ShareModal } from '../../src/components/ShareModal';
import { CollaboratorsList } from '../../src/components/CollaboratorsList';
import { CommentsThread } from '../../src/components/CommentsThread';
import { ActivityFeed } from '../../src/components/ActivityFeed';
```

### 2. Add State Management

```typescript
const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
const [showShareModal, setShowShareModal] = useState(false);
const [activeTab, setActiveTab] = useState<'details' | 'leaderboard' | 'comments' | 'activity'>('details');
```

### 3. Render Components

```typescript
return (
  <View>
    {/* Existing habit list */}
    <FlatList
      data={habits}
      renderItem={({ item }) => (
        <Pressable onPress={() => setSelectedHabitId(item.id)}>
          <HabitCard habit={item} />
          <Button title="Share" onPress={() => setShowShareModal(true)} />
        </Pressable>
      )}
    />

    {/* Modal for sharing */}
    <ShareModal
      habitId={selectedHabitId || ''}
      habitName={habits.find(h => h.id === selectedHabitId)?.name || ''}
      visible={showShareModal}
      onClose={() => setShowShareModal(false)}
    />

    {/* Tab navigation for social features */}
    {selectedHabitId && (
      <View>
        <View style={styles.tabs}>
          <Pressable onPress={() => setActiveTab('details')}>
            <Text>Details</Text>
          </Pressable>
          <Pressable onPress={() => setActiveTab('leaderboard')}>
            <Text>Leaderboard</Text>
          </Pressable>
          <Pressable onPress={() => setActiveTab('comments')}>
            <Text>Comments</Text>
          </Pressable>
          <Pressable onPress={() => setActiveTab('activity')}>
            <Text>Activity</Text>
          </Pressable>
        </View>

        {activeTab === 'leaderboard' && (
          <CollaboratorsList habitId={selectedHabitId} />
        )}
        {activeTab === 'comments' && (
          <CommentsThread habitId={selectedHabitId} />
        )}
        {activeTab === 'activity' && (
          <ActivityFeed habitId={selectedHabitId} />
        )}
      </View>
    )}
  </View>
);
```

## Database Migration

Apply the migration to your Supabase database:

```bash
# Using Supabase CLI
supabase db push

# Or manually run the SQL from:
# supabase/migrations/20261215_add_social_habits.sql
```

## Environment Variables

Add to `.env`:

```
EXPO_PUBLIC_APP_URL=https://your-app-domain.com
EXPO_PUBLIC_SHARE_SECRET=your-secret-key-for-production
```

## Testing the Implementation

### 1. Test Share Link Generation

```typescript
import { generateShareLink, validateShareToken } from '../src/features/habits/sharing';

// Generate
const { share_link, expires_at } = await generateShareLink(habitId);
console.log(share_link); // https://app.com/share/{token}

// Validate
const token = share_link.split('/').pop();
const decoded = validateShareToken(token);
console.log(decoded); // { habitId, createdAt, exp }
```

### 2. Test Leaderboard

```typescript
import { getHabitLeaderboard } from '../src/features/habits/api';

const leaderboard = await getHabitLeaderboard(habitId);
console.log(leaderboard);
// [
//   { rank: 1, user_name: "User abc123", current_streak: 7, week_completion_pct: 100 },
//   { rank: 2, user_name: "User def456", current_streak: 5, week_completion_pct: 71 }
// ]
```

### 3. Test Comments

```typescript
import { addComment, getComments } from '../src/features/habits/api';

// Add
const comment = await addComment(habitId, 'Great job!');
console.log(comment.id);

// Get
const comments = await getComments(habitId);
comments.forEach(c => console.log(`${c.user_name}: ${c.text}`));
```

### 4. Test Activity Feed

```typescript
import { getActivityFeed } from '../src/features/habits/api';

const feed = await getActivityFeed(habitId);
feed.forEach(item => {
  console.log(`[${item.type}] ${item.user_name}: ${item.content}`);
});
```

## Detailed Integration Example: Habit Detail Modal

```typescript
// app/(tabs)/habits-detail.tsx (new file, optional)

import { Modal, View, Text, Button, FlatList } from 'react-native';
import { ShareModal } from '../../src/components/ShareModal';
import { CollaboratorsList } from '../../src/components/CollaboratorsList';
import { CommentsThread } from '../../src/components/CommentsThread';
import { ActivityFeed } from '../../src/components/ActivityFeed';
import { useState } from 'react';

export default function HabitDetailModal({ habit, visible, onClose }) {
  const [showShare, setShowShare] = useState(false);
  const [tab, setTab] = useState('details');

  return (
    <Modal visible={visible} animationType="slide">
      <View style={{ flex: 1, padding: 20 }}>
        <Text style={{ fontSize: 24, fontWeight: 'bold' }}>{habit?.name}</Text>
        <Text style={{ fontSize: 14, color: '#666' }}>{habit?.description}</Text>

        {/* Tabs */}
        <View style={{ flexDirection: 'row', marginVertical: 15 }}>
          {['details', 'leaderboard', 'comments', 'activity'].map(tabName => (
            <Button
              key={tabName}
              title={tabName}
              onPress={() => setTab(tabName)}
              color={tab === tabName ? '#007AFF' : '#ccc'}
            />
          ))}
        </View>

        {/* Tab Content */}
        <View style={{ flex: 1 }}>
          {tab === 'details' && (
            <View>
              <Text>Streak: {habit?.streak_count}</Text>
              <Button title="Share" onPress={() => setShowShare(true)} />
            </View>
          )}
          {tab === 'leaderboard' && <CollaboratorsList habitId={habit?.id} />}
          {tab === 'comments' && <CommentsThread habitId={habit?.id} />}
          {tab === 'activity' && <ActivityFeed habitId={habit?.id} />}
        </View>

        <Button title="Close" onPress={onClose} />
      </View>

      <ShareModal
        habitId={habit?.id}
        habitName={habit?.name}
        visible={showShare}
        onClose={() => setShowShare(false)}
      />
    </Modal>
  );
}
```

## Customization

### Change Polling Interval

In `CollaboratorsList`, `CommentsThread`, `ActivityFeed`:

```typescript
// Default: 30000ms (30 seconds)
// Change to:
const interval = setInterval(loadData, 10000); // 10 seconds
```

### Customize Leaderboard Display

Edit `src/components/CollaboratorsList.tsx`:

```typescript
// Add custom styling, colors, icons, etc.
<Text style={styles.streak}>🔥 {item.current_streak}</Text>
```

### Add Notification Sound

After comments/joins, play a sound:

```typescript
import { Audio } from 'expo-av';

const handleNewComment = async () => {
  await Audio.Sound.createAsync(require('./notification.mp3')).then(({ sound }) => sound.playAsync());
};
```

## Performance Optimization

### 1. Implement Virtual Lists for Large Leaderboards

```typescript
import { FlatList, WindowedList } from 'react-native-virtualized-view';

// Replace FlatList with WindowedList for 100+ items
<WindowedList
  data={leaderboard}
  renderItem={renderLeaderboardItem}
  keyExtractor={item => item.user_id}
  windowSize={10}
/>
```

### 2. Add Result Caching

```typescript
import { useQuery } from '@tanstack/react-query';

const { data: leaderboard } = useQuery({
  queryKey: ['leaderboard', habitId],
  queryFn: () => getHabitLeaderboard(habitId),
  staleTime: 60000, // Cache for 60 seconds
});
```

### 3. Debounce Polling

```typescript
import { useCallback, useRef } from 'react';

const refetch = useCallback(
  debounce(() => loadData(), 1000),
  []
);
```

## Production Checklist

- [ ] Replace base64 share tokens with real JWT (use `jsonwebtoken` package)
- [ ] Implement email invites via Supabase Edge Function
- [ ] Add user profiles table (store display names, avatars)
- [ ] Set up Supabase Realtime for live updates instead of polling
- [ ] Add error boundaries around social components
- [ ] Add analytics tracking for social actions
- [ ] Set up crash reporting for failed API calls
- [ ] Add rate limiting on comments/shares
- [ ] Implement content moderation for comments
- [ ] Add user blocking/reporting features
- [ ] Test share link expiry (wait 7 days or mock time)
- [ ] Test RLS policies with multiple users
- [ ] Load test leaderboard with 1000+ collaborators

## Troubleshooting

### Share link not working

```typescript
// Check token encoding/decoding
const token = 'your-token';
const decoded = validateShareToken(token);
console.log('Decoded:', decoded);
console.log('Expired:', decoded?.exp < Math.floor(Date.now() / 1000));
```

### Leaderboard showing wrong data

```typescript
// Verify habit_collaborators table has 'accepted' status
const { data } = await supabase
  .from('habit_collaborators')
  .select('*')
  .eq('habit_id', habitId);
console.log('Collaborators:', data);
```

### Comments not appearing

```typescript
// Check RLS policy allows viewing comments
const { data } = await supabase
  .from('habit_comments')
  .select('*')
  .eq('habit_id', habitId);
console.log('Comments:', data);
```

## Support

For issues or questions:
1. Check `PHASE4_IMPLEMENTATION.md` for architecture details
2. Review `src/features/habits/social.test.ts` for API examples
3. Test in development with logging enabled
4. Check Supabase logs for database errors

---

**Last Updated:** 2026-12-15  
**Next Phase:** Phase 5 (IA avanzada - Advanced AI, real-time updates, user profiles)
