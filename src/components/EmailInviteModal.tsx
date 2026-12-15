import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ActivityIndicator, Alert, Modal } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { inviteCollaboratorByEmail } from '../features/habits/api';

interface EmailInviteModalProps {
  habitId: string;
  habitName: string;
  visible: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function EmailInviteModal({ habitId, habitName, visible, onClose, onSuccess }: EmailInviteModalProps) {
  const [email, setEmail] = useState('');
  const [isValidEmail, setIsValidEmail] = useState(false);

  const validateEmail = (text: string) => {
    setEmail(text);
    const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);
    setIsValidEmail(isValid);
  };

  const inviteMutation = useMutation({
    mutationFn: (email: string) => inviteCollaboratorByEmail(habitId, email),
    onSuccess: () => {
      Alert.alert('Success', `Invite sent to ${email}`);
      setEmail('');
      onSuccess?.();
      onClose();
    },
    onError: (err) => {
      Alert.alert('Error', (err as any).message || 'Failed to send invite');
    },
  });

  const handleInvite = () => {
    if (isValidEmail) {
      inviteMutation.mutate(email);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View className="flex-1 justify-end bg-black/50">
        <View className="bg-white rounded-t-xl p-6 pb-10">
          <View className="flex-row justify-between items-center mb-6">
            <Text className="text-xl font-bold">Invite to "{habitName}"</Text>
            <Pressable onPress={onClose}>
              <Text className="text-2xl">✕</Text>
            </Pressable>
          </View>

          <Text className="text-sm text-gray-600 mb-4">
            Send an invite link to collaborate on this habit. The invite expires in 24 hours.
          </Text>

          <TextInput
            value={email}
            onChangeText={validateEmail}
            placeholder="Enter email address"
            keyboardType="email-address"
            autoCapitalize="none"
            editable={!inviteMutation.isPending}
            className="border border-gray-300 rounded p-3 mb-6 text-base"
          />

          <Pressable
            onPress={handleInvite}
            disabled={!isValidEmail || inviteMutation.isPending}
            className={`p-4 rounded flex-row items-center justify-center ${
              isValidEmail && !inviteMutation.isPending ? 'bg-blue-500' : 'bg-gray-300'
            }`}
          >
            {inviteMutation.isPending ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text className="text-white font-semibold text-center">Send Invite</Text>
            )}
          </Pressable>

          <Pressable onPress={onClose} className="mt-3 p-3">
            <Text className="text-gray-600 text-center">Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
