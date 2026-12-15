import { useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, StyleSheet, Modal, ScrollView } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { exportHabitsAsCSV, exportHabitsAsJSON, exportHabitAsJSON, getExportFilename } from '../features/habits/api';

interface ExportModalProps {
  visible: boolean;
  habitId?: string;
  habitName?: string;
  onClose: () => void;
}

export function ExportModal({ visible, habitId, habitName, onClose }: ExportModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [format, setFormat] = useState<'csv' | 'json'>('csv');

  const handleExport = async () => {
    try {
      setLoading(true);
      setError(null);

      let content: string;
      let filename: string;

      if (habitId) {
        // Export single habit
        content = await exportHabitAsJSON(habitId);
        filename = getExportFilename('json', habitId);
      } else {
        // Export all habits
        if (format === 'csv') {
          content = await exportHabitsAsCSV();
          filename = getExportFilename('csv');
        } else {
          content = await exportHabitsAsJSON();
          filename = getExportFilename('json');
        }
      }

      // Write file to cache directory
      const fileUri = `${FileSystem.cacheDirectory}${filename}`;
      await FileSystem.writeAsStringAsync(fileUri, content, { encoding: FileSystem.EncodingType.UTF8 });

      // Share the file
      await Sharing.shareAsync(fileUri, {
        mimeType: format === 'csv' ? 'text/csv' : 'application/json',
        dialogTitle: `Export ${habitName || 'Habits'}`,
      });

      setLoading(false);
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.content}>
          <Text style={styles.title}>{habitId ? `Export ${habitName}` : 'Export Habits'}</Text>

          {!habitId && (
            <View style={styles.formatSelector}>
              <Text style={styles.label}>Format:</Text>
              <View style={styles.buttons}>
                <Pressable
                  style={[styles.formatBtn, format === 'csv' && styles.formatBtnActive]}
                  onPress={() => setFormat('csv')}
                >
                  <Text style={[styles.formatBtnText, format === 'csv' && styles.formatBtnTextActive]}>CSV</Text>
                </Pressable>
                <Pressable
                  style={[styles.formatBtn, format === 'json' && styles.formatBtnActive]}
                  onPress={() => setFormat('json')}
                >
                  <Text style={[styles.formatBtnText, format === 'json' && styles.formatBtnTextActive]}>JSON</Text>
                </Pressable>
              </View>
            </View>
          )}

          {habitId && <Text style={styles.info}>Full habit data with logs, collaborators, and stats will be exported as JSON</Text>}
          {!habitId && format === 'csv' && <Text style={styles.info}>Exports habit name, description, category, and creation date</Text>}
          {!habitId && format === 'json' && <Text style={styles.info}>Exports all habits with complete log history</Text>}

          {error && <Text style={styles.error}>{error}</Text>}

          <View style={styles.actions}>
            <Pressable
              style={[styles.button, styles.cancelBtn]}
              onPress={onClose}
              disabled={loading}
            >
              <Text style={styles.buttonText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.button, styles.exportBtn, loading && styles.buttonDisabled]}
              onPress={handleExport}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="white" size="small" />
              ) : (
                <Text style={[styles.buttonText, styles.exportBtnText]}>Export & Share</Text>
              )}
            </Pressable>
          </View>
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
    backgroundColor: 'white',
    paddingHorizontal: 20,
    paddingVertical: 24,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 40,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 16,
    color: '#000',
  },
  formatSelector: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 10,
    color: '#666',
  },
  buttons: {
    flexDirection: 'row',
    gap: 10,
  },
  formatBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    backgroundColor: 'white',
  },
  formatBtnActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  formatBtnText: {
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  formatBtnTextActive: {
    color: 'white',
  },
  info: {
    fontSize: 13,
    color: '#666',
    marginBottom: 20,
    lineHeight: 20,
  },
  error: {
    fontSize: 13,
    color: '#FF3B30',
    marginBottom: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFE5E5',
    borderRadius: 6,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  cancelBtn: {
    backgroundColor: '#f0f0f0',
  },
  exportBtn: {
    backgroundColor: '#007AFF',
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  exportBtnText: {
    color: 'white',
  },
});
