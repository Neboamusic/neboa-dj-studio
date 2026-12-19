#!/bin/bash
set -eu
cd "$(dirname "$0")"
exec 9>"${XDG_RUNTIME_DIR:-/run/user/$(id -u)}/neboa-hybrid-v3.lock"
flock -n 9 || exit 0
python3 -B verify_release.py
export LV2_PATH="$PWD/lv2:/usr/lib/lv2:/usr/local/lib/lv2"
exec pw-jack python3 station.py
