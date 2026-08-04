import {
  useFieldArray,
  useForm,
  type UseFormRegisterReturn
} from 'react-hook-form';
import { useMutation } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { trpc } from '@/lib/trpcs';
import {
  POLL_QUESTION_TYPES,
  POLL_THEMES,
  type PollQuestionType,
  type PollTheme
} from '@/lib/poll-types';

interface PollFormValues {
  eventName: string;
  question: string;
  questionType: PollQuestionType;
  theme: PollTheme;
  options: { label: string; correct: boolean }[];
  allowMultiple: boolean;
  maxSelections: string;
  maxWords: number;
  maxWordLength: number;
  normalizeCase: boolean;
  allowDuplicateWordsPerParticipant: boolean;
  showImmediately: boolean;
  min: number;
  max: number;
  step: number;
  leftLabel: string;
  rightLabel: string;
  maxLength: number;
  showResponsesLive: boolean;
  maxRankedItems: string;
  explanation: string;
  showCorrectAfterVote: boolean;
  showCorrectWhenClosed: boolean;
}

const questionLabels: Record<PollQuestionType, string> = {
  choice: 'Multiple Choice',
  wordcloud: 'Wordcloud',
  scale: 'Skala',
  text: 'Kurzantwort',
  ranking: 'Ranking',
  quiz: 'Quiz'
};

