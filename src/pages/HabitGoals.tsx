import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { View, ScrollView, Text, StyleSheet, Button, Pressable, Modal, ActivityIndicator } from 'react-native';
import { useState } from 'react';
import { getHabitGoals, updateGoalProgress, completeGoal } from '../features/habits/api';
import type { HabitGoal } from '../features/habits/types';

export function HabitGoals() {
  const queryClient = useQueryClient();
  const [selectedGoal, setSelectedGoal] = useState<HabitGoal | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [newProgress, setNewProgress] = useState('0');

  const { data: goals = [], isLoading } = useQuery({
    queryKey: ['habit_goals'],
    queryFn: getHabitGoals,
  });

  const updateProgressMutation = useMutation({
    mutationFn: (data: { goalId: string; progress: number }) => updateGoalProgress(data.goalId, data.progress),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habit_goals'] });
      setNewProgress('0');
    },
  });

  const completeGoalMutation = useMutation({
    mutationFn: (goalId: string) => completeGoal(goalId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habit_goals'] });
      setShowDetails(false);
      setSelectedGoal(null);
    },
  });

  if (isLoading) return <ActivityIndicator size="large" />;

  const activeGoals = goals.filter((g) => g.status === 'active');
  const completedGoals = goals.filter((g) => g.status === 'completed');

  const getProgressColor = (progress: number, target: number) => {
    const pct = (progress / target) * 100;
    if (pct >= 100) return '#4CAF50'; // green
    if (pct >= 70) return '#FFC107'; // amber
    return '#FF6B6B'; // red
  };

  const renderGoalCard = (goal: HabitGoal) => (
    <Pressable
      key={goal.id}
      style={[styles.goalCard, goal.status === 'completed' && styles.completedCard]}
      onPress={() => {
        setSelectedGoal(goal);
        setShowDetails(true);
        setNewProgress(String(goal.progress));
      }}
    >
      <View style={styles.goalHeader}>
        <Text style={styles.goalTitle}>
          {goal.goal_type === 'streak' && '🔥'}
          {goal.goal_type === 'frequency' && '📅'}
          {goal.goal_type === 'completion_rate' && '📊'} Goal
        </Text>
        <Text style={styles.goalStatus}>{goal.status}</Text>
      </View>

      <View style={styles.progressContainer}>
        <View style={[styles.progressBar, { backgroundColor: getProgressColor(goal.progress, goal.target_value) }]}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.min((goal.progress / goal.target_value) * 100, 100)}%`,
              },
            ]}
          />
        </View>
        <Text style={styles.progressText}>
          {goal.progress} / {goal.target_value} {goal.target_unit}
        </Text>
      </View>

      {goal.deadline && (
        <Text style={styles.deadline}>
          Due: {new Date(goal.deadline).toLocaleDateString()}
        </Text>
      )}
    </Pressable>
  );

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Your Goals</Text>

      {activeGoals.length === 0 ? (
        <Text style={styles.empty}>No active goals. Create one to stay motivated!</Text>
      ) : (
        <>
          <Text style={styles.sectionTitle}>Active ({activeGoals.length})</Text>
          {activeGoals.map(renderGoalCard)}
        </>
      )}

      {completedGoals.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Completed</Text>
          {completedGoals.map(renderGoalCard)}
        </>
      )}

      <Modal visible={showDetails} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {selectedGoal && (
              <>
                <Text style={styles.modalTitle}>Update Progress</Text>

                <View style={styles.goalDetails}>
                  <View style={styles.detailRow}>
                    <Text style={styles.label}>Type</Text>
                    <Text style={styles.value}>{selectedGoal.goal_type}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.label}>Target</Text>
                    <Text style={styles.value}>
                      {selectedGoal.target_value} {selectedGoal.target_unit}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.label}>Progress</Text>
                    <Text style={styles.value}>{selectedGoal.progress}%</Text>
                  </View>
                </View>

                {selectedGoal.status === 'active' && (
                  <>
                    <Text style={styles.inputLabel}>New Progress</Text>
                    <View style={styles.inputGroup}>
                      <Button
                        title="-"
                        onPress={() => setNewProgress(String(Math.max(0, parseInt(newProgress) - 1)))}
                      />
                      <Text style={styles.progressInput}>{newProgress}</Text>
                      <Button
                        title="+"
                        onPress={() => setNewProgress(String(parseInt(newProgress) + 1))}
                      />
                    </View>

                    <Button
                      title="Update Progress"
                      onPress={() => {
                        updateProgressMutation.mutate({
                          goalId: selectedGoal.id,
                          progress: parseInt(newProgress),
                        });
                      }}
                    />

                    {parseInt(newProgress) >= selectedGoal.target_value && (
                      <Button
                        title="🎉 Mark as Complete"
                        onPress={() => completeGoalMutation.mutate(selectedGoal.id)}
                        color="#4CAF50"
                      />
                    )}
                  </>
                )}

                <Pressable onPress={() => setShowDetails(false)} style={styles.closeButton}>
                  <Text>Close</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
    color: '#666',
  },
  empty: {
    textAlign: 'center',
    color: '#999',
    marginTop: 20,
  },
  goalCard: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#2196F3',
  },
  completedCard: {
    opacity: 0.6,
    borderLeftColor: '#4CAF50',
  },
  goalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  goalTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  goalStatus: {
    fontSize: 12,
    color: '#666',
    backgroundColor: '#fff',
    paddingHorizontal: 8,
    borderRadius: 4,
  },
  progressContainer: {
    marginBottom: 8,
  },
  progressBar: {
    height: 8,
    backgroundColor: '#e0e0e0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#2196F3',
  },
  progressText: {
    fontSize: 12,
    color: '#666',
  },
  deadline: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  goalDetails: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  label: {
    color: '#666',
    fontWeight: '500',
  },
  value: {
    fontWeight: 'bold',
    color: '#333',
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  inputGroup: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
    alignItems: 'center',
  },
  progressInput: {
    fontSize: 20,
    fontWeight: 'bold',
    minWidth: 60,
    textAlign: 'center',
  },
  closeButton: {
    marginTop: 12,
    padding: 12,
    alignItems: 'center',
  },
});
