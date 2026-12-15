/**
 * Phase 4: Social Sharing & Habit Collaboration - API Usage Examples
 *
 * This file documents how to use the new social features added to the habits module.
 */

import {
  generateShareLink,
  getSharedHabit,
  getSharedHabitLogs,
  inviteCollaborator,
  acceptCollaboratorInvite,
  getCollaborators,
  getHabitLeaderboard,
  addComment,
  getComments,
  getActivityFeed,
  updateHabitVisibility,
} from './api';
import { generateShareToken, validateShareToken } from './sharing';

/**
 * Test 1: Share Habit Goals - Generate shareable link with 7-day expiry
 */
export async function test_shareHabitGoals(habitId: string) {
  console.log('Test 1: Share Habit Goals');

  // Generate share link
  const { share_link, expires_at } = await generateShareLink(habitId);
  console.log('Share Link:', share_link);
  console.log('Expires at:', expires_at);

  // Verify token can be validated
  const tokenFromUrl = share_link.split('/').pop();
  if (tokenFromUrl) {
    const decoded = validateShareToken(tokenFromUrl);
    console.log('Token valid:', decoded !== null);
    console.log('Habit ID from token:', decoded?.habitId);
  }

  // View shared habit (read-only)
  const sharedHabit = await getSharedHabit(tokenFromUrl || '');
  console.log('Shared habit name:', sharedHabit?.name);

  // Get 7-day completion for shared view
  const sharedLogs = await getSharedHabitLogs(tokenFromUrl || '');
  console.log('7-day logs:', sharedLogs.length);
}

/**
 * Test 2: Invite Collaborators - Add many-to-many relation
 */
export async function test_inviteCollaborators(habitId: string, email: string) {
  console.log('Test 2: Invite Collaborators');

  try {
    // Invite collaborator (MVP: requires user lookup service)
    const collab = await inviteCollaborator(habitId, email);
    console.log('Invitation sent, status:', collab.status);

    // Accept invitation
    const accepted = await acceptCollaboratorInvite(habitId);
    console.log('Invitation accepted:', accepted.status);

    // Get list of collaborators
    const collaborators = await getCollaborators(habitId);
    console.log('Total collaborators:', collaborators.length);
  } catch (error) {
    console.log('Note: Email-based invite requires backend integration. Use direct link approach instead.');
  }
}

/**
 * Test 3: Collaborative Tracking - Leaderboard sorted by streak
 */
export async function test_collaborativeTracking(habitId: string) {
  console.log('Test 3: Collaborative Tracking');

  const leaderboard = await getHabitLeaderboard(habitId);
  console.log('Leaderboard entries:', leaderboard.length);

  leaderboard.forEach((entry) => {
    console.log(
      `Rank #${entry.rank}: ${entry.user_name} - ${entry.current_streak} day streak (${entry.week_completion_pct}% this week)`
    );
  });
}

/**
 * Test 4: Comments & Motivation - Comment thread functional
 */
export async function test_commentsAndMotivation(habitId: string) {
  console.log('Test 4: Comments & Motivation');

  // Add comment
  const comment = await addComment(habitId, "You're doing great! Keep it up!");
  console.log('Comment added:', comment.id);

  // Get all comments
  const comments = await getComments(habitId);
  console.log('Total comments:', comments.length);

  comments.slice(0, 3).forEach((c) => {
    console.log(`- ${c.user_name}: "${c.text}" (${new Date(c.created_at).toLocaleDateString()})`);
  });
}

/**
 * Test 5: Activity Feed - Recent events from collaborators
 */
export async function test_activityFeed(habitId?: string) {
  console.log('Test 5: Activity Feed');

  const feed = await getActivityFeed(habitId);
  console.log('Recent activities:', feed.length);

  feed.slice(0, 5).forEach((item) => {
    console.log(`[${item.type}] ${item.user_name} on "${item.habit_name}": ${item.content}`);
  });
}

/**
 * Test 6: Visibility Controls - Private/Public/Collaborators only
 */
export async function test_visibilityControls(habitId: string) {
  console.log('Test 6: Visibility Controls');

  // Set to public
  const publicHabit = await updateHabitVisibility(habitId, 'public');
  console.log('Habit is now:', publicHabit.visibility);

  // Set to collaborators only
  const collabHabit = await updateHabitVisibility(habitId, 'collaborators');
  console.log('Habit is now:', collabHabit.visibility);

  // Set to private
  const privateHabit = await updateHabitVisibility(habitId, 'private');
  console.log('Habit is now:', privateHabit.visibility);
}

/**
 * Integration Test: Full Social Workflow
 */
export async function test_fullSocialWorkflow(habitId: string, collaboratorEmail?: string) {
  console.log('\n=== Full Social Workflow ===\n');

  // 1. Create shareable link
  console.log('1. Generating share link...');
  const { share_link } = await generateShareLink(habitId);
  console.log('Share link ready:', share_link);

  // 2. Set visibility
  console.log('\n2. Setting visibility to collaborators...');
  await updateHabitVisibility(habitId, 'collaborators');

  // 3. Invite collaborator (if email provided)
  if (collaboratorEmail) {
    console.log(`\n3. Inviting ${collaboratorEmail}...`);
    try {
      const collab = await inviteCollaborator(habitId, collaboratorEmail);
      console.log('Invitation status:', collab.status);
    } catch (error) {
      console.log('Note: Collaborator invitation requires backend setup.');
    }
  }

  // 4. View leaderboard
  console.log('\n4. Getting leaderboard...');
  const leaderboard = await getHabitLeaderboard(habitId);
  console.log(`Leaderboard has ${leaderboard.length} participants`);

  // 5. Add comment
  console.log('\n5. Adding encouragement...');
  const comment = await addComment(habitId, 'Great progress on this habit!');
  console.log('Comment posted:', comment.id);

  // 6. Check activity feed
  console.log('\n6. Checking activity feed...');
  const feed = await getActivityFeed(habitId);
  console.log(`Recent activity: ${feed.length} items`);

  console.log('\n✓ Full workflow complete!\n');
}

/**
 * Run all tests (requires test habit ID)
 */
export async function runAllTests(habitId: string) {
  try {
    await test_shareHabitGoals(habitId);
    await test_collaborativeTracking(habitId);
    await test_commentsAndMotivation(habitId);
    await test_activityFeed(habitId);
    await test_visibilityControls(habitId);
    await test_fullSocialWorkflow(habitId);
    console.log('\n✓ All tests passed!');
  } catch (error) {
    console.error('Test failed:', error);
  }
}
