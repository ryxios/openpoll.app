import { describe, expect, it, vi } from 'vitest';
import {
  applyClassroomboardCommand,
  getAllowedParentOrigins,
  getResultsViewFromCommand,
  isAllowedEmbedMessage,
  parseClassroomboardCommand,
  type ClassroomboardEmbedCommand
} from './embed-messaging';

const scaleCommand = {
  source: 'classroomboard',
  type: 'openpoll:set-scale',
  pollId: 'abc123',
  payload: { scale: 1.5 }
} satisfies ClassroomboardEmbedCommand;

describe('embed messaging', () => {
  it('parses and deduplicates explicitly configured origins', () => {
    expect(
      getAllowedParentOrigins(
        ' https://classroom.example.ch,app://obsidian.md,*,https://classroom.example.ch '
      )
    ).toEqual(['https://classroom.example.ch', 'app://obsidian.md']);
  });

  it('accepts a valid command only from an allowed origin', () => {
    expect(
      isAllowedEmbedMessage(
        { origin: 'https://classroom.example.ch', data: scaleCommand },
        ['https://classroom.example.ch'],
        'abc123'
      )
    ).toEqual(scaleCommand);

    expect(
      isAllowedEmbedMessage(
        { origin: 'https://attacker.example', data: scaleCommand },
        ['https://classroom.example.ch'],
        'abc123'
      )
    ).toBeNull();
  });

  it('rejects unknown types, sources, poll IDs, and invalid payloads', () => {
    expect(
      parseClassroomboardCommand(
        { ...scaleCommand, type: 'openpoll:delete' },
        'abc123'
      )
    ).toBeNull();
    expect(
      parseClassroomboardCommand(
        { ...scaleCommand, source: 'openpoll' },
        'abc123'
      )
    ).toBeNull();
    expect(
      parseClassroomboardCommand(
        { ...scaleCommand, pollId: 'different' },
        'abc123'
      )
    ).toBeNull();
    expect(
      parseClassroomboardCommand(
        { ...scaleCommand, pollId: undefined },
        'abc123'
      )
    ).toBeNull();
    expect(
      parseClassroomboardCommand(
        { ...scaleCommand, payload: { scale: 3 } },
        'abc123'
      )
    ).toBeNull();
    expect(
      parseClassroomboardCommand(
        { ...scaleCommand, payload: { scale: true } },
        'abc123'
      )
    ).toBeNull();
    expect(
      parseClassroomboardCommand(
        { ...scaleCommand, payload: { scale: '1.5' } },
        'abc123'
      )
    ).toBeNull();
  });

  it('applies validated scale and compact commands', () => {
    const setProperty = vi.fn();
    const root: {
      style: { setProperty: typeof setProperty };
      dataset: { compact?: string };
    } = { style: { setProperty }, dataset: {} };

    expect(applyClassroomboardCommand(scaleCommand, root)).toBe('updated');
    expect(setProperty).toHaveBeenCalledWith('--openpoll-scale', '1.5');

    expect(
      applyClassroomboardCommand(
        {
          source: 'classroomboard',
          type: 'openpoll:set-compact',
          pollId: 'abc123',
          payload: { compact: true }
        },
        root
      )
    ).toBe('updated');
    expect(root.dataset.compact).toBe('true');
  });

  it('signals refresh without mutating visual state', () => {
    const root = { style: { setProperty: vi.fn() }, dataset: {} };
    expect(
      applyClassroomboardCommand(
        {
          source: 'classroomboard',
          type: 'openpoll:refresh',
          pollId: 'abc123'
        },
        root
      )
    ).toBe('refresh');
    expect(root.style.setProperty).not.toHaveBeenCalled();
  });

  it('validates and exposes a results-view command', () => {
    const command = parseClassroomboardCommand(
      {
        source: 'classroomboard',
        type: 'openpoll:set-results-view',
        pollId: 'abc123',
        payload: { view: 'pie' }
      },
      'abc123'
    );

    expect(command).not.toBeNull();
    expect(getResultsViewFromCommand(command!)).toBe('pie');
    expect(
      parseClassroomboardCommand(
        {
          source: 'classroomboard',
          type: 'openpoll:set-results-view',
          pollId: 'abc123',
          payload: { view: 'unknown' }
        },
        'abc123'
      )
    ).toBeNull();
  });
});
