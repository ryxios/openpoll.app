import { MAX_EMBED_SCALE, MIN_EMBED_SCALE } from './embed-params';
import type { ResultsView } from './embed-params';

export type OpenPollEmbedEventType =
  | 'openpoll:ready'
  | 'openpoll:updated'
  | 'openpoll:voted'
  | 'openpoll:error'
  | 'openpoll:height-changed';

export interface OpenPollEmbedEvent {
  source: 'openpoll';
  type: OpenPollEmbedEventType;
  pollId: string;
  payload?: unknown;
}

export type ClassroomboardEmbedCommandType =
  | 'openpoll:set-scale'
  | 'openpoll:set-compact'
  | 'openpoll:set-results-view'
  | 'openpoll:refresh';

export interface ClassroomboardEmbedCommand {
  source: 'classroomboard';
  type: ClassroomboardEmbedCommandType;
  pollId: string;
  payload?: unknown;
}

interface EmbedDocumentRoot {
  style: Pick<CSSStyleDeclaration, 'setProperty'>;
  dataset: { compact?: string };
}

const commandTypes = new Set<ClassroomboardEmbedCommandType>([
  'openpoll:set-scale',
  'openpoll:set-compact',
  'openpoll:set-results-view',
  'openpoll:refresh'
]);

export function getAllowedParentOrigins(value?: string): string[] {
  const configuredValue =
    value ?? import.meta.env.PUBLIC_CLASSROOMBOARD_ALLOWED_ORIGINS ?? '';
  const configured = typeof configuredValue === 'string' ? configuredValue : '';

  return [
    ...new Set(
      configured
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => Boolean(origin) && origin !== '*')
    )
  ];
}

export function postOpenPollEvent(
  event: OpenPollEmbedEvent,
  targetOrigin: string
): void {
  if (window.parent === window) return;
  window.parent.postMessage(event, targetOrigin);
}

export function postOpenPollEventToAllowedOrigins(
  event: OpenPollEmbedEvent,
  allowedOrigins: string[]
): void {
  for (const origin of allowedOrigins) {
    try {
      postOpenPollEvent(event, origin);
    } catch (error) {
      console.error('Invalid Classroomboard parent origin', { origin, error });
    }
  }
}

export function parseClassroomboardCommand(
  data: unknown,
  pollId: string
): ClassroomboardEmbedCommand | null {
  if (!data || typeof data !== 'object') return null;

  const message = data as Record<string, unknown>;
  if (message.source !== 'classroomboard') return null;
  if (
    typeof message.type !== 'string' ||
    !commandTypes.has(message.type as ClassroomboardEmbedCommandType)
  ) {
    return null;
  }
  if (message.pollId !== pollId) return null;

  if (message.type === 'openpoll:set-scale') {
    if (!message.payload || typeof message.payload !== 'object') return null;
    const scale = (message.payload as Record<string, unknown>).scale;
    if (
      typeof scale !== 'number' ||
      !Number.isFinite(scale) ||
      scale < MIN_EMBED_SCALE ||
      scale > MAX_EMBED_SCALE
    ) {
      return null;
    }
  }

  if (message.type === 'openpoll:set-compact') {
    if (!message.payload || typeof message.payload !== 'object') return null;
    if (
      typeof (message.payload as Record<string, unknown>).compact !== 'boolean'
    ) {
      return null;
    }
  }

  if (message.type === 'openpoll:set-results-view') {
    if (!message.payload || typeof message.payload !== 'object') return null;
    const view = (message.payload as Record<string, unknown>).view;
    if (view !== 'bars' && view !== 'pie' && view !== 'donut') return null;
  }

  return message as unknown as ClassroomboardEmbedCommand;
}

export function isAllowedEmbedMessage(
  event: Pick<MessageEvent, 'origin' | 'data'>,
  allowedOrigins: string[],
  pollId: string
): ClassroomboardEmbedCommand | null {
  if (!allowedOrigins.includes(event.origin)) return null;
  return parseClassroomboardCommand(event.data, pollId);
}

export function applyClassroomboardCommand(
  message: ClassroomboardEmbedCommand,
  root: EmbedDocumentRoot
): 'refresh' | 'updated' {
  if (message.type === 'openpoll:set-scale') {
    const payload = message.payload as { scale: number };
    root.style.setProperty('--openpoll-scale', String(payload.scale));
  } else if (message.type === 'openpoll:set-compact') {
    const payload = message.payload as { compact: boolean };
    root.dataset.compact = String(payload.compact);
  } else if (message.type === 'openpoll:refresh') {
    return 'refresh';
  }

  return 'updated';
}

export function getResultsViewFromCommand(
  message: ClassroomboardEmbedCommand
): ResultsView | null {
  if (message.type !== 'openpoll:set-results-view') return null;
  return (message.payload as { view: ResultsView }).view;
}
