# 2. Narration with ElevenLabs, on free credits

2026-12-26. Accepted. Facts checked that day in the ElevenLabs [models](https://elevenlabs.io/docs/models), [text to speech with timestamps](https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps), [request stitching](https://elevenlabs.io/docs/eleven-api/guides/how-to/text-to-speech/request-stitching), [voice library](https://elevenlabs.io/docs/eleven-creative/voices/voice-library), [publishing rules](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform), [subscription API](https://elevenlabs.io/docs/api-reference/user/subscription/get) and [prices](https://elevenlabs.io/pricing/api).

**Recorded once, on the owner's computer, served as the site's own files.** Listening sends nothing anywhere and costs nothing. The API key lives only in `.env.local` on that computer: never in the repository, the site or an Actions secret.

- **Model:** `eleven_v4` (100,000-character limit, Hindi, accepts `language_code`). Alternative: `eleven_multilingual_v2` (Hindi but not Marathi, Gujarati or Bengali; does not take `language_code`, so none is sent). The v4 docs do not say whether it returns timestamps; the first sample will show it.
- **Endpoint:** `POST /v1/text-to-speech/{voice_id}/with-timestamps`, raw PCM at 24 kHz so each piece's length can be measured exactly.
- **Pieces** are cut at paragraph breaks at about 4,000 characters (never inside a sentence), smaller than 8,000 so a month's free credits are used fully.
- **Continuity:** neighbouring text is sent as `previous_text` / `next_text`. Request IDs are not used: they expire after 30 minutes, and cached pieces are often from another month.
- **Every piece is cached** by a hash of its text, voice, model, settings and context. Rerunning unchanged content costs nothing. The cache is in `.cache/` on the owner's computer (git-ignored) and must be backed up.
- **Timings:** each piece is shifted by the measured length of the audio before it, not its last character's time, so trailing silence never makes the highlight drift.
- **Pronunciation:** `pronunciation.json` changes only the text sent for speech; timings are mapped back to the original sentences.
- **Files:** joined with ffmpeg, normalised to -18 LUFS, mono MP3 at 64 kbps, named from a hash of the text and settings, and tagged with "elevenlabs.io" in the title.

**Staying free.**
- The free plan gives 10,000 credits a month. `pnpm credits` reads the real balance and renewal date (free to call). `narrate` checks it before every paid call, stops before it runs out, and continues next month from the cache.
- The money budget is $0. On any paid plan the scripts refuse unless the budget in `katha.config.ts` is raised. Usage billing is never used.
- **Free-plan voices:** ElevenLabs says "Voice Library voices are not available via the API to free tier users". The narrator is one of ElevenLabs' default voices (or one made with Voice Design).
- **Attribution:** content made on the free plan and shared must carry "elevenlabs.io" or "11.ai" in its title, and may not be used commercially. Katha is free and non-commercial. The MP3 title tags, the lock-screen title and the About page credit elevenlabs.io.
- **Phone voice** reads chapters without recorded audio, with the phone's own Hindi voice (Web Speech API), one sentence at a time, highlighting each. Only voices on the phone are used. It may stop when the screen locks, and the app says so.

**Tests never call ElevenLabs.** A stand-in voice (`tests/fake-tts.ts`) makes a tone per character with matching timestamps, so the whole pipeline, the allowance and the browser tests run without credits.
