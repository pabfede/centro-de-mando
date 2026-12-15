import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { View, ScrollView, Text, StyleSheet, Button, Pressable, TextInput, ActivityIndicator } from 'react-native';
import { useState } from 'react';
import { getClubMembers, getClubActivities, postClubActivity, getClubLeaderboard, leaveClub, awardClubBadge } from '../features/habits/api';
import type { HabitClub, ClubMember, ClubActivity } from '../features/habits/types';

interface ClubDetailProps {
  club: HabitClub;
  onClose: () => void;
}

export function ClubDetail({ club, onClose }: ClubDetailProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'activity' | 'members' | 'leaderboard'>('activity');
  const [newActivity, setNewActivity] = useState('');

  const { data: activities = [] } = useQuery({
    queryKey: ['club_activities', club.id],
    queryFn: () => getClubActivities(club.id, 50),
  });

  const { data: members = [] } = useQuery({
    queryKey: ['club_members', club.id],
    queryFn: () => getClubMembers(club.id),
  });

  const { data: leaderboard = [] } = useQuery({
    queryKey: ['club_leaderboard', club.id],
    queryFn: () => getClubLeaderboard(club.id),
  });

  const postMutation = useMutation({
    mutationFn: (content: string) => postClubActivity(club.id, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['club_activities', club.id] });
      setNewActivity('');
    },
  });

  const leaveMutation = useMutation({
    mutationFn: () => leaveClub(club.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user_clubs'] });
      onClose();
    },
  });

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.clubName}>{club.name}</Text>
          <Text style={styles.clubCategory}>{club.category} • {club.member_count} members</Text>
          {club.description && <Text style={styles.clubDesc}>{club.description}</Text>}
        </View>
        <Pressable onPress={onClose} style={styles.closeBtn}>
          <Text style={styles.closeBtnText}>✕</Text>
        </Pressable>
      </View>

      <Button
        title={leaveMutation.isPending ? 'Leaving...' : 'Leave Club'}
        onPress={() => leaveMutation.mutate()}
        disabled={leaveMutation.isPending}
        color="#999"
      />

      <View style={styles.tabs}>
        {(['activity', 'members', 'leaderboard'] as const).map((tab) => (
          <Pressable
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </Pressable>
        ))}
      </View>

      {activeTab === 'activity' && (
        <View>
          <View style={styles.postBox}>
            <TextInput
              style={styles.postInput}
              placeholder="Share your update..."
              value={newActivity}
              onChangeText={setNewActivity}
              multiline
              numberOfLines={3}
            />
            <Button
              title={postMutation.isPending ? 'Posting...' : 'Post'}
              onPress={() => postMutation.mutate(newActivity)}
              disabled={postMutation.isPending || !newActivity.trim()}
              color="#6366f1"
            />
          </View>

          {activities.length === 0 ? (
            <Text style={styles.empty}>No activities yet. Be the first to post!</Text>
          ) : (
            activities.map((act: ClubActivity) => (
              <View key={act.id} style={styles.activity}>
                <View style={styles.activityHeader}>
                  <Text style={styles.userName}>{act.user_name || 'User'}</Text>
                  <Text style={styles.timestamp}>{new Date(act.created_at).toLocaleDateString()}</Text>
                </View>
                <Text style={styles.activityContent}>{act.content}</Text>
                {act.reaction && <Text style={styles.reaction}>{act.reaction}</Text>}
              </View>
            ))
          )}
        </View>
      )}

      {activeTab === 'members' && (
        <View>
          {members.length === 0 ? (
            <Text style={styles.empty}>No members yet</Text>
          ) : (
            members.map((member: ClubMember) => (
              <View key={member.id} style={styles.memberRow}>
                <View style={styles.memberInfo}>
                  <Text style={styles.memberName}>{member.user_name || 'User'}</Text>
                  <Text style={styles.memberRole}>{member.role}</Text>
                </View>
                <Text style={styles.memberEmoji}>{member.avatar_emoji || '👤'}</Text>
              </View>
            ))
          )}
        </View>
      )}

      {activeTab === 'leaderboard' && (
        <View>
          {leaderboard.length === 0 ? (
            <Text style={styles.empty}>No leaderboard data yet</Text>
          ) : (
            leaderboard.map((entry, idx) => (
              <View key={entry.user_id} style={styles.leaderboardRow}>
                <Text style={styles.rank}>#{idx + 1}</Text>
                <View style={styles.leaderboardInfo}>
                  <Text style={styles.leaderboardName}>User {entry.user_id.slice(0, 8)}</Text>
                  <Text style={styles.leaderboardStats}>{entry.activity_count} posts • {entry.badges} badges</Text>
                </View>
              </View>
            ))
          )}
        </View>
      )}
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
    marginBottom: 16,
  },
  clubName: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  clubCategory: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  clubDesc: {
    fontSize: 14,
    color: '#555',
    marginTop: 8,
  },
  closeBtn: {
    padding: 8,
  },
  closeBtnText: {
    fontSize: 20,
  },
  tabs: {
    flexDirection: 'row',
    marginVertical: 16,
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
  postBox: {
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  postInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
    fontSize: 14,
    minHeight: 60,
    textAlignVertical: 'top',
  },
  activity: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  userName: {
    fontWeight: '600',
    fontSize: 14,
  },
  timestamp: {
    fontSize: 12,
    color: '#999',
  },
  activityContent: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
    marginBottom: 8,
  },
  reaction: {
    fontSize: 24,
  },
  empty: {
    textAlign: 'center',
    color: '#999',
    marginVertical: 20,
  },
  memberRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontWeight: '600',
    marginBottom: 2,
  },
  memberRole: {
    fontSize: 12,
    color: '#999',
    textTransform: 'capitalize',
  },
  memberEmoji: {
    fontSize: 24,
  },
  leaderboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  rank: {
    fontWeight: '600',
    marginRight: 12,
    fontSize: 16,
  },
  leaderboardInfo: {
    flex: 1,
  },
  leaderboardName: {
    fontWeight: '600',
    marginBottom: 2,
  },
  leaderboardStats: {
    fontSize: 12,
    color: '#999',
  },
});
