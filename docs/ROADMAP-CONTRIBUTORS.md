# Community roadmap — techno & tech house

**Mission:** open DJ performance intelligence, with understandable measurements and repeatable practice, not a replacement for DJ software or artistic judgement.

## Shipped in 0.6–0.9 beta

- Genre- and slot-aware explainable coaching; practice goals and review-linked exercises.
- Manual phrase lab (8/16/32/64 bars), local brief for optional external/local-model use, JSON context, reproducible synthetic benchmarks.
- Structure Lab (v0.9): 2 s grid signal changes, conservative pulse phase candidates, official-export-shaped XML/text playlist context, original-resolution optional EBU R128, explicit PCM WAV fallback, optional local model ranking/import contract. [Guide](STRUCTURE-LAB.md).
- Retake Lab (v0.8): compare manually aligned minutes, with method/context/coverage gates, power-correct RMS, goal-specific listening check and TXT export. [Guide](RETAKE-LAB.md).
- Minute Coach (v0.7): original window ranges, categorized evidence-linked advice, rotating manual techno/tech house exercises, minute review state, bounded playback, local TXT export and CLI. [Guide](MINUTE-COACH.md).
- Manual timestamped Track Map (v0.6.1): declared labels and Camelot/BPM metadata, nearby complete DSP windows, genre-aware transition context, private JSON/TSV import. [Guide](TRACK-MAP.md).
- Existing harmonic planner, cue suggestions, read-only USB inspection, optional local track loudness tools.

## Open research and engineering

| Track | Acceptance criterion |
|---|---|
| Phrase/downbeat detection | Confidence and abstention, manually annotated independent examples and timing-error evaluation; preserve manual fallback. |
| Candidate transition detection | Distinguish observed changes from boundaries; evaluate annotated real sets with a published tolerance and false-positive analysis. |
| Harmonic & history context | Test additional real documented Rekordbox history exports and verify recording-relative timestamps beyond the implemented XML/text and manual alignment; never access private master databases; distinguish track metadata from mixed-audio inference. |
| Local-model mentor | Run the implemented optional adapter with verified personal offline model weights and independently evaluate ranking usefulness; no auto-download/upload, constrained evidence input and output checks; no invented track, phase or key claims. |
| Real-set benchmarks | Consent, provenance, independent labels, genre/context coverage, reproducibility and abstention reporting; no licensed DJ mixes in GitHub. |
| Internationalization & accessibility | English UI and translatable advice, keyboard/readout parity, contrast and mobile testing. |
| Browser & device validation | Native Safari and Firefox Web Audio decoder QA (Firefox PCM/CLI routes verified), physical CDJ/XDJ checks without modifying the source library. |

Contributors: use the [issue tracker](https://github.com/Neboamusic/neboa-dj-studio/issues), [contribution guide](../CONTRIBUTING.md), and [coaching rules](COACHING-PROFILES.md). Pick a small independently testable task rather than bundling many changes. No background service, telemetry, mandatory account or paid API.

A release is still beta until the claimed behavior is demonstrated. Proposed research is not shipped functionality.
