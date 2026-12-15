import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Button,
  Dimensions,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { createInboxItem, listInboxItems, markProcessed, deleteInboxItem } from '../../src/features/inbox/api';
import type { InboxItem } from '../../src/features/inbox/types';

export default function InboxScreen() {
  const queryClient = useQueryClient();
  const { width } = Dimensions.get('window');
  const isMobile = width < 768;

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['inbox_items'],
    queryFn: () => listInboxItems(false),
  });

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [fadeAnims] = useState(() => items.map(() => new Animated.Value(0)));

  useEffect(() => {
    items.forEach((_, idx) => {
      Animated.timing(fadeAnims[idx], { toValue: 1, duration: 300, useNativeDriver: true }).start();
    });
  }, [items, fadeAnims]);

  async function handleSubmit() {
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await createInboxItem(title.trim(), content.trim() || undefined);
      setTitle('');
      setContent('');
      setJustSubmitted(true);
      queryClient.invalidateQueries({ queryKey: ['inbox_items'] });
      setTimeout(() => setJustSubmitted(false), 2000);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkProcessed(itemId: string) {
    await markProcessed(itemId, true);
    queryClient.invalidateQueries({ queryKey: ['inbox_items'] });
  }

  async function handleDelete(itemId: string) {
    await deleteInboxItem(itemId);
    queryClient.invalidateQueries({ queryKey: ['inbox_items'] });
  }

  const renderItem = ({ item, index }: { item: InboxItem; index: number }) => {
    const fadeAnim = fadeAnims[index] || new Animated.Value(1);
    return (
      <Animated.View style={[{ opacity: fadeAnim }, { marginBottom: 12 }]}>
        <Pressable
          onLongPress={() => handleDelete(item.id)}
          style={[styles.itemCard, { width: isMobile ? '100%' : 'auto' }]}
        >
          <View style={styles.itemHeader}>
            <Text style={styles.itemTitle} numberOfLines={2}>
              {item.title}
            </Text>
            <Pressable onPress={() => handleMarkProcessed(item.id)} style={styles.checkBtn}>
              <Text style={styles.checkBtnText}>✓</Text>
            </Pressable>
          </View>
          {item.content && <Text style={styles.itemContent}>{item.content}</Text>}
          {item.category && <Text style={styles.itemCategory}>{item.category}</Text>}
        </Pressable>
      </Animated.View>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const formContainerStyle = isMobile ? styles.formContainerMobile : styles.formContainerDesktop;
  const submitButtonWidth = isMobile ? '100%' : 'auto';

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Captura rápida</Text>

      <View style={formContainerStyle}>
        <TextInput
          style={styles.inputTitle}
          placeholder="Título"
          value={title}
          onChangeText={setTitle}
          placeholderTextColor="#999"
          editable={!submitting}
        />
        <TextInput
          style={styles.inputContent}
          placeholder="Detalles (opcional)"
          value={content}
          onChangeText={setContent}
          placeholderTextColor="#999"
          multiline
          numberOfLines={3}
          editable={!submitting}
        />

        <View style={styles.buttonRow}>
          <Pressable
            onPress={handleSubmit}
            disabled={submitting}
            style={[styles.submitButton, { width: submitButtonWidth }, submitting && styles.submitButtonDisabled]}
          >
            {submitting ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.submitButtonText}>Enviar</Text>}
          </Pressable>
        </View>

        {justSubmitted && <Text style={styles.successMessage}>✓ Capturado</Text>}
      </View>

      <View style={styles.listContainer}>
        <Text style={styles.listTitle}>Pendientes ({items.length})</Text>
        {items.length === 0 ? (
          <Text style={styles.emptyText}>Todo procesado</Text>
        ) : (
          <FlatList
            data={items}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
            contentContainerStyle={styles.listContent}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 60, paddingBottom: 20 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 24 },

  formContainerMobile: { gap: 12, marginBottom: 24, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  formContainerDesktop: { gap: 12, marginBottom: 24, maxWidth: 500 },

  inputTitle: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 48,
  },
  inputContent: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    minHeight: 100,
    textAlignVertical: 'top',
  },

  buttonRow: { flexDirection: 'row', gap: 12 },
  submitButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 48,
  },
  submitButtonDisabled: { opacity: 0.6 },
  submitButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },

  successMessage: { color: '#10b981', fontSize: 14, fontWeight: '600', marginTop: 8 },

  listContainer: { flex: 1 },
  listTitle: { fontSize: 16, fontWeight: '600', marginBottom: 12 },
  listContent: { gap: 8 },
  emptyText: { fontSize: 14, color: '#999', textAlign: 'center', marginVertical: 16 },

  itemCard: {
    backgroundColor: '#fefce8',
    borderRadius: 8,
    padding: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#fbbf24',
  },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  itemTitle: { fontSize: 14, fontWeight: '600', flex: 1, paddingRight: 8 },
  checkBtn: { width: 32, height: 32, justifyContent: 'center', alignItems: 'center', borderRadius: 6, backgroundColor: '#fff' },
  checkBtnText: { color: '#10b981', fontSize: 16, fontWeight: '700' },

  itemContent: { fontSize: 13, color: '#654321', marginBottom: 4 },
  itemCategory: { fontSize: 11, color: '#a16207', fontStyle: 'italic' },
});
