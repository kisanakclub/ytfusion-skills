"""Run the C++ compositor and FFmpeg locally. No network, no application imports."""

import argparse
import hashlib
import json
import math
import os
import shutil
import subprocess as sp
import tempfile
from pathlib import Path

KIT = Path(__file__).resolve().parents[1] / "assets" / "renderer"
SCENES = ("train", "cherry", "tide", "wish", "swing", "ambient")


def registered_scene(digest):
    """Only bind pre-authored geometry to matching art on the owner's machine."""
    root = Path(os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config")
    path = root / "motion-loop" / "scenes.json"
    if not path.exists():
        return "ambient"
    entries = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(entries, dict) or any(
        len(key) != 64 or any(ch not in "0123456789abcdef" for ch in key) or scene not in SCENES
        for key, scene in entries.items()
    ):
        raise ValueError("Expected a local scenes.json map of SHA-256 to scene names")
    return entries.get(digest, "ambient")


def sha(path):
    h = hashlib.sha256()
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(1048576), b""):
            h.update(chunk)
    return h.hexdigest()


def finite(value):
    number = float(value)
    if not math.isfinite(number):
        raise argparse.ArgumentTypeError("Expected a finite number")
    return number


def run():
    from deliver import deliver

    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("image", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--duration", type=finite, default=20, help="Seconds in one rendered take")
    p.add_argument("--speed", type=finite, default=1, help="Motion tempo, 1 = normal")
    p.add_argument("--loop", choices=["seamless", "once"], default="seamless")
    p.add_argument("--fps", type=int, default=30)
    p.add_argument("--size", default="source", help="source or WIDTHxHEIGHT, center cover")
    p.add_argument("--rig", type=Path, help="Optional image-specific eye, breath and nod JSON")
    p.add_argument(
        "--subject",
        choices=["still", "subtle", "expressive"],
        help="Registered subject performance",
    )
    p.add_argument("--blink", choices=["auto", "on", "off"], default="auto")
    p.add_argument(
        "--blink-interval", type=finite, default=4.6, help="Mean blink spacing in seconds"
    )
    p.add_argument("--breath", choices=["auto", "on", "off"], default="auto")
    p.add_argument("--breath-period", type=finite, default=4.8, help="Breathing cycle in seconds")
    p.add_argument("--scene", choices=("auto", *SCENES), default="auto")
    p.add_argument("--effect", choices=["dust", "snow", "embers", "petals", "none"])
    p.add_argument("--focus", nargs=2, type=finite, metavar=("X", "Y"))
    p.add_argument(
        "--intensity", type=finite, help="Ambient camera range and particle count (0..2)"
    )
    a = p.parse_args()
    source, target = a.image.absolute(), a.output.absolute()
    if not source.is_file() or target.suffix.lower() != ".mp4" or os.path.lexists(target):
        p.error("Give an existing local image and a new MP4 path")
    if not 1 <= a.fps <= 120 or a.duration <= 0 or a.speed <= 0:
        p.error("Use positive seconds and speed, with 1..120 integer frames/s")
    frames = round(a.fps * a.duration)
    if not 2 <= frames <= 2147483647 or abs(a.duration * a.fps - frames) > 1.0e-6:
        p.error("Use an exact, whole frame count (at least two frames)")
    digest = sha(source)
    if a.rig and a.scene not in ("ambient", "auto"):
        p.error("Use custom rig with auto or ambient")
    if a.rig or a.scene == "ambient":
        scene = "ambient"
    else:
        try:
            scene = registered_scene(digest)
        except (ValueError, OSError) as exc:
            p.error(f"Check the private motion-loop scene registry: {exc}")
        if a.scene not in ("auto", scene):
            p.error(
                "No matching local layout for this image. Inspect it before registering a scene."
            )
    if scene != "ambient" and any(v is not None for v in (a.intensity, a.effect, a.focus)):
        p.error("Use --scene ambient for focus, intensity and effect")
    focus = a.focus or (0.5, 0.5)
    strength = 1 if a.intensity is None else a.intensity
    if any(not 0 <= pos <= 1 for pos in focus) or not 0 <= strength <= 2:
        p.error("Focus range 0..1. Intensity range 0..2")
    compiler = shutil.which("clang++") or shutil.which("g++")
    if not compiler or not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        p.error("Install a C++17 compiler, FFmpeg with libx264 and ffprobe")
    # Force still-image demuxing. A playlist or network reference is never an input.
    images = [
        "-protocol_whitelist",
        "file",
        "-f",
        "image2",
        "-pattern_type",
        "none",
        "-i",
        str(source),
    ]
    info = json.loads(
        sp.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-select_streams",
                "v:0",
                "-show_entries",
                "stream=width,height,codec_name",
                "-of",
                "json",
                *images,
            ]
        )
    )["streams"][0]
    w, h = info["width"], info["height"]
    if info["codec_name"] not in ("png", "mjpeg", "webp", "bmp"):
        p.error("Choose a PNG, JPEG, BMP or WebP still")
    if min(w, h) < 2 or max(w, h) > 16384 or w * h > 36000000:
        p.error("Prepare a working source up to 36 MP and 16384 px per side")
    if scene != "ambient" and (w, h) != (1456, 816):
        p.error("Registered masks expect 1456x816 art")
    rig, numbers = {}, ""
    if a.rig:
        import sys

        sys.dont_write_bytecode = True
        from rig import pack

        try:
            rig, numbers = pack(a.rig, digest, w, h)
        except (ValueError, OSError, OverflowError) as e:
            p.error(str(e))
    subject = a.subject or ("still" if scene == "ambient" and not rig else "subtle")
    if not 1 <= a.blink_interval or not 1 <= a.breath_period:
        p.error("Use at least a second between blinks or breaths")
    if scene == "ambient" and not rig and subject != "still":
        p.error("This image needs a subject-specific rig. Ambient only supports still subjects.")
    has_eyes = scene == "train" or bool(rig.get("eyes"))
    has_breath = scene != "ambient" or bool(rig.get("breath"))
    if a.breath == "on" and not has_breath:
        p.error("No registered breathing area. Add a breath region to the rig.")
    if a.blink == "on" and not has_eyes:
        p.error("No open-eye rig here. Inspect and register eyelid curves before enabling blinks.")
    blink = has_eyes and (
        a.blink == "on" or (a.blink == "auto" and subject != "still" and a.duration >= 1.4)
    )
    if blink and (a.fps < 12 or a.duration < 0.5):
        p.error("A visible blink needs >=12 fps and >=0.5 s. Use --blink off or adjust timing.")
    breathe = has_breath and (a.breath == "on" or (a.breath == "auto" and subject != "still"))
    tw, th = w + w % 2, h + h % 2
    if a.size != "source":
        try:
            tw, th = map(int, a.size.lower().split("x"))
        except ValueError:
            p.error("Size should be source or WIDTHxHEIGHT")
    if tw % 2 or th % 2 or min(tw, th) < 2 or max(tw, th) > 16384 or tw * th > 36000000:
        p.error("Output must have positive even sides, max 36 MP and 16384 px per side")
    target.parent.mkdir(parents=True, exist_ok=True)
    with (
        tempfile.TemporaryDirectory(prefix="render-") as tmp,
        tempfile.TemporaryDirectory(dir=target.parent, prefix=".motion-") as out,
    ):
        exe = str(Path(tmp) / "render")
        stage = Path(out) / "master.mp4"
        sp.run(
            [compiler, "-std=c++17", "-O3", "-ffast-math", str(KIT / "render.cpp"), "-o", exe],
            check=True,
        )
        ff = ["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-n"]
        raw = ["-pix_fmt", "rgb24", "-f", "rawvideo"]
        rigpath = Path(tmp) / "motion.data"
        if rig:
            rigpath.write_text(numbers)
        cmd = [
            exe,
            SCENES.index(scene) + 1,
            frames,
            a.fps,
            w,
            h,
            a.speed,
            a.loop,
            a.effect or "dust",
            *focus,
            strength,
            {"still": 0, "subtle": 1, "expressive": 1.68}[subject],
            int(blink),
            a.blink_interval,
            int(breathe),
            a.breath_period,
            rigpath if rig else "-",
        ]
        fit = (
            f"scale={tw}:{th}:force_original_aspect_ratio=increase:flags=lanczos:"
            f"out_color_matrix=bt709:out_range=tv,crop={tw}:{th},setsar=1,format=yuv420p"
        )
        key = a.fps * 2
        encode = [
            *ff,
            *raw,
            "-s",
            f"{w}x{h}",
            "-framerate",
            str(a.fps),
            "-i",
            "pipe:0",
            "-an",
            "-vf",
            fit,
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-threads",
            "4",
            "-crf",
            "17",
            "-maxrate",
            "6000k",
            "-bufsize",
            "12000k",
            "-g",
            str(key),
            "-keyint_min",
            str(key),
            "-sc_threshold",
            "0",
            "-bf",
            "0",
            "-x264-params",
            "open-gop=0",
            "-pix_fmt",
            "yuv420p",
            "-colorspace",
            "bt709",
            "-color_primaries",
            "bt709",
            "-color_trc",
            "bt709",
            "-video_track_timescale",
            str(1000 * a.fps),
            "-movflags",
            "+faststart",
            str(stage),
        ]
        decode = [*ff, "-noautorotate", *images, "-frames:v", "1", *raw, "pipe:1"]
        with (
            sp.Popen(decode, stdout=sp.PIPE) as read,
            sp.Popen(list(map(str, cmd)), stdin=read.stdout, stdout=sp.PIPE) as draw,
        ):
            read.stdout.close()
            with sp.Popen(encode, stdin=draw.stdout) as writer:
                draw.stdout.close()
                if any([writer.wait(), draw.wait(), read.wait()]):
                    raise SystemExit("Rendering failed. No output published.")
        check = sp.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-select_streams",
                "v:0",
                "-show_entries",
                "stream=nb_frames",
                "-of",
                "csv=p=0",
                str(stage),
            ]
        )
        if int(check) != frames:
            raise SystemExit("Unexpected frame count")
        deliver(stage, target)
    print(
        json.dumps(
            {
                "output": str(target),
                "scene": scene,
                "duration": a.duration,
                "fps": a.fps,
                "frames": frames,
                "size": [tw, th],
                "speed": a.speed,
                "loop": a.loop,
                "subject": subject,
                "blink": blink,
                "breath": breathe,
                "audio": False,
            }
        )
    )


if __name__ == "__main__":
    import sys

    sys.dont_write_bytecode = True
    run()
