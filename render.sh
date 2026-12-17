#!/bin/bash
set -eo pipefail
cd "$(dirname "$0")"
FFMPEG=$(python3 -c 'import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())')
./Flight 3840 0 1980 | "$FFMPEG" -loglevel warning -f rawvideo -pix_fmt bgra -s 3840x2160 -r 60 -i pipe:0 -i sound.wav -vf 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=nv12' -c:v hevc_videotoolbox -b:v 68M -tag:v hvc1 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -movflags +faststart -y "${1:-Flight15-II.mp4}"