export function CreatePollForm() {
  const createPollMutation = useMutation(
    trpc.poll.create.mutationOptions({
      onSuccess: (shortId) => {
        if (shortId) window.location.href = `/poll/${shortId}`;
      }
    })
  );
  const form = useForm<PollFormValues>({
    defaultValues: {
      eventName: '',
      question: '',
      questionType: 'choice',
      theme: 'default',
      options: [
        { label: '', correct: false },
        { label: '', correct: false }
      ],
      allowMultiple: false,
      maxSelections: '',
      maxWords: 5,
      maxWordLength: 40,
      normalizeCase: true,
      allowDuplicateWordsPerParticipant: false,
      showImmediately: true,
      min: 1,
      max: 5,
      step: 1,
      leftLabel: '',
      rightLabel: '',
      maxLength: 500,
      showResponsesLive: true,
      maxRankedItems: '',
      explanation: '',
      showCorrectAfterVote: false,
      showCorrectWhenClosed: true
    }
  });
  const { fields, append, remove } = useFieldArray({
    name: 'options',
    control: form.control
  });
  const questionType = form.watch('questionType');
  const usesOptions = ['choice', 'ranking', 'quiz'].includes(questionType);

  const onSubmit = (data: PollFormValues) => {
    const settings =
      questionType === 'choice'
        ? {
            allowMultiple: data.allowMultiple,
            maxSelections: data.maxSelections
              ? Number(data.maxSelections)
              : null
          }
        : questionType === 'wordcloud'
          ? {
              maxWordsPerParticipant: Number(data.maxWords),
              maxWordLength: Number(data.maxWordLength),
              normalizeCase: data.normalizeCase,
              trimWhitespace: true,
              allowDuplicateWordsPerParticipant:
                data.allowDuplicateWordsPerParticipant,
              showImmediately: data.showImmediately
            }
          : questionType === 'scale'
            ? {
                min: Number(data.min),
                max: Number(data.max),
                step: Number(data.step),
                leftLabel: data.leftLabel || undefined,
                rightLabel: data.rightLabel || undefined,
                showAverage: true,
                showDistribution: true
              }
            : questionType === 'text'
              ? {
                  maxLength: Number(data.maxLength),
                  showResponsesLive: data.showResponsesLive,
                  moderationEnabled: false
                }
              : questionType === 'ranking'
                ? {
                    maxRankedItems: data.maxRankedItems
                      ? Number(data.maxRankedItems)
                      : null
                  }
                : {
                    explanation: data.explanation || undefined,
                    showCorrectAfterVote: data.showCorrectAfterVote,
                    showCorrectWhenClosed: data.showCorrectWhenClosed
                  };
    createPollMutation.mutate({
      eventName: data.eventName.trim(),
      question: data.question.trim(),
      questionType,
      theme: data.theme,
      options: usesOptions
        ? data.options.map(({ label }) => label.trim()).filter(Boolean)
        : [],
      settings,
      correctOptionIndexes:
        questionType === 'quiz'
          ? data.options
              .map((option, index) => (option.correct ? index : -1))
              .filter((index) => index >= 0)
          : undefined
    });
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
      <Field label="Event">
        <Input {...form.register('eventName', { required: true })} />
      </Field>
      <Field label="Fragetyp">
        <select
          className="w-full rounded-md border bg-background p-2"
          {...form.register('questionType')}
        >
          {POLL_QUESTION_TYPES.map((type) => (
            <option key={type} value={type}>
              {questionLabels[type]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Frage">
        <Input {...form.register('question', { required: true })} />
      </Field>
      <Field label="Theme">
        <select
          className="w-full rounded-md border bg-background p-2"
          {...form.register('theme')}
        >
          {POLL_THEMES.map((theme) => (
            <option key={theme}>{theme}</option>
          ))}
        </select>
      </Field>

      {usesOptions && (
        <section className="space-y-3">
          <h2 className="font-semibold">Optionen</h2>
          {fields.map((field, index) => (
            <div className="flex items-center gap-2" key={field.id}>
              {questionType === 'quiz' && (
                <input
                  type="checkbox"
                  {...form.register(`options.${index}.correct`)}
                  aria-label={`Option ${index + 1} ist richtig`}
                />
              )}
              <Input
                {...form.register(`options.${index}.label`, { required: true })}
                placeholder={`Option ${index + 1}`}
              />
              <Button
                type="button"
                variant="destructive"
                size="icon"
                onClick={() => remove(index)}
                aria-label="Option entfernen"
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() => append({ label: '', correct: false })}
          >
            + Option
          </Button>
        </section>
      )}

      {questionType === 'choice' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Check
            label="Mehrfachauswahl"
            registration={form.register('allowMultiple')}
          />
          <Field label="Maximale Auswahl (optional)">
            <Input type="number" min="1" {...form.register('maxSelections')} />
          </Field>
        </div>
      )}
      {questionType === 'wordcloud' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Maximale Begriffe">
            <Input
              type="number"
              min="1"
              max="20"
              {...form.register('maxWords', { valueAsNumber: true })}
            />
          </Field>
          <Field label="Maximale Begriffslänge">
            <Input
              type="number"
              min="1"
              max="200"
              {...form.register('maxWordLength', { valueAsNumber: true })}
            />
          </Field>
          <Check
            label="Gross-/Kleinschreibung zusammenfassen"
            registration={form.register('normalizeCase')}
          />
          <Check
            label="Doppelte Begriffe derselben Person erlauben"
            registration={form.register('allowDuplicateWordsPerParticipant')}
          />
          <Check
            label="Ergebnisse sofort anzeigen"
            registration={form.register('showImmediately')}
          />
        </div>
      )}
      {questionType === 'scale' && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Minimum">
            <Input
              type="number"
              {...form.register('min', { valueAsNumber: true })}
            />
          </Field>
          <Field label="Maximum">
            <Input
              type="number"
              {...form.register('max', { valueAsNumber: true })}
            />
          </Field>
          <Field label="Schrittweite">
            <Input
              type="number"
              min="0.01"
              step="any"
              {...form.register('step', { valueAsNumber: true })}
            />
          </Field>
          <Field label="Beschriftung links">
            <Input {...form.register('leftLabel')} />
          </Field>
          <Field label="Beschriftung rechts">
            <Input {...form.register('rightLabel')} />
          </Field>
        </div>
      )}
      {questionType === 'text' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Maximale Länge">
            <Input
              type="number"
              min="1"
              max="5000"
              {...form.register('maxLength', { valueAsNumber: true })}
            />
          </Field>
          <Check
            label="Antworten live anzeigen"
            registration={form.register('showResponsesLive')}
          />
        </div>
      )}
      {questionType === 'ranking' && (
        <Field label="Zu sortierende Optionen (leer = alle)">
          <Input type="number" min="1" {...form.register('maxRankedItems')} />
        </Field>
      )}
      {questionType === 'quiz' && (
        <div className="space-y-3">
          <Field label="Erklärung (optional)">
            <textarea
              className="w-full min-h-24 rounded-md border bg-background p-3"
              {...form.register('explanation')}
            />
          </Field>
          <Check
            label="Auflösung nach Abstimmung"
            registration={form.register('showCorrectAfterVote')}
          />
          <Check
            label="Auflösung wenn geschlossen"
            registration={form.register('showCorrectWhenClosed')}
          />
        </div>
      )}

      {createPollMutation.error && (
        <p className="text-sm text-destructive">
          {createPollMutation.error.message}
        </p>
      )}
      <Button type="submit" disabled={createPollMutation.isPending}>
        {createPollMutation.isPending ? 'Wird erstellt…' : 'Poll erstellen'}
      </Button>
    </form>
  );
}

function Field({
  label,
  children
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-1 text-sm font-medium">
      <span>{label}</span>
      {children}
    </label>
  );
}
function Check({
  label,
  registration
}: {
  label: string;
  registration: UseFormRegisterReturn;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" {...registration} />
      {label}
    </label>
  );
}
