# NEBØA DJ Studio 0.9.0-beta.1 — Structure Lab

**Review every minute, investigate finer signal changes, and rehearse a new take.**

![Actual generated-demo Structure Lab](https://raw.githubusercontent.com/Neboamusic/neboa-dj-studio/v0.9.0-beta.1/docs/screenshots/v090/structure-desktop.jpg)

- Fine signal-change candidates on a two-second grid with four-second comparisons on each side, A/B practice ranges and genre-specific advice in Minute Coach and TXT.
- Conservative local onset-phase proposals for Phrase Lab with explicit abstention; not automatic downbeat or exact phrase detection.
- Import a user-exported Rekordbox XML playlist or tabular playlist text, prepare track metadata, and confirm the recording-relative position manually. No master database access.
- Optional original-resolution FFmpeg EBU R128 LUFS, LRA and true-peak measurement; explicit headroom guidance separate from resampled peaks.
- Explicit PCM 16-bit / 16 kHz WAV browser compatibility mode; native decoder and CLI remain distinct. Firefox fallback verified.
- Opt-in local Ollama ranking adapter and browser import of evidence-matched task IDs. No model download or cloud endpoint; actual personal model execution remains unverified.
- Reproducible tests, real synthetic screenshots, private-recording playback/report validation, and no library writes.

[Live app](https://neboamusic.github.io/neboa-dj-studio/session-coach.html) · [Structure Lab](https://github.com/Neboamusic/neboa-dj-studio/blob/main/docs/STRUCTURE-LAB.md) · [Local Mentor](https://github.com/Neboamusic/neboa-dj-studio/blob/main/docs/LOCAL-MENTOR.md)

MIT prerelease. A private real recording was successfully processed and played locally with unchanged source hash; no private data is published. This is not independently annotated real-set accuracy. Native Firefox Web Audio decoding remained blocked/slow in the test environment; the WAV PCM and CLI routes pass. Native Safari, real-model inference, independently annotated transitions/downbeats and physical hardware remain open.
