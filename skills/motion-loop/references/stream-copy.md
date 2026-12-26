# Stream copy for Regular and Live

A master is a finite silent MP4. Looping is enabled by the player, worker or repeat command. A player stopping at the end does not mean the animation missed its return pose.

```sh
python3 scripts/repeat.py master.mp4
python3 scripts/repeat.py master.mp4 --target 00:02:00 --output two-minutes.mp4
```

- No output arguments runs a disposable three-cycle stream copy. The script checks this kit's silent H.264 profile, packet timing and hashes against the original, a keyframe at the start and at most two seconds between keyframes, and a luma diagnostic at the seam. A visible cut may still exist locally. Inspect a few frames on both sides. If `review_jump` is true or `distinct_halves` is false, investigate the motion before reporting a clean loop. Never assume an arbitrary input or a `once` take is a loop.
- A 20 s master fits six times in two minutes. Start playback at 00:18 to check the first seam, then check 00:40, 01:00, 01:20 and 01:40. Longer files are optional. Estimate required free disk from the master size and repeat count. Allow for temporary storage. For a deliberately incomplete last cycle add `--allow-partial` and explain that this output may jump when repeated. The helper requires a whole frame count. Do not mix or discard audio silently.
- The renderer uses CFR H.264, yuv420p, square output pixels, closed GOPs, no B-frames and one keyframe every two seconds or sooner at a cycle boundary. The default size rounds odd dimensions up to even. Explicit `--size 1920x1080` uses center-cover scaling and may crop. Videos share resolution, fps, codec and audio layout when used together. Test playlist transitions separately. A seamless solo loop does not guarantee a seamless change to different artwork.
- In YtFusion use the silent visual with separate audio in Audio + Visual. Regular random loop and Live can loop the short source via `-stream_loop -1`. Where supported, Force Video Re-encoding off selects `-c:v copy`. Copy preserves the original frame rate, size, motion speed and encoded payload. A speed or layout change requires a new master. Check actual worker settings if the version changes. The direct Live command that maps `0:a:0` requires a compatible audio stream in the file. This helper creates video-only files. A real broadcast or job is outside a local preview.
