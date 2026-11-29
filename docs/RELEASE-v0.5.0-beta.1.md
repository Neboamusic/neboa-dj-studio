# NEBØA DJ Studio 0.5.0-beta.1 — Session Coach

**Record. Listen. Practice. Evolve.**

A new independent, local-first analysis tool for recorded DJ sets.

- Real DSP analysis of decoded audio: RMS, sample peak, near-full-scale fraction, balance, approximate low-band energy, dominant pulse/BPM and onset autocorrelation.
- Twenty-second timeline, candidate review intervals, suggested practice exercises, personal notes, JSON reports and side-by-side comparison.
- Local Web Audio processing, no upload or paid API. Original synthetic demo generated in memory.
- Streaming Node.js + FFmpeg CLI for full-length recordings. No temporary audio files in the analyzer; no writes to the original audio, Rekordbox or USB.
- Includes method/limits, automated regression tests and an optional real Chrome smoke test.

[Open Session Coach](https://neboamusic.github.io/neboa-dj-studio/session-coach.html) · [Documentation](https://github.com/Neboamusic/neboa-dj-studio/blob/main/docs/SESSION-COACH.md)

**Experimental beta:** Browser input up to 45 minutes / 220 MiB; CLI supports up to 24 h. Measurements after 16 kHz resampling are not LUFS or true peak. A master mix does not identify individual decks, exact transition boundaries, harmonic compatibility, phrasing, intent or audience reaction. Thresholds have not been calibrated with expert-annotated real mixes. Use listening and repeat practice, not a DJ quality score.

MIT-licensed source; no music recordings, personal reports or credentials included.
