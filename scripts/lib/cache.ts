import { createHash } from "node:crypto";

export interface TtsRequestKey {
  text: string;
  voiceId: string;
  modelId: string;
  voiceSettings: Record<string, unknown>;
  outputFormat: string;
  languageCode: string | null;
  previousText: string | null;
  nextText: string | null;
  seed: number | null;
}

function stable(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(stable);
  if (v && typeof v === "object")
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>)
        .filter(([, x]) => x !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, x]) => [k, stable(x)]),
    );
  return v;
}

/** Cache key for one paid request. Anything that changes the audio changes the key; nothing else does. */
export function cacheKey(req: TtsRequestKey): string {
  return createHash("sha256").update(JSON.stringify(stable(req))).digest("hex");
}
