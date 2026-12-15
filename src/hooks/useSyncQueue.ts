import { useEffect, useRef, useState, useCallback } from 'react';
import * as FileSystem from 'expo-file-system';
import { QueryClient } from '@tanstack/react-query';

export interface SyncQueueItem {
  id: string;
  action: 'save' | 'unsave' | 'log' | 'delete';
  habitId: string;
  payload: any;
  timestamp: number;
  status: 'pending' | 'failed' | 'success';
  retries: number;
}

const QUEUE_FILE = `${FileSystem.documentDirectory}sync-queue.json`;
const MAX_RETRIES = 4;
const BACKOFF_MS = [1000, 2000, 4000, 8000];

export function useSyncQueue(queryClient: QueryClient) {
  const [queue, setQueue] = useState<SyncQueueItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const queueRef = useRef<SyncQueueItem[]>([]);

  // Load queue from disk on mount
  useEffect(() => {
    (async () => {
      try {
        const content = await FileSystem.readAsStringAsync(QUEUE_FILE);
        const loaded = JSON.parse(content) as SyncQueueItem[];
        queueRef.current = loaded;
        setQueue(loaded);
      } catch {
        queueRef.current = [];
      }
    })();
  }, []);

  // Save queue to disk when it changes
  useEffect(() => {
    (async () => {
      try {
        await FileSystem.writeAsStringAsync(QUEUE_FILE, JSON.stringify(queueRef.current));
      } catch (err) {
        console.error('Failed to persist sync queue:', err);
      }
    })();
  }, [queue]);

  const persist = useCallback(async (items: SyncQueueItem[]) => {
    queueRef.current = items;
    setQueue([...items]);
  }, []);

  const add = useCallback(
    (item: Omit<SyncQueueItem, 'id' | 'timestamp' | 'status' | 'retries'>) => {
      const newItem: SyncQueueItem = {
        ...item,
        id: `${Date.now()}-${Math.random()}`,
        timestamp: Date.now(),
        status: 'pending',
        retries: 0,
      };
      queueRef.current = [...queueRef.current, newItem];
      setQueue([...queueRef.current]);
      return newItem;
    },
    []
  );

  const remove = useCallback((id: string) => {
    queueRef.current = queueRef.current.filter((item) => item.id !== id);
    setQueue([...queueRef.current]);
  }, []);

  const updateStatus = useCallback((id: string, status: SyncQueueItem['status']) => {
    const item = queueRef.current.find((i) => i.id === id);
    if (item) {
      item.status = status;
      setQueue([...queueRef.current]);
    }
  }, []);

  const getFailedCount = () => queue.filter((item) => item.status === 'failed').length;

  return {
    queue,
    syncing,
    setSyncing,
    isOnline,
    setIsOnline,
    add,
    remove,
    updateStatus,
    persist,
    getFailedCount,
  };
}
