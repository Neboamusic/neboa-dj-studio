# Structure Lab — finer listening candidates

[Open Session Coach](https://neboamusic.github.io/neboa-dj-studio/session-coach.html)

![Actual synthetic minute review with fine change candidates](screenshots/v090/structure-desktop.jpg)

In addition to the 20-second DSP windows, the analyzer retains temporary two-second power and low-band power blocks. Compare the two blocks (four seconds) on either side of a two-second grid position. A candidate is raised when the RMS change is at least 5 dB or the low-band proportion changes by at least 24 percentage points; the larger normalized magnitude is a review-order heuristic. Keep one candidate within a 12-second exclusion interval. No PCM or raw two-second series is exported. The reported candidate time is a grid position, **not an identified track boundary**. Silence, intro, closing, breaks, arrangement and intentional EQ changes can all produce a candidate; gradual transitions may produce none.

Minute Coach displays each candidate with signed RMS/graves deltas, the original eight-second context, A/B and genre-specific listening advice. The text minute report includes the same information. Reports created before 0.9 remain importable; re-analyze to obtain the optional structure field (`structure-candidates-v1`).

## Pulse proposal and Phrase Lab

For a window of at least 15 seconds with an estimated BPM and regularity >= 0.55, fold positive onset strength onto the estimated period. Require circular concentration >= 0.58 in each half and the full window, and phase drift <= 0.35 pi. If these conditions fail, abstain. The reported concentration is **not a calibrated probability**. Propose the nearest candidate pulse around the cursor; the DJ must verify the first beat and choose the phrase length. Neither beat phase nor downbeats, exact phrase boundaries, individual decks or transition identity are certified. Manual Phrase Lab remains available.

## Optional original-resolution loudness

```sh
node session-coach-cli.js "/path/to/set.flac" --profile tech-house --goal levels --loudness > report.json
```

This optional second read-only FFmpeg EBU R128 pass adds integrated LUFS, LRA and true peak (dBTP). The browser displays these separately from the 16 kHz sample-peak/RMS metrics and provides gain/headroom advice. It cannot authenticate imported measurements against the audio. The option fails explicitly if FFmpeg cannot produce finite measurements. Do not redirect output to the source file.

A true peak above 0 dBTP can cause clipping in conversion or playback. Reduce gain at the source for subsequent takes; attenuation does not repair previously recorded distortion. No universal loudness target is imposed.

## Compatibility

The explicit WAV PCM compatibility option decodes only ordinary RIFF PCM signed 16-bit at 16 kHz, mono/stereo, without Web Audio or resampling. Other formats require the normal decoder or FFmpeg CLI. Distinct `analysisMode: "pcm16k-wav"` prevents silent comparison with other methods. Audio playback still requires browser media support.

## Evidence

Run `node benchmarks/genre-coach.cjs`. Two generated gain-step fixtures with independently specified change times (20/40/60 s) use a two-second tolerance. These test the signal-change detector, not music transition precision or phrase accuracy. The optional private smoke test accepts an authorized audio/report pair, opens them via local Chrome, validates playback, minute export and SHA-256 integrity without publishing data:

```sh
NEBOA_AUDIO="/path/to/set.flac" NEBOA_REPORT="/path/to/report.json" node tests/session-coach-private-smoke.cjs
```

Use a temporary directory on your designated private storage. Real-set independent annotation, exact phrase/downbeat recognition, and physical mixer/deck validation remain open.
