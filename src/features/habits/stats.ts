import type { HabitLog } from './types';

export interface StreakInfo {
  current_streak: number;
  longest_streak: number;
  last_logged: string | null;
}

export interface DailyCompletion {
  date: string;
  completed: boolean;
  day_of_week: string;
}

export interface WeeklyStatsDetail {
  days: DailyCompletion[];
  completion_pct: number;
  best_day: string | null;
  worst_day: string | null;
  trend: 'up' | 'down' | 'flat';
}

export interface MonthlyStatsDetail {
  weeks: Array<{
    week_num: number;
    start_date: string;
    completion_pct: number;
    days_completed: number;
  }>;
  month_completion_pct: number;
  month_over_month_change: number;
}

export interface HabitComparisonResult {
  habit_id: string;
  habit_name: string;
  week_completion_pct: number;
  total_completions: number;
  streak: number;
}

// Calculate current and longest streaks from logs
export function calculateStreaks(logs: HabitLog[]): StreakInfo {
  if (logs.length === 0) {
    return { current_streak: 0, longest_streak: 0, last_logged: null };
  }

  const sortedLogs = [...logs].sort((a, b) => a.logged_date.localeCompare(b.logged_date));
  const completedLogs = sortedLogs.filter((log) => log.completed);

  if (completedLogs.length === 0) {
    return { current_streak: 0, longest_streak: 0, last_logged: null };
  }

  let currentStreak = 0;
  let longestStreak = 0;
  let tempStreak = 0;
  let lastLoggedDate = completedLogs[0].logged_date;

  for (let i = 0; i < completedLogs.length; i++) {
    const current = new Date(completedLogs[i].logged_date);
    const prev = i > 0 ? new Date(completedLogs[i - 1].logged_date) : null;

    if (prev === null) {
      tempStreak = 1;
    } else {
      const dayDiff = Math.floor((current.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
      if (dayDiff === 1) {
        tempStreak += 1;
      } else {
        longestStreak = Math.max(longestStreak, tempStreak);
        tempStreak = 1;
      }
    }
  }
  longestStreak = Math.max(longestStreak, tempStreak);

  // Check if current streak extends to today (or today is complete)
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lastCompleted = new Date(completedLogs[completedLogs.length - 1].logged_date);
  lastCompleted.setHours(0, 0, 0, 0);

  const daysSinceLastCompletion = Math.floor((today.getTime() - lastCompleted.getTime()) / (1000 * 60 * 60 * 24));

  if (daysSinceLastCompletion <= 1) {
    currentStreak = tempStreak;
  } else {
    currentStreak = 0;
  }

  return {
    current_streak: currentStreak,
    longest_streak: longestStreak,
    last_logged: completedLogs[completedLogs.length - 1].logged_date,
  };
}

// Get 7-day rolling window stats with detailed day-by-day breakdown
export function calculateWeeklyStatsDetail(logs: HabitLog[]): WeeklyStatsDetail {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const days: DailyCompletion[] = [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  let completedCount = 0;

  for (let i = 6; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];

    const log = logs.find((l) => l.logged_date === dateStr);
    const completed = log?.completed ?? false;
    const dayOfWeek = dayNames[date.getDay()];

    if (completed) completedCount++;

    days.push({ date: dateStr, completed, day_of_week: dayOfWeek });
  }

  const completionPct = Math.round((completedCount / 7) * 100);
  const bestDay = findBestDay(days);
  const worstDay = findWorstDay(days);
  const trend = calculateTrend(days);

  return { days, completion_pct: completionPct, best_day: bestDay, worst_day: worstDay, trend };
}

// Get 30-day calendar stats grouped by week
export function calculateMonthlyStatsDetail(logs: HabitLog[], year: number, month: number): MonthlyStatsDetail {
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0);
  const weeks: MonthlyStatsDetail['weeks'] = [];

  let weekNum = 0;
  let weekStart = new Date(startDate);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay()); // Start from Sunday

  while (weekStart <= endDate) {
    weekNum++;
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);

    let daysCompleted = 0;
    let daysInWeek = 0;

    for (let i = 0; i < 7; i++) {
      const date = new Date(weekStart);
      date.setDate(date.getDate() + i);

      if (date.getMonth() === month - 1 || (i === 0 && date < startDate)) {
        const dateStr = date.toISOString().split('T')[0];
        const log = logs.find((l) => l.logged_date === dateStr);

        if (date >= startDate && date <= endDate) {
          daysInWeek++;
          if (log?.completed) daysCompleted++;
        }
      }
    }

    if (daysInWeek > 0) {
      weeks.push({
        week_num: weekNum,
        start_date: weekStart.toISOString().split('T')[0],
        completion_pct: Math.round((daysCompleted / daysInWeek) * 100),
        days_completed: daysCompleted,
      });
    }

    weekStart.setDate(weekStart.getDate() + 7);
  }

  const totalDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const logsInMonth = logs.filter((l) => {
    const logDate = new Date(l.logged_date);
    return logDate.getMonth() === month - 1 && logDate.getFullYear() === year && l.completed;
  });

  const monthCompletionPct = Math.round((logsInMonth.length / totalDays) * 100);

  // Calculate month-over-month change (simple: compare same month previous year)
  const monthOverMonthChange = 0; // Placeholder; would need previous year's data

  return { weeks, month_completion_pct: monthCompletionPct, month_over_month_change: monthOverMonthChange };
}

