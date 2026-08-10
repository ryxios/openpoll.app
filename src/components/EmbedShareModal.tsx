import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';
import type { Poll } from '@/models/types';
import {
  buildEmbedUrl,
  RESULT_VIEWS,
  type EmbedLinkOptions
} from './EmbedLinkBuilder';
import {
  defaultResultsView,
  POLL_THEMES,
  type PollTheme
} from '@/lib/poll-types';
import { parseResultsView, type ResultsView } from '@/lib/embed-params';

const booleanOptions = [
  'transparent',
  'compact',
  'showQuestion',
  'showStatus',
  'showTotalVotes',
  'showVoteCounts',
  'showPercentages',
  'showLegend'
] as const;

export function EmbedShareModal({
  poll,
  baseUrl,
  allowModerator,
  open,
  onOpenChange
}: {
  poll: Poll;
  baseUrl: string;
  allowModerator: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [options, setOptions] = useState<EmbedLinkOptions>({
    route: 'results',
    view: defaultResultsView(poll.questionType) as ResultsView,
    transparent: false,
    compact: false,
    scale: 1,
    showQuestion: true,
    showStatus: true,
    showTotalVotes: true,
    showVoteCounts: true,
    showPercentages: true,
    showLegend: true,
    theme: poll.theme
  });
  const update = <K extends keyof EmbedLinkOptions>(
    key: K,
    value: EmbedLinkOptions[K]
  ) => setOptions((current) => ({ ...current, [key]: value }));
  const safeOptions = {
    ...options,
    view: parseResultsView(options.view ?? null, poll.questionType)
  };
  const url = buildEmbedUrl(baseUrl, poll.shortId, safeOptions);

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(url);
      alert('Embed URL kopiert!');
    } catch (err) {
      console.error('Failed to copy: ', err);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Embed-Code generieren</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <nav className="flex flex-wrap gap-3 text-sm">
            <a className="underline" href={`${baseUrl}/poll/${poll.shortId}`}>
              Poll-Seite
            </a>
            <a
              className="underline"
              href={`${baseUrl}/poll/${poll.shortId}/vote`}
            >
              Vote-Seite
            </a>
            {allowModerator && (
              <a
                className="underline"
                href={`${baseUrl}/poll/${poll.shortId}/moderator`}
              >
                Moderator-Seite
              </a>
            )}
          </nav>

          <div className="grid gap-3 sm:grid-cols-3">
            <label>
              Route
              <select
                className="block w-full rounded border p-2"
                value={options.route}
                onChange={(event) =>
                  update(
                    'route',
                    event.target.value as EmbedLinkOptions['route']
                  )
                }
              >
                <option value="standard">Standard</option>
                <option value="vote">Vote</option>
                {allowModerator && <option value="moderator">Moderator</option>}
                <option value="results">Ergebnisse</option>
              </select>
            </label>
            {options.route === 'results' && (
              <label>
                Ansicht
                <select
                  className="block w-full rounded border p-2"
                  value={safeOptions.view}
                  onChange={(event) =>
                    update('view', event.target.value as ResultsView)
                  }
                >
                  {RESULT_VIEWS[poll.questionType].map((view) => (
                    <option key={view.value} value={view.value}>
                      {view.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Theme
              <select
                className="block w-full rounded border p-2"
                value={options.theme}
                onChange={(event) =>
                  update('theme', event.target.value as PollTheme)
                }
              >
                {POLL_THEMES.map((theme) => (
                  <option key={theme}>{theme}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <label>
              Skalierung{' '}
              <input
                type="number"
                min="0.75"
                max="2"
                step="0.05"
                value={options.scale}
                onChange={(event) =>
                  update('scale', Number(event.target.value))
                }
              />
            </label>
            {booleanOptions.map((key) => (
              <label key={key} className="flex gap-2">
                <input
                  type="checkbox"
                  checked={options[key]}
                  onChange={(event) => update(key, event.target.checked)}
                />
                {key}
              </label>
            ))}
          </div>

          <output className="block break-all rounded bg-muted p-3 text-sm">
            {url}
          </output>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Abbrechen
          </Button>
          <Button type="button" variant="outline" asChild>
            <a href={url} target="_blank" rel="noreferrer">
              Öffnen
            </a>
          </Button>
          <Button type="button" onClick={copyToClipboard}>
            Embed-Code kopieren
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
