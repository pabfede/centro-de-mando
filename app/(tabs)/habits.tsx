import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Button,
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  getHabitsWithTodayLogs,
  getWeeklyStats,
  logHabit,
  createHabit,
  deleteHabit,
  getHabitStreak,
  getHabitWeeklyStats,
  getHabitMonthlyStats,
  compareHabits,
  checkAndSendMilestoneNotifications,
  toggleSaveHabit,
  getSavedHabits,
} from '../../src/features/habits/api';
import type { HabitWithTodayLog, WeeklyStats, StreakInfo, WeeklyStatsDetail, MonthlyStatsDetail, HabitComparisonResult } from '../../src/features/habits/types';
import { StreakBadge } from '../../src/components/StreakBadge';
import { HeatmapCard } from '../../src/components/HeatmapCard';
import { MonthlyCalendar } from '../../src/components/MonthlyCalendar';
import { HabitComparison } from '../../src/components/HabitComparison';
import { ExportModal } from '../../src/components/ExportModal';
import { SyncStatus } from '../../src/components/SyncStatus';
import { usePushNotifications } from '../../src/hooks/usePushNotifications';

export default function HabitsScreen() {
  const queryClient = useQueryClient();
  const { width } = Dimensions.get('window');
  const isTablet = width >= 768;
  const isDesktop = width >= 1024;

  const [addingHabit, setAddingHabit] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [showStats, setShowStats] = useState(false);
  const [showReadingList, setShowReadingList] = useState(false);
  const [statsTab, setStatsTab] = useState<'weekly' | 'monthly' | 'comparison'>('weekly');
  const [selectedHabitIdForStats, setSelectedHabitIdForStats] = useState<string | null>(null);
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  });
  const [showExportModal, setShowExportModal] = useState(false);
  const [syncStatus, setSyncStatus] = useState({ syncing: false, isOnline: true });

  // Push notifications setup
  const { requestPermissionAndRegister } = usePushNotifications();

  const { data: habits = [], isLoading } = useQuery({
    queryKey: ['habits_with_logs'],
    queryFn: getHabitsWithTodayLogs,
  });

  const { data: savedHabits = [] } = useQuery({
    queryKey: ['saved_habits'],
    queryFn: getSavedHabits,
  });

  // Save habit mutation
  const saveHabitMutation = useMutation({
    mutationFn: (data: { habitId: string; save: boolean }) => toggleSaveHabit(data.habitId, data.save),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habits_with_logs', 'saved_habits'] });
    },
  });

  const { data: weeklyStats = {} } = useQuery({
    queryKey: ['weekly_stats', habits.map((h) => h.id).join(',')],
    queryFn: async () => {
      const stats = await Promise.all(habits.map((h) => getWeeklyStats(h.id)));
      return Object.fromEntries(stats.map((s) => [s.habit_id, s.week_completion_pct]));
    },
    enabled: habits.length > 0,
  });

  // Streaks for all habits (displayed on cards)
  const { data: streaks = {} } = useQuery({
    queryKey: ['habit_streaks', habits.map((h) => h.id).join(',')],
    queryFn: async () => {
      const streakData = await Promise.all(habits.map((h) => getHabitStreak(h.id)));
      return Object.fromEntries(streakData.map((s, idx) => [habits[idx].id, s]));
    },
    enabled: habits.length > 0,
  });

  // Weekly stats detail for selected habit (statistics tab)
  const { data: weeklyStatsDetail, isLoading: loadingWeekly } = useQuery({
    queryKey: ['weekly_stats_detail', selectedHabitIdForStats],
    queryFn: () => (selectedHabitIdForStats ? getHabitWeeklyStats(selectedHabitIdForStats) : Promise.resolve(null)),
    enabled: statsTab === 'weekly' && selectedHabitIdForStats !== null,
  });

  // Monthly stats detail
  const { data: monthlyStatsDetail, isLoading: loadingMonthly } = useQuery({
    queryKey: ['monthly_stats_detail', selectedHabitIdForStats, currentMonth.year, currentMonth.month],
    queryFn: () =>
      selectedHabitIdForStats ? getHabitMonthlyStats(selectedHabitIdForStats, currentMonth.year, currentMonth.month) : Promise.resolve(null),
    enabled: statsTab === 'monthly' && selectedHabitIdForStats !== null,
  });

  // Comparison data
  const { data: comparisonData, isLoading: loadingComparison } = useQuery({
    queryKey: ['comparison', habits.map((h) => h.id).join(',')],
    queryFn: () => (habits.length >= 2 ? compareHabits(habits.map((h) => h.id)) : Promise.resolve([])),
    enabled: statsTab === 'comparison' && habits.length >= 2,
  });

  const [fadeAnims] = useState(() => habits.map(() => new Animated.Value(0)));

  // Register push notifications on first load
  useEffect(() => {
    requestPermissionAndRegister().catch(console.error);
  }, []);

  useEffect(() => {
    habits.forEach((_, idx) => {
      Animated.timing(fadeAnims[idx], { toValue: 1, duration: 300, useNativeDriver: true }).start();
    });
  }, [habits, fadeAnims]);

  async function handleAddHabit() {
    if (!newHabitName.trim()) return;
    await createHabit(newHabitName.trim(), '', 'general');
    setNewHabitName('');
    setAddingHabit(false);
    queryClient.invalidateQueries({ queryKey: ['habits_with_logs'] });
  }

  async function handleToggleLog(habitId: string, completed: boolean) {
    await logHabit(habitId, !completed);
    queryClient.invalidateQueries({ queryKey: ['habits_with_logs', 'weekly_stats'] });
    // Check for milestone notifications
    if (!completed) {
      await checkAndSendMilestoneNotifications(habitId).catch(console.error);
    }
  }

  async function handleDeleteHabit(habitId: string) {
    await deleteHabit(habitId);
    queryClient.invalidateQueries({ queryKey: ['habits_with_logs'] });
  }

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const renderHabitCard = (habit: HabitWithTodayLog, idx: number) => {
    const isCompleted = habit.today_log?.completed ?? false;
    const weekPct = (weeklyStats as Record<string, number>)[habit.id] ?? 0;
    const streak = (streaks as Record<string, StreakInfo>)[habit.id];
    const fadeAnim = fadeAnims[idx] || new Animated.Value(1);
    const isSaved = (habit as any).is_saved ?? false;

    return (
      <Animated.View key={habit.id} style={[{ opacity: fadeAnim }, { marginBottom: 12 }]}>
        <Pressable
          onLongPress={() => handleDeleteHabit(habit.id)}
          onPress={() => {
            setSelectedHabitIdForStats(habit.id);
            setStatsTab('weekly');
          }}
          style={[styles.card, isCompleted && styles.cardCompleted]}
        >
          <View style={styles.cardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{habit.name}</Text>
              {streak && streak.current_streak > 0 && (
                <View style={{ marginTop: 4 }}>
                  <StreakBadge streak={streak.current_streak} size="small" />
                </View>
              )}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Pressable
                onPress={() => saveHabitMutation.mutate({ habitId: habit.id, save: !isSaved })}
                style={styles.saveButton}
              >
                <Text style={styles.saveButtonText}>{isSaved ? '✓' : '♡'}</Text>
              </Pressable>
              <Pressable
                onPress={() => handleToggleLog(habit.id, isCompleted)}
                style={[styles.checkbox, isCompleted && styles.checkboxChecked]}
              >
                <Text style={styles.checkboxText}>{isCompleted ? '✓' : ''}</Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.barContainer}>
            <View style={[styles.bar, { width: `${weekPct}%` }]} />
          </View>
          <Text style={styles.statText}>{weekPct}% esta semana</Text>
        </Pressable>
      </Animated.View>
    );
  };

  const renderStatsContent = () => {
    if (statsTab === 'weekly' && selectedHabitIdForStats && weeklyStatsDetail) {
      const habit = habits.find((h) => h.id === selectedHabitIdForStats);
      return <HeatmapCard habitName={habit?.name || 'Hábito'} stats={weeklyStatsDetail} />;
    }

    if (statsTab === 'monthly' && selectedHabitIdForStats && monthlyStatsDetail) {
      const habit = habits.find((h) => h.id === selectedHabitIdForStats);
      return <MonthlyCalendar habitName={habit?.name || 'Hábito'} stats={monthlyStatsDetail} />;
    }

    if (statsTab === 'comparison' && comparisonData && comparisonData.length > 0) {
      return <HabitComparison habits={comparisonData} />;
    }

    return null;
  };

  const contentView = (
    <View>
      <View style={styles.headerContainer}>
        <Text style={styles.title}>Hábitos</Text>
        <Pressable style={styles.exportButton} onPress={() => setShowExportModal(true)}>
          <Text style={styles.exportButtonText}>📥 Exportar</Text>
        </Pressable>
      </View>

      <SyncStatus isOnline={syncStatus.isOnline} syncing={syncStatus.syncing} failedCount={0} />

      {/* Tabs for toggling between habits, reading list, and statistics */}
      <View style={styles.tabsContainer}>
        <Pressable
          onPress={() => {
            setShowStats(false);
            setShowReadingList(false);
          }}
          style={[styles.tab, !showStats && !showReadingList ? styles.tabActive : styles.tabInactive]}
        >
          <Text style={[styles.tabText, !showStats && !showReadingList ? styles.tabTextActive : {}]}>Mis Hábitos</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            setShowStats(false);
            setShowReadingList(true);
          }}
          style={[styles.tab, showReadingList ? styles.tabActive : styles.tabInactive]}
        >
          <Text style={[styles.tabText, showReadingList ? styles.tabTextActive : {}]}>
            Lectura ({savedHabits.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            setShowStats(true);
            setShowReadingList(false);
            if (!selectedHabitIdForStats && habits.length > 0) {
              setSelectedHabitIdForStats(habits[0].id);
            }
          }}
          style={[styles.tab, showStats ? styles.tabActive : styles.tabInactive]}
        >
          <Text style={[styles.tabText, showStats ? styles.tabTextActive : {}]}>Estadísticas</Text>
        </Pressable>
      </View>

      {/* Main content - habits, reading list, or statistics */}
      {showReadingList ? (
        <>
          {savedHabits.length === 0 ? (
            <Text style={styles.empty}>No hay hábitos guardados. ♡ algunos para tu lista de lectura</Text>
          ) : (
            <View style={isDesktop ? styles.gridDesktop : isTablet ? styles.gridTablet : styles.gridMobile}>
              {savedHabits.map((h, idx) => renderHabitCard(h as HabitWithTodayLog, idx))}
            </View>
          )}
        </>
      ) : !showStats ? (
        <>
          {habits.length === 0 ? (
            <Text style={styles.empty}>Comienza añadiendo tu primer hábito</Text>
          ) : (
            <View style={isDesktop ? styles.gridDesktop : isTablet ? styles.gridTablet : styles.gridMobile}>
              {habits.map((h, idx) => renderHabitCard(h, idx))}
            </View>
          )}

          {addingHabit && (
            <View style={styles.addHabitForm}>
              <TextInput
                autoFocus
                style={styles.addInput}
                placeholder="Nombre del hábito"
                value={newHabitName}
                onChangeText={setNewHabitName}
                onSubmitEditing={handleAddHabit}
              />
              <Button title="Crear" onPress={handleAddHabit} />
            </View>
          )}

          {!addingHabit && (
            <Pressable style={styles.addButton} onPress={() => setAddingHabit(true)}>
              <Text style={styles.addButtonText}>+ Nuevo hábito</Text>
            </Pressable>
          )}
        </>
      ) : (
        <>
          {/* Statistics view */}
          <View style={styles.statsSubTabs}>
            <Pressable
              onPress={() => setStatsTab('weekly')}
              style={[styles.subTab, statsTab === 'weekly' && styles.subTabActive]}
            >
              <Text style={[styles.subTabText, statsTab === 'weekly' && styles.subTabTextActive]}>Semanal</Text>
            </Pressable>
            <Pressable
              onPress={() => setStatsTab('monthly')}
              style={[styles.subTab, statsTab === 'monthly' && styles.subTabActive]}
            >
              <Text style={[styles.subTabText, statsTab === 'monthly' && styles.subTabTextActive]}>Mensual</Text>
            </Pressable>
            <Pressable
              onPress={() => setStatsTab('comparison')}
              style={[styles.subTab, statsTab === 'comparison' && styles.subTabActive]}
            >
              <Text style={[styles.subTabText, statsTab === 'comparison' && styles.subTabTextActive]}>Comparar</Text>
            </Pressable>
          </View>

          {/* Habit selector for weekly/monthly views */}
          {(statsTab === 'weekly' || statsTab === 'monthly') && habits.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.habitSelector}>
              {habits.map((h) => (
                <Pressable
                  key={h.id}
                  onPress={() => setSelectedHabitIdForStats(h.id)}
                  style={[
                    styles.habitSelectorItem,
                    selectedHabitIdForStats === h.id && styles.habitSelectorItemActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.habitSelectorText,
                      selectedHabitIdForStats === h.id && styles.habitSelectorTextActive,
                    ]}
                  >
                    {h.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {/* Stats content */}
          {loadingWeekly || loadingMonthly || loadingComparison ? (
            <ActivityIndicator size="large" style={{ marginTop: 32 }} />
          ) : (
            renderStatsContent()
          )}

          {statsTab === 'monthly' && selectedHabitIdForStats && (
            <View style={styles.monthNavigation}>
              <Pressable
                onPress={() => {
                  const newMonth = currentMonth.month === 1 ? 12 : currentMonth.month - 1;
                  const newYear = currentMonth.month === 1 ? currentMonth.year - 1 : currentMonth.year;
                  setCurrentMonth({ year: newYear, month: newMonth });
                }}
              >
                <Text style={styles.monthNavButton}>← Mes anterior</Text>
              </Pressable>
              <Text style={styles.monthLabel}>
                {new Date(currentMonth.year, currentMonth.month - 1).toLocaleDateString('es-ES', {
                  month: 'long',
                  year: 'numeric',
                })}
              </Text>
              <Pressable
                onPress={() => {
                  const newMonth = currentMonth.month === 12 ? 1 : currentMonth.month + 1;
                  const newYear = currentMonth.month === 12 ? currentMonth.year + 1 : currentMonth.year;
                  setCurrentMonth({ year: newYear, month: newMonth });
                }}
              >
                <Text style={styles.monthNavButton}>Mes siguiente →</Text>
              </Pressable>
            </View>
          )}
        </>
      )}
    </View>
  );

  return (
    <>
      {isDesktop ? (
        <ScrollView contentContainerStyle={styles.containerDesktop}>{contentView}</ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.containerMobile}>{contentView}</ScrollView>
      )}
      <ExportModal visible={showExportModal} onClose={() => setShowExportModal(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  containerMobile: { paddingHorizontal: 16, paddingTop: 60, paddingBottom: 20 },
  containerDesktop: { paddingHorizontal: 24, paddingTop: 60, paddingBottom: 20, maxWidth: 1200, alignSelf: 'center' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: { fontSize: 28, fontWeight: '700' },
  exportButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#007AFF',
    borderRadius: 6,
  },
  exportButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'white',
  },
  empty: { fontSize: 16, color: '#999', textAlign: 'center', marginVertical: 20 },

  // Tabs
  tabsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  tab: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#3b82f6',
  },
  tabInactive: {},
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
  },
  tabTextActive: {
    color: '#3b82f6',
  },

  // Sub-tabs for statistics
  statsSubTabs: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  subTab: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
  },
  subTabActive: {
    backgroundColor: '#3b82f6',
  },
  subTabText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#6b7280',
  },
  subTabTextActive: {
    color: '#fff',
  },

  // Habit selector for stats
  habitSelector: {
    marginBottom: 16,
    marginHorizontal: -16,
    paddingHorizontal: 16,
  },
  habitSelectorItem: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#fff',
  },
  habitSelectorItemActive: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  habitSelectorText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#374151',
  },
  habitSelectorTextActive: {
    color: '#fff',
  },

  // Month navigation
  monthNavigation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  monthNavButton: {
    color: '#3b82f6',
    fontSize: 13,
    fontWeight: '500',
  },
  monthLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    textTransform: 'capitalize',
  },

  gridMobile: { gap: 12 },
  gridTablet: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  gridDesktop: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },

  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    minHeight: 120,
    flex: Dimensions.get('window').width >= 768 ? 0.48 : 1,
  },
  cardCompleted: { backgroundColor: '#f0fdf4', borderColor: '#86efac' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12, gap: 8 },
  cardTitle: { fontSize: 16, fontWeight: '600', flex: 1, paddingRight: 8 },

  checkbox: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#d1d5db',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: { backgroundColor: '#10b981', borderColor: '#10b981' },
  checkboxText: { color: '#fff', fontSize: 20, fontWeight: '700' },

  barContainer: { height: 6, backgroundColor: '#f3f4f6', borderRadius: 3, marginBottom: 8, overflow: 'hidden' },
  bar: { height: '100%', backgroundColor: '#3b82f6', borderRadius: 3 },
  statText: { fontSize: 12, color: '#6b7280' },

  addHabitForm: { marginTop: 20, gap: 12, paddingVertical: 12 },
  addInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 48,
  },
  addButton: { marginTop: 16, paddingVertical: 12, paddingHorizontal: 16, minHeight: 48 },
  addButtonText: { color: '#2563eb', fontSize: 16, fontWeight: '600' },

  saveButton: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d1d5db',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveButtonText: { color: '#dc2626', fontSize: 18, fontWeight: '600' },
});
