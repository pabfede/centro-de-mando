import React from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';

interface SyncStatusProps {
  isOnline: boolean;
  syncing: boolean;
  failedCount: number;
  onRetry?: () => void;
}

export function SyncStatus({ isOnline, syncing, failedCount, onRetry }: SyncStatusProps) {
  if (isOnline && !syncing && failedCount === 0) {
    return (
      <View style={styles.upToDate}>
        <Text style={styles.statusText}>✓ Up to date</Text>
      </View>
    );
  }

  if (!isOnline) {
    return (
      <View style={styles.offline}>
        <Text style={styles.statusText}>⚠ Offline (will sync when online)</Text>
      </View>
    );
  }

  if (syncing) {
    return (
      <View style={styles.syncing}>
        <ActivityIndicator size="small" color="#3b82f6" />
        <Text style={styles.statusText}>Syncing...</Text>
      </View>
    );
  }

  if (failedCount > 0) {
    return (
      <Pressable style={styles.failed} onPress={onRetry}>
        <Text style={styles.statusText}>⚠ {failedCount} failed</Text>
        {onRetry && <Text style={styles.retryText}>Tap to retry</Text>}
      </Pressable>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  upToDate: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#ecfdf5',
    borderRadius: 6,
    marginBottom: 12,
  },
  offline: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#fef3c7',
    borderRadius: 6,
    marginBottom: 12,
  },
  syncing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#dbeafe',
    borderRadius: 6,
    marginBottom: 12,
  },
  failed: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#fee2e2',
    borderRadius: 6,
    marginBottom: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#374151',
  },
  retryText: {
    fontSize: 11,
    color: '#dc2626',
    marginTop: 4,
  },
});
