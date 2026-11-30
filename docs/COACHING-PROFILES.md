# Genre Coach — techno & tech house

**Purpose:** help DJs make and evaluate deliberate musical decisions, not rank artists.

[Open the live app](https://neboamusic.github.io/neboa-dj-studio/session-coach.html)

## What is implemented

The shared DSP engine measures the selected recording. The coaching layer (`genre-coach-v1` in `session-coach-core.js`) consumes its report and the **DJ's declared** genre, set context and training goal. Neither genre nor artistic quality is inferred from the audio.

| Profile | Techno | Tech house |
|---|---|---|
| Starting search range (editable) | 130–160 BPM | 118–138 BPM |
| Starting manual phrase exercise | 32 bars | 16 bars |
| Energy | Tension, microvariation, layering, controlled pressure | Groove continuity, contrast, arrangement and hooks |
| Low band | Kick/rumble balance and gradual or phrase-aligned bass handover | Bassline motion, clarity of kick and vocal/percussive space |
| Pulse | Drive and intentional polyrhythm | Pocket and intentional swing |
| Slot | Patient warm-up, pressure/contrast at peak, deliberate closing | Spacious warm-up, hook/groove contrast at peak, deliberate closing |

These are coaching starting points, not necessary genre characteristics or mandatory aesthetics. The neutral profile is available for other music and older imported reports.

## How recommendations are constructed

1. Validate enum-valued context: genre (`techno`, `tech-house`, `neutral`), slot (`practice`, `warmup`, `peak`, `closing`), goal (`flow`, `bass`, `rhythm`, `phrasing`, `levels`).
2. Keep the 20-second DSP measurements and thresholds unchanged. Changing style **after** analyzing does not rerun or reinterpret the numeric DSP results.
3. Prioritize unreviewed candidates by the requested goal, with potential near-scale level issues first. Select at most three distinct measured categories and keep their original finding index, timestamps and evidence. This is a review ordering, not a severity or quality score.
4. Give each candidate a concrete exercise, a context-sensitive suggestion and a listening/measurement check. A candidate is not a detected transition.
5. Always add a clearly labeled manual practice task, even if there are no measured candidates. No invented measurements or artificial grade. Reviewing a candidate removes it from the highlighted plan; undoing restores it.
6. Phrase Lab calculates duration = bars × 4 × 60 / BPM, beginning at the user-provided first beat. The user must verify constant tempo, grid and downbeat. It cannot detect phrase boundaries and playback loops are approximate.

**Evidence provenance:** locally analyzed recordings are marked as such; an imported report's structure is validated but its claims and association with an audio file are not independently authenticated. A synthetic demo is explicitly identified. JSON preserves declared context and mentor revision. The local text brief includes numeric windows, declared context and fixed suggestions; it excludes arbitrary imported free text, original filenames, audio and diary notes. It can be given voluntarily to a user-selected model; **the application does not run or contact an AI model**.

## Contributing

Start with `buildCoachPlan`, `findingAdvice`, `coachContext` and `phraseRange` in the shared core. Keep the DSP and coaching layer separate. Add a synthetic fixture and a regression test for new behavior. Do not equate BPM with genre, use a universally desirable loudness/energy curve, infer a specific mixer adjustment from the mixed master, or attribute one deck's behavior without its signal.

Prefer coaching rules that answer:
- What changed, and how is it measured?
- What else could explain it?
- What should the DJ listen for and try?
- How could the DJ test that alternative with a second recording?

See [the reproducible benchmark](BENCHMARKS.md), [contribution guide](../CONTRIBUTING.md) and [public backlog](ROADMAP-CONTRIBUTORS.md). The current UI and fixed coaching text are Spanish; English docs and internationalization contributions are welcome.

## En español

Selecciona techno o tech house, el momento del set y el objetivo. La herramienta adapta el ejercicio, no altera las métricas ni decide si el estilo es correcto. Revisa el pasaje, comprueba el motivo de oído, ensaya una variante y vuelve a grabar. El objetivo es aprender de tus propias decisiones.
