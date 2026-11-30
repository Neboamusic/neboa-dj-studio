# NEBØA DJ Studio 0.5.0-beta.4 — Browser reliability

Practice Lab beta.3, with safer handling of stalled browser audio decoders.

- Decode using OfflineAudioContext when available; the analysis does not require opening an audio output device.
- Bound waiting for local file reads, decoding and worker responses. Cancel returns control of the interface promptly; the browser can still manage a native decode internally.
- If decoding stalls, the interface explains the local FFmpeg CLI + JSON import workflow. Select the same recording to retain playback.
- Real Chrome test: actual WAV decoding, synthetic demo, custom A/B practice, reviewed-state tracking, CSV, responsive layout, simulated stalled-decoder cancellation and accelerated timeout.
- Real Firefox 152 headless test: responsive UI, demo playback, custom A/B, chart modes, review status, CSV, and playback of a generated WAV paired with its local FFmpeg report. Native Firefox decoding was blocked or slow on the test Mac; this prerelease does not claim it is fixed.

[Open Session Coach](https://neboamusic.github.io/neboa-dj-studio/session-coach.html) · [Practice Lab documentation](https://github.com/Neboamusic/neboa-dj-studio/blob/main/docs/SESSION-COACH.md)

No new runtime dependencies, uploads, changes to original music or artistic scoring. Existing DSP thresholds preserved. MIT license. Safari, real DJ-set accuracy and physical hardware validation remain open.
