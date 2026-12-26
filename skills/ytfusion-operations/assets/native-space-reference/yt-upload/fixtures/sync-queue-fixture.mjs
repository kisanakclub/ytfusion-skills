// Run with Node 24: node --test fixtures/sync-queue-fixture.mjs
// Exercise the maintained Space router and connector without a host SDK,
// filesystem session, socket, production engine or Google account.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {stripTypeScriptTypes} from "node:module";
import {PassThrough, Readable} from "node:stream";
import {test} from "node:test";
import {compileFunction} from "node:vm";

const mount = await readFile(new URL("../mount/mount.ts", import.meta.url), "utf8");
const connector = await readFile(new URL("../connector/native-yt-upload-connector.ts", import.meta.url), "utf8");
const wrappers = await readFile(new URL("../connector/action-wrappers.ts", import.meta.url), "utf8");

function section(source, from, to) {
  const start = source.indexOf(from);
  const end = source.indexOf(to, start);
  assert(start >= 0 && end > start, `Cannot locate ${from} through ${to}`);
  return source.slice(start, end);
}

// Retain the operation lists from both schemas. The SDK stubs only register
// contracts, so payload validation runs in the real privileged handler.
const code = stripTypeScriptTypes(`
  const identity = value => value;
  const field = () => ({optional() {}, nullable() {}});
  const z = {enum: identity, object: identity, number: field, string: field, record: field, unknown: field};
  const defineAction = identity, definePrivilegedContracts = identity;
  const definePrivilegedHandlers = (_, handlers) => handlers;
  ${section(mount, "const YU =", "type Bridge =")}
  ${section(mount, "const GAP_HOST_FILE =", "// Records the jobId")}
  ${connector.slice(connector.indexOf("export const PrivilegedContracts")).replaceAll("export const ", "const ")}
  ${wrappers.replaceAll("export const ", "const ")}
`);
const createTransport = compileFunction(`${code}
  const action = NativeYtUploadActions.nativeYtUploadCall;
  const contract = PrivilegedContracts.nativeYtUpload;
  assert.deepEqual(action.request.operation, contract.request.operation);
  const ctx = {executePrivileged(target, args) {
    assert.equal(target, contract);
    return PrivilegedHandlers.nativeYtUpload(args);
  }};
  return (path, input, method = "POST") => {
    const body = parseBody({body: JSON.stringify(input)});
    const url = new URL(path, "https://fixture.invalid");
    const route = routeNative(method, url.pathname, url.searchParams, body);
    assert(action.request.operation.includes(route.operation), "Operation unavailable for " + path);
    coerceArgs(route);
    return action.handler(ctx, route);
  };
`, ["assert", "readFile", "httpRequest"]);

// Only substitute the session reader and the final HTTP transport. Verify
// the actual serialized payload and how often it reached the native side.
async function check(endpoint, input, {invalid = false, status = 200, reply = {success: true}} = {}) {
  const path = "/api/hds/yt_upload/" + endpoint;
  const requests = [];
  let sessions = 0;
  const post = createTransport(assert, async () => {
    sessions++;
    return "127.0.0.1\tFALSE\t/\tFALSE\t0\tsession\tfixture\n";
  }, (options, respond) => {
    const req = new PassThrough();
    let payload = "";
    req.on("data", chunk => { payload += chunk; });
    req.on("end", () => {
      requests.push({path: options.path, method: options.method, payload: JSON.parse(payload)});
      const res = Readable.from([Buffer.from(JSON.stringify(reply))]);
      res.statusCode = status;
      respond(res);
    });
    return req;
  });
  const result = await post(path, input);
  const body = JSON.parse(result.body);
  if (invalid) {
    assert.equal(result.status, 400, JSON.stringify(input).slice(0, 300));
    assert.equal(body.success, false);
    assert.ok(body.error);
    assert.equal(sessions, 0);
    assert.deepEqual(requests, []);
  } else {
    assert.equal(result.status, status, result.body);
    assert.equal(sessions, 1);
    assert.deepEqual(requests, [{path, method: "POST", payload: input}]);
    assert.deepEqual(body, reply);
  }
}

