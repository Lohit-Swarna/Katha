import { z } from "zod";

/** Rights record. The build refuses any book whose rightsChecked is not true. Only the owner sets it. */
export const RightsSchema = z.object({
  author: z.string().min(1),
  authorDeathYear: z.number().int(),
  translator: z.string().nullable(),
  translatorDeathYear: z.number().int().nullable(),
  source: z.string().min(1),
  licence: z.string().min(1),
  notes: z.string().optional(),
  rightsChecked: z.boolean(),
});

export const VoiceSchema = z.object({
  /** ElevenLabs voice ID. Empty until a voice is chosen from the samples. */
  voiceId: z.string(),
  name: z.string(),
  modelId: z.string().min(1),
  settings: z
    .object({
      stability: z.number().min(0).max(1).optional(),
      similarity_boost: z.number().min(0).max(1).optional(),
      style: z.number().min(0).max(1).optional(),
      use_speaker_boost: z.boolean().optional(),
    })
    .default({}),
  seed: z.number().int().min(0).max(4294967295).optional(),
});

export const BookSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  author: z.string().min(1),
  description: z.string(),
  /** The language the author wrote in, as a language code; book text is never translated. */
  language: z.string().regex(/^[a-z]{2,3}$/),
  /** Hindi Wikisource base page for import, e.g. the novel's page title. Chapters are "<title>/<n>". */
  wikisourceTitle: z.string().optional(),
  rights: RightsSchema,
  voice: VoiceSchema,
  /** Chapter file names without extension, in reading order, e.g. ["01", "02"]. */
  chapters: z.array(z.string().regex(/^\d{2,3}$/)),
});

export const SentenceSchema = z.object({
  id: z.string().regex(/^s\d{4,}$/),
  text: z.string().min(1),
});

export const ParagraphSchema = z.object({
  id: z.string().regex(/^p\d{3,}$/),
  sentences: z.array(SentenceSchema).min(1),
});

export const CompanionSchema = z.object({
  /** Simple spoken-style Hindi, separate from the author's text. Shown only when approved. */
  approved: z.boolean(),
  /** "Pichhli baar": 2 sentences of recap. null for chapter 1. */
  before: z.string().nullable(),
  /** One idea from the chapter in 2 or 3 sentences. */
  after: z.string(),
  /** One open question for family discussion. */
  question: z.string(),
});

export const ChapterSchema = z.object({
  number: z.number().int().positive(),
  title: z.string().min(1),
  source: z.string().min(1),
  paragraphs: z.array(ParagraphSchema).min(1),
  /** Highest sentence/paragraph counters ever issued, so IDs are never reused after a re-import. */
  nextIds: z.object({ sentence: z.number().int().positive(), paragraph: z.number().int().positive() }),
  companion: CompanionSchema.nullable(),
  /** Reserved for later stages (illustrated scenes tied to sentences). Not used yet. */
  scenes: z.array(z.object({ id: z.string(), sentenceId: z.string() })).optional(),
});

export const TimingSchema = z.object({
  sentenceId: z.string(),
  startMs: z.number().int().nonnegative(),
  endMs: z.number().int().nonnegative(),
});
export const TimingsFileSchema = z.object({
  /** MP3 file name under public/audio/<book>/, made from a hash of the text and voice settings. */
  audioFile: z.string().regex(/^[0-9a-f]{16}\.mp3$/),
  /** Sentences covered so far. A chapter narrated across free-credit months is partial until complete. */
  complete: z.boolean(),
  /** Duration of the published MP3, measured with ffmpeg. */
  durationMs: z.number().int().positive(),
  /** Hash of the chapter text the audio was made from, so stale audio is detected. */
  textHash: z.string(),
  voiceId: z.string(),
  modelId: z.string(),
  timings: z.array(TimingSchema),
});

export const PronunciationSchema = z.record(z.string().min(1), z.string().min(1));

export type Book = z.infer<typeof BookSchema>;
export type Chapter = z.infer<typeof ChapterSchema>;
export type Paragraph = z.infer<typeof ParagraphSchema>;
export type Sentence = z.infer<typeof SentenceSchema>;
export type Timing = z.infer<typeof TimingSchema>;
export type TimingsFile = z.infer<typeof TimingsFileSchema>;
export type Companion = z.infer<typeof CompanionSchema>;
export type Pronunciation = z.infer<typeof PronunciationSchema>;
