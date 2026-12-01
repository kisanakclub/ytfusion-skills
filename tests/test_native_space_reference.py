"""Reference-kit boundaries; no native server, credentials or Google calls."""
import os
from pathlib import Path
import signal
import subprocess
import tempfile
import unittest


KIT = Path(__file__).resolve().parents[1] / "skills/ytfusion-operations/assets/native-space-reference"


class NativeSpaceReferenceTests(unittest.TestCase):
    def test_supervisor_does_not_start_a_second_healthy_engine(self):
        # Stub only the platform I/O: this tests the startup decision, not Linux
        # flock contention, egress or production recovery.
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            state, app, commands = (root / name for name in ("state", "app", "bin"))
            state.mkdir()
            commands.mkdir()
            (app / "venv/bin").mkdir(parents=True)
            for name, body in {"flock": "exit 0", "curl": "printf pong"}.items():
                path = commands / name
                path.write_text("#!/bin/sh\n" + body + "\n")
                path.chmod(0o700)
            marker = root / "engine-started"
            engine = app / "venv/bin/python"
            engine.write_text(f"#!/bin/sh\ntouch '{marker}'\nexit 0\n")
            engine.chmod(0o700)
            script = (KIT / "host/supervise-native.sh").read_text()
            for key, value in {"<STATE_DIR>": state, "<APP_DIR>": app, "<HOME>": root}.items():
                script = script.replace(key, str(value))
            path = root / "supervise.sh"
            path.write_text(script)
            process = subprocess.Popen(
                ["bash", str(path)], env={**os.environ, "PATH": str(commands) + os.pathsep + os.environ["PATH"]},
                stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, start_new_session=True,
            )
            try:
                stdout, stderr = process.communicate(timeout=3)
            except subprocess.TimeoutExpired:
                os.killpg(process.pid, signal.SIGTERM)
                process.communicate()
                self.fail("Supervisor failed to refuse an already-running engine.")
            self.assertEqual(process.returncode, 2, (stdout, stderr))
            self.assertFalse(marker.exists(), "Another native engine was launched.")
            self.assertFalse((state / "supervisor.pid").exists())

    def test_invalid_source_cannot_emit_either_native_bundle(self):
        for feature in ("yt-upload", "channel-analytics"):
            with self.subTest(feature=feature), tempfile.TemporaryDirectory() as temporary:
                output = Path(temporary) / "output"
                result = subprocess.run(
                    ["python3", str(KIT / feature / "extraction/extract_native.py")],
                    env={**os.environ, "YTFUSION_SRC": str(Path(temporary) / "missing-source"),
                         "YTFUSION_REV": "0" * 40, "NATIVE_OUT": str(output)},
                    capture_output=True, text=True,
                )
                self.assertNotEqual(result.returncode, 0)
                self.assertFalse(output.exists())


if __name__ == "__main__":
    unittest.main()
