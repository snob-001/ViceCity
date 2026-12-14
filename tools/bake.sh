#!/bin/sh
# Run after changing the geometry or the camera rig. Requires Mesa/EGL and ffmpeg.
set -eu
cd "$(dirname "$0")"
mkdir -p work ../public/views ../public/flights ../public/depth
cd work
node ../export.mjs
python3 ../bake.py 1584 angles
python3 ../bake.py 3200 static
python3 ../bake.py 1152 flights
