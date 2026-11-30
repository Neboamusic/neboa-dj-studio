# Reproducible benchmarks

Run `node benchmarks/genre-coach.cjs`. No dependencies, downloads, copyrighted music, private playlists or audio files are required. The script generates Float32 sine pulses and stationary sine tones in memory and prints JSON to stdout.

## Acceptance

- Six simple pulse cases, three in each genre's editable BPM search range; tolerance ±1.5 BPM.
- Ten stationary-tone frequencies; no tempo estimate in consecutive windows.
- One gain-change fixture: both profiles must retain the exact measured interval and produce distinct coaching advice.
- The regular regression suite also covers tempo/energy/bass changes, clipping indicators, mono/stereo, short tails, chunk independence, CSV escaping and real FFmpeg decoding. Browser smoke exercises both profile selections, phrase range arithmetic, review status, exports, privacy and layout.
- Results demonstrate reproducibility on specified synthetic fixtures, **not precision on real club mixes**. A tone burst is not techno or tech house music.

## Structure Lab fixtures

Two generated sequences, each with three independently specified gain steps at 20, 40 and 60 seconds, test the fine signal-change candidates with ±2 s tolerance. Precision and recall here refer only to these constructed gain steps, not real track transitions. The optional private smoke test verifies playback and report export without publishing the recording. It is not independent annotation.

## Proposed independently annotated real-set evaluation (not yet run)

Use your own recordings or contributions with explicit rights and consent from all relevant rights holders. Do not upload commercial DJ recordings, track names, personal reports or library files to public GitHub issues. Keep source audio locally; publicly share synthetic reproducers or aggregated, reviewed metrics only.

For a voluntary local study, record provenance and license, genre declared by the participant, slot, tempo verified by a DJ, and timestamps of manually annotated changes/phrases with uncertainty. Have independent reviewers annotate at least two passes. Compare tempo absolute error and coverage, candidate review usefulness, transition event precision/recall at declared tolerance, and inter-rater agreement. Separate intentional breakdowns, polyrhythm, silence and actual mistakes. Compare by genre and context; report misses and abstentions. A model must not be marketed as validated until evaluated on independent licensed real sets.

Manual listening decisions remain the ground truth for musical intent.
