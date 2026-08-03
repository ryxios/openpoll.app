import { useEffect, useRef } from 'react';

interface UsePollRealtimeOptions {
  pollId: string;
  onUpdate: () => void | Promise<unknown>;
}

export function usePollRealtime({
  pollId,
  onUpdate
}: UsePollRealtimeOptions): void {
  const onUpdateRef = useRef(onUpdate);

  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    const source = new EventSource(`/api/live/${encodeURIComponent(pollId)}`);
    const handleUpdate = () => {
      void onUpdateRef.current();
    };

    source.addEventListener('poll_update', handleUpdate);

    return () => {
      source.removeEventListener('poll_update', handleUpdate);
      source.close();
    };
  }, [pollId]);
}
