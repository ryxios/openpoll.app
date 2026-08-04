import { z } from 'zod';

export const POLL_QUESTION_TYPES = [
  'choice',
  'wordcloud',
  'scale',
  'text',
  'ranking',
  'quiz'
] as const;

export type PollQuestionType = (typeof POLL_QUESTION_TYPES)[number];

export const POLL_THEMES = [
  'default',
  'minimal',
  'dark',
  'classroom',
  'pastel',
  'forest',
  'ocean',
  'sunset',
  'high-contrast'
] as const;

export type PollTheme = (typeof POLL_THEMES)[number];

export interface ChoicePollSettings {
  allowMultiple?: boolean;
  maxSelections?: number | null;
  correctOptionIds?: number[];
  explanation?: string;
}
export interface WordcloudPollSettings {
  maxWordsPerParticipant: number;
  maxWordLength: number;
  normalizeCase: boolean;
  trimWhitespace: boolean;
  allowDuplicateWordsPerParticipant: boolean;
  showImmediately: boolean;
}
export interface ScalePollSettings {
  min: number;
  max: number;
  step: number;
  leftLabel?: string;
  rightLabel?: string;
  showAverage?: boolean;
  showDistribution?: boolean;
}
export interface TextPollSettings {
  maxLength?: number;
  moderationEnabled?: boolean;
  showResponsesLive?: boolean;
}
export interface RankingPollSettings {
  maxRankedItems?: number | null;
}
export interface QuizPollSettings {
  correctOptionIds: number[];
  explanation?: string;
  showCorrectAfterVote?: boolean;
  showCorrectWhenClosed?: boolean;
}

export type PollSettings =
  | ChoicePollSettings
  | WordcloudPollSettings
  | ScalePollSettings
  | TextPollSettings
  | RankingPollSettings
  | QuizPollSettings;

const choiceSettingsSchema = z.object({
  // Legacy choice polls allowed selecting multiple checkboxes.
  allowMultiple: z.boolean().default(true),
  maxSelections: z.number().int().positive().nullable().optional(),
  correctOptionIds: z.array(z.number().int().positive()).optional(),
  explanation: z.string().max(2000).optional()
});
const wordcloudSettingsSchema = z.object({
  maxWordsPerParticipant: z.number().int().min(1).max(50).default(5),
  maxWordLength: z.number().int().min(1).max(200).default(40),
  normalizeCase: z.boolean().default(true),
  trimWhitespace: z.boolean().default(true),
  allowDuplicateWordsPerParticipant: z.boolean().default(false),
  showImmediately: z.boolean().default(true)
});
const scaleSettingsSchema = z
  .object({
    min: z.number().finite().default(1),
    max: z.number().finite().default(5),
    step: z.number().finite().positive().default(1),
    leftLabel: z.string().max(100).optional(),
    rightLabel: z.string().max(100).optional(),
    showAverage: z.boolean().default(true),
    showDistribution: z.boolean().default(true)
  })
  .refine((settings) => settings.max > settings.min, {
    message: 'Scale maximum must be greater than minimum.'
  });
const textSettingsSchema = z.object({
  maxLength: z.number().int().min(1).max(5000).default(500),
  moderationEnabled: z.boolean().default(false),
  showResponsesLive: z.boolean().default(true)
});
const rankingSettingsSchema = z.object({
  maxRankedItems: z.number().int().min(1).nullable().optional()
});
const quizSettingsSchema = z.object({
  correctOptionIds: z.array(z.number().int().positive()).default([]),
  explanation: z.string().max(2000).optional(),
  showCorrectAfterVote: z.boolean().default(false),
  showCorrectWhenClosed: z.boolean().default(true)
});

export const questionTypeSchema = z.enum(POLL_QUESTION_TYPES);
export const pollThemeSchema = z.enum(POLL_THEMES);

export function parsePollTheme(value: string | null | undefined): PollTheme {
  const parsed = pollThemeSchema.safeParse(value);
  return parsed.success ? parsed.data : 'default';
}

export function parsePollSettings(
  questionType: PollQuestionType,
  value: unknown
): PollSettings {
  const settings = value ?? {};
  switch (questionType) {
    case 'wordcloud':
      return wordcloudSettingsSchema.parse(settings);
    case 'scale':
      return scaleSettingsSchema.parse(settings);
    case 'text':
      return textSettingsSchema.parse(settings);
    case 'ranking':
      return rankingSettingsSchema.parse(settings);
    case 'quiz':
      return quizSettingsSchema.parse(settings);
    default:
      return choiceSettingsSchema.parse(settings);
  }
}

export function defaultResultsView(questionType: PollQuestionType) {
  return {
    choice: 'bars',
    quiz: 'quiz-bars',
    wordcloud: 'wordcloud',
    scale: 'scale-distribution',
    text: 'text-cards',
    ranking: 'ranking-bars'
  }[questionType];
}
