import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { View, ScrollView, Text, StyleSheet, Button, Pressable, Modal, TextInput, ActivityIndicator } from 'react-native';
import { useState } from 'react';
import { getActiveChallenges, joinChallenge, getChallengeParticipants } from '../features/habits/api';
import type { HabitChallenge, ChallengeParticipant } from '../features/habits/types';

export function HabitChallenges() {
  const queryClient = useQueryClient();
  const [selectedChallenge, setSelectedChallenge] = useState<HabitChallenge | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  const { data: challenges = [], isLoading } = useQuery({
    queryKey: ['active_challenges'],
    queryFn: getActiveChallenges,
  });

  const { data: participants = [] } = useQuery({
    queryKey: ['challenge_participants', selectedChallenge?.id],
    queryFn: () => (selectedChallenge ? getChallengeParticipants(selectedChallenge.id) : Promise.resolve([])),
    enabled: !!selectedChallenge,
  });

  const joinMutation = useMutation({
    mutationFn: (challengeId: string) => joinChallenge(challengeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['active_challenges'] });
      setShowDetails(false);
      setSelectedChallenge(null);
    },
  });

  if (isLoading) return <ActivityIndicator size="large" />;

  const handleSelectChallenge = (challenge: HabitChallenge) => {
    setSelectedChallenge(challenge);
    setShowDetails(true);
  };

  const daysRemaining = (endDate: string) => {
    const end = new Date(endDate);
    const now = new Date();
    return Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Active Challenges</Text>
      {challenges.length === 0 ? (
        <Text style={styles.empty}>No active challenges. Create one to get started!</Text>
      ) : (
        challenges.map((challenge: HabitChallenge) => (
          <Pressable
            key={challenge.id}
            style={styles.challengeCard}
            onPress={() => handleSelectChallenge(challenge)}
          >
            <View style={styles.challengeHeader}>
              <Text style={styles.challengeName}>{challenge.name}</Text>
              <Text style={styles.daysRemaining}>{daysRemaining(challenge.end_date)}d left</Text>
            </View>
            {challenge.description && (
              <Text style={styles.description} numberOfLines={2}>
                {challenge.description}
              </Text>
            )}
            <View style={styles.challengeFooter}>
              <Text style={styles.goalText}>Goal: {challenge.goal_completion_pct}% completion</Text>
              <Text style={styles.participantCount}>👥 participants</Text>
            </View>
          </Pressable>
        ))
      )}

      <Modal visible={showDetails} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {selectedChallenge && (
              <>
                <Text style={styles.modalTitle}>{selectedChallenge.name}</Text>
                <Text style={styles.modalDescription}>{selectedChallenge.description}</Text>

                <View style={styles.infoGrid}>
                  <View style={styles.infoItem}>
                    <Text style={styles.infoLabel}>Goal</Text>
                    <Text style={styles.infoValue}>{selectedChallenge.goal_completion_pct}%</Text>
                  </View>
                  <View style={styles.infoItem}>
                    <Text style={styles.infoLabel}>Duration</Text>
                    <Text style={styles.infoValue}>{daysRemaining(selectedChallenge.end_date)}d</Text>
                  </View>
                  <View style={styles.infoItem}>
                    <Text style={styles.infoLabel}>Status</Text>
                    <Text style={styles.infoValue}>{selectedChallenge.status}</Text>
                  </View>
                </View>

                <Text style={styles.participantsTitle}>Participants ({participants.length})</Text>
                <ScrollView style={styles.participantsList}>
                  {participants.map((p: ChallengeParticipant) => (
                    <View key={p.id} style={styles.participantRow}>
                      <Text style={styles.participantRank}>#{p.rank}</Text>
                      <View style={styles.participantInfo}>
                        <Text>Participant</Text>
                        <Text style={styles.participantProgress}>{p.current_completion_pct}% complete</Text>
                      </View>
                    </View>
                  ))}
                </ScrollView>

                <Button
                  title={joinMutation.isPending ? 'Joining...' : 'Join Challenge'}
                  onPress={() => selectedChallenge && joinMutation.mutate(selectedChallenge.id)}
                  disabled={joinMutation.isPending}
                />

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
  empty: {
    textAlign: 'center',
    color: '#999',
    marginTop: 20,
  },
  challengeCard: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  challengeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  challengeName: {
    fontSize: 16,
    fontWeight: 'bold',
    flex: 1,
  },
  daysRemaining: {
    fontSize: 12,
    color: '#666',
    backgroundColor: '#fff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  description: {
    fontSize: 14,
    color: '#555',
    marginBottom: 8,
  },
  challengeFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  goalText: {
    fontSize: 12,
    color: '#777',
  },
  participantCount: {
    fontSize: 12,
    color: '#777',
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
    marginBottom: 8,
  },
  modalDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  infoGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
    backgroundColor: '#f9f9f9',
    paddingVertical: 12,
    borderRadius: 8,
  },
  infoItem: {
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 12,
    color: '#999',
  },
  infoValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 4,
  },
  participantsTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  participantsList: {
    maxHeight: 150,
    marginBottom: 16,
  },
  participantRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  participantRank: {
    fontWeight: 'bold',
    marginRight: 12,
    width: 30,
  },
  participantInfo: {
    flex: 1,
  },
  participantProgress: {
    fontSize: 12,
    color: '#777',
    marginTop: 2,
  },
  closeButton: {
    marginTop: 12,
    padding: 12,
    alignItems: 'center',
  },
});
