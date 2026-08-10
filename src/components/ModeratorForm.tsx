import { useState } from 'react';
import { Button } from './ui/button';
import type { Poll, PollOption } from '@/models/types';
import { PollOptionEditDialog } from './PollOptionEditDialog';
import { parseMarkdownLinks } from '@/utils/links';
import { toast } from 'sonner';
import { queryClient, trpc } from '@/lib/trpcs';
import { useMutation, useQuery } from '@tanstack/react-query';
import { usePollRealtime } from './usePollRealtime';
import { useOpenPollEmbed } from '@/hooks/useOpenPollEmbed';
import { EmbedShareModal } from './EmbedShareModal';

export function ModeratorForm({
  poll,
  embed = false,
  showHeader = true,
  baseUrl
}: {
  poll: Poll;
  embed?: boolean;
  showHeader?: boolean;
  baseUrl?: string;
}) {
  const [embedShareOpen, setEmbedShareOpen] = useState(false);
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
    mode: 'moderator',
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
  const pollKey = trpc.poll.get.queryKey(poll.shortId);

  const setAsCurrentMutation = useMutation(
    trpc.poll.selectCurrentPollOption.mutationOptions({
      onMutate: () => {
        queryClient.cancelQueries({ queryKey: pollKey });
      },
      onSettled: () => {
        queryClient.invalidateQueries({ queryKey: pollKey });
      }
    })
  );

  const deleteOptionMutation = useMutation(
    trpc.poll.deletePollOption.mutationOptions({
      onMutate: () => {
        queryClient.cancelQueries({ queryKey: pollKey });
      },
      onSettled: () => {
        queryClient.invalidateQueries({ queryKey: pollKey });
      }
    })
  );

  async function handleSetAsCurrent(optionId: number) {
    try {
      await setAsCurrentMutation.mutateAsync({
        shortId: poll.shortId,
        optionId: optionId
      });
      toast.success('Option updated successfully', {
        description: 'The poll option has been updated.'
      });
    } catch (error) {
      toast.error('Error updating option', {
        description: `An error occurred while updating the poll option. ${error}`
      });
    }
  }

  async function handleDeleteOption(optionId: number) {
    try {
      await deleteOptionMutation.mutateAsync({
        shortId: poll.shortId,
        optionId: optionId
      });
      toast.success('Option deleted successfully', {
        description: 'The poll option has been deleted.'
      });
    } catch (error) {
      toast.error('Error deleting option', {
        description: `An error occurred while deleting the poll option. ${error}`
      });
    }
  }

  return (
    <div className={embed ? 'openpoll-embed' : undefined}>
      {showHeader && embed && (
        <h1 className="text-2xl font-bold text-gray-900 openpoll-embed-title">
          {data?.question}
        </h1>
      )}
      {(!embed || showHeader) && (
        <div className="mb-3">
          <span className="relative flex h-3 w-3 ">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
          </span>
        </div>
      )}
      {[...(data?.options ?? [])]
        .sort((a, b) => {
          if (a.id === data?.selectedPollOptionId) return -1;
          if (b.id === data?.selectedPollOptionId) return 1;
          return b.votes - a.votes;
        })
        .map((item: PollOption) => (
          <div
            className={`flex flex-wrap items-start justify-between p-4 shadow openpoll-embed-moderator-option ${data?.selectedPollOptionId === item.id ? 'bg-green-100 border border-green-500' : ''}`}
            key={item.id}
          >
            <div className="text-sm font-normal break-words flex-auto min-w-0 mb-2 sm:mb-0">
              {parseMarkdownLinks(item.option)} - {item.votes} votes
            </div>
            <div
              className={
                embed
                  ? 'flex flex-row flex-wrap gap-2 self-end openpoll-embed-moderator-actions'
                  : 'flex flex-row space-x-2 self-end'
              }
            >
              <Button onClick={() => handleSetAsCurrent(item.id)}>
                Set as Current
              </Button>
              <Button
                onClick={() => handleDeleteOption(item.id)}
                className="ml-2"
              >
                Delete
              </Button>
              <PollOptionEditDialog
                poll={poll}
                option={item}
                onClose={refetch}
              />
            </div>
          </div>
        ))}
      <div className="flex flex-row items-center justify-between py-3 openpoll-embed-moderator-actions">
        <div className="space-x-3">
          <Button>Add Option</Button>
          <Button variant="outline" asChild>
            <a href={`${embed ? '/embed' : ''}/poll/${poll.shortId}`}>
              View Poll
            </a>
          </Button>
          {!embed && baseUrl && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setEmbedShareOpen(true)}
            >
              Embed teilen
            </Button>
          )}
        </div>
        <Button variant="destructive">Delete Poll</Button>
      </div>
      {!embed && baseUrl && (
        <EmbedShareModal
          poll={poll}
          baseUrl={baseUrl}
          allowModerator
          open={embedShareOpen}
          onOpenChange={setEmbedShareOpen}
        />
      )}
    </div>
  );
}
