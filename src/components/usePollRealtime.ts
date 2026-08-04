import { useEffect, useRef } from 'react';

interface UsePollRealtimeOptions {
  pollId: string;
  onUpdate: (eventType: string) => void | Promise<unknown>;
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
    const handleUpdate = (event: Event) => {
      let eventType = 'poll_update';
      if (event instanceof MessageEvent && typeof event.data === 'string') {
        try {
          const parsed = JSON.parse(event.data) as { type?: unknown };
          if (typeof parsed.type === 'string') eventType = parsed.type;
        } catch {
          // A malformed event still triggers a safe refetch.
        }
      }
      void onUpdateRef.current(eventType);
    };

    source.addEventListener('poll_update', handleUpdate);

    return () => {
      source.removeEventListener('poll_update', handleUpdate);
      source.close();
    };
  }, [pollId]);
}
