# Minute Coach — review every minute of your set

[Open Minute Coach](https://neboamusic.github.io/neboa-dj-studio/session-coach.html#minuteSection)

**Listen, change one decision, record again.** The coach provides timestamped listening exercises for techno and tech house even where the signal detector reports no candidate.

![Actual minute-by-minute workspace, tech house profile](screenshots/v070/minute-coach-house.jpg)

## How to use it

1. Analyze a recording (browser up to 45 min / 220 MiB; use CLI for longer sets) or import a compatible JSON report. Select the genre, slot and training goal in the mentor.
2. Open **Minute Coach**, select a minute, filter by candidate/review status, or jump to its number. The timeline's **Consejos del minuto actual** opens the current minute without moving the playhead.
3. Inspect ranges of RMS, low-band proportion, estimated BPM, pulse regularity, sample peak and near-full-scale percentage; expand original windows. These are ranges of source measurements, not new 60-second DSP estimates.
4. Read the cards. An **Aviso del informe** uses existing finding intervals and numeric evidence; the interpretation distinguishes rises/falls and gives a concrete technique and listening check. A **Cobertura** card identifies missing or partial BPM evidence; it does not diagnose beatmatching. **Escucha manual** suggests practice, not a detected event. Version 0.9 adds [fine signal-change candidates](STRUCTURE-LAB.md) and conservative pulse proposals, with their own time resolution and caveats. Each minute always has two manual listening exercises: one from the chosen goal and one from another topic. The 12 exercise templates per genre rotate deterministically, so longer sets reuse templates.
5. Play the minute (the player approximately pauses at its end), prepare a whole-minute or exact source-candidate A/B range, or draft a timestamped note. Playback does not auto-start from navigation. Manual A/B loops and previews are HTML media based, not beat-quantized or sample-accurate.
6. Mark the minute reviewed independently of individual findings. Save the first report, record a new take and open [Retake Lab](RETAKE-LAB.md) to compare a manually matched minute. JSON retains zero-based `minuteReviewed` indices, including the final partial minute. Download the plain-text **Informe por minutos** for all minutes, including reviewed and unflagged ones. The text contains fixed coaching, numeric evidence and declared genre/context, not the track map, filenames, original paths or diary notes.

## Advice and evidence

| Area | Techno | Tech house |
|---|---|---|
| Energy | Tension, microvariation, controlled pressure, deliberate space | Groove continuity, contrast, arrangement and hooks |
| Bass | Kick and rumble, gradual or phrase-aligned EQ handover | Bassline motion, clarity of kick and recovery of low end |
| Tempo/pulse | Drive, layering and intentional polyrhythm | Pocket, swing and compatible percussion |
| Phrase | 16/32 bars, long transitions and clean percussion/FX exits | 8/16 bars, hook handover, breaks and FX tails |
| Level | Headroom and stable gain through layering | Clear bass/percussion and stable trim through arrangement changes |

Artistic exercises are conditional prompts; the audio does not identify a mixer knob, track, instrument, effect, downbeat, key or individual deck. A missing warning is not proof of good mixing.

**Method:** `minute-coach-v1` groups the report's original contiguous windows (20 s or final shorter tail) into recording-relative half-open ranges [0,60), [60,120), etc. If a valid imported window overlaps a minute boundary, it is shown in both minutes with its original timestamps. Existing findings are assigned by overlap; a candidate crossing a boundary appears in both minutes. In each minute, show one representative finding per category (unreviewed first), the count and review status, and numeric evidence from that original interval. Directional observations compare the first and last relevant original window; near-full-scale reports the maximum of source windows. Unsupported finding kinds and intervals longer than 40.02 s are ignored by this view because the native DSP emits single-window or adjacent-pair findings. Imported claims are structurally validated, not authenticated against audio. No DSP thresholds have changed.

A one-minute listening range is not a musical phrase. For actual phrases, use Phrase Lab after verifying the first beat and tempo. For track names, use the separate private Track Map.

## CLI (optional)

```sh
node session-coach-cli.js "/path/to/recorded-set.wav" --profile techno --slot peak --goal phrasing --minute-report > minute-report.txt
node session-coach-cli.js "/path/to/recorded-set.wav" --profile tech-house --slot warmup --goal bass --minute-report > minute-report-house.txt
```

Without `--minute-report` the existing JSON output is unchanged. The text option analyzes the file locally through FFmpeg and emits the same report as the browser. Use Node.js and already installed FFmpeg. Never redirect output to the source recording.

## Verification and privacy

No automatic storage or upload; the user controls local exports. The minute-specific plain-text report deliberately excludes free-text imported finding descriptions, track titles and private notes. Ordinary JSON and CSV still contain the notes the DJ adds. Test cases use generated signals or constructed reports only: short and partial minutes, cross-boundary findings, missing tempo, differing profiles, review status, private exports, and a 24-hour report with 1,440 minute groups. Browser verification covers pagination and direct navigation using a 65 min 5 s constructed report, not a real long audio decoding benchmark.

The app remains a rules-based practice coach, not a validated artistic assessor or generative AI model. Independent evaluation on authorized real DJ sets, native Safari/Firefox, automatic transitions and phrase recognition remain open.
