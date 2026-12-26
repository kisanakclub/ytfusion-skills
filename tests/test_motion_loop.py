"""Exercise Motion Loop on disposable, synthetic data."""

import errno
import hashlib
import json
import os
import runpy
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1] / "skills/motion-loop/scripts"
pack = runpy.run_path(str(SCRIPTS / "rig.py"))["pack"]
registered_scene = runpy.run_path(str(SCRIPTS / "render.py"))["registered_scene"]
deliver = runpy.run_path(str(SCRIPTS / "deliver.py"))["deliver"]


class MotionLoopTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        config = patch.dict(os.environ, XDG_CONFIG_HOME=temp.name)
        config.start()
        self.addCleanup(config.stop)

    def cli(self, script, *args, reject=False):
        result = subprocess.run(
            [sys.executable, "-B", SCRIPTS / script, *args],
            cwd=self.root,
            check=False,
            capture_output=True,
            text=True,
            timeout=90,
        )
        if reject:
            self.assertNotEqual(result.returncode, 0)
            self.assertNotIn("Traceback", result.stderr)
            return result.stderr
        self.assertEqual(result.returncode, 0, result.stderr)
        return json.loads(result.stdout)

    def test_local_layout_requires_exact_match(self):
        key = hashlib.sha256(b"layout source").hexdigest()
        self.assertEqual(registered_scene(key), "ambient")
        registry = self.root / "motion-loop" / "scenes.json"
        registry.parent.mkdir()
        registry.write_text(json.dumps({key: "train"}))
        self.assertEqual(registered_scene(key), "train")
        image, output = self.root / "new.png", self.root / "new.mp4"
        image.write_bytes(b"another image")
        self.assertEqual(
            registered_scene(hashlib.sha256(image.read_bytes()).hexdigest()), "ambient"
        )
        error = self.cli("render.py", image, output, "--scene", "train", reject=True)
        self.assertIn("No matching local layout", error)
        self.assertFalse(output.exists())
        registry.write_text(json.dumps({key.upper(): "train"}))
        with self.assertRaises(ValueError):
            registered_scene(key)

    def test_copy_fallback_preserves_files(self):
        stage, target = self.root / "stage.mp4", self.root / "target.mp4"
        stage.write_bytes(b"first")
        with patch("os.link", side_effect=OSError(errno.ENOTSUP, "unsupported")):
            deliver(stage, target)
            stage.write_bytes(b"second")
            with self.assertRaises(FileExistsError):
                deliver(stage, target)
            self.assertEqual(target.read_bytes(), b"first")
            other = self.root / "other.mp4"
            failure = OSError(errno.ENOSPC, "disk full")
            with patch("shutil.copyfileobj", side_effect=failure), self.assertRaises(OSError):
                deliver(stage, other)
            self.assertFalse(other.exists())

    def test_rig_matches_image_and_geometry(self):
        key = hashlib.sha256(b"synthetic image").hexdigest()
        rig = self.root / "eyes.json"
        curve = [[30, 27, 27], [40, 21, 32], [50, 26, 26]]
        eye = {"curve": curve, "skin": [160, 80, 40], "ink": [24, 18, 16], "width": 1}
        data = {"sha256": key, "eyes": [eye], "breath": [[54, 62, 32, 22, 0, -1]]}
        rig.write_text(json.dumps(data))
        self.assertEqual(pack(rig, key, 160, 90)[0], data)
        with self.assertRaises(ValueError):
            pack(rig, hashlib.sha256(b"different image").hexdigest(), 160, 90)
        for bad in (curve[::-1], [[5, 2, 3], [6, 8, 7], [7, 1, 2]], curve + [[160, 1, 3]]):
            with self.subTest(curve=bad):
                rig.write_text(json.dumps(dict(data, eyes=[dict(eye, curve=bad)])))
                with self.assertRaises(ValueError):
                    pack(rig, key, 160, 90)

    def test_render_preserves_existing_file(self):
        output = self.root / "existing.mp4"
        output.write_bytes(b"keep me")
        self.cli("render.py", output, output, reject=True)
        self.assertEqual(output.read_bytes(), b"keep me")

    def test_render_and_repeat(self):
        if not (shutil.which("clang++") or shutil.which("g++")):
            self.skipTest("A C++17 compiler is required")
        if not (shutil.which("ffmpeg") and shutil.which("ffprobe")):
            self.skipTest("FFmpeg and ffprobe are required")
        if " libx264 " not in subprocess.check_output(
            ["ffmpeg", "-hide_banner", "-encoders"], text=True
        ):
            self.skipTest("FFmpeg needs the libx264 encoder")

        image = self.root / "test chart.png"
        subprocess.run(
            [
                "ffmpeg",
                "-nostdin",
                "-v",
                "error",
                "-f",
                "lavfi",
                "-i",
                "testsrc=size=160x90",
                "-frames:v",
                "1",
                "-threads",
                "1",
                image,
            ],
            check=True,
            timeout=15,
        )
        master = self.root / "loop.mp4"
        rendered = self.cli("render.py", image, master, "--duration", "2", "--fps", "24")
        self.assertEqual(rendered["scene"], "ambient")
        self.assertFalse(rendered["blink"])
        self.cli("render.py", image, master, reject=True)
        trial = self.cli("repeat.py", master)
        self.assertEqual((trial["fps"], trial["frames"]), (24, 48))
        self.assertEqual(trial["copied"], 3 * 48)
        self.assertIsNone(trial["output"])
        self.assertTrue(trial["distinct_halves"])

        result = self.root / "extended.mp4"
        args = ("repeat.py", master, "--output", result, "--target")
        self.cli(*args, "3", reject=True)
        self.assertFalse(result.exists())
        saved = self.cli(*args, "00:00:12")
        self.assertTrue(saved["full_cycles"])

        def payloads(path):
            return subprocess.check_output(
                [
                    "ffprobe",
                    "-v",
                    "error",
                    "-select_streams",
                    "v:0",
                    "-show_packets",
                    "-show_entries",
                    "packet=data_hash",
                    "-show_data_hash",
                    "sha256",
                    "-of",
                    "csv=p=0",
                    path,
                ],
                text=True,
                timeout=15,
            ).splitlines()

        packets = payloads(master)
        self.assertEqual(len(packets), 48)
        self.assertEqual(payloads(result), packets * 6)
        self.cli(*args, "8", reject=True)
        self.assertEqual(payloads(result), packets * 6)
        partial = self.root / "partial.mp4"
        cut = self.cli("repeat.py", master, "--target", "3", "--allow-partial", "--output", partial)
        self.assertFalse(cut["full_cycles"])
        self.assertEqual(payloads(partial), packets + packets[:24])
