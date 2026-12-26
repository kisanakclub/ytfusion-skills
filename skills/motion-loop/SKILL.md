---
name: motion-loop
description: Animate still images locally into MP4 cinemagraphs or 2.5D motion loops, tune natural blinks and breathing, and verify FFmpeg stream-copy repeats. Use for requests like “animasikan gambar”, “loop mulus”, or a repeating visual for YtFusion Regular or Live.
---

# Motion Loop

Use a local C++17 compiler (clang++ or g++), FFmpeg with libx264, ffprobe and Python 3.9+. Work in a separate output folder. Leave source art, product files, dashboards and active jobs untouched unless separately requested. No account, network, paid generation or upload is needed.

## Direct the shot

Inspect each source first. Decide what should remain rigid, what causes the movement, where it attaches, and what is hidden when it moves. Preserve identity and the original expression. Pick a dominant action with subtle secondary motion. Avoid a global ripple. Trees need fixed trunks and branching pivots. Use local waves only on water or loose fabric.

Use the person's requested options. Otherwise default to a **20 s seamless master, 1× motion, 30 fps, subtle subject motion, blink and breathing auto** where supported. Use original framing for general art. For a matching widescreen Regular/Live playlist use 1920×1080 if appropriate. Disclose upscaling or cropping. Output is silent.

| User choice | Renderer option |
| --- | --- |
| Cycle / take duration | `--duration 20` in seconds, with a whole frame count |
| Motion speed | `--speed 0.7`, `1`, `1.3` for slow, normal, brisk. A tempo target. Seamless tracks use whole turns, so timings are approximate. |
| Return to start | `--loop seamless` or `--loop once`. Use once for a take with no loop constraint. |
| Living subject | `--subject still`, `subtle`, `expressive`. Still suppresses voluntary motion while a ride or boat can keep moving. |
| Blink / breath | Set `--blink` and `--breath` independently to `auto`, `on` or `off`. Explicit switches override the subject preset. `--blink-interval 4.6` and `--breath-period 4.8` set approximate timings in seconds. |
| Long output | Repeat a verified seamless master only when a longer file is requested. Choose an exact multiple for a repeatable long file. |

## Render from this skill directory

Run `python3 scripts/render.py --help` for the full interface.

- Use `python3 scripts/render.py INPUT.png NEW.mp4 --duration 20 --speed 1 --loop seamless`. Auto matches locally registered artwork by content. Unregistered art gets camera and particles only. Check the reported scene.
- For new art read [Motion and anatomy](references/direction.md). For face, animal or breathing cues map the actual image and use `--rig shot.json`. For an atmosphere-only pass use `--scene ambient --effect dust`. For distinctive actions adapt a **working copy** of the appropriate scene. Do not promise automatic subject detection.
- Default to a few sample frames and inspect transitions before scaling up. Give requested cues priority over incidental background motion. Flag missing source geometry or an unsupported movement instead of quietly substituting unrelated motion.

## Verify before delivery

For seamless masters run `python3 scripts/repeat.py NEW.mp4`. This tests three consecutive copies. Review full-size frames around the loop, marked motion and all blinks. The numerical check alone cannot detect a branch bending like cloth. Check that the second half has its own motion. For long output and YtFusion use [Stream copy](references/stream-copy.md). Report what was actually rendered, loop and copy checks, and any limits. Return links to the separate deliverables.
