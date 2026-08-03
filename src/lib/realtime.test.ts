import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  publishPollUpdate,
  subscribeToPoll,
  type PollRealtimeEvent
} from './realtime';

const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length) cleanups.pop()?.();
  vi.restoreAllMocks();
});

function subscribe(
  pollId: string,
  listener: (event: PollRealtimeEvent) => void
): void {
  cleanups.push(subscribeToPoll(pollId, listener));
}

describe('poll realtime event bus', () => {
  it('delivers one event to a listener for the poll', () => {
    const listener = vi.fn();
    subscribe('poll-a', listener);

    publishPollUpdate('poll-a', 'vote');

    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith({
      type: 'vote',
      pollId: 'poll-a',
      timestamp: expect.any(Number)
    });
  });

  it('does not deliver events from another poll', () => {
    const listener = vi.fn();
    subscribe('poll-a', listener);

    publishPollUpdate('poll-b', 'vote');

    expect(listener).not.toHaveBeenCalled();
  });

  it('delivers an event to every listener on the channel', () => {
    const first = vi.fn();
    const second = vi.fn();
    subscribe('poll-a', first);
    subscribe('poll-a', second);

    publishPollUpdate('poll-a', 'option_updated');

    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();
  });

  it('stops delivery after unsubscribe', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToPoll('poll-a', listener);

    unsubscribe();
    publishPollUpdate('poll-a', 'vote');

    expect(listener).not.toHaveBeenCalled();
  });

  it('continues delivery when another listener throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const second = vi.fn();
    subscribe('poll-a', () => {
      throw new Error('listener failed');
    });
    subscribe('poll-a', second);

    publishPollUpdate('poll-a', 'vote');

    expect(second).toHaveBeenCalledOnce();
  });
});
