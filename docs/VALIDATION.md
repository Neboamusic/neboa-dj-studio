# Validation and limitations

Development date: 2026-12-19.

| Gate | Observed result |
|---|---|
| 11 native drum voices | Digital test passed |
| 122.2 / 140 / 145 BPM sample-clock sequencing | Digital test passed |
| Beat and bar commits; one-bar fill | Digital test passed |
| Soft pickup, fixed pad mapping, panic | Simulated controller events through actual host passed |
| Three voice shots, acid, one-bar clip | Native and integrated digital tests passed |
| Combined extra layers | True peak -3.6 dBTP during isolated QA |
| V3.2 actual controller input | Linux joystick file descriptor open |
| V3.2 actual Audio 8 output | JACK graph connected to B stereo ports; silent standby measured |
| Physical LEDs | ALSA readback; visual confirmation not asserted |
| V2 analog audio | User heard direct Audio 8 to mixer playback |
| PRO DJ LINK | V2 received 122.2 BPM from XDJ-AZ deck 1; V3.2 link disconnected at activation |
| V3.2 analog performance and phase | Pending |
| Long endurance | Pending |
| Portable public packaging | Rebuilt successfully in a separate staging directory on the development Linux laptop; native clock/extras and integrated digital extras tests passed; other Linux systems not yet certified |

Selected text receipts in qa/ are from digital development tests, not claims
of a physical live performance. Screenshots identify QA or hardware-connected
application state; no photographs of the physical equipment were recovered.
No private recordings, machine addresses, serial numbers or raw system logs
are included.
