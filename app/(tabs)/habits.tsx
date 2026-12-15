import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Button,
  Dimensions,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { getHabitsWithTodayLogs, getWeeklyStats, logHabit, createHabit, deleteHabit } from '../../src/features/habits/api';
import type { HabitWithTodayLog, WeeklyStats } from '../../src/features/habits/types';

export default function HabitsScreen() {
  const queryClient = useQueryClient();
  const { width } = Dimensions.get('window');
  const isTablet = width >= 768;
  const isDesktop = width >= 1024;

  const { data: habits = [], isLoading } = useQuery({
    queryKey: ['habits_with_logs'],
    queryFn: getHabitsWithTodayLogs,
  });

  const { data: weeklyStats = {} } = useQuery({
    queryKey: ['weekly_stats', habits.map((h) => h.id).join(',')],
    queryFn: async () => {
      const stats = await Promise.all(habits.map((h) => getWeeklyStats(h.id)));
      return Object.fromEntries(stats.map((s) => [s.habit_id, s.week_completion_pct]));
    },
    enabled: habits.length > 0,
  });

  const [addingHabit, setAddingHabit] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [fadeAnims] = useState(() => habits.map(() => new Animated.Value(0)));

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
    const fadeAnim = fadeAnims[idx] || new Animated.Value(1);

    return (
      <Animated.View key={habit.id} style={[{ opacity: fadeAnim }, { marginBottom: 12 }]}>
        <Pressable
          onLongPress={() => handleDeleteHabit(habit.id)}
          style={[styles.card, isCompleted && styles.cardCompleted]}
        >
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{habit.name}</Text>
            <Pressable
              onPress={() => handleToggleLog(habit.id, isCompleted)}
              style={[styles.checkbox, isCompleted && styles.checkboxChecked]}
            >
              <Text style={styles.checkboxText}>{isCompleted ? '✓' : ''}</Text>
            </Pressable>
          </View>
          <View style={styles.barContainer}>
            <View style={[styles.bar, { width: `${weekPct}%` }]} />
          </View>
          <Text style={styles.statText}>{weekPct}% esta semana</Text>
        </Pressable>
      </Animated.View>
    );
  };

  const contentView = (
    <View>
      <Text style={styles.title}>Hábitos</Text>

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
    </View>
  );

  return isDesktop ? (
    <ScrollView contentContainerStyle={styles.containerDesktop}>{contentView}</ScrollView>
  ) : (
    <ScrollView contentContainerStyle={styles.containerMobile}>{contentView}</ScrollView>
  );
}

const styles = StyleSheet.create({
  containerMobile: { paddingHorizontal: 16, paddingTop: 60, paddingBottom: 20 },
  containerDesktop: { paddingHorizontal: 24, paddingTop: 60, paddingBottom: 20, maxWidth: 1200, alignSelf: 'center' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 24 },
  empty: { fontSize: 16, color: '#999', textAlign: 'center', marginVertical: 20 },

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
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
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
});
