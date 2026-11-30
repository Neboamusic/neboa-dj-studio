# NEBØA DJ Studio 0.5.0-beta.3 — Practice Lab

**Review deliberately. Repeat the passage. Make the next set better.**

![Real Session Coach beta.3 workspace showing waveform, A/B loop and review queue](screenshots/beta3/session-coach-desktop.jpg)

- One streaming peak-envelope implementation for browser and FFmpeg CLI, including long recordings. Bounded to 2,400 amplitude bins, with adaptive resolution and explicit bin duration.
- Define an A/B loop at any cursor position, or use the interval suggested by a review candidate. The HTML audio player loops approximately, not at sample accuracy or on a beat grid.
- Inspect three synchronized signal views: energy and bass, estimated tempo and pulse regularity, or RMS and sample peaks.
- Mark listening candidates reviewed, undo review status, filter and page through all candidates. Jump to practice notes by timestamp.
- Export JSON for review continuity or spreadsheet-safe CSV for measured windows, listening candidates, review state and notes. Warn when comparing browser and FFmpeg results or different source types.
- Real desktop/mobile screenshots, improved product copy and social previews. No new dependencies, cloud audio uploads, paid APIs or modifications to the original files.

[Launch Session Coach](https://neboamusic.github.io/neboa-dj-studio/session-coach.html) · [Guide and methodology](https://github.com/Neboamusic/neboa-dj-studio/blob/main/docs/SESSION-COACH.md)

This is an experimental MIT-licensed prerelease, not a calibrated artistic rating. Review flags remain hypotheses; mixed recordings cannot prove deck phase, exact track boundaries, harmonic compatibility or crowd response. Resampled RMS/sample peaks are not LUFS/true peak. Real DJ-set accuracy, hardware and additional browser testing remain open.
