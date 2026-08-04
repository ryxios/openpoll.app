import { useState } from 'react';
import { Button } from '../ui/button';
import type { ScalePollSettings } from '@/lib/poll-types';

export function ScaleVoteForm({
  settings,
  onSubmit,
  disabled
}: {
  settings: ScalePollSettings;
  onSubmit: (value: number) => Promise<void>;
  disabled?: boolean;
}) {
  const [value, setValue] = useState(settings.min);
  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        await onSubmit(value);
      }}
    >
      <div className="flex justify-between text-sm">
        <span>{settings.leftLabel ?? settings.min}</span>
        <strong>{value}</strong>
        <span>{settings.rightLabel ?? settings.max}</span>
      </div>
      <input
        className="w-full"
        type="range"
        min={settings.min}
        max={settings.max}
        step={settings.step}
        value={value}
        onChange={(event) => setValue(Number(event.target.value))}
        aria-label="Skalenwert"
      />
      <Button type="submit" disabled={disabled}>
        Absenden
      </Button>
    </form>
  );
}
