import { useEffect, useId, useMemo, useState } from 'react';
import {
  QueryClient,
  QueryClientProvider,
  useQuery
} from '@tanstack/react-query';
import type { Poll } from '@/models/types';
import type { ResultsView } from '@/lib/embed-params';
import { buildChartSegments, buildPollResults } from '@/lib/poll-results';
import { trpc } from '@/lib/trpcs';
import { usePollRealtime } from './usePollRealtime';
import { useOpenPollEmbed } from '@/hooks/useOpenPollEmbed';

export interface PollResultsOnlyProps {
  poll: Poll;
  view?: ResultsView;
  compact?: boolean;
  showQuestion?: boolean;
  showEventName?: boolean;
  showStatus?: boolean;
  showTotalVotes?: boolean;
  showVoteCounts?: boolean;
  showPercentages?: boolean;
  showLegend?: boolean;
}

export default function PollResultsOnly(props: PollResultsOnlyProps) {
  // Keep result data request-local during SSR. A module-level cache can retain
  // an older poll between requests and make the hydrated client render differ.
  const [resultsQueryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={resultsQueryClient}>
      <PollResultsOnlyContent {...props} />
    </QueryClientProvider>
  );
}

function PollResultsOnlyContent({
  poll,
  view = 'bars',
  compact = false,
  showQuestion = true,
  showEventName = false,
  showStatus = true,
  showTotalVotes = true,
  showVoteCounts = true,
  showPercentages = true,
  showLegend = true
}: PollResultsOnlyProps) {
  const [currentView, setCurrentView] = useState<ResultsView>(view);
  // The installed tRPC package resolves TanStack's CJS declaration while the
  // app imports its ESM declaration. Runtime objects are identical; narrow the
  // options at this boundary until those dependencies are aligned.
  const pollQuery = useQuery(
    trpc.poll.get.queryOptions(poll.shortId, {
      initialData: poll,
      refetchInterval: 30000
    }) as never
  );
  const data = pollQuery.data as Poll | undefined;
  const { refetch, isError } = pollQuery;
  const { postEvent } = useOpenPollEmbed({
    pollId: poll.shortId,
    mode: 'results',
    refetch,
    enabled: true,
    resultsView: view,
    onResultsViewChange: setCurrentView
  });

  usePollRealtime({
    pollId: poll.shortId,
    onUpdate: async (eventType) => {
      await refetch();
      postEvent('openpoll:updated', { eventType });
    }
  });

  useEffect(() => {
    if (isError) postEvent('openpoll:error', { operation: 'results-refetch' });
  }, [isError, postEvent]);

  const { results, totalOptionVotes } = useMemo(
    () => buildPollResults(data?.options ?? []),
    [data?.options]
  );
  const segments = useMemo(() => buildChartSegments(results), [results]);
  const hasResults = totalOptionVotes > 0;

  return (
    <section
      className="openpoll-results-only"
      data-results-view={currentView}
      data-compact={compact}
      aria-label="Poll-Ergebnisse"
    >
      <header className="openpoll-results-header">
        {showEventName && (
          <p className="openpoll-results-event">{data?.event}</p>
        )}
        {showQuestion && (
          <h1 className="openpoll-results-question">{data?.question}</h1>
        )}
        {showStatus && (
          <p className="openpoll-results-status" role="status">
            <span
              className={`openpoll-results-status-dot ${data?.isLocked ? 'is-closed' : 'is-open'}`}
              aria-hidden="true"
            />
            {data?.isLocked ? 'Geschlossen' : 'Geöffnet'}
          </p>
        )}
      </header>

      {showTotalVotes && (
        <dl className="openpoll-results-totals">
          <div>
            <dt>Abgegebene Abstimmungen</dt>
            <dd>{data?.votes ?? 0}</dd>
          </div>
          <div>
            <dt>Ausgewählte Antworten</dt>
            <dd>{totalOptionVotes}</dd>
          </div>
        </dl>
      )}

      {!hasResults && (
        <p className="openpoll-results-empty" role="status">
          Noch keine Ergebnisse
        </p>
      )}

      {currentView === 'bars' ? (
        <BarsView
          results={results}
          showVoteCounts={showVoteCounts}
          showPercentages={showPercentages}
        />
      ) : (
        <ChartView
          view={currentView}
          pollVotes={data?.votes ?? 0}
          segments={segments}
          hasResults={hasResults}
          showTotalVotes={showTotalVotes}
          showVoteCounts={showVoteCounts}
          showPercentages={showPercentages}
          showLegend={showLegend}
        />
      )}
    </section>
  );
}

