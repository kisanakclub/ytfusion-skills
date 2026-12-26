"""Check a Motion Loop visual master by stream-copying, or save a requested longer MP4."""

import argparse
import hashlib
import json
import os
import statistics
import subprocess as sp
import tempfile
from fractions import Fraction
from pathlib import Path


def require(ok, msg):
    if not ok:
        raise SystemExit(msg)


def seconds(s):
    try:
        parts = [Fraction(x) for x in s.split(":")]
        if not (1 <= len(parts) <= 3 and parts[0] >= 0 and all(0 <= n < 60 for n in parts[1:])):
            raise ValueError()
        return sum(x * 60**n for n, x in enumerate(reversed(parts)))
    except (ValueError, ZeroDivisionError):
        raise argparse.ArgumentTypeError("Use positive seconds or HH:MM:SS")


def video(file):
    data = json.loads(
        sp.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_streams",
                "-of",
                "json",
                "-protocol_whitelist",
                "file",
                "-f",
                "mov",
                "-i",
                str(file),
            ]
        )
    )["streams"]
    require(
        len(data) == 1 and data[0]["codec_type"] == "video",
        "Expected a visual-only master. Preserve audio separately.",
    )
    stream = data[0]
    require(
        stream["codec_name"] == "h264"
        and stream["pix_fmt"] == "yuv420p"
        and stream["has_b_frames"] == 0,
        "Expected the motion-loop H.264 yuv420p zero B-frame profile",
    )
    return stream


def packets(file, fps, frames, pattern=None):
    s = video(file)
    unit = Fraction(s["time_base"])
    require(
        int(s["nb_frames"]) == frames and int(s["duration_ts"]) * unit == Fraction(frames, fps),
        "Unexpected stream length",
    )
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_packets",
        "-show_entries",
        "packet=pts,dts,duration,flags,data_hash",
        "-show_data_hash",
        "sha256",
        "-of",
        "compact=p=0",
        "-f",
        "mov",
        "-i",
        str(file),
    ]
    hashes = []
    last_key = -10 * fps
    count = 0
    with sp.Popen(cmd, stdout=sp.PIPE, text=True) as process:
        for idx, line in enumerate(process.stdout):
            row = dict(field.split("=", 1) for field in line.strip().split("|") if "=" in field)
            require(
                row["pts"] == row["dts"]
                and int(row["pts"]) * unit.numerator * fps == idx * unit.denominator
                and int(row["duration"]) * unit.numerator * fps == unit.denominator,
                f"Timing discontinuity at frame {idx}",
            )
            if "K" in row["flags"]:
                last_key = idx
            require(idx - last_key < 2 * fps, f"Missing keyframe at {idx}")
            digest = row["data_hash"]
            if pattern is None:
                hashes.append(digest)
            else:
                require(pattern[idx % len(pattern)] == digest, f"Packet changed at {idx}")
            count += 1
        require(process.wait() == 0 and count == frames, "Incomplete copy")
    return hashes


def seam(file, frames):
    # Analyze decoded luma, including the wrap and a comparison between halves.
    # This is only a movement diagnostic. Human review still covers local visual artifacts.
    cmd = [
        "ffmpeg",
        "-v",
        "error",
        "-xerror",
        "-nostdin",
        "-f",
        "mov",
        "-i",
        str(file),
        "-an",
        "-vf",
        "scale=128:72:flags=area,format=gray",
        "-pix_fmt",
        "gray",
        "-f",
        "rawvideo",
        "pipe:1",
    ]

    def difference(a, b):
        return sum(abs(x - y) for x, y in zip(a, b)) / len(a)

    require(frames > 1, "Use at least two frames to check motion")
    first = previous = None
    steps = []
    halves = [hashlib.sha256(), hashlib.sha256()]
    with sp.Popen(cmd, stdout=sp.PIPE) as proc:
        for i in range(frames):
            current = proc.stdout.read(128 * 72)
            require(len(current) == 128 * 72, "Short decode")
            if previous is not None:
                steps.append(difference(previous, current))
            else:
                first = current
            previous = current
            halves[int(i >= frames // 2)].update(current)
        require(not proc.stdout.read() and proc.wait() == 0, "Frame count mismatch")
    shift = difference(first, previous)
    local = statistics.median(steps[-4:] + steps[:4])
    return {
        "wrap": round(shift, 3),
        "near_wrap": round(local, 3),
        "distinct_halves": halves[0].digest() != halves[1].digest() if frames % 2 == 0 else None,
        "review_jump": shift > max(1, 2.2 * local),
    }


def run():
    from deliver import deliver

    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("master", type=Path)
    p.add_argument("--target", type=seconds, help="Final duration in seconds or HH:MM:SS")
    p.add_argument("--output", type=Path, help="New silent MP4, requires --target")
    p.add_argument(
        "--allow-partial", action="store_true", help="Permit an end that does not close the cycle"
    )
    args = p.parse_args()
    if (args.output is None) != (args.target is None):
        p.error(
            "Supply --target and --output together, or omit both for a temporary triple-copy test"
        )
    path = args.master.absolute()
    s = video(path)
    fps = Fraction(s["r_frame_rate"])
    require(fps.denominator == 1, "Expected an integer frame rate")
    fps = int(fps)
    frames = int(s["nb_frames"])
    target = args.target if args.target is not None else Fraction(3 * frames, fps)
    require(
        target * fps >= frames and (target * fps).denominator == 1,
        "Choose at least one cycle and an exact whole frame count",
    )
    total = int(target * fps)
    require(
        not total % frames or args.allow_partial,
        "Target cuts a cycle. Choose a multiple of the master duration or pass --allow-partial.",
    )
    dst = args.output.absolute() if args.output else None
    if dst:
        require(
            dst.suffix.lower() == ".mp4" and not os.path.lexists(dst), "Choose a new MP4 output"
        )
        dst.parent.mkdir(parents=True, exist_ok=True)
    pattern = packets(path, fps, frames)
    metrics = seam(path, frames)
    with tempfile.TemporaryDirectory(prefix=".repeat-", dir=dst.parent if dst else None) as tmp:
        stage = Path(tmp) / "repeat.mp4"
        cmd = [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-xerror",
            "-n",
            "-stream_loop",
            "-1",
            "-f",
            "mov",
            "-i",
            str(path),
            "-map",
            "0:v:0",
            "-an",
            "-c:v",
            "copy",
            "-frames:v",
            str(total),
            "-video_track_timescale",
            str(fps * 1000),
            "-movflags",
            "+faststart",
            str(stage),
        ]
        sp.run(cmd, check=True)
        packets(stage, fps, total, pattern)
        if dst:
            deliver(stage, dst)
    print(
        json.dumps(
            dict(
                file=path.name,
                size=[s["width"], s["height"]],
                fps=fps,
                frames=frames,
                seconds=frames / fps,
                copied=total,
                copy_seconds=total / fps,
                full_cycles=not total % frames,
                output=str(dst) if dst else None,
                **metrics,
            )
        )
    )


if __name__ == "__main__":
    import sys

    sys.dont_write_bytecode = True
    run()
