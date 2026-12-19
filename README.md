# NEBØA HYBRID 909

**Open-source Linux live-performance workstation for techno and tech house.**
An experimental hybrid of a beat-synchronised remix effects rack, a drum
machine, a monophonic acid synth and a clip launcher. Not an exact emulation
of proprietary RMX-1000, TR-909 or TB-303 products.

![Live performance interface](docs/screenshots/v32-physical-performance.png)

## Features

- Native C++ LV2 DSP with the MIT Flues DrumKitEngine: 11 synthesised voices,
  six editable techno/tech-house grooves, 16-step sequencing, swing, accent
  and kick-free default overlays.
- Beat/bar-quantised pattern changes, one-bar fills, live one-shots, soft
  takeover and native ALSA/joystick Traktor Kontrol X1 MK1 control.
- Echo, noise, crush, roll, sweep, spiral-style delay, reverse roll,
  brake/backspin approximations, gate, EQ, reverb and output limiting.
- Three original synthetic vocal shots, a metallic percussion loop and an
  acid-inspired synth. Load your own short clips with the included importer.
- Receive-only PRO DJ LINK tempo and estimated phase from a selected deck;
  local tempo/TAP fallback. LINK loss stops layers; no automatic restart.
- Stereo output and WAV capture through Carla and PipeWire/JACK. Physical
  routing is explicitly armed; QA mode refuses all hardware routes.

## Hardware and routing

Validated development platform: Ubuntu Studio Linux, Intel i5 laptop,
Native Instruments Audio 8 DJ and Traktor Kontrol X1 MK1, with XDJ-AZ.
Two USB cables connect the controller and interface to the computer.
Audio 8 OUT B (3/4) connects to XDJ-AZ CH4 LINE by stereo RCA.
Ethernet from Linux to XDJ-AZ LINK carries beat data, not audio.

```text
X1 MK1 --USB--> Linux / HYBRID --USB--> Audio 8 OUT B --RCA--> XDJ-AZ CH4 LINE
                   ^------------------------------------- Ethernet LINK
```

**Never return the mixer MASTER/BOOTH output to a LINE channel on the same
mixer.** The above setup adds performance layers; it does not process the
entire main mix. For external-input processing, use an independent source
and independent destination, without feedback. Start with faders and master
down; use STOP/MUTE or SHIFT+PLAY to disconnect the routes.

## Build and run

Linux source build (Ubuntu Studio development environment; other distributions
have not been certified). Install the distribution packages for a C++17 compiler,
LV2 headers, Python 3, PyQt6, NumPy, Carla, PipeWire JACK tools, ALSA utilities,
ffmpeg and jack_capture. The Carla rack requires 3BandEQ, ZamDelay, ZamVerb,
BChoppr and ZaMaximX2 LV2 plugins. The exact plugin URIs are listed in rack.py.
These dependencies are not vendored. No sudo is used by HYBRID itself.

```bash
./build.sh
python3 src/test_native.py
python3 src/test_ux_clock.py
python3 src/test_extras.py
NEBOA_QA=1 pw-jack python3 src/test_integrated.py
NEBOA_LINK_IFACE=eno2 ./launch.sh
```

Set NEBOA_LINK_IFACE to your actual wired interface; inspect `ip -br link`.
Check `pw-jack jack_lsp` for the expected Audio 8 ports before arming.
The default rack targets Audio 8 Channel B; port naming is hardware-specific.
The build creates a local checksum manifest; it is an integrity check, not a
publisher signature. Local clip imports preserve original copies.

Read [the Spanish controller layout](LAYOUT.md) and [technical validation](docs/VALIDATION.md).
For preparation, optional Giada, Bespoke Synth and Geonkick can create/export
audio; they do not need to be running during a set. Import WAV or other supported
short audio using `python3 clip_studio.py` while the rack is stopped.

## Development gallery

Real application screenshots, not renders:
- [V3 prototype](docs/screenshots/v3-interface.png)
- [V3.1 ready screen](docs/screenshots/v31-ready-interface.png)
- [V3.1 QA interface](docs/screenshots/v31-qa-interface.png)
- [V3.1 groove performance QA](docs/screenshots/v31-live-interface.png)
- [V3.2 voices and acid QA](docs/screenshots/v32-qa-performance.png)
- [V3.2 on the hardware-connected workstation](docs/screenshots/v32-physical-performance.png)

## Status and licensing

Experimental public source preview, v3.2.0-alpha.1. The original deployment
passed native and integrated digital audio tests, physical Audio 8 output
was heard with the earlier V2 version, and V3.2 was launched with the actual
X1 and Audio 8 connected. V3.2 still requires physical performance, audible
phase alignment and extended endurance tests. No club-readiness guarantee.
The portable source package was rebuilt and tested in a separate Linux staging directory on the development laptop; clean installation on a different Linux system remains untested. Contributions are
welcome. Apache-2.0 project code; third-party attribution in NOTICE.
