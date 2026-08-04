import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from './ui/form';
import type { Poll } from '@/models/types';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useVotedPolls } from './useVotedPolls';
import usePollViewTracker from './useTrackView';
import { parseMarkdownLinks } from '@/utils/links';
import { trpc } from '@/lib/trpcs';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useOpenPollEmbed } from '@/hooks/useOpenPollEmbed';
import { getPollResultPath } from '@/lib/embed-params';
import {
  parsePollSettings,
  type RankingPollSettings,
  type ScalePollSettings,
  type TextPollSettings
} from '@/lib/poll-types';
import { WordcloudVoteForm } from './vote/WordcloudVoteForm';
import { ScaleVoteForm } from './vote/ScaleVoteForm';
import { TextVoteForm } from './vote/TextVoteForm';
import { RankingVoteForm } from './vote/RankingVoteForm';

const FormSchema = z.object({
  votes: z.array(z.number()).refine((value) => value.some((item) => item), {
    message: 'You have to select at least one item.'
  })
});

export function VoteForm({
  poll: poll,
  embed = false,
  showHeader = true
}: {
  poll: Poll;
  embed?: boolean;
  showHeader?: boolean;
}) {
  usePollViewTracker(poll.shortId);
  const { markPollAsVoted, hasVotedOnPoll } = useVotedPolls(poll.shortId);
  const pollQuery = useQuery(
    trpc.poll.get.queryOptions(poll.shortId, {
      initialData: poll
    } as never) as never
  );
  const pollData = pollQuery.data as Poll | undefined;
  const { isLoading, refetch } = pollQuery;
  const destination = getPollResultPath(poll.shortId, embed);
  const { postEvent } = useOpenPollEmbed({
    pollId: poll.shortId,
    mode: 'vote',
    refetch,
    enabled: embed
  });
  const vote = useMutation(
    trpc.poll.submitResponse.mutationOptions({
      onSuccess: (feedback) => {
        pollData && markPollAsVoted();
        postEvent('openpoll:voted');
        if (typeof feedback?.isCorrect === 'boolean') {
          toast[feedback.isCorrect ? 'success' : 'error'](
            feedback.isCorrect ? 'Richtig!' : 'Leider falsch.',
            { description: feedback.explanation }
          );
        }
        window.location.assign(destination);
        toast.success('Your vote has been submitted.');
      }
    })
  );
  const form = useForm<z.infer<typeof FormSchema>>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      votes: []
    }
  });
  useEffect(() => {
    if (hasVotedOnPoll) {
      window.location.assign(destination);
    }
  }, [destination, hasVotedOnPoll]);

  async function onSubmit(data: z.infer<typeof FormSchema>) {
    try {
      await vote.mutateAsync({
        questionType: poll.questionType === 'quiz' ? 'quiz' : 'choice',
        shortId: poll.shortId,
        optionIds: data.votes
      });
    } catch (error) {
      postEvent('openpoll:error', { operation: 'vote' });
      toast.error('An error occurred while voting.');
    }
  }
  if (isLoading) return <div>Loading...</div>;
  if (!pollData) return <div>Poll not found.</div>;
  if (pollData.isLocked)
    return <div role="status">Diese Abstimmung ist geschlossen.</div>;

  const submitSpecial = async (
    payload:
      | { questionType: 'scale'; value: number }
      | { questionType: 'text'; text: string }
      | { questionType: 'ranking'; optionIds: number[] }
  ) => {
    try {
      await vote.mutateAsync({ ...payload, shortId: poll.shortId });
    } catch {
      postEvent('openpoll:error', { operation: 'vote' });
      toast.error('Die Antwort konnte nicht gespeichert werden.');
    }
  };

  const settings = parsePollSettings(
    pollData.questionType,
    pollData.settingsJson
  );
  if (pollData.questionType === 'wordcloud') {
    return <WordcloudVoteForm poll={pollData} showQuestion={showHeader} />;
  }
  if (pollData.questionType !== 'choice' && pollData.questionType !== 'quiz') {
    return (
      <div className={embed ? 'openpoll-embed space-y-5' : 'space-y-5'}>
        {showHeader && (
          <h1 className="text-2xl font-bold">{pollData.question}</h1>
        )}
        {pollData.questionType === 'scale' && (
          <ScaleVoteForm
            settings={settings as ScalePollSettings}
            disabled={vote.isPending}
            onSubmit={(value) =>
              submitSpecial({ questionType: 'scale', value })
            }
          />
        )}
        {pollData.questionType === 'text' && (
          <TextVoteForm
            settings={settings as TextPollSettings}
            disabled={vote.isPending}
            onSubmit={(text) => submitSpecial({ questionType: 'text', text })}
          />
        )}
        {pollData.questionType === 'ranking' && (
          <RankingVoteForm
            options={pollData.options}
            maxRankedItems={(settings as RankingPollSettings).maxRankedItems}
            disabled={vote.isPending}
            onSubmit={(optionIds) =>
              submitSpecial({ questionType: 'ranking', optionIds })
            }
          />
        )}
      </div>
    );
  }

  return (
    <div className={embed ? 'openpoll-embed' : undefined}>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-8 openpoll-embed-vote-form"
        >
          <FormField
            control={form.control}
            name="votes"
            render={() => (
              <FormItem>
                {showHeader && (
                  <div className="mb-4">
                    <FormLabel className="text-2xl font-bold text-gray-900">
                      {poll.question}
                    </FormLabel>
                  </div>
                )}
                {pollData.options.map((item) => (
                  <FormField
                    key={item.id}
                    control={form.control}
                    name="votes"
                    render={({ field }) => {
                      return (
                        <FormItem
                          key={item.id}
                          className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4 shadow openpoll-embed-vote-option"
                        >
                          <div className="space-y-1 leading-none">
                            <FormControl>
                              <Checkbox
                                checked={field.value?.includes(item.id)}
                                onCheckedChange={(checked) => {
                                  return checked
                                    ? field.onChange([...field.value, item.id])
                                    : field.onChange(
                                        field.value?.filter(
                                          (value) => value !== item.id
                                        )
                                      );
                                }}
                              />
                            </FormControl>
                          </div>
                          <FormLabel className="text-sm font-normal">
                            {parseMarkdownLinks(item.option)}
                          </FormLabel>
                        </FormItem>
                      );
                    }}
                  />
                ))}
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit">Submit</Button>
        </form>
      </Form>
    </div>
  );
}
