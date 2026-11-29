# NEBØA DJ Studio 0.5.0-beta.2 — Performance Lab

**A real workstation for reviewing your DJ sets.**

![Actual Session Coach performance workspace using generated demo audio](screenshots/session-coach-desktop.jpg)

*Screenshot of the public app using its playable synthetic demo. Not a recording of a real DJ performance.*

Session Coach now has a responsive, dark performance workspace with a source selector that folds into a compact summary after analysis. The visual priority is the audio timeline, its transport, and the moments that merit listening.

- Actual peak envelope calculated from resampled PCM; synchronized cursor, energy trace, low-band proportion, flags and personal marks.
- Zoom 1×–16×, seek by clicking the charts or using the range slider, skip 10 seconds, adjust volume, repeat a selected review region, and use keyboard shortcuts.
- Review queue with category filters, interval inspector, focused listening, and practice journal. On narrow screens, three primary metrics remain visible and the rest expand on request.
- Playable, clearly identified synthetic demo; no copyrighted recordings.
- Optional waveform envelope in browser JSON reports; older and CLI reports remain supported with a labeled RMS envelope.
- No new third-party dependencies, cloud audio uploads, paid APIs or changes to the underlying DSP measurements.

[Open Session Coach](https://neboamusic.github.io/neboa-dj-studio/session-coach.html) · [Method and guide](https://github.com/Neboamusic/neboa-dj-studio/blob/main/docs/SESSION-COACH.md)

Experimental beta: review flags remain hypotheses; a master mix cannot prove deck phase, exact phrase alignment, harmonic compatibility, intentionality, or audience reaction. RMS/sample peaks after resampling are not LUFS/true peak. Real DJ-set accuracy and non-Chromium browser QA remain to be validated.

MIT license.
