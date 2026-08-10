import { useState } from 'react';
import type { Poll, PollOption } from '@/models/types';
import { useVotedPolls } from './useVotedPolls';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import usePollViewTracker from './useTrackView';
import type { User } from '@auth/core/types';
import { parseMarkdownLinks } from '@/utils/links';
import { trpc } from '@/lib/trpcs';
import { useQuery } from '@tanstack/react-query';
import { usePollRealtime } from './usePollRealtime';
import { useOpenPollEmbed } from '@/hooks/useOpenPollEmbed';
import PollResultsOnly from './PollResultsOnly';
import { EmbedShareModal } from './EmbedShareModal';

export function PollForm({
  poll: poll,
  user: user,
  embed = false,
  compact = false,
  showHeader = true,
  showStatistics = true,
  baseUrl
}: {
  poll: Poll;
  user: User | undefined;
  embed?: boolean;
  compact?: boolean;
  showHeader?: boolean;
  showStatistics?: boolean;
  baseUrl?: string;
}) {
  const [embedShareOpen, setEmbedShareOpen] = useState(false);
  const { hasVotedOnPoll } = useVotedPolls(poll.shortId);
  usePollViewTracker(poll.shortId);

  const query = useQuery(
    trpc.poll.get.queryOptions(poll.shortId, {
      initialData: poll,
      refetchInterval: 30000
    } as never) as never
  );
  const data = query.data as Poll | undefined;
  const { refetch } = query;

  const { postEvent } = useOpenPollEmbed({
    pollId: poll.shortId,
    mode: 'results',
    refetch,
    enabled: embed
  });
  usePollRealtime({
    pollId: poll.shortId,
    onUpdate: async (eventType) => {
      await refetch();
      postEvent('openpoll:updated', { eventType });
    }
  });

  const HasVotedButton = ({ hasVotedOnPoll }: { hasVotedOnPoll: boolean }) => {
    if (hasVotedOnPoll) {
      return <Button disabled={true}>You have voted</Button>;
    } else {
      return (
        <Button asChild>
          <a href={`${embed ? '/embed' : ''}/poll/${poll.shortId}/vote`}>
            Vote
          </a>
        </Button>
      );
    }
  };

  const EditButton = () => {
    if (poll.creatorId == user?.id) {
      return (
        <Button asChild variant={'secondary'}>
          <a href={`${embed ? '/embed' : ''}/poll/${poll.shortId}/moderator`}>
            Edit
          </a>
        </Button>
      );
    }
  };
  const copyToClipboard = async (apiKey: string) => {
    try {
      const url = `${window.location.origin}/poll/${apiKey}/vote`;
      await navigator.clipboard.writeText(url);
      alert('Copied to clipboard!');
    } catch (err) {
      console.error('Failed to copy: ', err);
    }
  };

  return (
    <div
      className={embed ? 'openpoll-embed' : undefined}
      data-compact={compact}
    >
      {showHeader && (
        <h1 className="text-2xl font-bold text-gray-900 mb-6 openpoll-embed-title">
          {data?.question}
        </h1>
      )}
      {showStatistics && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6 openpoll-embed-statistics">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Votes</CardTitle>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                className="h-4 w-4 text-muted-foreground"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </CardHeader>
            <CardContent>
              {/* calculate 32 bit */}
              <div className="text-2xl font-bold openpoll-embed-stat-value">
                {data?.votes}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {' '}
                Total Views
              </CardTitle>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                className="h-4 w-4 text-muted-foreground"
              >
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold openpoll-embed-stat-value">
                {data?.views}
              </div>
            </CardContent>
          </Card>
          <Card
            onClick={() => copyToClipboard(data?.shortId ?? '')}
            className="cursor-pointer"
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium"> Share Poll</CardTitle>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                className="h-4 w-4 text-muted-foreground"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </CardHeader>
            <CardContent>
              <div className="text-1xl font-bold">{data?.shortId}</div>
              <div className="text-sm text-gray-700">Click to share</div>
            </CardContent>
          </Card>
          {!embed && baseUrl && (
            <Card
              role="button"
              tabIndex={0}
              aria-label="Embed-Link erstellen"
              onClick={() => setEmbedShareOpen(true)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setEmbedShareOpen(true);
                }
              }}
              className="cursor-pointer"
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Embed-Link
                </CardTitle>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  className="h-4 w-4 text-muted-foreground"
                >
                  <path d="M10 17 5 12l5-5M14 7l5 5-5 5" />
                </svg>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-gray-700">
                  Embed-Code konfigurieren
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
      {(showHeader || showStatistics) && (
        <div className="border-b border-gray-200 mb-6"></div>
      )}
      {data && data.questionType !== 'choice' ? (
        <PollResultsOnly
          poll={data}
          showQuestion={false}
          showEventName={false}
          showStatus={false}
          showTotalVotes={false}
        />
      ) : (
        <PollOptions
          options={data?.options ?? []}
          selectedPollOptionId={data?.selectedPollOptionId ?? undefined}
        />
      )}
      <div className="flex justify-between openpoll-embed-actions">
        <HasVotedButton hasVotedOnPoll={hasVotedOnPoll} />
        <EditButton />
      </div>
      {!embed && baseUrl && (
        <EmbedShareModal
          poll={poll}
          baseUrl={baseUrl}
          allowModerator={poll.creatorId === user?.id}
          open={embedShareOpen}
          onOpenChange={setEmbedShareOpen}
        />
      )}
    </div>
  );
}

function PollOptions({
  options,
  selectedPollOptionId
}: {
  options: PollOption[];
  selectedPollOptionId?: number;
}) {
  const totalVotes = options.reduce((acc, curr) => acc + curr.votes, 0);
  const maxVotes = Math.max(...options.map((option) => option.votes));
  const sortedOptions = [...options].sort((a, b) => {
    if (a.id === selectedPollOptionId) return -1;
    if (b.id === selectedPollOptionId) return 1;
    return b.votes - a.votes;
  });

  return (
    <>
      {sortedOptions.map((option, _) => {
        // Calculate the width of the progress bar relative to the option with the most votes.
        const widthPercentage =
          maxVotes > 0 ? (option.votes / maxVotes) * 100 : 0;
        // Calculate the vote percentage of this option relative to total votes.
        const votePercentage =
          totalVotes > 0 ? (option.votes / totalVotes) * 100 : 0;
        const optionText = parseMarkdownLinks(option.option);
        return (
          <div
            className={`border-2 rounded-md mb-5 shadow shadow-secondary openpoll-embed-option ${option.id === selectedPollOptionId ? 'border-green-500' : 'border-gray-200'}`}
            key={option.id}
          >
            <div className="relative rounded-md bg-white h-auto openpoll-embed-option-bar">
              <div
                className="h-10 rounded-md bg-slate-300 border openpoll-embed-option-bar"
                style={{ width: `${widthPercentage}%` }}
              ></div>
              <div className="absolute inset-0 flex justify-between items-center h-full mx-4 openpoll-embed-option-content">
                <span className="text-black break-words">{optionText}</span>
                <span className="text-gray-800 font-semibold">
                  {votePercentage.toFixed(2)}%
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}
