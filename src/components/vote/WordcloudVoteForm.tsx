import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { trpc } from '@/lib/trpcs';
import type { Poll } from '@/models/types';
import {
  parsePollSettings,
  type WordcloudPollSettings
} from '@/lib/poll-types';
import { cleanWord } from '@/lib/wordcloud';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

const PARTICIPANT_STORAGE_KEY = 'openpoll_participant_id';

export function createWordcloudParticipantId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return `wc_${[...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

export function getOrCreateWordcloudParticipantId(): string {
  const existing = localStorage.getItem(PARTICIPANT_STORAGE_KEY);
  if (existing?.match(/^wc_[A-Za-z0-9_-]{8,80}$/)) return existing;
  const created = createWordcloudParticipantId();
  localStorage.setItem(PARTICIPANT_STORAGE_KEY, created);
  return created;
}

export interface WordcloudVoteFormProps {
  poll: Poll;
  showQuestion?: boolean;
}

export function WordcloudVoteForm({
  poll,
  showQuestion = true
}: WordcloudVoteFormProps) {
  const settings = parsePollSettings(
    'wordcloud',
    poll.settingsJson
  ) as WordcloudPollSettings;
  const [participantId, setParticipantId] = useState<string>();
  const [value, setValue] = useState('');
  const [message, setMessage] = useState<string>();

  useEffect(() => {
    setParticipantId(getOrCreateWordcloudParticipantId());
  }, []);

  const stateQuery = useQuery(
    trpc.poll.getWordcloudParticipantState.queryOptions(
      {
        shortId: poll.shortId,
        participantId: participantId ?? 'wc_pending00'
      },
      { enabled: Boolean(participantId) } as never
    ) as never
  );
  const participantState = stateQuery.data as
    | { words: string[]; remaining: number; limit: number }
    | undefined;

  const submit = useMutation(
    trpc.poll.submitResponse.mutationOptions({
      onSuccess: (result) => {
        if (!result.wordcloud) return;
        stateQuery.refetch();
        setValue('');
        setMessage('Begriff gespeichert');
      },
      onError: (error) => setMessage(error.message)
    })
  );

  const cleaned = cleanWord(value, settings.trimWhitespace);
  const remaining =
    participantState?.remaining ?? settings.maxWordsPerParticipant;
  const valid =
    Boolean(participantId) &&
    cleaned.trim().length > 0 &&
    cleaned.length <= settings.maxWordLength &&
    remaining > 0;

  return (
    <section className="space-y-4">
      {showQuestion && <h1 className="text-2xl font-bold">{poll.question}</h1>}
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!valid || !participantId) return;
          setMessage(undefined);
          submit.mutate({
            questionType: 'wordcloud',
            shortId: poll.shortId,
            participantId,
            word: value
          });
        }}
      >
        <Input
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setMessage(undefined);
          }}
          maxLength={settings.maxWordLength}
          placeholder="Begriff"
          aria-label="Begriff"
          disabled={remaining === 0 || submit.isPending}
        />
        <Button type="submit" disabled={!valid || submit.isPending}>
          {submit.isPending ? 'Wird gespeichert…' : 'Begriff hinzufügen'}
        </Button>
      </form>

      {message && <p role="status">{message}</p>}
      {participantState?.words.length ? (
        <div>
          <h2 className="font-semibold">Du hast eingegeben:</h2>
          <ul className="mt-2 space-y-1">
            {participantState.words.map((word, index) => (
              <li key={`${word}-${index}`}>✓ {word}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="text-sm text-muted-foreground">
        Noch möglich: {remaining} von{' '}
        {participantState?.limit ?? settings.maxWordsPerParticipant} Begriffen
      </p>
    </section>
  );
}
