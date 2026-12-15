import React, { useState } from 'react';
import { View, Text, TextInput, Button, Modal, Pressable, StyleSheet, Alert } from 'react-native';
import { generateShareLink } from '../features/habits/api';

interface ShareModalProps {
  habitId: string;
  habitName: string;
  visible: boolean;
  onClose: () => void;
}

export function ShareModal({ habitId, habitName, visible, onClose }: ShareModalProps) {
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGenerateLink = async () => {
    setLoading(true);
    try {
      const { share_link, expires_at } = await generateShareLink(habitId);
      setShareLink(share_link);
      setExpiresAt(expires_at);
    } catch (error) {
      Alert.alert('Error', 'Failed to generate share link');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLink = () => {
    if (shareLink) {
      // In production, use expo-clipboard
      Alert.alert('Copied', 'Share link copied to clipboard');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.container}>
        <View style={styles.content}>
          <Text style={styles.title}>Share "{habitName}"</Text>

          {!shareLink ? (
            <View>
              <Text style={styles.description}>Generate a shareable link that expires in 7 days. Anyone with the link can view your habit progress.</Text>
              <Button title={loading ? 'Generating...' : 'Generate Share Link'} onPress={handleGenerateLink} disabled={loading} />
            </View>
          ) : (
            <View>
              <Text style={styles.label}>Share link (expires {expiresAt ? new Date(expiresAt).toLocaleDateString() : 'soon'}):</Text>
              <TextInput
                value={shareLink}
                editable={false}
                style={styles.linkInput}
                multiline
              />
              <Pressable style={styles.copyButton} onPress={handleCopyLink}>
                <Text style={styles.copyButtonText}>Copy Link</Text>
              </Pressable>
            </View>
          )}

          <Button title="Close" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  content: {
    backgroundColor: '#fff',
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  description: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  linkInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 10,
    marginBottom: 15,
    backgroundColor: '#f9f9f9',
  },
  copyButton: {
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    marginBottom: 15,
  },
  copyButtonText: {
    color: '#fff',
    textAlign: 'center',
    fontWeight: '600',
  },
});
