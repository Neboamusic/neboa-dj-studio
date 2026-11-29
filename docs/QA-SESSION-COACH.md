# Session Coach v0.5.0-beta.1 — verified publication

Release source commit: [b01db18ec347c7560c2c3b350776cf9eb7212c2c](https://github.com/Neboamusic/neboa-dj-studio/commit/b01db18ec347c7560c2c3b350776cf9eb7212c2c)

## Checks observed on 29 November 2026

| Check | Result |
|---|---|
| JavaScript regression suite | 88/88 passed, including 11 Session Coach tests |
| Python safety and real FFmpeg synthetic regressions | GitHub Actions: all jobs succeeded (5 safety + 13 audio tests) |
| Release verification job | Succeeded |
| GitHub Pages build/deploy | Succeeded |
| Public prerelease | Published; non-draft prerelease v0.5.0-beta.1 |
| Local real Chrome smoke | Demo, decoded WAV, Worker, notes, JSON export/import, comparison passed |
| Live GitHub Pages real Chrome smoke | Same synthetic-only end-to-end flow passed; zero cross-origin requests observed after instrumentation and zero JS exceptions |
| Public deployed content | HTTP 200; SHA-256 equality to release source for HTML, CSS, DSP core, UI and worker |
| Public raw source | HTTP 200; byte equality for the core, UI, worker, CLI, CSS, HTML, new tests and method document |

Evidence: [CI run](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46219984149) · [Release run](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46219984173) · [Pages run](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46219983996) · [Release](https://github.com/Neboamusic/neboa-dj-studio/releases/tag/v0.5.0-beta.1) · [Live app](https://neboamusic.github.io/neboa-dj-studio/session-coach.html).

The existing normalizer's macOS output guard intentionally rejects writing normalized copies to external volumes; the full legacy rendering suite was verified on GitHub Actions rather than weakening that guard locally. Browser smoke testing exposed a race in locating the CDP port and a same-origin favicon request; the reusable smoke script now waits for a valid port and distinguishes same-origin requests from cross-origin requests. These test-harness changes do not alter release analyzer behavior.

No commercial recordings, user reports, library databases or personal credentials were included. This is software/publishing QA, not independent expert validation of DJ technique. No real DJ set was assessed. Accuracy on varied music, multi-browser behavior, deck separation, phrase/harmony detection and live hardware remain unvalidated.

## Performance Lab v0.5.0-beta.2 — 29 November 2026

Release source: [725cc7046897ab5265c1d0cd60d5e80e94e6eadd](https://github.com/Neboamusic/neboa-dj-studio/commit/725cc7046897ab5265c1d0cd60d5e80e94e6eadd).

- 88/88 JavaScript tests and both Python regression jobs succeeded in [CI](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46220629553).
- Real Chrome smoke tests passed in both local and public applications with synthetic audio only. Verified playable demo, real WAV decoding, worker, measured peak envelope, zoom, seeking, playback, loop wrap, keyboard seek, filter, source accordion, mobile metrics toggle, marks, JSON import/export and comparison.
- Tested empty and analyzed states at 320, 390, 768, 1024 and 1440 px; no page-level horizontal overflow or out-of-viewport enabled controls. Desktop and mobile screenshots reviewed. The input was compacted and the queue/inspector placed beside the timeline on large screens following visual QA.
- Public smoke: zero cross-origin requests observed after instrumentation and zero JavaScript exceptions. Deployed HTML, UI, CSS, DSP core and worker returned HTTP 200 and matched the release source byte for byte.
- [Pages deployment](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46220629421) and [release workflow](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46220629479) completed successfully.
- [Published prerelease](https://github.com/Neboamusic/neboa-dj-studio/releases/tag/v0.5.0-beta.2) is not a draft. [Live application](https://neboamusic.github.io/neboa-dj-studio/session-coach.html).

Scope: Chrome, synthetic audio, responsive viewport and functional QA; Safari/Firefox and real DJ-set accuracy still require validation. DSP scoring/thresholds were not modified. No commercial recording, private report, or screenshots containing personal data were published.
