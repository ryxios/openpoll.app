import { useState } from 'react';
import { Button } from '../ui/button';
import type { TextPollSettings } from '@/lib/poll-types';

export function TextVoteForm({
  settings,
  onSubmit,
  disabled
}: {
  settings: TextPollSettings;
  onSubmit: (text: string) => Promise<void>;
  disabled?: boolean;
}) {
  const [value, setValue] = useState('');
  const maxLength = settings.maxLength ?? 500;
  const valid = value.trim().length > 0 && value.length <= maxLength;
  return (
    <form
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (valid) await onSubmit(value);
      }}
    >
      <textarea
        className="w-full min-h-28 rounded-md border bg-background p-3"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        maxLength={maxLength}
        aria-label="Kurzantwort"
      />
      <p className="text-sm text-muted-foreground">
        {value.length}/{maxLength} Zeichen
      </p>
      <Button type="submit" disabled={!valid || disabled}>
        Absenden
      </Button>
    </form>
  );
}