// Helper: find best performing day of week in a week
function findBestDay(days: DailyCompletion[]): string | null {
  const dayGroups: Record<string, number> = {};

  days.forEach((d) => {
    if (d.completed) {
      dayGroups[d.day_of_week] = (dayGroups[d.day_of_week] || 0) + 1;
    }
  });

  if (Object.keys(dayGroups).length === 0) return null;
  return Object.keys(dayGroups).reduce((a, b) => (dayGroups[a] > dayGroups[b] ? a : b));
}

// Helper: find worst performing day
function findWorstDay(days: DailyCompletion[]): string | null {
  const dayGroups: Record<string, { completed: number; total: number }> = {};

  days.forEach((d) => {
    if (!dayGroups[d.day_of_week]) {
      dayGroups[d.day_of_week] = { completed: 0, total: 0 };
    }
    dayGroups[d.day_of_week].total++;
    if (d.completed) dayGroups[d.day_of_week].completed++;
  });

  let worstDay: string | null = null;
  let worstRatio = 1;

  for (const [day, counts] of Object.entries(dayGroups)) {
    const ratio = counts.completed / counts.total;
    if (ratio < worstRatio) {
      worstRatio = ratio;
      worstDay = day;
    }
  }

  return worstDay;
}

// Helper: calculate trend direction
function calculateTrend(days: DailyCompletion[]): 'up' | 'down' | 'flat' {
  if (days.length < 2) return 'flat';

  const firstHalf = days.slice(0, Math.floor(days.length / 2)).filter((d) => d.completed).length;
  const secondHalf = days.slice(Math.floor(days.length / 2)).filter((d) => d.completed).length;

  if (secondHalf > firstHalf) return 'up';
  if (secondHalf < firstHalf) return 'down';
  return 'flat';
}

// Normalize habit data for comparison
export function normalizeHabitsForComparison(
  habitsWithLogs: Array<{ habit: { id: string; name: string }; logs: HabitLog[] }>
): HabitComparisonResult[] {
  return habitsWithLogs.map(({ habit, logs }) => {
    const weekStats = calculateWeeklyStatsDetail(logs);
    const streaks = calculateStreaks(logs);
    const totalCompletions = logs.filter((l) => l.completed).length;

    return {
      habit_id: habit.id,
      habit_name: habit.name,
      week_completion_pct: weekStats.completion_pct,
      total_completions: totalCompletions,
      streak: streaks.current_streak,
    };
  });
}