test("Only catalog and activity reads accept 4 MiB, with no truncation or replay", async () => {
  const KiB = 1024, MiB = 1024 * KiB;
  const prefix = Buffer.from('{"fixture":"café');
  const suffix = Buffer.from('"}');
  for (const [endpoint, cap, method = "GET"] of [
    ["init", 4 * MiB],
    ["project_activity", 4 * MiB],
    ["drive_inbox?cached_only=true", 2 * MiB],
    ["channel_queue", 256 * KiB],
    ["project_activity/refresh", 64 * KiB, "POST"],
  ]) {
    const path = "/api/hds/yt_upload/" + endpoint;
    for (const extra of [0, 1]) {
      const requests = [];
      const transport = createTransport(assert, async () =>
        "127.0.0.1\tFALSE\t/\tFALSE\t0\tsession\tfixture\n", (options, respond) => {
        requests.push({path: options.path, method: options.method, timeout: options.timeout});
        const req = new PassThrough();
        req.resume();
        req.on("end", () => {
          const pad = Buffer.alloc(cap + extra - prefix.length - suffix.length, "x");
          const res = Readable.from([prefix, pad, suffix]);
          res.statusCode = 200;
          respond(res);
        });
        return req;
      });
      const result = await transport(path, {}, method);
      assert.deepEqual(requests, [{path, method, timeout: method === "GET" ? 30000 : 120000}]);
      if (extra === 0) {
        assert.equal(result.status, 200, endpoint);
        assert.equal(Buffer.byteLength(result.body), cap);
        assert.ok(JSON.parse(result.body).fixture.startsWith("café"));
      } else {
        assert.equal(result.status, 502, endpoint);
        assert.ok(result.body.includes(cap + "-byte cap"));
        assert.ok(!result.body.includes("café"));
      }
    }
  }
});

test("Sync now forwards ID migration and returns the native acknowledgement", async () => {
  const flags = {full: false, retryFailed: false, migrateIds: true};
  await check("status_refresh", flags, {
    reply: {success: true, refresh: {requestAccepted: true, migrateIds: true}},
  });
  for (const options of [{}, {full: true}, {retryFailed: true}]) {
    await check("status_refresh", options);
  }
});

test("Invalid refresh flags are rejected before any native access", async () => {
  for (const options of [
    {migrateIds: "true"}, {migrateIds: null}, {retryFailed: 1},
    {full: true, retryFailed: true}, {full: true, migrateIds: true},
    {retryFailed: true, migrateIds: true},
  ]) await check("status_refresh", options, {invalid: true});
});

const pair = {
  manifestPath: "review:" + "a".repeat(64),
  localId: "11111111-1111-4111-8111-111111111111",
  remoteId: "22222222-2222-4222-8222-222222222222",
};
const legacy = {
  manifestPath: "review:" + "b".repeat(64),
  localId: "legacy:" + "c".repeat(64),
  remoteId: "33333333-3333-4333-8333-333333333333",
};
const page = Array.from({length: 200}, (_, i) => ({
  manifestPath: "review:" + i.toString(16).padStart(64, "0"),
  localId: "legacy:" + (i + 200).toString(16).padStart(64, "0"),
  remoteId: "44444444-4444-4444-8444-" + i.toString(16).padStart(12, "0"),
}));

test("Bulk decisions preserve legacy folder handles and partial native results", async () => {
  const reply = {success: true, results: [{ok: true}, {ok: false, error: "Pair changed"}], syncPending: true};
  for (const relation of ["same", "different"]) {
    await check("project_links", {relation, pairs: [pair, legacy]}, {reply});
  }
  await check("project_links", {relation: "same", pairs: page}, {
    reply: {success: true, results: page.map(() => ({ok: true})), syncPending: true},
  });
});

