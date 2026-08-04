export type PollEventType =
  | 'vote'
  | 'poll_updated'
  | 'option_added'
  | 'option_updated'
  | 'option_deleted'
  | 'poll_opened'
  | 'poll_closed'
  | 'poll_deleted'
  | 'results_changed'
  | 'poll_reset';

export interface PollRealtimeEvent {
  type: PollEventType;
  pollId: string;
  timestamp: number;
}

type PollListener = (event: PollRealtimeEvent) => void;

const channels = new Map<string, Set<PollListener>>();

export function subscribeToPoll(
  pollId: string,
  listener: PollListener
): () => void {
  let listeners = channels.get(pollId);

  if (!listeners) {
    listeners = new Set<PollListener>();
    channels.set(pollId, listeners);
  }

  listeners.add(listener);

  return () => {
    const currentListeners = channels.get(pollId);

    if (!currentListeners) return;

    currentListeners.delete(listener);

    if (currentListeners.size === 0) {
      channels.delete(pollId);
    }
  };
}

export function publishPollUpdate(pollId: string, type: PollEventType): void {
  const listeners = channels.get(pollId);

  if (!listeners?.size) return;

  const event: PollRealtimeEvent = {
    type,
    pollId,
    timestamp: Date.now()
  };

  for (const listener of [...listeners]) {
    try {
      listener(event);
    } catch (error) {
      console.error('Poll event listener failed', { pollId, type, error });
    }
  }
}
