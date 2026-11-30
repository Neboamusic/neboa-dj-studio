# NEBØA DJ Studio 0.7.0-beta.1 — Minute Coach

**Every minute is a listening opportunity.** Open-source local-first coaching for techno and tech house.

![Actual minute-by-minute review workspace](https://raw.githubusercontent.com/Neboamusic/neboa-dj-studio/v0.7.0-beta.1/docs/screenshots/v070/minute-coach-house.jpg)

- Review every recording-relative minute, including the final partial minute. Display ranges and original 20-second measurements, without pretending to measure a new time resolution.
- For each measured candidate category, provide the original timestamped evidence, directional observations, genre/slot-specific techniques and listening checks. Explicitly label missing tempo evidence.
- Two manual artistic listening exercises per minute, from 12 templates per genre: EQ and bass, phrasing, gain, transitions, groove, tension, percussion, texture and effects. Even a minute without a warning gets practice guidance.
- Filter and jump by minute, open the current playhead's minute, preview until its approximate end, prepare A/B ranges, draft notes and record minute-review progress in JSON.
- Download the full text report from the browser or CLI (`--minute-report`); the export excludes the private track map, filenames and diary notes.
- Updated docs, real generated-demo captures and regression tests including long-report pagination and a 24-hour grouping fixture.

[Open Minute Coach](https://neboamusic.github.io/neboa-dj-studio/session-coach.html#minuteSection) · [Guide](https://github.com/Neboamusic/neboa-dj-studio/blob/main/docs/MINUTE-COACH.md)

Experimental MIT prerelease. DSP thresholds unchanged. Measurements describe a mixed master; not automatic phrase, track, instrument, FX, deck-phase or artistic-quality detection. Templates repeat in long sessions. Native Firefox/Safari and independent real DJ-set validation remain open. No audio uploads, new runtime dependencies or changes to original music.
