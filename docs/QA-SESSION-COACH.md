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

## Practice Lab v0.5.0-beta.3–beta.5 — 30 November 2026

Final tested release source: [1e9ee0f405d786816f58543d2b104ad757f61b5b](https://github.com/Neboamusic/neboa-dj-studio/commit/1e9ee0f405d786816f58543d2b104ad757f61b5b). Previous prereleases [beta.3](https://github.com/Neboamusic/neboa-dj-studio/releases/tag/v0.5.0-beta.3) and [beta.4](https://github.com/Neboamusic/neboa-dj-studio/releases/tag/v0.5.0-beta.4) retained for rollback.

- [CI](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46392733349): 90 JavaScript tests and both Python regression jobs succeeded. [Release workflow](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46392733454) and [Pages deployment](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46392733273) succeeded.
- Public and local Chrome smoke tests: generated WAV, worker, measured envelope, zoom, seek, playback, custom A/B, chart modes, review progress, JSON/CSV, import sanitization, comparison, responsive 320/390/768/1024/1440, simulated decoder cancellation and accelerated timeout. Zero observed cross-origin requests during tests and zero JavaScript exceptions.
- Public and local Firefox 152.0 headless BiDi smoke: same five widths, demo, playback, A/B, chart modes, review progress and CSV. Native WAV decoding was blocked or slow in this environment (also reproduced at 16/44.1/48 kHz). Cancellation unlocked the UI; the CLI-generated report was imported with the same WAV and seeking worked. Zero observed cross-origin requests and zero JS exceptions. This is **partial Firefox compatibility**, not a native decode pass.
- Full 46-minute constant 110 Hz WAV generated solely for QA, analyzed with FFmpeg: 2,760 s, 138 windows, 1,725 peak bins of 1.6 s, report 50,242 bytes, source SHA-256 unchanged. A false 150 BPM detected in earlier DSP was corrected in beta.5; all 138 windows now abstain, with null BPM. Tests cover ten continuous tones (23–440 Hz) and existing synthetic rhythmic signals. The new modulation threshold can also abstain on very steady music; real-set accuracy remains uncalibrated.
- Public HTML, UI, core, worker, CSS, index and beta.3 screenshot returned HTTP 200 and matched the release source byte for byte. Updated README and guide describe actual limits. Screenshots remain labeled beta.3 and show the actual synthetic demo interface.
- [Published prerelease beta.5](https://github.com/Neboamusic/neboa-dj-studio/releases/tag/v0.5.0-beta.5) and [live application](https://neboamusic.github.io/neboa-dj-studio/session-coach.html).

Open: real-session expert validation, native Firefox decoder, Safari, physical CDJ/XDJ and repository About metadata (no authorized personal API session observed). No music, private reports or credentials published. Source working tree and screenshots remain on the verified SF volume; no screenshot files checked out into the internal Mac working tree.

## Genre Coach v0.6.0-beta.1 — 30 November 2026

Release source: [b9574dea5a61c232ee0473576c5b740209a29723](https://github.com/Neboamusic/neboa-dj-studio/commit/b9574dea5a61c232ee0473576c5b740209a29723).

- [CI](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46397730888): 95 JavaScript tests, the safety and synthetic Python audio jobs, and all 17 synthetic benchmark cases passed. Simple pulse errors observed: 0.0–0.4 BPM in six constructed cases only; ten stationary-tone cases abstained. This is not real-recording accuracy.
- Local and public Chrome smoke passed: both genre profiles, Tech House demo estimated 127.8 BPM from generated 128 BPM pulses, profile/context changes do not modify DSP results, phrase range arithmetic, privacy-minimized brief, review progress, JSON/CSV, native WAV worker, cancellation, timeout, zoom, seeking, A/B and five widths (320–1440). Zero observed cross-origin requests during tests and zero JavaScript exceptions.
- Four real candidate screenshots reviewed and preserved in `docs/screenshots/v060/` with hashes and synthetic-demo provenance. Public HTML, UI, core, worker, CSS, index and three mentor images returned HTTP 200 and matched the release files byte for byte.
- [Release and community workflow](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46397730897) and [Pages deployment](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46397730799) succeeded. Seven contributor issues verified open in the public [issue tracker](https://github.com/Neboamusic/neboa-dj-studio/issues), including translation, accessibility, phrase/transition research, documented history alignment, optional local model and browser QA.
- A new isolated Firefox smoke run timed out; its temporary synthetic profile was removed after verifying no matching live process. The previous beta.5 Firefox CLI fallback was validated, but this release's full Firefox regression is not certified. Safari, real-set expert validation, automatic phrase/transition detection, local model execution and physical DJ hardware remain open. No original music or corporate credentials used. GitHub Discussions and About metadata remain unchanged pending an authorized personal administrative session.

## Track Map v0.6.1-beta.1 — 30 November 2026

Release source: [b91bac6bba5a42fb9b2f2aca28d1a4fd1a94b737](https://github.com/Neboamusic/neboa-dj-studio/commit/b91bac6bba5a42fb9b2f2aca28d1a4fd1a94b737).

- [CI](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46414252672): 98 JavaScript tests and both Python regression jobs passed; 17 synthetic genre benchmark cases preserved.
- Local and public Chrome smoke passed: manual map editing/removal, duplicate rejection, timestamped TSV import, private JSON round-trip, measured before/after windows, declared Camelot metadata, mentor context, playback range, no map fields in ordinary exports, and responsive states at 320/390/768/1024/1440 pixels. Zero observed cross-origin requests during tests and zero JavaScript exceptions.
- Public HTML, UI, core, CSS and all three new screenshots returned HTTP 200 and matched the release source byte for byte. Screenshots are actual generated-demo captures with fictional labels only.
- [Pages](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46414251766) and [release workflow](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46414252118) succeeded. [Public prerelease](https://github.com/Neboamusic/neboa-dj-studio/releases/tag/v0.6.1-beta.1) verified non-draft.
- Scope: manual recording-relative markers, not automatic track recognition or native Rekordbox history import. Full adjacent 20-second windows only; abstention when unavailable. No real DJ recordings, original music changes or corporate credentials. Native Firefox/Safari and independent annotated real-set validation remain open.

## Minute Coach v0.7.0-beta.1 — 30 November 2026

Release source: [5639aac26ba819984b0ded2c9927115844fd754a](https://github.com/Neboamusic/neboa-dj-studio/commit/5639aac26ba819984b0ded2c9927115844fd754a).

- [CI](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46416569258): 102 JavaScript tests and both Python regression jobs passed; 17 synthetic genre benchmark cases preserved. Minute grouping fixture covers 1,440 minute groups in a constructed 24-hour report. CLI text output verified with generated WAV.
- Local and public Chrome smoke passed: every complete and partial minute, original window ranges, evidence-linked advice, profile-specific manual exercises, bounded preview, A/B, current-playhead navigation, review progress/filtering and persistence, private map exclusion in text report, 66-minute-list paging/direct jump using a constructed 65 min 5 s report. Existing source decoding, coach, track map, imports and exports remain passing. Four UI states tested at 320/390/768/1024/1440 pixels; zero observed cross-origin requests during tests and zero JavaScript exceptions.
- Four actual Chromium screenshots from the synthetic demo saved under docs/screenshots/v070. The techno screenshot intentionally changes the declared genre on the same 128 BPM generated signal; profile does not modify measurements. Desktop and mobile advice reviewed. Public source files and README/guide verified against the tagged commit; deployed HTML, UI, core, CSS and house screenshot matched local release bytes.
- [Pages](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46416568193) and [release workflow](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46416569203) completed successfully; [prerelease](https://github.com/Neboamusic/neboa-dj-studio/releases/tag/v0.7.0-beta.1) verified public and non-draft.
- Initial extended browser runs exceeded the command timeout; isolated test profiles were removed after confirming no associated process. Subsequent local and production regressions passed. No real DJ recordings, private track maps, notes or library changes. Minute grouping uses existing 20-second windows and repeated rule-based templates, not finer-grained DSP, true-peak or automatic phrase/track/effects detection. Independent real-set validation and native Safari/Firefox remain open.

## Retake Lab v0.8.0-beta.1 — 30 November 2026

Release source: [0cef97064656822b3c5d0af48f998a943cea8e64](https://github.com/Neboamusic/neboa-dj-studio/commit/0cef97064656822b3c5d0af48f998a943cea8e64).

- [CI](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46452828100): 104 JavaScript tests and both Python regression jobs passed; 17 synthetic genre benchmark cases preserved. Retake tests verify power-correct RMS, missing-metric abstention and blocking of incompatible or incomplete minutes.
- Local and public Chrome smoke passed: all existing Session Coach, Minute Coach, Track Map, Phrase Lab, local exports and retake operations. Two independently generated 60-second WAVs with amplitude ratio 0.5 analyzed using the same installed FFmpeg CLI; the second WAV and both reports imported through browser controls, manually selected minutes compared, −6.02 dB RMS change read from the interface, comparison TXT downloaded in the test, and both original SHA-256 hashes checked unchanged. Invalid minute rejected and stale export disabled. Five UI states checked at 320/390/768/1024/1440 px; no observed cross-origin requests during the test and zero JavaScript exceptions.
- Actual generated-WAV desktop and mobile captures visually reviewed and stored under docs/screenshots/v080. No actual DJ tracks or private reports. Public HTML, UI, core, worker, CSS, index and both images returned HTTP 200 and matched the release source byte for byte.
- [Pages](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46452827066) and [release workflow](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46452828034) completed successfully; [prerelease](https://github.com/Neboamusic/neboa-dj-studio/releases/tag/v0.8.0-beta.1) verified public and non-draft.
- Closure scope: functional workflow from generated recording through analysis, minute advice, local review/report and manually aligned retake comparison verified in Chrome production. The user must align the actual musical passage and listen to the previous original separately; no automatic alignment or artistic score. Independent real DJ-set evaluation, native Safari/Firefox decoding, automatic transition/downbeat recognition, optional local model execution and physical hardware checks remain open. No original music or corporate account accessed. No new runtime dependencies.

## Structure Lab v0.9.0-beta.1 — 30 November 2026

Release source: [54571a2a07733613965b55cf2ec112fb0c8da739](https://github.com/Neboamusic/neboa-dj-studio/commit/54571a2a07733613965b55cf2ec112fb0c8da739).

- [CI](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46463931610): 109 JavaScript tests and both Python regression jobs passed; 19/19 synthetic benchmark cases, including exact recovery of six constructed gain-step positions at the declared two-second tolerance. This is not real track-transition accuracy. FFmpeg original loudness and direct PCM reader regression passed.
- Local and public Chrome smoke passed: new fine signal-change and conservative pulse proposals, original loudness display/import sanitation, fictional XML/TSV playlist metadata preparation and explicit marker confirmation, simulated model ranking and verified plan import with tamper rejection, explicit PCM 16 kHz WAV analysis, and all prior review/retake workflows. Five viewport sizes, zero observed cross-origin requests during tests and zero JavaScript exceptions.
- Local and public Firefox 152 smoke passed: generated demo, playback, review/export, phrase range, CLI import fallback and explicit PCM WAV analysis. Native Web Audio decode remained blocked or slow and was not certified. Safari remote automation permission could not be verified enabled; no security settings changed.
- An authorized private real recording was analyzed locally through FFmpeg and opened in isolated local Chrome with its matching private report, actual playback, minute text export and original loudness. Original audio and report SHA-256 integrity verified before/after; zero observed cross-origin requests and JavaScript exceptions. No recording identity, audio, private report, track names, paths or metrics published. This verifies real-input software interoperability, not independent artistic evaluation or ground-truth transition accuracy.
- Three actual synthetic-demo desktop/mobile/history screenshots reviewed and published; public HTML, core, UI, worker, CSS, index, shared playlist core and three images returned HTTP 200 and matched tagged files byte for byte.
- [Pages](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46463930872), [release workflow](https://github.com/Neboamusic/neboa-dj-studio/actions/runs/46463931450) and [public prerelease](https://github.com/Neboamusic/neboa-dj-studio/releases/tag/v0.9.0-beta.1) verified successful and non-draft.
- Remaining gates: real personal offline conversational model inference (adapter/contract tested with simulated transport only), independently annotated DJ sets and verified exact phrase/downbeat/transition metrics, additional actual vendor history variants, native Safari and full Firefox Web Audio coverage, internationalization/accessibility audit and physical DJ hardware. No new dependencies, original music changes or corporate credentials. Existing personal checkout updated by fast-forward, preserving prior local asset modifications.
