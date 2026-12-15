import { supabase } from '../../lib/supabase';
import type { Habit, HabitLog, HabitWithTodayLog, WeeklyStats, StreakInfo, WeeklyStatsDetail, MonthlyStatsDetail, HabitComparisonResult } from './types';
import { calculateStreaks, calculateWeeklyStatsDetail, calculateMonthlyStatsDetail, normalizeHabitsForComparison } from './stats';

export async function listHabits(): Promise<Habit[]> {
  const { data, error } = await supabase.from('habits').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getHabitsWithTodayLogs(): Promise<HabitWithTodayLog[]> {
  const habits = await listHabits();
  const today = new Date().toISOString().split('T')[0];

  const logs = await Promise.all(
    habits.map(async (h) => {
      const { data } = await supabase
        .from('habit_logs')
        .select('*')
        .eq('habit_id', h.id)
        .eq('logged_date', today)
        .single();
      return { ...h, today_log: data || undefined };
    })
  );
  return logs;
}

export async function createHabit(name: string, description: string, category: string): Promise<Habit> {
  const { data, error } = await supabase
    .from('habits')
    .insert({ name, description, category })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function logHabit(habitId: string, completed: boolean, notes?: string): Promise<HabitLog> {
  const today = new Date().toISOString().split('T')[0];
  const { data, error } = await supabase
    .from('habit_logs')
    .upsert({ habit_id: habitId, logged_date: today, completed, notes }, { onConflict: 'habit_id,logged_date' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getWeeklyStats(habitId: string): Promise<WeeklyStats> {
  const today = new Date();
  const weekAgo = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('habit_logs')
    .select('completed')
    .eq('habit_id', habitId)
    .gte('logged_date', weekAgo)
    .lte('logged_date', today.toISOString().split('T')[0]);

  if (error) throw error;

  const completed = (data || []).filter((log) => log.completed).length;
  const total = (data || []).length || 7;
  const pct = Math.round((completed / total) * 100);

  return { habit_id: habitId, week_completion_pct: pct };
}

export async function deleteHabit(habitId: string): Promise<void> {
  const { error } = await supabase.from('habits').delete().eq('id', habitId);
  if (error) throw error;
}

export async function getHabitStreak(habitId: string): Promise<StreakInfo> {
  const { data, error } = await supabase
    .from('habit_logs')
    .select('*')
    .eq('habit_id', habitId)
    .order('logged_date', { ascending: true });

  if (error) throw error;

  return calculateStreaks(data || []);
}

export async function getHabitWeeklyStats(habitId: string): Promise<WeeklyStatsDetail> {
  const { data, error } = await supabase
    .from('habit_logs')
    .select('*')
    .eq('habit_id', habitId)
    .gte('logged_date', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0])
    .order('logged_date', { ascending: true });

  if (error) throw error;

  return calculateWeeklyStatsDetail(data || []);
}

export async function getHabitMonthlyStats(habitId: string, year: number, month: number): Promise<MonthlyStatsDetail> {
  const { data, error } = await supabase
    .from('habit_logs')
    .select('*')
    .eq('habit_id', habitId)
    .gte('logged_date', `${year}-${String(month).padStart(2, '0')}-01`)
    .lt('logged_date', `${year}-${String(month + 1).padStart(2, '0')}-01`)
    .order('logged_date', { ascending: true });

  if (error) throw error;

  return calculateMonthlyStatsDetail(data || [], year, month);
}

export async function compareHabits(habitIds: string[]): Promise<HabitComparisonResult[]> {
  const habitsWithLogs = await Promise.all(
    habitIds.map(async (id) => {
      const { data: habit } = await supabase.from('habits').select('*').eq('id', id).single();
      const { data: logs } = await supabase
        .from('habit_logs')
        .select('*')
        .eq('habit_id', id)
        .gte('logged_date', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0])
        .order('logged_date', { ascending: true });
      return { habit: habit || { id, name: 'Unknown' }, logs: logs || [] };
    })
  );

  return normalizeHabitsForComparison(habitsWithLogs);
}
