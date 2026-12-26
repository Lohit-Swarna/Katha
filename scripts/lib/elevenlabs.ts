import type { Alignment } from "../../src/lib/audio/timings.ts";

export const API_BASE = "https://api.elevenlabs.io";

export class FatalApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export interface TtsRequest {
  voiceId: string;
  modelId: string;
  text: string;
  voiceSettings: Record<string, unknown>;
  outputFormat: string;
  languageCode: string | null;
  previousText: string | null;
  nextText: string | null;
  seed: number | null;
}

export interface TtsResult {
  audioBase64: string;
  alignment: Alignment;
  requestId: string | null;
  characterCount: number | null;
}

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export interface ClientOptions {
  apiKey: string;
  fetchImpl?: FetchLike;
  maxRetries?: number;
  retryBaseMs?: number;
  sleep?: (ms: number) => Promise<void>;
  log?: (msg: string) => void;
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function detail(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { detail?: unknown };
    const d = body.detail;
    if (typeof d === "string") return d;
    if (d && typeof d === "object") {
      const o = d as { status?: string; message?: string };
      if (o.status || o.message) return [o.status, o.message].filter(Boolean).join(": ");
      return JSON.stringify(d).slice(0, 400);
    }
    return JSON.stringify(body).slice(0, 400);
  } catch {
    return res.statusText;
  }
}

/**
 * Calls an ElevenLabs endpoint. Retries rate limits (429) and server errors (5xx) with exponential
 * backoff, up to maxRetries. Stops at once on authentication, quota and validation errors.
 * The key is sent only in the xi-api-key header and is never logged.
 */
export async function callApi(path: string, init: RequestInit, opts: ClientOptions): Promise<Response> {
  const fetchImpl = opts.fetchImpl ?? (fetch as FetchLike);
  const sleep = opts.sleep ?? defaultSleep;
  const maxRetries = opts.maxRetries ?? 5;
  const base = opts.retryBaseMs ?? 1000;
  for (let attempt = 0; ; attempt++) {
    let res: Response | null = null;
    let networkError: unknown = null;
    try {
      res = await fetchImpl(API_BASE + path, {
        ...init,
        headers: { ...(init.headers as Record<string, string>), "xi-api-key": opts.apiKey },
      });
    } catch (e) {
      networkError = e;
    }
    if (res && res.ok) return res;
    if (res) {
      const msg = await detail(res);
      const quota = /quota|credits|insufficient|payment/i.test(msg);
      if (res.status === 401 || res.status === 403) throw new FatalApiError(`ElevenLabs refused the key (${res.status}): ${msg}`, res.status);
      if (res.status === 402 || quota) throw new FatalApiError(`ElevenLabs quota or payment problem (${res.status}): ${msg}`, res.status);
      if (res.status === 400 || res.status === 404 || res.status === 422) throw new FatalApiError(`ElevenLabs rejected the request (${res.status}): ${msg}`, res.status);
      if (!(res.status === 429 || res.status >= 500)) throw new FatalApiError(`ElevenLabs error ${res.status}: ${msg}`, res.status);
      if (attempt >= maxRetries) throw new FatalApiError(`ElevenLabs still failing after ${maxRetries} retries (${res.status}): ${msg}`, res.status);
      const retryAfter = Number(res.headers.get("retry-after"));
      const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : base * 2 ** attempt + Math.floor(Math.random() * 250);
      opts.log?.(`ElevenLabs ${res.status}, retrying in ${Math.round(wait / 1000)}s (${attempt + 1}/${maxRetries})`);
      await sleep(wait);
      continue;
    }
    if (attempt >= maxRetries) throw networkError;
    const wait = base * 2 ** attempt;
    opts.log?.(`Network error, retrying in ${Math.round(wait / 1000)}s (${attempt + 1}/${maxRetries})`);
    await sleep(wait);
  }
}

export async function textToSpeechWithTimestamps(req: TtsRequest, opts: ClientOptions): Promise<TtsResult> {
  const body: Record<string, unknown> = {
    text: req.text,
    model_id: req.modelId,
    voice_settings: req.voiceSettings,
  };
  if (req.languageCode) body.language_code = req.languageCode;
  if (req.previousText) body.previous_text = req.previousText;
  if (req.nextText) body.next_text = req.nextText;
  if (req.seed !== null) body.seed = req.seed;
  const res = await callApi(
    `/v1/text-to-speech/${encodeURIComponent(req.voiceId)}/with-timestamps?output_format=${encodeURIComponent(req.outputFormat)}`,
    { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) },
    opts,
  );
  const json = (await res.json()) as { audio_base64?: string; alignment?: Alignment | null };
  if (!json.audio_base64) throw new FatalApiError("ElevenLabs returned no audio.", res.status);
  if (!json.alignment) throw new FatalApiError(`Model ${req.modelId} returned no timestamps. Try eleven_multilingual_v2 in book.json.`, res.status);
  const cc = Number(res.headers.get("character-cost") ?? res.headers.get("x-character-count") ?? NaN);
  return {
    audioBase64: json.audio_base64,
    alignment: json.alignment,
    requestId: res.headers.get("request-id"),
    characterCount: Number.isFinite(cc) && cc > 0 ? cc : null,
  };
}

export interface VoiceInfo {
  voice_id: string;
  name: string;
  labels?: Record<string, string>;
  verified_languages?: Array<{ language: string; model_id: string; accent?: string }>;
  preview_url?: string;
}

export async function listMyVoices(opts: ClientOptions): Promise<VoiceInfo[]> {
  const out: VoiceInfo[] = [];
  let token: string | null = null;
  for (let page = 0; page < 10; page++) {
    const q = new URLSearchParams({ page_size: "100", include_total_count: "false" });
    if (token) q.set("next_page_token", token);
    const res = await callApi(`/v2/voices?${q}`, { method: "GET" }, opts);
    const json = (await res.json()) as { voices: VoiceInfo[]; has_more: boolean; next_page_token: string | null };
    out.push(...json.voices);
    if (!json.has_more || !json.next_page_token) break;
    token = json.next_page_token;
  }
  return out;
}

export interface Subscription {
  tier: string
  status: string
  character_count: number
  character_limit: number
  next_character_count_reset_unix: number | null
  can_extend_character_limit?: boolean
}

/** Credits used and allowed this period (GET /v1/user/subscription). Free to call. */
export async function getSubscription(opts: ClientOptions): Promise<Subscription> {
  const res = await callApi('/v1/user/subscription', { method: 'GET' }, opts)
  return (await res.json()) as Subscription
}
