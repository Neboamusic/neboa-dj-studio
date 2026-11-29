# Session Coach — Performance Lab / UI system

## Art direction

A quiet, dark control room where recorded audio and the next listening decision are more important than decorative effects. Original NEBØA design system in vanilla HTML/CSS/JS. No template, third-party code, imagery or fonts imported.

| Token | Value | Role |
|---|---|---|
| Background | #0d0e13 | Neutral near-black workspace |
| Rail | #111219 | Stable navigation |
| Panel | #161821 | Work surfaces |
| Line | #2a2d3b | Subtle division |
| Text | #f4f3fa | Primary content |
| Muted | #a6a8bb | Context |
| Violet | #bbadff | Interaction, current selection and RMS |
| Cyan | #8ce5d2 | Low-band signal / local engine |
| Amber | #f1bf80 | Review intervals and marks, not verified errors |
| Radius | 12 px | Panels |

System typography; tabular monospace data and measured time. Primary CTA is selecting audio, then analyzing it. After results, input folds away automatically, transport is directly under the waveform, and the review inspector sits beside the timeline at >=1200 px. At mobile sizes, navigation becomes section jumps, the three primary metrics remain visible, and the remaining metrics expand via an explicit control.

## Reference appraisal (29 November 2026)

Discovery: [Awwwards Music & Sound](https://www.awwwards.com/websites/music/). Adjacent work reviewed at the level of public descriptions:

- [Holographik / Paul Kalkbrenner](https://www.holographik.co/): music identity and minimal editorial hierarchy. Adopt restrained typographic hierarchy; reject imported artwork, custom typefaces and animated artist-site choreography.
- [Spectral Field / Rob FWA](https://www.robfwa.com/): sound-led browser interaction, user-owned input. Adopt visual feedback derived from the user's audio; reject decorative WebGL and unrelated generative artwork.
- [Spotify Wrapped Party / Active Theory](https://www.cssdesignawards.com/sites/spotify-wrapped-party/49511/): approachable listening-data comparison. Adopt readable comparison and direct action; reject social/cloud requirements, brand palette and animation-heavy game mechanics.

These are design references, not endorsements, dependencies or copied components. The project reuses its own MIT source and creates all UI elements locally. Motion is limited to functional transitions; reduced-motion disables these and smooth scrolling.

## UX acceptance

Desktop and mobile: load / demo, inspect results, choose source again, zoom/seek, play and loop, filter review points, mark a practice note, compare and export. Canvas sizes respond to CSS width and capped device pixel ratio. Data tables and range controls provide non-canvas access. The audio never auto-plays. No scoring claims or invented tracks.

Browser QA command: `TMPDIR=/authorized/test/directory NEBOA_SCREENSHOT_DIR=/authorized/screenshots node tests/session-coach-browser-smoke.cjs`. Screenshots are optional and kept local; use only generated fixtures. Set `NEBOA_TEST_PUBLIC=1` for the deployed app.
