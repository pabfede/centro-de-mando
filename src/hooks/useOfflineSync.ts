import { useEffect, useRef, useCallback } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { QueryClient, useQueryClient } from '@tanstack/react-query';
import { useSyncQueue, SyncQueueItem } from './useSyncQueue';

const BACKOFF_MS = [1000, 2000, 4000, 8000];

interface SyncHandler {
  (item: SyncQueueItem): Promise<void>;
}

export function useOfflineSync(onSync: SyncHandler) {
  const queryClient = useQueryClient();
  const syncQueue = useSyncQueue(queryClient);
  const appState = useRef<AppStateStatus>('active');
  const syncInProgress = useRef(false);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  // Detect online/offline status
  useEffect(() => {
    // Simple: assume online if we can reach Supabase. For Phase 7 MVP, this is a mock.
    setIsOnline(true);
  }, []);

  const setIsOnline = useCallback((online: boolean) => {
    syncQueue.setIsOnline(online);
    if (online && syncQueue.queue.some((item) => item.status === 'pending' || item.status === 'failed')) {
      syncAll();
    }
  }, [syncQueue]);

  const syncItem = useCallback(
    async (item: SyncQueueItem) => {
      try {
        syncQueue.updateStatus(item.id, 'pending');
        await onSync(item);
        syncQueue.updateStatus(item.id, 'success');
        setTimeout(() => {
          syncQueue.remove(item.id);
          queryClient.invalidateQueries({ queryKey: ['habits_with_logs'] });
        }, 300);
      } catch (err) {
        const nextRetry = item.retries + 1;
        if (nextRetry < BACKOFF_MS.length) {
          item.retries = nextRetry;
          const delay = BACKOFF_MS[nextRetry - 1];
          syncQueue.updateStatus(item.id, 'failed');
          timers.current.set(
            item.id,
            setTimeout(() => syncItem(item), delay)
          );
        } else {
          syncQueue.updateStatus(item.id, 'failed');
        }
      }
    },
    [onSync, syncQueue, queryClient]
  );

  const syncAll = useCallback(async () => {
    if (syncInProgress.current || !syncQueue.isOnline) return;
    syncInProgress.current = true;
    syncQueue.setSyncing(true);

    const pending = syncQueue.queue.filter((item) => item.status !== 'success');
    for (const item of pending) {
      await syncItem(item);
    }

    syncQueue.setSyncing(false);
    syncInProgress.current = false;
  }, [syncQueue, syncItem]);

  // Sync on app resume
  useEffect(() => {
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription.remove();
  }, []);

  const handleAppStateChange = useCallback(
    (nextAppState: AppStateStatus) => {
      if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
        syncAll();
      }
      appState.current = nextAppState;
    },
    [syncAll]
  );

  return {
    queue: syncQueue.queue,
    syncing: syncQueue.syncing,
    isOnline: syncQueue.isOnline,
    addToQueue: syncQueue.add,
    syncAll,
    getFailedCount: syncQueue.getFailedCount,
  };
}