test("Bulk review requires reviewed handles, valid identities and a bounded selection", async () => {
  for (const options of [
    {relation: "unknown", pairs: [pair]}, {pairs: []}, {pairs: [...page, pair]},
    {pairs: [{...pair, manifestPath: "video.json"}]},
    {pairs: [{...pair, localId: "legacy:missing"}]},
    {pairs: [{...pair, remoteId: legacy.localId}]},
    {pairs: [{...pair, remoteId: pair.localId}]},
    {pairs: [{...pair, bulkEligible: true}]},
  ]) await check("project_links", {relation: "same", ...options}, {invalid: true});
});

const footage = "cleanup/footage";
const plan = {planId: "a".repeat(32), projectRef: {projectType: "single", projectKey: "sample"}};
// Synthetic token with the native envelope. Only the engine can verify a real
// signature, user, expiry, folder binding and file selection.
const reviewToken = "d".repeat(64) + ".aiJvAg." + "a".repeat(42) + "A";

test("Footage review preserves the selected plan and never replays a rejected confirmation", async () => {
  const batch = {projectType: "batch", batchKey: "group.1", projectKey: "sample.1"};
  const reply = {success: true, reviewState: "ready", reviewToken};
  await check(footage, {...plan, action: "view"}, {reply});
  await check(footage, {...plan, action: "keep", confirm: true});
  await check(footage, {...plan, projectRef: batch, action: "view"}, {reply});
  const retry = {...plan, projectRef: batch, action: "retry", confirm: true, reviewToken};
  await check(footage, retry, {status: 409, reply: {success: false, error: "Review expired"}});
});

test("Footage changes require explicit confirmation and retry requires the reviewed token", async () => {
  for (const options of [
    {action: "keep"}, {action: "keep", confirm: "true"},
    {action: "retry", reviewToken}, {action: "retry", confirm: true},
    {action: "retry", confirm: true, reviewToken: "invalid"},
    {action: "retry", confirm: true, reviewToken, files: []},
    {action: "view", projectRef: {projectType: "batch", projectKey: "sample"}},
    {action: "view", projectRef: {projectType: "single", projectKey: ".."}},
    {action: "view", projectRef: {projectType: "single", projectKey: "group/sample"}},
    {action: "view", planId: ""}, {action: "delete", confirm: true},
  ]) await check(footage, {...plan, ...options}, {invalid: true});
});

const metadata = "channel_queue/metadata";
const revision = {id: "fixture-job", expected: 828.51};
const patch = {title: "A quiet garden"};

test("Thumbnail and playlist repairs preserve the job revision alongside normal edits and retries", async () => {
  for (const repair of ["thumbnail", "playlist"]) await check(metadata, {...revision, repair});
  await check(metadata, {...revision, patch});
  await check(metadata, {id: revision.id, retry: true});
});

test("Unversioned, unknown and conflicting metadata operations stay local", async () => {
  for (const options of [
    {id: revision.id, repair: "playlist"}, {id: revision.id, patch},
    {...revision, expected: "828.51", repair: "thumbnail"}, {...revision, repair: "video"},
    {...revision, repair: "playlist", patch}, {...revision, repair: "thumbnail", retry: true},
    {...revision, retry: true, patch}, {...revision, patch: []},
  ]) await check(metadata, options, {invalid: true});
});

test("When ready preserves the reviewed lower bound, start choice and submission ID", async () => {
  const queue_id = "fixture-queue";
  const job = {title: "Morning", interval_days: 1, estimate_minutes: 30};
  await check("channel_queue/preview", {
    queue_id, mode: "public", jobs: [job], when_ready: true,
    time_zone: "Asia/Jakarta", view_date: "2026-12-23", grid_duration: 30,
  });
  await check("channel_queue", {
    submission_id: "fixture-start", start_paused: false,
    jobs: [{...job, queue_id, privacy: "public", _queue_timing: true,
      start_if_idle: true, when_ready: true, reviewed_not_before: "2026-12-23T04:00:00.000Z"}],
  });
  await check("channel_queue", {
    submission_id: "fixture-save", start_paused: true,
    jobs: [{...job, queue_id, privacy: "public", _queue_timing: true,
      run_at: "2026-12-23T04:00:00.000Z"}],
  });
});
