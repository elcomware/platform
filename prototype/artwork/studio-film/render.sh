#!/usr/bin/env bash
# EW atelier, an original Elcomware hero animation. No external assets needed.
# Requires g++ with OpenMP, ffmpeg with libx264 and libwebp, and Bash.
# Run bash render.sh in the same directory as assembly.cpp.
set -euo pipefail
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
g++ -std=c++17 -O3 -ffast-math -march=native -fopenmp assembly.cpp -o "$work"/assembly
# The camera, highlights and trajectories follow a periodic curve. Omit the
# repeated endpoint to keep motion continuous when the browser loops the clip.
width=2880
height=1620
frames=216
rate=24
ff=(ffmpeg -hide_banner -loglevel error -y -threads 1 -f rawvideo -pixel_format rgb24 -video_size "${width}x${height}" -framerate "$rate" -i - -filter_threads 1 -vf 'scale=1440:810:flags=lanczos:out_color_matrix=bt709,format=yuv420p')
"$work"/assembly "$width" "$height" "$frames" 0 1 pipe | "${ff[@]}" -c:v libwebp -quality 92 -frames:v 1 -threads 1 poster.webp
"$work"/assembly "$width" "$height" "$frames" 0 "$frames" pipe | "${ff[@]}" -c:v libx264 -threads 2 -an -preset fast -crf 19 -maxrate 2200k -bufsize 2650k -colorspace bt709 -color_primaries bt709 -color_trc bt709 -g 48 -movflags +faststart elcomware.mp4
# A successful run has exactly nine seconds of frames and no audio stream.
test "$(ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 elcomware.mp4)" = "$frames"
ffmpeg -hide_banner -loglevel error -y -i elcomware.mp4 -c:v libvpx-vp9 -row-mt 1 -threads 4 -speed 3 -b:v 0 -crf 31 -an elcomware.webm