interface ResultDisplayProps {
  results: ReturnType<typeof buildPollResults>['results'];
  showVoteCounts: boolean;
  showPercentages: boolean;
}

function BarsView({
  results,
  showVoteCounts,
  showPercentages
}: ResultDisplayProps) {
  return (
    <div className="openpoll-results-bars" aria-label="Balkendiagramm">
      {results.map((result) => (
        <div className="openpoll-results-bar-item" key={result.id}>
          <div className="openpoll-results-bar-header">
            <span className="openpoll-results-label">{result.label}</span>
            <ResultValues
              votes={result.votes}
              percentage={result.percentage}
              showVoteCounts={showVoteCounts}
              showPercentages={showPercentages}
            />
          </div>
          <div className="openpoll-results-bar-track" aria-hidden="true">
            <div
              className="openpoll-results-bar-fill"
              style={{
                width: `${result.percentage}%`,
                backgroundColor: result.color
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

interface ChartViewProps {
  view: 'pie' | 'donut';
  pollVotes: number;
  segments: ReturnType<typeof buildChartSegments>;
  hasResults: boolean;
  showTotalVotes: boolean;
  showVoteCounts: boolean;
  showPercentages: boolean;
  showLegend: boolean;
}

function ChartView({
  view,
  pollVotes,
  segments,
  hasResults,
  showTotalVotes,
  showVoteCounts,
  showPercentages,
  showLegend
}: ChartViewProps) {
  const descriptionId = useId();
  const radius = view === 'pie' ? 10 : 15;
  const strokeWidth = view === 'pie' ? 20 : 8;
  const description = segments
    .map(
      (result) =>
        `${result.label}: ${result.votes} Stimmen, ${result.percentage.toFixed(1)} Prozent`
    )
    .join('. ');

  return (
    <div className="openpoll-results-chart-layout">
      <svg
        className={`openpoll-results-chart openpoll-results-chart-${view}`}
        viewBox="0 0 42 42"
        role="img"
        aria-label={`${view === 'pie' ? 'Kreisdiagramm' : 'Ringdiagramm'} der Poll-Ergebnisse`}
        aria-describedby={descriptionId}
      >
        <desc id={descriptionId}>
          {hasResults ? description : 'Noch keine Ergebnisse'}
        </desc>
        <circle
          className="openpoll-results-chart-empty"
          cx="21"
          cy="21"
          r={radius}
          pathLength="100"
          fill="none"
          strokeWidth={strokeWidth}
        />
        {hasResults && (
          <g transform="rotate(-90 21 21)" aria-hidden="true">
            {segments.map((segment) => (
              <circle
                className="openpoll-results-chart-segment"
                key={segment.id}
                cx="21"
                cy="21"
                r={radius}
                pathLength="100"
                fill="none"
                stroke={segment.color}
                strokeWidth={strokeWidth}
                strokeDasharray={segment.dashArray}
                strokeDashoffset={segment.dashOffset}
              />
            ))}
          </g>
        )}
        {view === 'donut' && showTotalVotes && (
          <g className="openpoll-results-donut-total" aria-hidden="true">
            <text x="21" y="20" textAnchor="middle">
              {pollVotes}
            </text>
            <text x="21" y="24" textAnchor="middle">
              Abstimmungen
            </text>
          </g>
        )}
      </svg>

      {showLegend && (
        <ul className="openpoll-results-legend" aria-label="Legende">
          {segments.map((result) => (
            <li className="openpoll-results-legend-item" key={result.id}>
              <span
                className="openpoll-results-legend-color"
                style={{ backgroundColor: result.color }}
                aria-hidden="true"
              />
              <span className="openpoll-results-legend-label">
                {result.label}
              </span>
              <ResultValues
                votes={result.votes}
                percentage={result.percentage}
                showVoteCounts={showVoteCounts}
                showPercentages={showPercentages}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ResultValues({
  votes,
  percentage,
  showVoteCounts,
  showPercentages
}: {
  votes: number;
  percentage: number;
  showVoteCounts: boolean;
  showPercentages: boolean;
}) {
  if (!showVoteCounts && !showPercentages) return null;

  return (
    <span className="openpoll-results-values">
      {showVoteCounts && <span>{votes} Stimmen</span>}
      {showPercentages && <span>{percentage.toFixed(1)} %</span>}
    </span>
  );
}
