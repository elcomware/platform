# Elcomware hero film

Run `bash render.sh` in a directory containing `assembly.cpp` and `render.sh`. Use GCC with C++17 and OpenMP, FFmpeg with the libx264, libvpx and libwebp encoders, and FFprobe. The script creates `elcomware.mp4`, `elcomware.webm` and `poster.webp` in that directory.

The three outline paths in `assembly.cpp` follow the studio’s mark.svg. They determine the contours of the solid, machined parts. The graphite plate, swatches, rule, mechanical pencil and work surface are procedural. The renderer constructs the scene from those shapes with light reflections, shadows and depth of field. No model files, source photos, external fonts or Internet connection are required.

The lens completes one move in nine seconds. The film contains 216 frames at 24 frames per second and omits the repeated endpoint. The poster uses the first camera position. No text or audio is baked into the footage. Keep the subject around 73 percent across the frame, with a dark scrim behind the overlay text. Respect reduced-motion preferences and expose pause and play controls.

The render script streams supersampled frames directly to the encoder. It uses four rendering threads and two encoding threads. To check a single frame locally, compile the same C++ source and run `./assembly 1440 810 216 54 1`. This writes `frame0054.ppm` in the current directory. The arguments are width, height, total cycle frames, first frame and number to render.
