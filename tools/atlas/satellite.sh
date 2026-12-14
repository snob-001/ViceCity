#!/usr/bin/env bash
# Run from the project root with GDAL and Python 3 installed.
# Source scene and attribution are documented in ASSETS.md.
set -euo pipefail
source_file=${1:?"Usage: bash tools/atlas/satellite.sh /path/to/TCI.tif"}
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
read -r west south east north < <(python3 -c 'print(36.8231185-20000/111290,-1.2886893-20000/110574,36.8231185+34000/111290,-1.2886893+16000/110574)')
gdalwarp -t_srs EPSG:4326 -te "$west" "$south" "$east" "$north" -ts 5400 3600 -r bilinear "$source_file" "$temp/earth.tif"
gdal_translate -of WEBP -co QUALITY=90 -b 1 -b 2 -b 3 "$temp/earth.tif" "$temp/earth.webp"
cp "$temp/earth.webp" public/atlas/earth.webp

read -r west south east north < <(python3 -c 'print(36.8231185-55000/111290,-1.2886893-57000/110574,36.8231185+50000/111290,-1.2886893+41000/110574)')
gdalwarp -t_srs EPSG:4326 -te "$west" "$south" "$east" "$north" -ts 3000 2800 -r bilinear "$source_file" "$temp/context.tif"
gdal_translate -of WEBP -co QUALITY=79 -b 1 -b 2 -b 3 "$temp/context.tif" "$temp/context.webp"
cp "$temp/context.webp" public/atlas/context.webp
