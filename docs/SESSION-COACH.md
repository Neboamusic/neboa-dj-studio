# Session Coach by NEBØA — experimental beta

**Open source (MIT) · local-first · no accounts, telemetry, uploads or paid AI APIs.**

[Launch Session Coach](https://neboamusic.github.io/neboa-dj-studio/session-coach.html)

Session Coach is a performance review and deliberate-practice tool for techno and tech house DJs. Rather than guessing which mix is artistically better, it helps you find changes in the recorded audio, listen to their context and document what you want to rehearse next.

![Session Coach desktop: audio timeline, measured metrics, review queue and listening inspector](screenshots/v060/mentor-techno.jpg)

*Actual browser screenshot of the playable synthetic demo in v0.6.0-beta.1. No personal recordings or mock data are shown; the demo measurements are computed from generated audio.*

| Workspace area | How to use it |
|---|---|
| Input / session | Choose a declared musical profile, select or drag a recording, edit the BPM search range and analyze locally. |
| Personal coach | Select the genre, slot and training goal. Read up to three unreviewed measured candidates plus a manual exercise, jump to the corresponding interval or prepare a note. |
| Phrase Lab | Mark a first beat yourself; enter or confirm tempo and choose 8/16/32/64 bars. Calculate an approximate A/B loop at constant 4/4 tempo. |
| Metrics | Start with duration, estimated median BPM and RMS; expand the additional measures on mobile. |
| Timeline | Click or scrub, zoom, switch energy/bass, tempo/pulse and level/peak views, or read the current 20-second measurement window. Set A and B at the cursor to loop any interval of at least one second. |
| Review queue | Filter by category and pending/reviewed status; page through long lists and choose a candidate for focused listening. |
| Inspector | Read what changed, listen again, repeat the selected interval, mark it reviewed or reopen it, and turn the observation into a practice note. |
| Structure Lab | Fine 2 s grid candidates with 8 s listening range, conservative pulse-phase proposal, optional original loudness and explicit PCM WAV fallback. [Guide](STRUCTURE-LAB.md). |
| Local Mentor | Optional CLI task-ID ranking and verified browser plan import; requires an already installed offline personal Ollama model. [Guide](LOCAL-MENTOR.md). |
| Retake Lab | Import a previous report, choose matching minutes manually and compare compatible complete windows. Prepare A/B and export a local comparison. [Guide](RETAKE-LAB.md). |
| Minute Coach | Review every recording-relative minute, including the partial tail. See original window ranges, evidence-linked advice, manual exercises, reviewed status and a complete local text export. [Guide](MINUTE-COACH.md). |
| Track Map | Declare recording-relative track entries; import timestamped TSV/JSON, inspect adjacent windows and metadata, prepare A/B and save a separate private map. [Guide](TRACK-MAP.md). |
| Practice journal and comparison | Save timestamped, clickable notes and review status; export CSV or compare JSON reports from similar sessions. |

<div align="center">
  <img src="screenshots/v060/mentor-mobile.jpg" alt="Mobile workspace with compact input panel and primary metrics" width="270">
  <img src="screenshots/v060/timeline-mobile.jpg" alt="Mobile timeline, transport and current-window signal readings" width="270">
</div>

*Responsive controls in a real mobile-sized Chromium viewport. Chrome and Firefox 152 were tested at mobile-sized viewports. Firefox native decoding stalled in the isolated headless test; playback and review with the CLI-generated report were verified. Safari remains untested.*



## Workflow / Flujo

1. Record your DJ set from the mixer or supported recorder. Keep the original.
2. Select the recording and choose the declared profile (techno preset 130–160, tech house 118–138; configurable 60–210 with at least 10 BPM between bounds). Browser limits: 10 s–45 min, 220 MiB, mono/stereo, and a codec supported by the browser. The browser decodes at 16 kHz. The explicit PCM compatibility option directly reads standard RIFF PCM 16-bit / 16 kHz without Web Audio; its engine is identified separately. For a long set, unsupported codec, or stalled native browser decoder use the CLI. Beta.4 bounds waiting for the selected file/decoder/worker and makes the Cancel control return promptly; native decoding cannot itself be forcibly aborted by Web Audio and the browser may finish or release it internally. Use the same audio file and import the locally generated CLI JSON. This does not install or upload anything.
3. Choose warm-up, peak time, closing or practice and one training goal in the Personal Coach. The profile only changes advice; changing it after analysis does not alter DSP findings. See [coaching rules](COACHING-PROFILES.md). Use Phrase Lab to set a manually anchored approximate interval. Then review the waveform and energy timeline. The input folds away after processing; choose **Cambiar origen** to reopen settings. Click the waveform or energy graph to seek, use the timeline slider or zoom up to 16×, and select a candidate interval in the review queue. The inspector explains the measured change and proposes a listening exercise. Press **Escuchar intervalo** or turn on **Loop** to practice the selected region. Use **A · Inicio** and **B · Final** to define a custom interval at the cursor; **Limpiar** removes it. Playback uses HTML media events and is approximate, not sample-accurate or beat-synchronized. Mark reviews completed and filter by state. Each row is a 20 s analysis window, not a detected track boundary. Keyboard shortcuts outside form controls: Space = play/pause, left/right arrow = ±5 s.
4. Mark two or three transitions and write what you intended. Rehearse the same blend, e.g. 16 vs 32 bars or different low-EQ swaps.
5. Export the report JSON locally to preserve notes and review progress. The CSV button exports measured windows, listening candidates, completed review flags and practice notes; untrusted formula-like strings are neutralized for spreadsheets. Compare with an earlier report using the same tempo range and similar musical context. Exported JSON contains analysis, optional resampled peak-envelope values (up to 2,400 amplitude bins, not PCM) and bin duration, and user notes, not the audio recording or its original path. From beta.3, both browser and CLI produce a bounded streaming peak envelope. Older reports without peak bins display a clearly labeled RMS envelope. Reports identify synthetic demo/recording and browser/FFmpeg engine when known; old reports remain compatible. Comparison warns when source, engine or DSP revision differs. Beta.5 reports identify `pulse-modulation-v2`; earlier reports remain importable, but re-analyze both recordings before comparing tempo/regularity across revisions. Reports include the declared context and mentor revision. The local coaching brief deliberately excludes free-text notes, filenames, original paths and arbitrary imported finding text; review the numeric context before voluntarily sharing it. Never publish reports without checking personal notes.

For long recordings: select the original audio in the page first, then import the CLI JSON. If the durations agree within two seconds, the app retains the player so you can jump to an interval. **Duration agreement is not identity verification**: you must select the same recording.

## Long sessions — CLI

Requires Node.js (20+) and FFmpeg on PATH, installed separately. No npm dependencies.

```bash
node session-coach-cli.js "/path/to/recorded-set.wav" --profile techno --slot peak --goal bass > session-report.json
node session-coach-cli.js "/path/to/recorded-set.wav" 120 135 --profile tech-house --slot warmup --goal flow > session-report-house.json
```

Choose the output path yourself; shell redirection creates/replaces that JSON, not the recording. Do not direct it to your source file. The CLI uses FFmpeg to decode one audio stream into interleaved stereo float PCM at 16 kHz and processes it incrementally. It restricts protocols to local file/pipe and restricts demuxers to common audio/video containers, excluding network playlists. The same shared DSP produces a bounded peak envelope, starting at 0.1 s per bin and merging adjacent bins as necessary for long recordings, plus the 20 s timeline and optional finer change/pulse candidates. Add `--loudness` for a second, read-only original-resolution EBU R128 pass. No temporary audio or normalizing is performed. Original remains read-only. Check return status before importing the report. The CLI supports up to 24 hours. Browser and FFmpeg resampling/channel-conversion can differ (especially mono); compare reports produced by the same mode whenever possible.

## What is actually measured

| Metric | Interpretation / limitation |
|---|---|
| RMS dBFS | Root mean square amplitude after resampling, not perceived loudness or LUFS. |
| Peak / near-full-scale | Sample peak and fraction of samples with abs >= .999 after resampling; not clipping proof, original-resolution peak or dBTP. |
| Balance L−R | Difference of channel RMS in dB; for mono it is zero by duplication. |
| Energy spread | P90−P10 of active 20 s window RMS values. Different contexts have different desirable dynamics. |
| Low-band proportion | Approximate one-pole 180 Hz low-pass energy relative to total signal energy; not a precise brick-wall spectral band. |
| BPM | Autocorrelation of a weighted positive envelope derivative at 100 Hz, with lag range set by the user; optional parabolic refinement. Since beta.5, require at least 1.5 dB between P90 and P10 of 50 ms RMS blocks before estimating tempo, to reduce stationary-tone aliasing. Null for insufficient/conflicting evidence; a highly constant real mix may also be left unestimated. Half/double-time, subdivision and polymetric ambiguity remain. |
| Pulse regularity | Normalized onset autocorrelation (0–1) at the estimated period, not measured beatmatching error. Median over windows with a BPM estimate. |
| Tempo coverage | Fraction of active windows with a BPM estimate; not model accuracy. |

Heuristic review flags: near-full-scale samples >0.05%; adjacent-window RMS change >=4 dB; low-band share change >=23 percentage points; estimated tempo change >=2.5 BPM; pulse autocorrelation drop >=.25 after >=.45. They are **candidates for human listening**, not reliable automatic transition detection. Thresholds are uncalibrated against expert-annotated real mixes. A breakdown, deliberate tempo change or different arrangement can produce the same signal.

## Rehearsal ideas

- Tech house: practice bassline handover, preserve groove and leave space for vocal/percussive hooks.
- Dark/hypnotic techno: preserve deliberate tension and microvariation rather than forcing monotonically increasing energy.
- Practice beatmatching and phrasing with two known tracks; a master recording cannot separate deck phase, cues, track identity, EQ knob positions, harmony or exact transitions.
- Record alternate versions of the same transition. Use listening notes and repeated measurements; do not optimize a single number.
- For actual LUFS/true peak of tracks, see DJ Studio's separate FFmpeg normalizer. Session Coach does not normalize or write Rekordbox.

## Privacy and QA

All selected audio remains in the browser or FFmpeg process on the local machine. The browser page uses local static assets and a no-network-connect CSP; it uses an object URL for playback, no external scripts, localStorage or analytics. The UI limits imported JSON size and validates its structure; displays untrusted notes as text. Export is opt-in. The playable demo uses original synthetic tone bursts generated in memory; playback starts only when requested. No commercial audio is distributed.

Development: `node --test tests/session-coach.test.js` and `node --check session-coach-ui.js`. Optional real Chromium smoke test: `CHROME_BIN=/path/to/chrome node tests/session-coach-browser-smoke.cjs` (Chrome and FFmpeg already installed; set TMPDIR to an authorized writable test location). It generates only synthetic audio in a temporary directory, tests the actual browser and worker, checks import/export and external requests, then removes the directory. Set `NEBOA_TEST_PUBLIC=1` to test the published GitHub Pages application with the same synthetic-only flow. For manual browser smoke tests use the demo, then a short recording you own, then import two reports. Firefox 152 headless can be tested using `TMPDIR=/authorized/test/directory NEBOA_TEST_PUBLIC=1 node tests/session-coach-firefox-smoke.cjs` (installed Firefox and FFmpeg; no driver installation). The test explicitly reports whether native decoding passed or whether cancellation and CLI import were exercised. An expert listening validation, Safari and native Firefox decoding validation are still required before claiming a calibrated cross-browser DJ assessment. The regression suite checks stationary sine waves from 23 to 440 Hz, including consecutive 110 Hz windows, alongside modulated synthetic kicks and changing tempo. This is synthetic regression evidence, not real-set accuracy.

## Future scope, not implemented

Minute Coach, Structure Lab, optional original loudness, user-confirmed XML/text playlist import and the opt-in local model adapter are implemented. The model adapter is tested with a simulated transport, not real weights. Independent real-set annotation, exact track/transition identification, automatic downbeat/phrase boundaries, separate deck signals, native Safari and full Firefox native decoder support remain open. See [Structure Lab](STRUCTURE-LAB.md) and [Local Mentor](LOCAL-MENTOR.md).
