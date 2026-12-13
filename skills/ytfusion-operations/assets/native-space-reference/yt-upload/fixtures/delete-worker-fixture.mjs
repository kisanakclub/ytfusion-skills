// Isolated worker-delete fixture (bug-fix pass, 2026-12-02).
//
// Proves the drive_package_delete connector ops still forward
// correctly AFTER the connector error-boundary patch, WITHOUT
// touching the production native engine or production Drive:
//
//   - the maintained connector handler is extracted unchanged; only its
//     fixed path placeholders point to the disposable socket/cookie jar.
//     SDK registration is outside this fixture; deployed build/UI proof is separate.
//   - a fake native backend (node http server on a Unix socket in
//     the temp dir) plays the native side: preview → plan, delete
//     POST → queued job, progress GET → done job, and one plan id
//     that fails the way a native Drive failure would.
//   - a fake cookie jar supplies the session the handler attaches.
//
// Assertions: preview forwarding (method/path/JSON body/session
// cookie), delete POST forwarding, progress GET forwarding, the
// native failure body passing through untouched, and — after the
// patch — invalid args returning a structured 400 result WITHOUT
// any request reaching the fake backend.
//
// Run: node --experimental-strip-types yt-upload/fixtures/delete-worker-fixture.mjs
// The temp dir is removed afterwards; nothing outside it is touched.

import { createServer } from "node:http";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");

let passed = 0;
let failed = 0;
const failures = [];
function check(name, cond, detail = "") {
  if (cond) {
    passed += 1;
    console.log(`  ok - ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  FAIL - ${name}${detail ? ` (${detail})` : ""}`);
  }
}

const tmp = join(tmpdir(), `yd-${process.pid}`);
await rm(tmp, { recursive: true, force: true });
await mkdir(tmp, { recursive: true });

