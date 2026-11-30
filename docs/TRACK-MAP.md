# Track Map — declared track and transition context

[Launch Session Coach](https://neboamusic.github.io/neboa-dj-studio/session-coach.html)

**A track entry is a marker supplied by the DJ, not a detected track identity, transition, cue or deck.** The app combines the marker with measured windows from the mixed recording. No access to Rekordbox master.db, USB contents or external audio-identification services.

![Actual synthetic Track Map interface](screenshots/v061/track-map-desktop.jpg)

## Workflow

1. Analyze the recording, or load a previously generated report. In the Track Map, mark the entry relative to the recording's start; use the cursor or type seconds, mm:ss or hh:mm:ss. Enter the title; artist, original track BPM and Camelot key are optional. A declared entry may refer to a track still being blended with the previous one.
2. Add, edit or remove entries. Alternatively, download the template and import a UTF-8 TSV with the exact five-column header `time artist title bpm key` (tabs between fields). Use the [fictional map](../examples/fictional-session-map.tsv) with the 80-second synthetic demo only. Maximum 500 entries; duplicate times, invalid keys, out-of-range markers and malformed rows are rejected rather than guessed. Empty optional values are allowed.
3. Select a row to jump to the declared marker. For each entry with a predecessor, the inspector shows the previous and incoming labels, declared BPM difference and Camelot relationship, plus an approximate listening range of up to 20 seconds on either side constrained by adjacent markers and recording duration.
4. The inspector selects the nearest complete 20-second DSP window before and after the marker, confined to 40 seconds on each side and neighboring declared entry times. If either complete window is missing, it abstains from calculating deltas. Values are observations of the mixed master, not of individual tracks.
5. The coach suggests a listening exercise for techno or tech house and the declared slot; choose **Preparar A/B** to set the playback range or **Preparar nota** to draft a practice note. The mentor and timeline show declared markers in nearby candidate intervals. Dashed cyan ticks indicate user entries; they are not automatic detections.
6. Save a separate private JSON map if needed. Import it only alongside the corresponding recording/report; duration matching does not verify identity. New source/report resets the map after confirmation; a successful re-analysis of the same selected source retains entries inside its duration. Keep your own backup before leaving the page.

## File format and privacy

JSON schema `neboa-session-map/1`: `durationSec`, `provenance: "user-declared"` and `entries` containing only `second, artist, title, bpm, key`. No source path, audio, track fingerprint or deck identifiers. Limit: 1 MiB for JSON and 256 KiB for TSV, 500 entries, title ≤180 and artist ≤120 characters; BPM 60–210 or null, key Camelot 1A–12B or null. Entries sort by time; duplicate timestamps are rejected. The default analysis JSON, CSV and model brief do not include the map fields. If you type personal information into a diary note, the ordinary diary export can still contain that information. The dedicated map contains names and timestamps and should be treated as private. No automatic storage or upload.

## Interpretation

- Track BPM and Camelot are declared metadata, not measured tempo/key during the mix. Camelot adjacency and relative keys are suggestions for listening, not guarantees of musical compatibility.
- The master windows cannot establish precise mix-in/out, deck phase, EQ/fader movement, key-lock settings, or crowd response. Do not equate lower RMS with an error.
- This is a manual context and portable-map workflow, not an official Rekordbox history importer. Native vendor history alignment, automatic recognition and validated transition detection remain research tasks. Use documented vendor exports only and annotate recording-relative times yourself.

The interface and examples are MIT-licensed. All screenshots use a generated tone-burst signal and fictional track labels, not commercial recordings.
