# Session Coach screenshots

These images were captured from the published NEBØA DJ Studio application on 29 November 2026 using the existing Chromium smoke test. They show v0.5.0-beta.2 with original generated synthetic demo audio only.

| Image | State | Viewport |
|---|---|---|
| session-coach-desktop.jpg | Analyzed demo, timeline and inspector | 1440 × 1100 |
| session-coach-mobile.jpg | Analyzed demo, compact input and summary | 390 × 844 |
| session-coach-mobile-timeline.jpg | Analyzed demo, scrolled to timeline | 390 × 844 |

Source application: https://neboamusic.github.io/neboa-dj-studio/session-coach.html

Capture procedure: run the existing `tests/session-coach-browser-smoke.cjs` with `NEBOA_TEST_PUBLIC=1`, `NEBOA_SCREENSHOT_DIR` and `TMPDIR` set to authorized local output directories. Chrome and FFmpeg are required. No image-generation tools, third-party screenshots, personal audio or external mockups were used. Images are unretouched JPEG browser captures. The source interface is MIT-licensed; see the repository license.

18890c7ab8598c0992187a6308617c92eb93ed4f84469584427eccd8d89030eb  session-coach-desktop.jpg
071f7842b1c9e707c8a38ed583fafc10e1cd2409c6903c50e37dfee338183f94  session-coach-mobile-timeline.jpg
ce773867af7415ae2409fae295b9e96484d56d0e4a8803a3031b05069384de34  session-coach-mobile.jpg
