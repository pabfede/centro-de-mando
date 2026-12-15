import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { getInviteByToken, acceptEmailInvite } from '../../src/features/habits/api';
import { supabase } from '../../src/lib/supabase';
import type { InviteToken } from '../../src/features/habits/types';

export default function AcceptInvitePage() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const router = useRouter();
  const [invite, setInvite] = useState<InviteToken | null>(null);
  const [loading, setLoading] = useState(true);
  const [authUser, setAuthUser] = useState<any>(null);

  useEffect(() => {
    const checkAuthAndInvite = async () => {
      try {
        // Check if user is authenticated
        const { data } = await supabase.auth.getUser();
        setAuthUser(data.user);

        if (!token) {
          Alert.alert('Error', 'Invalid invite link');
          router.back();
          return;
        }

        // Get invite details
        const inviteData = await getInviteByToken(token as string);
        if (!inviteData) {
          Alert.alert('Error', 'Invite not found or expired');
          router.back();
          return;
        }

        setInvite(inviteData);
      } catch (err) {
        Alert.alert('Error', (err as any).message || 'Failed to load invite');
        router.back();
      } finally {
        setLoading(false);
      }
    };

    checkAuthAndInvite();
  }, [token, router]);

  const acceptMutation = useMutation({
    mutationFn: () => acceptEmailInvite(token as string),
    onSuccess: (collab) => {
      Alert.alert('Success!', 'You are now collaborating on this habit', [
        {
          text: 'View Habit',
          onPress: () => router.push(`/habits/${collab.habit_id}`),
        },
        {
          text: 'Go Home',
          onPress: () => router.push('/'),
        },
      ]);
    },
    onError: (err) => {
      Alert.alert('Error', (err as any).message || 'Failed to accept invite');
    },
  });

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#0000ff" />
        <Text className="mt-4 text-gray-600">Loading invite...</Text>
      </View>
    );
  }

  if (!authUser) {
    return (
      <View className="flex-1 p-6 justify-center bg-white">
        <Text className="text-xl font-bold mb-6 text-center">Sign in to Accept Invite</Text>
        <Text className="text-gray-600 mb-6 text-center">
          You need to be signed in to accept this collaboration invite.
        </Text>
        <Pressable
          onPress={() => router.push('/(auth)')}
          className="bg-blue-500 p-4 rounded items-center mb-3"
        >
          <Text className="text-white font-semibold">Sign In</Text>
        </Pressable>
        <Pressable onPress={() => router.back()} className="p-4">
          <Text className="text-gray-600 text-center">Go Back</Text>
        </Pressable>
      </View>
    );
  }

  if (!invite) {
    return (
      <View className="flex-1 p-6 justify-center bg-white">
        <Text className="text-lg text-red-600 text-center mb-4">Invite Expired or Invalid</Text>
        <Pressable onPress={() => router.push('/')} className="bg-blue-500 p-4 rounded items-center">
          <Text className="text-white font-semibold">Go Home</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="flex-1 p-6 justify-center bg-white">
      <View className="bg-blue-50 p-6 rounded-lg mb-6">
        <Text className="text-center text-3xl mb-4">🎉</Text>
        <Text className="text-xl font-bold text-center mb-4">Join This Habit</Text>
        <Text className="text-gray-700 text-center mb-4">
          You've been invited to collaborate on:
        </Text>
        <Text className="text-lg font-semibold text-center text-blue-600 mb-4">
          {invite.habit_id.substring(0, 8)}
        </Text>
        <Text className="text-sm text-gray-600 text-center">
          Invited by: {invite.invited_by.substring(0, 8)}
        </Text>
      </View>

      <Pressable
        onPress={() => acceptMutation.mutate()}
        disabled={acceptMutation.isPending}
        className={`p-4 rounded items-center mb-3 ${
          acceptMutation.isPending ? 'bg-gray-300' : 'bg-green-500'
        }`}
      >
        {acceptMutation.isPending ? (
          <ActivityIndicator color="white" />
        ) : (
          <Text className="text-white font-semibold text-lg">Accept & Join</Text>
        )}
      </Pressable>

      <Pressable onPress={() => router.back()} className="p-4">
        <Text className="text-gray-600 text-center">Decline</Text>
      </Pressable>
    </View>
  );
}
