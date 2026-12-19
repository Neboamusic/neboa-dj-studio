#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
python3 src/metadata.py
mkdir -p lv2/neboa-hybrid.lv2
"${CXX:-g++}" -std=c++17 -O3 -fPIC -shared -Ivendor/flues/drumkit src/hybrid.cpp -o lv2/neboa-hybrid.lv2/hybrid.so
python3 tools/make_manifest.py
python3 -B verify_release.py
