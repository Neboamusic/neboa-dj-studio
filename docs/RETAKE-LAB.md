# Retake Lab — close the practice loop

[Open Session Coach](https://neboamusic.github.io/neboa-dj-studio/session-coach.html)

Record. Analyze. Practice. Record again. Compare your two takes, with a listening decision rather than an artistic score.

![Actual Retake Lab with two generated 60-second WAVs](screenshots/v080/retake-desktop.jpg)

## End-to-end workflow

1. Record your first practice session. Open it locally, choose techno or tech house, slot and goal, and analyze it. For long or unsupported recordings, use the same local FFmpeg CLI and import the JSON.
2. Select a minute in Minute Coach. Read the measured candidates, coverage limitations and manual exercises. Listen to the original passage, prepare A/B, mark the minute reviewed and write a practice note. If appropriate, add recording-relative track entries in the private Track Map.
3. Save the analysis JSON (including review progress and your notes), the optional private map separately, and the minute text report. These are local files; the application does not upload or persist the original music.
4. Rehearse a specific change and record a second take. Analyze with the same decoder, DSP revision, BPM range, declared genre and slot. The goal can change to focus the listening exercise.
5. Under **Compara sesiones**, import the first take's analysis JSON. In **Retake Lab**, select the minute from each take that you have manually checked corresponds to the same passage. Use the minute card's shortcut to preselect the current minute. There is no automatic audio alignment or track recognition.
6. Compare the results, prepare the current A/B range, and listen to both actual recordings at similar perceived volume. The browser only plays the currently loaded recording; use the original file separately for the earlier take. Decide whether the change achieved your intention. Export the comparison TXT and preserve both JSON files. No automatic artistic grade.

## What is compared

The comparator calculates differences only when the DSP revision, decoder mode, source type, BPM search range, declared genre and slot match and both selected minutes consist of three contiguous complete 20-second windows. It abstains for incompatible or partial minutes. Numeric rows include the observed before/after values where possible. Missing tempo, pulse or low-band data suppress the respective difference, never substitute zero.

- Combined RMS: equal-duration power mean, 10 log10(mean(10^(dBFS/10))), not the arithmetic mean of decibels.
- Low-band proportion, estimated BPM, pulse regularity and near-full-scale percentage: arithmetic mean of the three original windows, only when all three have the value. Differences in percentages are percentage points.
- Sample peak: maximum of the original resampled window peaks. Neither RMS nor sample peak is original-resolution LUFS/true peak.

The measurements describe the master mix. A lower RMS, higher pulse regularity or fewer warnings is not inherently better. The coach proposes a goal-specific listening check, not an artistic score. A different decoder, unknown revision or different declared context is not silently compared.

## Acceptance and privacy

The reproducible Chrome smoke test creates two 60-second synthetic WAVs with a known 0.5 amplitude ratio and analyzes both using the same installed FFmpeg CLI. It imports the second recording and its JSON, imports the first report, reads the −6.02 dB RMS change and checks both original SHA-256 hashes. The constant tone intentionally has no estimated BPM. This validates the end-to-end software workflow, not musical accuracy. The TXT export contains method, selected ranges, numbers and fixed advice only; no track names, paths, audio or private diary notes. Standard JSON still includes user-entered notes.

![Retake Lab mobile](screenshots/v080/retake-mobile.jpg)

No dependencies were added. Automatic transition/downbeat/track recognition, optional local model execution, native Safari/Firefox decoding and independent real-set evaluation remain research or QA tasks; see [community roadmap](ROADMAP-CONTRIBUTORS.md).
