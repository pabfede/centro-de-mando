import { useEffect, useCallback } from 'react';
import { QueryClient, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';

/**
 * Subscribe to real-time updates for a habit.
 * Automatically invalidates React Query caches when updates occur.
 */
export function useRealtimeHabitUpdates(habitId: string | null) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!habitId) return;

    // Subscribe to habit log changes
    const logsSubscription = supabase
      .channel(`habit-logs:${habitId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'habit_logs', filter: `habit_id=eq.${habitId}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['habitLogs', habitId] });
        queryClient.invalidateQueries({ queryKey: ['weeklyStats', habitId] });
        queryClient.invalidateQueries({ queryKey: ['habitStreak', habitId] });
        queryClient.invalidateQueries({ queryKey: ['leaderboard', habitId] });
      })
      .subscribe();

    // Subscribe to comment changes
    const commentsSubscription = supabase
      .channel(`habit-comments:${habitId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'habit_comments', filter: `habit_id=eq.${habitId}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['comments', habitId] });
        queryClient.invalidateQueries({ queryKey: ['activityFeed', habitId] });
      })
      .subscribe();

    // Subscribe to collaborator changes
    const collabSubscription = supabase
      .channel(`habit-collaborators:${habitId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'habit_collaborators', filter: `habit_id=eq.${habitId}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['collaborators', habitId] });
        queryClient.invalidateQueries({ queryKey: ['leaderboard', habitId] });
      })
      .subscribe();

    return () => {
      logsSubscription.unsubscribe();
      commentsSubscription.unsubscribe();
      collabSubscription.unsubscribe();
    };
  }, [habitId, queryClient]);
}

/**
 * Subscribe to real-time updates for all habits.
 * Invalidates list queries when changes occur.
 */
export function useRealtimeHabitsUpdates() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const habitsSubscription = supabase
      .channel('habits-all')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'habits' }, () => {
        queryClient.invalidateQueries({ queryKey: ['habits'] });
        queryClient.invalidateQueries({ queryKey: ['habitsWithTodayLogs'] });
      })
      .subscribe();

    return () => {
      habitsSubscription.unsubscribe();
    };
  }, [queryClient]);
}
