import fs from "node:fs";
import path from "node:path";

/** Reads .env.local without printing anything. Values already in the environment win. */
export function loadEnvLocal(dir = process.cwd()): void {
  const f = path.join(dir, ".env.local");
  if (!fs.existsSync(f)) return;
  for (const line of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (!m) continue;
    let v = m[2]!;
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (process.env[m[1]!] === undefined) process.env[m[1]!] = v;
  }
}

export function requireApiKey(): string {
  loadEnvLocal();
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) {
    throw new Error("ELEVENLABS_API_KEY is not set. Copy .env.example to .env.local and put your key there.");
  }
  for (const k of Object.keys(process.env)) {
    if (k.startsWith("VITE_") && process.env[k] === key) {
      throw new Error(`${k} holds the ElevenLabs key. Remove it: VITE_ values are built into the public site.`);
    }
  }
  return key;
}
