import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, Pressable, ActivityIndicator, Alert } from 'react-native';
import { useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { getUserProfile, updateUserProfile, getUserHabitsSummary } from '../features/habits/api';
import type { UserProfile } from '../features/habits/types';

interface UserProfileCardProps {
  userId?: string;
  editable?: boolean;
}

export function UserProfileCard({ userId, editable = false }: UserProfileCardProps) {
  const [authUser, setAuthUser] = useState<string | null>(null);
  const [editingProfile, setEditingProfile] = useState<Partial<UserProfile> | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setAuthUser(data.user?.id || null);
    });
  }, []);

  const profileUserId = userId || authUser;
  const canEdit = editable && userId === authUser;

  const { data: profile, isLoading: profileLoading, error: profileError } = useQuery({
    queryKey: ['profile', profileUserId],
    queryFn: () => getUserProfile(profileUserId!),
    enabled: !!profileUserId,
  });

  const { data: habitSummary, isLoading: summaryLoading } = useQuery({
    queryKey: ['habitSummary', profileUserId],
    queryFn: () => getUserHabitsSummary(profileUserId!),
    enabled: !!profileUserId,
  });

  const updateMutation = useMutation({
    mutationFn: (updates: Partial<UserProfile>) => updateUserProfile(updates),
    onSuccess: (updated) => {
      setEditingProfile(null);
      Alert.alert('Success', 'Profile updated');
    },
    onError: (err) => {
      Alert.alert('Error', (err as any).message || 'Failed to update profile');
    },
  });

  if (profileLoading || (!profile && authUser === profileUserId)) {
    return (
      <View className="p-4 items-center justify-center h-32">
        <ActivityIndicator size="large" color="#0000ff" />
      </View>
    );
  }

  if (!profile) {
    return (
      <View className="p-4">
        <Text className="text-red-500">Profile not found</Text>
      </View>
    );
  }

  const displayProfile = editingProfile || profile;

  return (
    <View className="bg-white p-6 rounded-lg shadow-sm">
      {/* Avatar & Name */}
      <View className="items-center mb-6">
        <Text className="text-6xl mb-4">{displayProfile.avatar_emoji || '👤'}</Text>

        {canEdit && editingProfile ? (
          <TextInput
            value={editingProfile.name || ''}
            onChangeText={(text) => setEditingProfile({ ...editingProfile, name: text })}
            placeholder="Enter name"
            className="text-xl font-semibold text-center border-b-2 border-blue-500 px-2 py-1 w-48"
          />
        ) : (
          <Text className="text-xl font-semibold">{displayProfile.name || 'Anonymous'}</Text>
        )}

        {canEdit && (
          <Pressable
            onPress={() => setEditingProfile(editingProfile ? null : profile)}
            className="mt-2"
          >
            <Text className="text-sm text-blue-500">{editingProfile ? 'Cancel' : 'Edit'}</Text>
          </Pressable>
        )}
      </View>

      {/* Bio */}
      {canEdit && editingProfile ? (
        <TextInput
          value={editingProfile.bio || ''}
          onChangeText={(text) => setEditingProfile({ ...editingProfile, bio: text.substring(0, 160) })}
          placeholder="Add a bio (max 160 chars)"
          multiline
          numberOfLines={3}
          className="border border-gray-300 rounded p-3 mb-4 text-sm"
          maxLength={160}
        />
      ) : (
        displayProfile.bio && (
          <Text className="text-sm text-gray-600 text-center mb-4 italic">
            "{displayProfile.bio}"
          </Text>
        )
      )}

      {/* Habit Summary */}
      {summaryLoading ? (
        <ActivityIndicator size="small" color="#0000ff" />
      ) : (
        <View className="flex-row justify-around bg-gray-50 p-4 rounded mb-4">
          <View className="items-center">
            <Text className="text-2xl font-bold text-blue-600">{habitSummary?.created || 0}</Text>
            <Text className="text-xs text-gray-600 mt-1">Created</Text>
          </View>
          <View className="items-center">
            <Text className="text-2xl font-bold text-green-600">{habitSummary?.joined || 0}</Text>
            <Text className="text-xs text-gray-600 mt-1">Following</Text>
          </View>
        </View>
      )}

      {/* Save Button */}
      {canEdit && editingProfile && (
        <Pressable
          onPress={() => updateMutation.mutate(editingProfile)}
          disabled={updateMutation.isPending}
          className="bg-blue-500 p-3 rounded items-center"
        >
          {updateMutation.isPending ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text className="text-white font-semibold">Save Changes</Text>
          )}
        </Pressable>
      )}
    </View>
  );
}
