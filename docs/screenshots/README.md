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

## Genre Coach v0.6.0-beta.1

`v060/` contains real, unretouched synthetic-demo screenshots captured in Chromium from the release candidate on 30 November 2026: techno / peak time (1440 × 1100), tech house / warm-up (1440 × 1100), mobile mentor and timeline (390 × 844). Both demos use generated kick-like sine bursts, not real genre recordings. The screenshots illustrate genre-declared advice, not genre classification or real DJ evaluation.
e9fc7a7317a8323117e53e4014f8501e453f914f8fc8753e587d8161d7260b39  v060/mentor-mobile.jpg
5805fb8caf5d5d54be9f29cec7fd1201da00b8a1425383f4a68a22518f3fdf4d  v060/mentor-tech-house.jpg
f9ca1e55070929901982cddc49b161d3bfb042974a660b8aedd0e2e2e8887205  v060/mentor-techno.jpg
d7404b555f03dbcff1665564fd07334a206587801620adc01d78e566af7836da  v060/timeline-mobile.jpg

## Track Map v0.6.1-beta.1

Real Chromium candidate screenshots of the generated demo and two explicitly fictional declared labels. Desktop inspector and timeline (1440 × 1100), mobile map (390 × 844). No real DJ recordings, track data or personal paths.
ab8d5ccb6fad2dce960a859101df08545c3595e2c3547c3226addf9034c421b4  v061/track-map-desktop.jpg
cf13a9b379ec14569dac73e433ecbcd67a2011d0ce5646913702d855e68c743f  v061/track-map-mobile.jpg
9f3cac5c6529144017c82a2d6d618bbb0e56baf04a5a08fdbed99b1f76783ad8  v061/track-map-timeline.jpg

## Minute Coach v0.7.0-beta.1

Real Chromium candidate captures (1440 × 1100 and 390 × 844) from the generated 128 BPM demo with fictional map labels. The desktop image switches the declared coaching profile to techno without re-running the DSP; the house image and mobile advice use the tech house profile. This illustrates that profiles do not classify audio or modify measurements. No real DJ recordings, track data or personal paths.
c8551387cd477253fca357dd70d6f54a0935eb6fa60c9bccee5eee9417051a22  v070/minute-coach-desktop.jpg
47d8aef0d14eaa5f88e3bcd642ca22745df42391855752c1b09918ea52c1e0b8  v070/minute-coach-house.jpg
d7ec82116d917fbfce3167461f767775827c6143b4abada0236eb6f817adba32  v070/minute-coach-mobile-advice.jpg
ff4ad8abd32d6b0ef5da405be2b676b0db321587217b9ca5059a3a0424ca549f  v070/minute-coach-mobile.jpg

## Retake Lab v0.8.0-beta.1

Actual Chromium desktop and mobile captures of two generated 60-second WAVs with a known gain difference. No real DJ recordings, track data or personal paths.
d18cff55d87f0e0931aecda2052ec141d0de801a96eafb14066deb6781fe3602  v080/retake-desktop.jpg
e87ee2cf01ef5a1488d61961d4a2fdf007f6704574e667f0810d9c1a3b68d0f2  v080/retake-mobile.jpg

## Structure Lab v0.9.0-beta.1

Actual Chromium desktop and mobile captures of the generated demo and fictional playlist. No private recording, filenames, reports or model output.
c3b81af55d42ef82600a181e250ad56e99d5ea5e4e817a2be7fff89ced0ea187  v090/structure-desktop.jpg
a73dda501f3567c23f55406a38167bcd3aef1899dd426f7fce1778bb9ca19073  v090/structure-history.jpg
16b233baa8b0680b433e288ebdee6ac77b4f81f793d730cbd8c9916136b93adc  v090/structure-mobile.jpg
