# NEBØA DJ Studio 0.6.1-beta.1 — Track Map

**Review a real mix decision, not just a waveform.**

![Actual Track Map inspector with fictional labels](https://raw.githubusercontent.com/Neboamusic/neboa-dj-studio/v0.6.1-beta.1/docs/screenshots/v061/track-map-desktop.jpg)

- Declare track entries using the cursor, recording-relative time, title and optional artist/BPM/Camelot metadata.
- Import timestamped TSV or a private portable map JSON; add/edit/remove entries, reject malformed or duplicate timestamps, and jump to their positions.
- Inspect the nearest full 20-second master-audio windows before/after a marker when available; distinguish track metadata from measured changes and provide a techno/tech house practice suggestion.
- Prepare an A/B context range or draft a practice note; show declared markers in the timeline and nearby mentor candidates.
- Export the private map separately. Its fields do not enter default analysis JSON, CSV or the coaching brief. The ordinary diary still exports user-entered notes.
- Updated documentation, fictional 80-second map, real synthetic-demo captures, and regression coverage.

[Live app](https://neboamusic.github.io/neboa-dj-studio/session-coach.html) · [Track Map guide](https://github.com/Neboamusic/neboa-dj-studio/blob/main/docs/TRACK-MAP.md)

This is manual timestamped context, not automatic track identification, an official history importer, or validated exact transition detection. Master audio cannot isolate deck timing, key, EQ or fader movements. No changes to the DSP method, original music, library database, external API dependencies or licensing. Experimental MIT prerelease.
