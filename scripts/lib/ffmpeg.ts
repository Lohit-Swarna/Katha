import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function run(cmd: string, args: string[]): { stdout: string; stderr: string } {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.error && (r.error as NodeJS.ErrnoException).code === "ENOENT") {
    throw new Error(`${cmd} is not installed. Install ffmpeg (it includes ffprobe) and try again.`);
  }
  if (r.status !== 0) throw new Error(`${cmd} failed: ${String(r.stderr).slice(-1500)}`);
  return { stdout: r.stdout, stderr: r.stderr };
}

/** Writes one piece's audio as a WAV file and returns its exact length in seconds (from the sample count). */
export function pieceToWav(audio: Buffer, outputFormat: string, wavPath: string): number {
  fs.mkdirSync(path.dirname(wavPath), { recursive: true });
  const pcm = /^pcm_(\d+)$/.exec(outputFormat);
  if (pcm) {
    const rate = Number(pcm[1]);
    const raw = wavPath.replace(/\.wav$/, ".raw");
    fs.writeFileSync(raw, audio);
    run("ffmpeg", ["-v", "error", "-y", "-f", "s16le", "-ar", String(rate), "-ac", "1", "-i", raw, wavPath]);
    fs.rmSync(raw);
    return audio.length / 2 / rate;
  }
  const src = wavPath.replace(/\.wav$/, ".src");
  fs.writeFileSync(src, audio);
  run("ffmpeg", ["-v", "error", "-y", "-i", src, "-ac", "1", wavPath]);
  fs.rmSync(src);
  return wavSeconds(wavPath);
}

/** Exact length of a WAV file from ffprobe's sample count. */
export function wavSeconds(file: string): number {
  const { stdout } = run("ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=duration_ts,sample_rate", "-of", "json", file]);
  const s = (JSON.parse(stdout) as { streams: Array<{ duration_ts?: number; sample_rate?: string }> }).streams[0];
  if (!s?.duration_ts || !s.sample_rate) throw new Error(`Could not measure ${file}`);
  return Number(s.duration_ts) / Number(s.sample_rate);
}

/** Length of an MP3 in ms, by decoding it fully (more exact than the header estimate). */
export function mp3Ms(file: string): number {
  const { stderr } = run("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-f", "null", "-"]);
  const times = [...stderr.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
  const last = times[times.length - 1];
  if (last) return Math.round((Number(last[1]) * 3600 + Number(last[2]) * 60 + Number(last[3])) * 1000);
  const { stdout } = run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file]);
  return Math.round(Number(stdout.trim()) * 1000);
}

export function parseLoudnorm(stderr: string): Record<string, string> {
  const start = stderr.lastIndexOf("{");
  const end = stderr.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("Could not read the loudness measurement from ffmpeg.");
  return JSON.parse(stderr.slice(start, end + 1)) as Record<string, string>;
}

/**
 * Joins WAV pieces with no gap, normalises loudness to `lufs` (two-pass loudnorm, linear),
 * and writes a mono MP3 at `kbps`, 44.1 kHz.
 */
export function joinAndMaster(wavs: string[], outMp3: string, lufs: number, kbps: number, tags: Record<string, string> = {}): void {
  if (wavs.length === 0) throw new Error("No audio pieces to join.");
  fs.mkdirSync(path.dirname(outMp3), { recursive: true });
  const inputs = wavs.flatMap((w) => ["-i", w]);
  const concat = `${wavs.map((_, i) => `[${i}:a]`).join("")}concat=n=${wavs.length}:v=0:a=1[c]`;
  const target = `I=${lufs}:TP=-1.5:LRA=11`;
  const pass1 = run("ffmpeg", ["-hide_banner", "-nostats", ...inputs, "-filter_complex", `${concat};[c]loudnorm=${target}:print_format=json[o]`, "-map", "[o]", "-f", "null", "-"]);
  const m = parseLoudnorm(pass1.stderr);
  // Silence measures as -inf; then a plain one-pass loudnorm is used.
  const measuredOk = [m.input_i, m.input_tp, m.input_lra, m.input_thresh].every((v) => v !== undefined && Number.isFinite(Number(v)));
  const second = !measuredOk ? `loudnorm=${target}` :
    `loudnorm=${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}` +
    `:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  const tmp = outMp3 + ".tmp.mp3";
  run("ffmpeg", [
    "-v", "error", "-y", ...inputs,
    "-filter_complex", `${concat};[c]${second},aresample=44100[o]`,
    "-map", "[o]", "-ac", "1", "-c:a", "libmp3lame", "-b:a", `${kbps}k`,
    ...Object.entries(tags).flatMap(([k, v]) => ["-metadata", `${k}=${v}`]),
    tmp,
  ]);
  fs.renameSync(tmp, outMp3);
}
