import { useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Button } from '../ui/button';
import type { PollOption } from '@/models/types';

export function RankingVoteForm({
  options,
  maxRankedItems,
  onSubmit,
  disabled
}: {
  options: PollOption[];
  maxRankedItems?: number | null;
  onSubmit: (ids: number[]) => Promise<void>;
  disabled?: boolean;
}) {
  const limit = maxRankedItems ?? options.length;
  const [items, setItems] = useState(() => options.slice(0, limit));
  const move = (index: number, delta: number) =>
    setItems((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target]!, next[index]!];
      return next;
    });
  return (
    <form
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        await onSubmit(items.map((item) => item.id));
      }}
    >
      <ol className="space-y-2">
        {items.map((item, index) => (
          <li
            key={item.id}
            className="flex items-center gap-2 rounded-md border p-3"
          >
            <strong>{index + 1}.</strong>
            <span className="flex-1">{item.option}</span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => move(index, -1)}
              disabled={index === 0}
              aria-label={`${item.option} nach oben`}
            >
              <ArrowUp />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => move(index, 1)}
              disabled={index === items.length - 1}
              aria-label={`${item.option} nach unten`}
            >
              <ArrowDown />
            </Button>
          </li>
        ))}
      </ol>
      <Button type="submit" disabled={disabled}>
        Absenden
      </Button>
    </form>
  );
}
