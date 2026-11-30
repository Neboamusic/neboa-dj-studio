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

## Practice Lab v0.5.0-beta.3

The `beta3/` directory contains the desktop, mobile overview and mobile timeline captured on the release candidate with the same browser smoke test and generated audio. It preserves the previous beta.2 snapshots rather than replacing them. Viewports: 1440 × 1100 and 390 × 844.
eb6a852d51c0aabe2281879c69ce07e754cfa9b106dd1577489855e525f01040  beta3/session-coach-desktop.jpg
968d6c7e29cc1441644e2f9e24bb9063bcbd01cf0d2d8a7f23ad4cb525329c55  beta3/session-coach-mobile-timeline.jpg
c1f4e811b1808bb75ba106cdae748a661148e5a715b4fd6fd937a95ff9fe77c5  beta3/session-coach-mobile.jpg