try {
  // ---- fake native backend on a unix socket ----
  const seen = [];
  const server = createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const body = Buffer.concat(chunks).toString("utf8");
      seen.push({
        method: req.method,
        url: req.url,
        body,
        cookie: req.headers.cookie ?? null,
        origin: req.headers.origin,
        requestedWith: req.headers["x-requested-with"],
      });
      const send = (status, obj) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(obj));
      };
      const base = "/api/hds/yt_upload/drive_package_delete";
      if (req.method === "POST" && req.url === "/api/hds/yt_upload/publications") {
        send(200, { success: true, rows: [], google_requests: 0 });
      } else if (req.method === "POST" && req.url === `${base}/preview`) {
        send(200, {
          success: true,
          plan: {
            id: "fakeplan1",
            packageCount: 1,
            fileCount: 3,
            bytes: 123456,
            sharedFiles: 0,
            packages: [{ title: "Fake Title", context: "Fake · fixture" }],
          },
        });
      } else if (req.method === "POST" && req.url === `${base}/fakeplan1`) {
        send(200, {
          success: true,
          job: {
            id: "fakejob1",
            state: "queued",
            progress: {
              totalFiles: 3,
              completedFiles: 0,
              totalPackages: 1,
              completedPackages: 0,
            },
          },
        });
      } else if (req.method === "GET" && req.url === `${base}/fakeplan1`) {
        send(200, {
          success: true,
          job: {
            id: "fakejob1",
            state: "done",
            progress: {
              totalFiles: 3,
              completedFiles: 3,
              totalPackages: 1,
              completedPackages: 1,
            },
            result: { packageCount: 1 },
          },
        });
      } else if (req.method === "POST" && req.url === `${base}/failplan`) {
        send(500, {
          success: false,
          error: "fake drive failure: quota check exploded",
        });
      } else if (req.method === "POST" && req.url === `${base}/lostplan`) {
        req.socket.destroy();
      } else {
        send(404, { success: false, error: "fake native: not found" });
      }
    });
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(join(tmp, "native.sock"), resolve); });

  // ---- fake session cookie jar (Netscape format) ----
  await writeFile(
    join(tmp, "cookies.txt"),
    "# Netscape HTTP Cookie File\n127.0.0.1\tFALSE\t/\tFALSE\t1893456000\tsession\tfake-session-value-123\n",
    "utf8",
  );

  // Execute the maintained handler, not a reimplementation of its validators.
  const source = await readFile(join(ROOT, "connector/native-yt-upload-connector.ts"), "utf8");
  const start = source.indexOf("  async nativeYtUpload({ operation, args }) {");
  const end = source.indexOf("  async nativeYtUploadThumbnail(", start);
  if (start < 0 || end < 0) throw new Error("maintained handler boundaries changed");
  const handler = source.slice(start, end)
    .replaceAll("<SOCKET_PATH>", join(tmp, "native.sock"))
    .replaceAll("<COOKIE_JAR>", join(tmp, "cookies.txt"))
    .replaceAll("<LAUNCHER_PATH>", join(tmp, "no-launcher"));
  const copyPath = join(tmp, "connector-copy.ts");
  await writeFile(copyPath, `
    import { readFile } from "node:fs/promises";
    import { request as httpRequest } from "node:http";
    import { execFile } from "node:child_process";
    import { promisify } from "node:util";
    const execFileAsync = promisify(execFile);
    export const handlers = {${handler}};
  `);
  const mod = await import(pathToFileURL(copyPath).href);
  const call = mod.handlers.nativeYtUpload;

  const PKG = {
    manifestPath: "Fake Collection/Metadata/[x] Fake Title [abcdef012345].json",
    jobId: "abcdef012345",
  };

  // 1) preview forwarding
  let r = await call({
    operation: "drive_package_delete_preview",
    args: { packages: [PKG] },
  });
  check("preview returns 200", r.status === 200, `status=${r.status}`);
  check(
    "preview body carries the fake plan",
    JSON.parse(r.body)?.plan?.id === "fakeplan1",
  );
  check("fake backend saw exactly 1 request", seen.length === 1);
  check(
    "preview hit the fixed native path as POST",
    seen[0]?.method === "POST" &&
      seen[0]?.url === "/api/hds/yt_upload/drive_package_delete/preview",
    `${seen[0]?.method} ${seen[0]?.url}`,
  );
  check(
    "preview forwarded the UI-shaped JSON body verbatim",
    seen[0]?.body === JSON.stringify({ packages: [PKG] }),
    seen[0]?.body,
  );
  check(
    "session cookie from the jar was attached host-side",
    seen[0]?.cookie === "session=fake-session-value-123",
    String(seen[0]?.cookie),
  );

  // 2) delete POST forwarding (write op, fake plan only)
  r = await call({
    operation: "drive_package_delete_post",
    args: { plan_id: "fakeplan1" },
  });
  check("delete POST returns 200", r.status === 200, `status=${r.status}`);
  check(
    "delete POST body carries the queued job",
    JSON.parse(r.body)?.job?.state === "queued",
  );
  check(
    "delete POST forwarded to the plan path",
    seen.at(-1)?.method === "POST" &&
      seen.at(-1)?.url === "/api/hds/yt_upload/drive_package_delete/fakeplan1",
    `${seen.at(-1)?.method} ${seen.at(-1)?.url}`,
  );

  // 3) progress GET forwarding
  r = await call({
    operation: "drive_package_delete_get",
    args: { plan_id: "fakeplan1" },
  });
  check("progress GET returns 200", r.status === 200, `status=${r.status}`);
  const job = JSON.parse(r.body)?.job;
  check(
    "progress GET carries the done job + progress",
    job?.state === "done" && job?.progress?.completedFiles === 3,
  );
  check(
    "progress GET forwarded as GET to the plan path",
    seen.at(-1)?.method === "GET" &&
      seen.at(-1)?.url === "/api/hds/yt_upload/drive_package_delete/fakeplan1",
  );

  // 4) native failure path passes through untouched
  r = await call({
    operation: "drive_package_delete_post",
    args: { plan_id: "failplan" },
  });
  check("failing plan returns native 500", r.status === 500, `status=${r.status}`);
  check(
    "native failure body is verbatim (not masked, not retried)",
    JSON.parse(r.body)?.error === "fake drive failure: quota check exploded",
    r.body,
  );

  const beforeLost = seen.length;
  r = await call({ operation: "drive_package_delete_post", args: {plan_id: "lostplan"} });
  check("lost response returns structured 502", r.status === 502);
  check("ambiguous write is not replayed", seen.length === beforeLost + 1);
  check("transport error has a concrete message", JSON.parse(r.body).error.includes("request to the native backend failed"));

  // The publication lookup is a read with a POST body and host-set headers.
  const pair = ["Fixture channel", "abcdef_-123"];
  const lookup = { pairs: [pair] };
  r = await call({ operation: "publications", args: lookup });
  check("publication lookup reaches the fixed cache endpoint", r.status === 200 &&
    JSON.parse(r.body).google_requests === 0 && seen.at(-1)?.body === JSON.stringify(lookup));
  check("publication request has the native dashboard headers",
    seen.at(-1)?.origin === "http://127.0.0.1" && seen.at(-1)?.requestedWith === "YtFusion");
  check("publication headers are scoped to cache lookups", !seen[0].origin && !seen[0].requestedWith);

  // Invalid args → structured 400, backend NOT called.
  const beforeInvalid = seen.length;
  for (const args of [
    { ...lookup, refresh: true },
    { pairs: [ ["channel", "bad-id"] ] },
    { pairs: Array(251).fill(pair) },
  ]) {
    r = await call({ operation: "publications", args });
    check("invalid publication request is rejected", r.status === 400);
  }
  r = await call({
    operation: "drive_package_delete_preview",
    args: { packages: [{ manifestPath: PKG.manifestPath }] },
  });
  check(
    "preview with missing jobId returns structured 400",
    r.status === 400 && JSON.parse(r.body)?.success === false,
    `status=${r.status} body=${r.body}`,
  );
  check(
    "400 body names the concrete validator cause",
    /jobId/.test(JSON.parse(r.body)?.error ?? ""),
    r.body,
  );
  r = await call({
    operation: "drive_package_delete_post",
    args: { plan_id: "../escape" },
  });
  check(
    "delete POST with traversal plan_id returns structured 400",
    r.status === 400 && JSON.parse(r.body)?.success === false,
    `status=${r.status}`,
  );
  r = await call({ operation: "drive_package_delete_get", args: {} });
  check(
    "progress GET without plan_id returns structured 400",
    r.status === 400,
    `status=${r.status}`,
  );
  check(
    "no invalid call reached the fake backend",
    seen.length === beforeInvalid,
    `saw ${seen.length - beforeInvalid} extra request(s)`,
  );

  server.close();
  const actions = await readFile(join(ROOT, "connector/action-wrappers.ts"), "utf8");
  const actionStart = actions.indexOf("    async handler(");
  const actionEnd = actions.indexOf("  nativeYtUploadThumbnail:", actionStart);
  const actionChunk = actions.slice(actionStart, actionEnd);
  const methodEnd = actionChunk.lastIndexOf("    },");
  if (actionStart < 0 || actionEnd < 0 || methodEnd < 0) throw new Error("action wrapper boundaries changed");
  const actionPath = join(tmp, "action-copy.ts");
  await writeFile(actionPath, `const PrivilegedContracts = {nativeYtUpload:{}};
export const action = {${actionChunk.slice(0, methodEnd + 6)}};`);
  const { action } = await import(pathToFileURL(actionPath).href);
  let dispatches = 0;
  r = await action.handler({executePrivileged: async () => {dispatches++; throw new Error("fixture dispatch lost result");}}, {operation:"drive_package_delete_post", args:{plan_id:"fakeplan1"}});
  check("dispatch failure returns structured 502", r.status === 502);
  check("dispatch failure retains concrete cause", JSON.parse(r.body).error.includes("fixture dispatch lost result"));
  check("dispatch failure never replays mutation", dispatches === 1);

} finally {
  await rm(tmp, { recursive: true, force: true });
}

console.log(`\ndelete-worker-fixture: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  console.log(`failures: ${failures.join("; ")}`);
  process.exit(1);
}
