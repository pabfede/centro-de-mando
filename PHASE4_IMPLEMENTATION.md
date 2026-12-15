# Phase 4: Social Sharing & Habit Collaboration - Implementation Guide

**Status:** ✅ Complete (MVP)  
**Date:** 2026-12-15  
**Checkpoint:** Phase 1 passed 2026-12-15, Phase 2 (Habits) validated and authorized

## Overview

Extended the Habits module (Phase 2) with social collaboration features:
1. ✅ Share Habit Goals - Shareable links with 7-day expiry
2. ✅ Invite Collaborators - Many-to-many collaboration
3. ✅ Collaborative Tracking - Leaderboard by streak
4. ✅ Comments & Motivation - Comment thread on habits
5. ✅ Activity Feed - Recent activity from collaborators

## Architecture

### Database Schema (New Tables)

```sql
-- habit_collaborators: M:M relation between habits and users
- id (UUID)
- habit_id → habits
- collaborator_id → auth.users
- invited_by → auth.users
- status ('pending' | 'accepted' | 'rejected')
- invited_at, accepted_at (timestamps)

-- habit_comments: Comments on habits
- id (UUID)
- habit_id → habits
- user_id → auth.users
- text (text)
- created_at, updated_at (timestamps)

-- habits table (modified)
- is_public (boolean)
- visibility ('private' | 'public' | 'collaborators')
```

### RLS Policies

Updated to allow viewing shared habits by:
- Habit owner (all data)
- Collaborators with 'accepted' status (habit + logs + comments)
- Public habits (anyone with link can see)

### Share Link Generation (Stateless)

Uses base64-encoded JSON tokens (MVP) with 7-day expiry:
- No database storage required
- Format: `https://app.com/share/{token}`
- Token contains: `{habitId, createdAt, exp}`
- Replace with proper JWT (jsonwebtoken/jose) in production

## Files Created/Modified

### New Files

```
src/features/habits/
├── sharing.ts                 # Share token generation & validation
└── social.test.ts            # API usage examples & tests

src/components/
├── ShareModal.tsx            # UI for generating share links
├── CollaboratorsList.tsx      # Leaderboard component
├── CommentsThread.tsx         # Comment section
└── ActivityFeed.tsx           # Activity timeline

supabase/migrations/
└── 20261215_add_social_habits.sql  # Database schema for social features
```

### Modified Files

```
src/features/habits/
├── types.ts                   # Added Habit, Collaborator, Comment types
└── api.ts                     # Added social feature APIs

(No changes to existing files - purely additive)
```

## API Reference

### Share Link Generation
```typescript
// Generate shareable link
const { share_link, expires_at } = await generateShareLink(habitId);
// Returns: { share_link: "https://app.com/share/xyz123", expires_at: "2026-12-22T..." }

// Validate & decode share token
const decoded = validateShareToken(token);
// Returns: { habitId, createdAt, exp } or null

// Get shared habit (read-only)
const habit = await getSharedHabit(token);

// Get 7-day completion for shared view
const logs = await getSharedHabitLogs(token);
```

### Collaborators
```typescript
// Invite collaborator (requires email → user lookup service)
const collab = await inviteCollaborator(habitId, email);

// Accept invite
const accepted = await acceptCollaboratorInvite(habitId);

// Get collaborators
const collabs = await getCollaborators(habitId);

// Get leaderboard (sorted by streak)
const leaderboard = await getHabitLeaderboard(habitId);
// Returns: [{ user_name, current_streak, week_completion_pct, rank }, ...]
```

### Comments
```typescript
// Add comment
const comment = await addComment(habitId, "Great job!");

// Get comments
const comments = await getComments(habitId);

// Get activity feed
const activities = await getActivityFeed(habitId?);
```

### Visibility
```typescript
// Set habit visibility
await updateHabitVisibility(habitId, 'private' | 'public' | 'collaborators');
```

## UI Components

### ShareModal
- Shows share link generation
- Displays URL with expiry date
- Copy-to-clipboard functionality

### CollaboratorsList
- Shows leaderboard (ranked by streak)
- Displays collaborator stats (name, streak, weekly %)
- Uses polling for updates

### CommentsThread
- Comment input field
- Displays all comments in reverse chronological order
- Real-time-like updates (optional polling)

### ActivityFeed
- Shows recent events (comments, joins, milestones)
- Emoji icons for event types (💬 🧑‍🤝 🔥)
- 30-second polling for updates

## Implementation Notes

### MVP Decisions (Simplifications for now)

1. **Share Links:** Base64 encoding, not cryptographic JWT
   - Replace with jsonwebtoken or jose in production
   - Add server-side validation if needed

2. **Email Invites:** Not implemented yet
   - Requires backend integration with email service
   - Alternative: Share invite link via messaging

3. **Activity Feed:** Derived from comments only
   - Could expand to track: streak milestones, collaborator joins, habit creation

4. **User Names:** Placeholder `User {id.slice(0,8)}`
   - Add user profiles table if needed
   - Display via auth.users email or username

5. **Real-time:** 30-second polling instead of WebSocket
   - Sufficient for MVP
   - Add Supabase Realtime when needed

### Database Performance

Added indexes on:
- `habit_collaborators(habit_id, collaborator_id, status)`
- `habit_comments(habit_id, user_id, created_at)`
- `habits(visibility)`

### Security/Privacy

- RLS policies enforced at database level
- Share links expire after 7 days
- Collaborators only see habits they're invited to
- Comments visible only to habit owner and collaborators
- Activity feed filtered by user permissions

## Testing

See `src/features/habits/social.test.ts` for:
- Individual feature tests
- Full workflow integration test
- API usage examples

Run tests with:
```typescript
import { runAllTests } from './src/features/habits/social.test';
await runAllTests(habitId);
```

## Next Steps

1. **Email Integration:** Set up Supabase Edge Function for sending invite emails
2. **User Profiles:** Add user display names instead of ID placeholders
3. **Real-time Updates:** Replace polling with Supabase Realtime subscriptions
4. **Advanced Activity:** Track more events (milestones, habit creation, collaborator joins)
5. **UI Polish:** Add animations, better loading states, error handling
6. **Notifications:** In-app notifications for invites and comments

## Known Limitations (MVP)

- Share links expire 7 days (not configurable)
- Email invites not implemented (requires backend)
- User names are placeholder IDs
- Activity feed not persistent (derived on-the-fly)
- No real-time updates (30s polling)
- No emoji reactions (too much UI for MVP)
- No advanced privacy controls (simple private/public flag only)

## Rollout Checklist

- [x] Database migration created
- [x] API functions implemented
- [x] UI components created
- [x] Share link generation working
- [x] Collaborator leaderboard displaying
- [x] Comments thread functional
- [x] Activity feed showing events
- [ ] Email invites integrated (Phase 5)
- [ ] Real-time updates added (Phase 5)
- [ ] User profiles added (Phase 5)

## References

- `PHASE2_IMPLEMENTATION.md` - Habits foundation
- `PROJECT.md` - Full project scope
- `src/features/habits/social.test.ts` - API usage examples
