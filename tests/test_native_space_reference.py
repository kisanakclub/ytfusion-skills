"""Reference-kit boundaries; no native server, credentials or Google calls."""
import os
import json
from pathlib import Path
import re
import signal
import shutil
import sqlite3
import subprocess
import tempfile
import unittest


KIT = Path(__file__).resolve().parents[1] / "skills/ytfusion-operations/assets/native-space-reference"


class NativeSpaceReferenceTests(unittest.TestCase):
    def test_analytics_mounts_load_captured_assets_in_native_order(self):
        analytics = KIT / "channel-analytics"
        source = KIT.parents[2] / "ytfusion-channel-analytics/references/ui/source.json"
        captured = json.loads(source.read_text())["source_sha256"]
        extractor = (analytics / "extraction/extract_native.py").read_text()
        scripts = re.findall(r'"([^"]+\.js)"', re.search(
            r'for name in \[(.*?)\]:\s+copy_file\(f"src/static/js/', extractor, re.S).group(1))
        self.assertEqual(scripts[-4:], ["channel_publishing.js", "channel_calendar.js",
                                        "channel_ypp.js", "channel_views.js"])
        # The capture also hashes app-shell scripts that do not belong in a Space.
        assets = {p.removeprefix("src/static/") for p in captured if
                  p.startswith(("src/static/js/channel_", "src/static/css/channel_")) or
                  p == "src/static/js/hds_time.js"}
        for asset in assets:
            self.assertIn('"' + Path(asset).name + '"', extractor)
        for path in (analytics / "mount/mount.ts", KIT / "cold-bootstrap/channel-analytics/mount.ts"):
            mount = path.read_text()
            with self.subTest(path=path):
                css, js = [re.findall(r'"([^"]+)"', re.search(
                    rf"const {kind}_ORDER = \[(.*?)\];", mount, re.S).group(1))
                    for kind in ("CSS", "JS")]
                self.assertEqual(css[-3:], ["css/teal-theme.css", "css/channel_views.css",
                                            "css/channel_calendar.css"])
                self.assertEqual(js[-4:], ["js/" + name for name in scripts[-4:]])
                self.assertFalse(assets.difference(css + js))
                self.assertLess(mount.index("window.__csReadOnlyPublishing = true"),
                                mount.index("for (const key of JS_ORDER)"))
                self.assertIn('throw new Error("Missing native Analytics asset: " + key)', mount)
        for source in ("preferences/actions.ts", "connector/action-wrappers.ts"):
            actions = (analytics / source).read_text()
            self.assertIn('import { isNativeSelection, MAX_COMPARISON_LENGTH } from "./selection"', actions)
            self.assertIn("if (isNativeSelection(row.key, row.value))", actions)
            self.assertIn("if (!isNativeSelection(key, value))", actions)

    @unittest.skipUnless(shutil.which("node"), "requires Node to execute the browser prelude")
    def test_upload_prelude_supplies_queue_keys_before_storage_access(self):
        mount = (KIT / "yt-upload/mount/mount.ts").read_text()
        prelude = re.search(r"prelude\.textContent = `(.*?)`;", mount, re.S).group(1)
        subprocess.run(["node", "-e", """
            const vm = require("node:vm"), assert = require("node:assert/strict");
            const host = key => "existing:" + key;
            for (const binding of [undefined, host]) {
                const ctx = vm.createContext({hdsCollectionKey: binding});
                ctx.window = ctx;
                const run = source => vm.runInContext(source, ctx);
                run(process.argv[1]);
                assert.equal(run("rootPath"), "");
                assert.equal(run("window.__yuSpaceHost"), true);
                const draft = run("hdsCollectionKey('yuPendingQueue:v3:vps')");
                assert.equal(draft, run("hdsCollectionKey('yuPendingQueue:v3:vps')"));
                assert.notEqual(draft, run("hdsCollectionKey('yuQueueExpanded:v1')"));
                assert.notEqual(draft, "yuPendingQueue:v3:vps");
                if (binding) assert.equal(ctx.hdsCollectionKey, host);
            }
        """, prelude], check=True)

    def test_upload_extractor_accepts_the_reviewed_workspace_template(self):
        reference = KIT.parents[2] / "ytfusion-upload-workspace/references/ui/source.json"
        reviewed = json.loads(reference.read_text())["source_sha256"]["src/templates/yt_upload.html"]
        extractor = (KIT / "yt-upload/extraction/extract_native.py").read_text()
        # Keep an independent pin. Refreshing screenshots must never implicitly
        # authorize new template offsets or Private markup in a Space bundle.
        self.assertRegex(extractor, rf'(?m)^_expected_template_sha256 = "{re.escape(reviewed)}"$',
                         "Review the Upload extraction anchors and rerun the native bundle smoke test.")

    def helper(self, state, *args, collection=None):
        env = {**os.environ, "BOOTSTRAP_STATE_DIR": str(state)}
        if collection is not None:
            env["BOOTSTRAP_COLLECTION_ROOT"] = str(collection)
        result = subprocess.run(
            ["python3", str(KIT / "host/bootstrap-claim.py"), *args],
            env=env, capture_output=True, text=True, check=True,
        )
        return json.loads(result.stdout)

    def test_cross_space_claim_and_stale_result(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            env = {**os.environ, "BOOTSTRAP_STATE_DIR": str(root)}
            children = [subprocess.Popen(
                ["python3", str(KIT / "host/bootstrap-claim.py"), "claim", source],
                env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
            ) for source in ("yt-upload", "channel-analytics", "yt-upload", "channel-analytics")]
            reports = []
            for child in children:
                stdout, stderr = child.communicate(timeout=5)
                self.assertEqual(child.returncode, 0, stderr)
                reports.append(json.loads(stdout))
            self.assertEqual(sum(row["result"] == "claimed" for row in reports), 1)
            self.assertEqual(len({row["claim_id"] for row in reports}), 1)
            before = (root / "bootstrap-state.json").read_bytes()
            result = self.helper(root, "publish", "old-claim", "ready", "old-result", "0")
            self.assertEqual(result["result"], "stale_claim")
            self.assertEqual(before, (root / "bootstrap-state.json").read_bytes())

    def test_inspection_uses_real_terminal_attempt_states_and_blocks_unknown(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            collection = root / "collection"
            stores = [
                ("drive_jobs/jobs.sqlite3", "jobs", True),
                ("upload_dispatch/queue.sqlite3", "jobs", True),
                ("youtube_attempts.sqlite3", "attempts", False),
            ]
            for relative, table, progress in stores:
                path = collection / "runtime" / relative
                path.parent.mkdir(parents=True, exist_ok=True)
                with sqlite3.connect(path) as db:
                    db.execute(f"CREATE TABLE {table}(state TEXT" + (", progress TEXT" if progress else "") + ")")
            attempts = collection / "runtime/youtube_attempts.sqlite3"
            with sqlite3.connect(attempts) as db:
                db.executemany("INSERT INTO attempts VALUES(?)", [("recorded",), ("confirmed_absent",)])
            self.assertEqual(self.helper(root, "inspect", collection=collection)["result"], "clear")
            with sqlite3.connect(attempts) as db:
                db.execute("INSERT INTO attempts VALUES('succeeded')")
            self.assertEqual(self.helper(root, "inspect", collection=collection)["reason"], "active_work_present")
            with sqlite3.connect(attempts) as db:
                db.execute("UPDATE attempts SET state='future_unknown' WHERE state='succeeded'")
            self.assertEqual(self.helper(root, "inspect", collection=collection)["reason"], "inspection_unavailable")
            attempts.unlink()
            self.assertEqual(self.helper(root, "inspect", collection=collection)["reason"], "inspection_unavailable")

    def test_delayed_bootstrap_task_does_not_replace_or_start_another_claim(self):
        with tempfile.TemporaryDirectory() as temporary:
            state = Path(temporary)
            shutil.copyfile(KIT / "host/bootstrap-claim.py", state / "bootstrap-claim.py")
            current = self.helper(state, "claim", "yt-upload")
            self.helper(state, "publish", current["claim_id"], "ready", "already_running", "0")
            before = (state / "bootstrap-state.json").read_bytes()
            result = subprocess.run(
                ["bash", str(KIT / "host/bootstrap-native.sh"), "yt-upload", "stale-task"],
                env={**os.environ, "BOOTSTRAP_STATE_DIR": str(state)},
                capture_output=True, text=True, timeout=5, check=True,
            )
            self.assertEqual(json.loads(result.stdout)["reason"], "superseded_claim")
            self.assertEqual(before, (state / "bootstrap-state.json").read_bytes())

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

    def test_supervisor_term_stops_its_engine_and_removes_ownership_file(self):
        # Real subprocess signals, disposable engine only; no account/network I/O.
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            state, app, commands = (root / name for name in ("state", "app", "bin"))
            state.mkdir()
            commands.mkdir()
            (app / "venv/bin").mkdir(parents=True)
            for name, body in {"flock": "exit 0", "curl": "exit 1"}.items():
                path = commands / name
                path.write_text("#!/bin/sh\n" + body + "\n")
                path.chmod(0o700)
            marker = root / "engine-pid"
            engine = app / "venv/bin/python"
            engine.write_text(
                "#!/usr/bin/env python3\nimport os,signal\nfrom pathlib import Path\n"
                + f"Path({str(marker)!r}).write_text(str(os.getpid()))\n"
                + "signal.signal(signal.SIGTERM, lambda *_: exit(0))\nsignal.pause()\n"
            )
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
                import time
                deadline = time.monotonic() + 3
                while not marker.exists() and time.monotonic() < deadline:
                    time.sleep(.02)
                self.assertTrue(marker.exists(), "Disposable engine did not start.")
                pid = int(marker.read_text())
                process.send_signal(signal.SIGTERM)
                try:
                    process.communicate(timeout=3)
                except subprocess.TimeoutExpired:
                    self.fail("Supervisor did not forward TERM to its engine.")
                with self.assertRaises(ProcessLookupError):
                    os.kill(pid, 0)
                self.assertEqual(process.returncode, 143)
                self.assertFalse((state / "supervisor.pid").exists())
            finally:
                try:
                    os.killpg(process.pid, signal.SIGTERM)
                except ProcessLookupError:
                    pass
                process.communicate(timeout=3)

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
