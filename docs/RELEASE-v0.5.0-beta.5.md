# NEBØA DJ Studio 0.5.0-beta.5 — Tempo confidence

Practice Lab and browser recovery, with a more conservative tempo estimate.

A 46-minute constant 110 Hz tone exposed a reproducible false tempo estimate at 150 BPM. The engine now requires 1.5 dB of RMS modulation (P90 minus P10 of 50 ms energy blocks) before estimating tempo. It abstains for insufficient modulation. This can also leave very steady musical passages unestimated.

- Regression: ten stationary sine frequencies from 23 to 440 Hz; existing pulsed-signal and tempo-change tests remain passing.
- Full 46-minute FFmpeg run: 138 analysis windows, 1,725 peak-envelope bins at 1.6 s, no estimated BPM, no modification of the source audio.
- Reports identify the DSP revision, `pulse-modulation-v2`. Old reports remain importable; the comparison warns about method changes.
- Retains A/B practice ranges, three signal views, review progress, JSON/CSV and browser timeout/cancellation from beta.3–beta.4.

[Open Session Coach](https://neboamusic.github.io/neboa-dj-studio/session-coach.html) · [Guide](https://github.com/Neboamusic/neboa-dj-studio/blob/main/docs/SESSION-COACH.md)

Experimental MIT prerelease. This is a conservative heuristic, not verified accuracy on real DJ sets. Chrome native WAV and the Firefox local-CLI report workflow were tested; Firefox native decoding and Safari remain unverified. No audio uploads, new runtime dependencies or changes to original music.
