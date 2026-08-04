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
import { WordcloudResult } from './results/WordcloudResult';
import { aggregateWordcloudResponses } from '@/lib/wordcloud';
import {
  buildQuizResults,
  buildRankingResults,
  buildScaleResults,
  buildWordcloudResults
} from '@/lib/response-results';
import {
  parsePollSettings,
  type QuizPollSettings,
  type ScalePollSettings,
  type TextPollSettings
} from '@/lib/poll-types';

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
    } as never) as never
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

  if (data && data.questionType !== 'choice' && data.questionType !== 'quiz') {
    return (
      <SpecialResults
        poll={data}
        view={currentView}
        compact={compact}
        showQuestion={showQuestion}
        showStatus={showStatus}
        showTotalVotes={showTotalVotes}
      />
    );
  }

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

      {currentView === 'bars' || currentView === 'quiz-bars' ? (
        <BarsView
          results={results}
          showVoteCounts={showVoteCounts}
          showPercentages={showPercentages}
        />
      ) : currentView === 'pie' || currentView === 'donut' ? (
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
      ) : null}
      {data?.questionType === 'quiz' && <QuizSummary poll={data} />}
    </section>
  );
}

function ResultsHeader({
  poll,
  showQuestion,
  showStatus
}: {
  poll: Poll;
  showQuestion: boolean;
  showStatus: boolean;
}) {
  return (
    <header className="openpoll-results-header">
      {showQuestion && (
        <h1 className="openpoll-results-question">{poll.question}</h1>
      )}
      {showStatus && (
        <p className="openpoll-results-status">
          <span
            className={`openpoll-results-status-dot ${poll.isLocked ? 'is-closed' : 'is-open'}`}
          />
          {poll.isLocked ? 'Geschlossen' : 'Geöffnet'}
        </p>
      )}
    </header>
  );
}

function SpecialResults({
  poll,
  view,
  compact,
  showQuestion,
  showStatus,
  showTotalVotes
}: {
  poll: Poll;
  view: ResultsView;
  compact: boolean;
  showQuestion: boolean;
  showStatus: boolean;
  showTotalVotes: boolean;
}) {
  const responses = poll.responses ?? [];
  return (
    <section
      className="openpoll-results-only"
      data-results-view={view}
      data-compact={compact}
    >
      <ResultsHeader
        poll={poll}
        showQuestion={showQuestion}
        showStatus={showStatus}
      />
      {showTotalVotes && (
        <p>
          <strong>{poll.votes}</strong> Antworten
        </p>
      )}
      {poll.questionType === 'wordcloud' && (
        <WordcloudResults
          poll={poll}
          responses={responses}
          list={view === 'word-list'}
        />
      )}
      {poll.questionType === 'scale' && (
        <ScaleResults poll={poll} averageOnly={view === 'scale-average'} />
      )}
      {poll.questionType === 'text' && (
        <TextResults poll={poll} cards={view === 'text-cards'} />
      )}
      {poll.questionType === 'ranking' && (
        <RankingResults poll={poll} list={view === 'ranking-list'} />
      )}
    </section>
  );
}

function WordcloudResults({
  poll,
  responses,
  list
}: {
  poll: Poll;
  responses: Poll['responses'];
  list: boolean;
}) {
  const settings = parsePollSettings(
    'wordcloud',
    poll.settingsJson
  ) as import('@/lib/poll-types').WordcloudPollSettings;
  if (!settings.showImmediately && !poll.isLocked)
    return (
      <p className="openpoll-results-empty">
        Die Wordcloud wird nach dem Schließen angezeigt.
      </p>
    );
  const data = aggregateWordcloudResponses(responses);
  const results = buildWordcloudResults(responses);
  if (!results.length)
    return <p className="openpoll-results-empty">Noch keine Ergebnisse</p>;
  if (!list) return <WordcloudResult pollId={poll.shortId} words={data} />;
  return (
    <div className="space-y-2" aria-label="Wortliste">
      {results.map((item) => (
        <div key={item.text} className="openpoll-wordcloud-word">
          <span>{item.text}</span> <small>× {item.count}</small>
        </div>
      ))}
    </div>
  );
}

function ScaleResults({
  poll,
  averageOnly
}: {
  poll: Poll;
  averageOnly: boolean;
}) {
  const results = buildScaleResults(poll.responses);
  const settings = parsePollSettings(
    'scale',
    poll.settingsJson
  ) as ScalePollSettings;
  if (!results.count)
    return <p className="openpoll-results-empty">Noch keine Ergebnisse</p>;
  return (
    <div className="space-y-4">
      <p className="text-2xl font-bold">
        Durchschnitt: {results.average?.toFixed(2)} / {settings.max}
      </p>
      <p>Median: {results.median}</p>
      {!averageOnly && (
        <div className="openpoll-results-bars">
          {results.distribution.map((item) => (
            <div className="openpoll-results-bar-item" key={item.value}>
              <div className="openpoll-results-bar-header">
                <span>{item.value}</span>
                <span>{item.count}</span>
              </div>
              <div className="openpoll-results-bar-track">
                <div
                  className="openpoll-results-bar-fill"
                  style={{
                    width: `${(item.count / Math.max(...results.distribution.map((entry) => entry.count))) * 100}%`
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TextResults({ poll, cards }: { poll: Poll; cards: boolean }) {
  const settings = parsePollSettings(
    'text',
    poll.settingsJson
  ) as TextPollSettings;
  if (!settings.showResponsesLive && !poll.isLocked)
    return (
      <p className="openpoll-results-empty">
        Antworten werden nach dem Schließen angezeigt.
      </p>
    );
  const responses = poll.responses.filter((response) => response.textValue);
  return (
    <ol className={cards ? 'openpoll-text-cards' : 'space-y-2'}>
      {responses.map((response) => (
        <li className={cards ? 'openpoll-text-card' : ''} key={response.id}>
          {response.textValue}
        </li>
      ))}
    </ol>
  );
}

function RankingResults({ poll, list }: { poll: Poll; list: boolean }) {
  const results = buildRankingResults(poll.options, poll.responses);
  return (
    <ol className="space-y-3">
      {results.map((item, index) => (
        <li key={item.id} className="openpoll-results-bar-item">
          <div className="openpoll-results-bar-header">
            <span>
              {index + 1}. {item.label}
            </span>
            <span>
              {item.averageRank ? `Ø ${item.averageRank.toFixed(2)}` : '–'}
            </span>
          </div>
          {!list && (
            <div className="openpoll-results-bar-track">
              <div
                className="openpoll-results-bar-fill"
                style={{
                  width: item.averageRank ? `${100 / item.averageRank}%` : '0%'
                }}
              />
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

function QuizSummary({ poll }: { poll: Poll }) {
  const settings = parsePollSettings(
    'quiz',
    poll.settingsJson
  ) as QuizPollSettings;
  const visible =
    settings.showCorrectAfterVote ||
    (poll.isLocked && settings.showCorrectWhenClosed);
  if (!visible) return null;
  const quiz = buildQuizResults(poll.responses);
  return (
    <aside className="rounded-md border p-4">
      <strong>{quiz.percentageCorrect.toFixed(1)} % korrekt</strong>
      {settings.explanation && <p>{settings.explanation}</p>}
      <p>
        Richtige Antwort:{' '}
        {poll.options
          .filter((option) => settings.correctOptionIds.includes(option.id))
          .map((option) => option.option)
          .join(', ')}
      </p>
    </aside>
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
