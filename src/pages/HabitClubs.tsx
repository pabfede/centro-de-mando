import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { View, ScrollView, Text, StyleSheet, Button, Pressable, Modal, TextInput, ActivityIndicator } from 'react-native';
import { useState } from 'react';
import { getClubs, getTrendingClubs, createClub, joinClub, getUserClubs } from '../features/habits/api';
import type { HabitClub } from '../features/habits/types';

export function HabitClubs() {
  const queryClient = useQueryClient();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [selectedTab, setSelectedTab] = useState<'trending' | 'joined' | 'all'>('trending');
  const [newClubName, setNewClubName] = useState('');
  const [newClubDesc, setNewClubDesc] = useState('');
  const [newClubCategory, setNewClubCategory] = useState('fitness');

  const { data: trendingClubs = [], isLoading: trendingLoading } = useQuery({
    queryKey: ['trending_clubs'],
    queryFn: () => getTrendingClubs(20),
  });

  const { data: allClubs = [], isLoading: allLoading } = useQuery({
    queryKey: ['all_clubs'],
    queryFn: () => getClubs(),
  });

  const { data: joinedClubs = [] } = useQuery({
    queryKey: ['user_clubs'],
    queryFn: getUserClubs,
  });

  const createMutation = useMutation({
    mutationFn: (data: { name: string; desc: string; cat: string }) =>
      createClub(data.name, data.desc || null, data.cat),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user_clubs'] });
      queryClient.invalidateQueries({ queryKey: ['trending_clubs'] });
      setShowCreateModal(false);
      setNewClubName('');
      setNewClubDesc('');
    },
  });

  const joinMutation = useMutation({
    mutationFn: (clubId: string) => joinClub(clubId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user_clubs'] });
      setShowJoinModal(false);
    },
  });

  const isJoined = (clubId: string) => joinedClubs.some((c) => c.id === clubId);

  const clubs = selectedTab === 'trending' ? trendingClubs : selectedTab === 'joined' ? joinedClubs : allClubs;
  const isLoading = selectedTab === 'trending' ? trendingLoading : selectedTab === 'joined' ? false : allLoading;

  if (isLoading) return <ActivityIndicator size="large" />;

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Habit Clubs</Text>
        <Button
          title="Create"
          onPress={() => setShowCreateModal(true)}
          color="#6366f1"
        />
      </View>

      <View style={styles.tabs}>
        {(['trending', 'joined', 'all'] as const).map((tab) => (
          <Pressable
            key={tab}
            style={[styles.tab, selectedTab === tab && styles.tabActive]}
            onPress={() => setSelectedTab(tab)}
          >
            <Text style={[styles.tabText, selectedTab === tab && styles.tabTextActive]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </Pressable>
        ))}
      </View>

      {clubs.length === 0 ? (
        <Text style={styles.empty}>No clubs yet. {selectedTab === 'joined' ? 'Join one!' : 'Create or join a club!'}</Text>
      ) : (
        clubs.map((club: HabitClub) => (
          <Pressable
            key={club.id}
            style={styles.clubCard}
            onPress={() => !isJoined(club.id) && setShowJoinModal()}
          >
            <View style={styles.clubHeader}>
              <View>
                <Text style={styles.clubName}>{club.name}</Text>
                <Text style={styles.clubCategory}>{club.category}</Text>
              </View>
              <Text style={styles.memberCount}>{club.member_count} 👥</Text>
            </View>
            {club.description && (
              <Text style={styles.clubDesc} numberOfLines={2}>
                {club.description}
              </Text>
            )}
            {!isJoined(club.id) && (
              <Button
                title="Join"
                onPress={() => joinMutation.mutate(club.id)}
                disabled={joinMutation.isPending}
              />
            )}
          </Pressable>
        ))
      )}

      <Modal visible={showCreateModal} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Create Club</Text>

            <Text style={styles.label}>Club Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Morning Runners"
              value={newClubName}
              onChangeText={setNewClubName}
            />

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              placeholder="What's this club about?"
              value={newClubDesc}
              onChangeText={setNewClubDesc}
              multiline
              numberOfLines={3}
            />

            <Text style={styles.label}>Category</Text>
            <View style={styles.categoryPicker}>
              {['fitness', 'wellness', 'learning', 'social', 'other'].map((cat) => (
                <Pressable
                  key={cat}
                  style={[styles.categoryBtn, newClubCategory === cat && styles.categoryBtnActive]}
                  onPress={() => setNewClubCategory(cat)}
                >
                  <Text style={styles.categoryBtnText}>{cat}</Text>
                </Pressable>
              ))}
            </View>

            <Button
              title={createMutation.isPending ? 'Creating...' : 'Create Club'}
              onPress={() =>
                createMutation.mutate({
                  name: newClubName,
                  desc: newClubDesc,
                  cat: newClubCategory,
                })
              }
              disabled={createMutation.isPending || !newClubName}
              color="#6366f1"
            />

            <Pressable onPress={() => setShowCreateModal(false)} style={styles.closeButton}>
              <Text>Cancel</Text>
            </Pressable>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  tabs: {
    flexDirection: 'row',
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  tab: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 16,
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#6366f1',
  },
  tabText: {
    fontSize: 14,
    color: '#999',
  },
  tabTextActive: {
    color: '#6366f1',
    fontWeight: '600',
  },
  empty: {
    textAlign: 'center',
    color: '#999',
    marginTop: 40,
    fontSize: 16,
  },
  clubCard: {
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  clubHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  clubName: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  clubCategory: {
    fontSize: 12,
    color: '#666',
    textTransform: 'capitalize',
  },
  memberCount: {
    fontSize: 14,
    fontWeight: '600',
  },
  clubDesc: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
    lineHeight: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    marginTop: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
  },
  multiline: {
    paddingVertical: 12,
    textAlignVertical: 'top',
  },
  categoryPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  categoryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  categoryBtnActive: {
    backgroundColor: '#6366f1',
    borderColor: '#6366f1',
  },
  categoryBtnText: {
    fontSize: 12,
    color: '#666',
  },
  closeButton: {
    marginTop: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
});
