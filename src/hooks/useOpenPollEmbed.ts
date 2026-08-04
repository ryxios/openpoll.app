import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  applyClassroomboardCommand,
  getAllowedParentOrigins,
  getResultsViewFromCommand,
  isAllowedEmbedMessage,
  postOpenPollEventToAllowedOrigins,
  type OpenPollEmbedEventType
} from '@/lib/embed-messaging';
import type { ResultsView } from '@/lib/embed-params';

interface UseOpenPollEmbedOptions {
  pollId: string;
  mode: 'results' | 'vote' | 'moderator';
  refetch: () => void | Promise<unknown>;
  enabled?: boolean;
  resultsView?: ResultsView;
  onResultsViewChange?: (view: ResultsView) => void;
}

export function useOpenPollEmbed({
  pollId,
  mode,
  refetch,
  enabled = true,
  resultsView,
  onResultsViewChange
}: UseOpenPollEmbedOptions) {
  const allowedOrigins = useMemo(() => {
    const runtimeValue =
      typeof document === 'undefined'
        ? undefined
        : document.documentElement.dataset.allowedParentOrigins;
    return getAllowedParentOrigins(runtimeValue);
  }, []);
  const refetchRef = useRef(refetch);
  const onResultsViewChangeRef = useRef(onResultsViewChange);
  const readyPayloadRef = useRef({
    mode,
    ...(resultsView ? { view: resultsView } : {})
  });

  useEffect(() => {
    refetchRef.current = refetch;
  }, [refetch]);

  useEffect(() => {
    onResultsViewChangeRef.current = onResultsViewChange;
  }, [onResultsViewChange]);

  const postEvent = useCallback(
    (type: OpenPollEmbedEventType, payload?: unknown) => {
      if (!enabled) return;
      postOpenPollEventToAllowedOrigins(
        { source: 'openpoll', type, pollId, payload },
        allowedOrigins
      );
    },
    [allowedOrigins, enabled, pollId]
  );

  useEffect(() => {
    if (!enabled) return;

    const handleMessage = (event: MessageEvent) => {
      const message = isAllowedEmbedMessage(event, allowedOrigins, pollId);
      if (!message) return;

      const nextView = getResultsViewFromCommand(message);
      if (nextView) {
        onResultsViewChangeRef.current?.(nextView);
        return;
      }

      if (
        applyClassroomboardCommand(message, document.documentElement) ===
        'refresh'
      ) {
        void refetchRef.current();
      }
    };

    window.addEventListener('message', handleMessage);
    postEvent('openpoll:ready', readyPayloadRef.current);

    return () => window.removeEventListener('message', handleMessage);
  }, [allowedOrigins, enabled, pollId, postEvent]);

  useEffect(() => {
    if (!enabled) return;

    const root = document.getElementById('openpoll-embed-root');
    const content = document.getElementById('openpoll-embed-content');
    if (!root || !content || typeof ResizeObserver === 'undefined') return;

    let lastHeight = 0;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const sendHeight = () => {
      if (timeout !== undefined) return;
      timeout = setTimeout(() => {
        timeout = undefined;
        const rootStyle = window.getComputedStyle(root);
        const verticalPadding =
          Number.parseFloat(rootStyle.paddingTop) +
          Number.parseFloat(rootStyle.paddingBottom);
        const height = Math.ceil(
          content.getBoundingClientRect().height + verticalPadding
        );
        if (height === lastHeight) return;
        lastHeight = height;
        postEvent('openpoll:height-changed', { height });
      }, 100);
    };

    const observer = new ResizeObserver(sendHeight);
    observer.observe(content);
    sendHeight();

    return () => {
      observer.disconnect();
      if (timeout !== undefined) clearTimeout(timeout);
    };
  }, [enabled, postEvent]);

  return { postEvent };
}
