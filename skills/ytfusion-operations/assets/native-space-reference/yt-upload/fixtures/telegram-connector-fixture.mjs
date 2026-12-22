// Node 24. Register the real contracts and handlers with a stub SDK, then
// replace the cookie reader and socket. Never start a launcher or contact a bot.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {stripTypeScriptTypes} from "node:module";
import {PassThrough, Readable} from "node:stream";
import {test} from "node:test";
import {compileFunction} from "node:vm";

const connector = await readFile(new URL("../connector/native-yt-upload-connector.ts", import.meta.url), "utf8");
const wrappers = await readFile(new URL("../connector/action-wrappers.ts", import.meta.url), "utf8");
const overlay = await readFile(new URL("../../cold-bootstrap/yt-upload/actions-bootstrap.ts.fragment", import.meta.url), "utf8");

// Apply the kit's deployment instructions in memory. Only pre-response
// ENOENT/ECONNREFUSED should reach the shared recovery claim in the action.
const launcher = connector.indexOf("      await runLauncherOnce();");
const after = connector.indexOf("    } catch (err) {", launcher);
const cold = overlay.indexOf("// ---- (2) nativeYtUploadCall");
const branch = overlay.indexOf("      if (result.status === 503", cold);
const restored = overlay.indexOf("      return {\n        operation: args.operation,", branch);
const result = wrappers.indexOf("      return {\n        operation: args.operation,\n        status: result.status");
assert(launcher > 0 && after > launcher && cold > 0 && branch > cold && restored > branch && result > 0);
const host = connector.slice(connector.indexOf("export const PrivilegedContracts"), launcher)
  + "      return {status: 503, body: ENGINE_STARTING_BODY};\n    }\n" + connector.slice(after);
const actions = wrappers.slice(0, result) + overlay.slice(branch, restored) + wrappers.slice(result);
const code = stripTypeScriptTypes(`
  const identity = value => value;
  const field = () => ({optional() {}, nullable() {}});
  const z = {enum: identity, object: identity, number: field, string: field, record: field, unknown: field};
  const defineAction = identity, definePrivilegedContracts = identity;
  const definePrivilegedHandlers = (_, handlers) => handlers;
  ${host.replaceAll("export const ", "const ")}
  PrivilegedContracts.bootstrapStateClaim = {};
  ${overlay.slice(0, cold)}
  ${actions.replaceAll("export const ", "const ")}
`);
const runtime = compileFunction(`${code}
  return {action: NativeYtUploadActions.nativeYtUploadCall,
    contract: PrivilegedContracts.nativeYtUpload, handler: PrivilegedHandlers.nativeYtUpload};
`, ["readFile", "httpRequest", "execFileAsync", "requireOwner"]);
const operations = {telegram_status: "status", telegram_details: "get", telegram_activity: "activity"};
const secret = "fixture-private";
const extra = {
  channels: [{id: secret, name: secret}], selected: [secret], revision: secret,
  device: secret, device_name: secret, account: secret, title: secret,
  gmail: secret, ip: secret, channel: secret, token: secret,
};

async function call(operation, native, {args, status = 200, failure, expected = 200} = {}) {
  let sessions = 0;
  let checks = 0;
  let claims = 0;
  let privileged;
  const requests = [];
  const {action, contract, handler} = runtime(async () => {
    sessions++;
    if (failure === "session") throw new Error(secret);
    return "127.0.0.1\tFALSE\t/\tFALSE\t0\tsession\t" + secret + "\n";
  }, (options, respond) => {
    const req = new PassThrough();
    let payload = "";
    req.on("data", chunk => { payload += chunk; });
    req.on("end", () => {
      requests.push({options, payload});
      if (["ECONNRESET", "ENOENT", "ECONNREFUSED"].includes(failure)) {
        return req.destroy(Object.assign(new Error(secret), {code: failure}));
      }
      if (failure === "timeout") return req.emit("timeout");
      const res = Readable.from([Buffer.from(typeof native === "string" ? native : JSON.stringify(native))]);
      res.statusCode = status;
      respond(res);
      if (failure === "stream") res.destroy(Object.assign(new Error(secret), {code: "ENOENT"}));
    });
    return req;
  }, () => assert.fail("Unexpected launch"), async caller => {
    checks++;
    assert.equal(caller, ctx);
  });
  const ctx = {async executePrivileged(target, input) {
    if (target !== contract) {
      claims++;
      return {result: "coalesced"};
    }
    assert.equal(target, contract);
    if (failure === "dispatch") throw new Error(secret);
    privileged = await handler(input);
    return privileged;
  }};
  const result = await action.handler(ctx, {operation, args});
  const coldSocket = failure === "ENOENT" || failure === "ECONNREFUSED";
  assert.equal(claims, coldSocket ? 1 : 0);
  assert.equal(checks, 1);
  // The raw native panel must never reach the action, even on failure.
  if (failure !== "dispatch") {
    assert.deepEqual(privileged, {status: result.status, body: result.body});
  }
  assert.equal(result.operation, operation);
  assert.ok(!JSON.stringify(result).includes(secret));
  assert.equal(result.status, expected);
  const data = JSON.parse(result.body);
  if (coldSocket) {
    assert.deepEqual(data, {success: false, error: "native engine starting", engine_starting: true});
  } else if (expected !== 200) {
    assert.deepEqual(Object.keys(data).sort(), ["error", "success"]);
    assert.equal(data.success, false);
    assert.ok(data.error);
  }
  const dispatched = expected !== 400 && failure !== "dispatch";
  assert.equal(sessions, dispatched ? 1 : 0);
  if (dispatched && failure !== "session") {
    const payload = JSON.stringify({action: operations[operation]});
    assert.deepEqual(requests, [{payload, options: {
      socketPath: "<SOCKET_PATH>", path: "/api/hds/yt_upload/telegram", method: "POST", timeout: 30000,
      headers: {Host: "127.0.0.1", Cookie: "session=" + secret, Origin: "http://127.0.0.1",
        "X-Requested-With": "YtFusion", "Content-Type": "application/json", "Content-Length": String(payload.length)},
    }}]);
  } else assert.deepEqual(requests, []);
  return data;
}

test("Every read requires the server's owner check before dispatch, including repeated calls", async () => {
  let dispatches = 0;
  const ctx = {executePrivileged() { dispatches++; throw new Error(secret); }};
  for (const verify of [undefined, async () => false, async () => { throw new Error(secret); }]) {
    const {action} = runtime(undefined, undefined, undefined, verify);
    for (const operation of Object.keys(operations)) {
      const result = await action.handler(ctx, {operation, args: {}});
      assert.equal(result.status, 403);
      assert.equal(JSON.parse(result.body).success, false);
      assert.ok(!result.body.includes(secret));
    }
  }
  assert.equal(dispatches, 0);
  let allowed = true;
  const {action} = runtime(undefined, undefined, undefined, async () => {
    if (!allowed) throw new Error(secret);
  });
  const input = {operation: "telegram_status"};
  assert.equal((await action.handler(ctx, input)).status, 502);
  allowed = false;
  assert.equal((await action.handler(ctx, input)).status, 403);
  assert.equal(dispatches, 1);
});

test("Both schemas admit only three Telegram reads and accept no caller fields", async () => {
  const {action, contract} = runtime();
  for (const schema of [action, contract]) {
    assert.deepEqual(schema.request.operation.filter(name => name.includes("telegram")), Object.keys(operations));
  }
  for (const op of Object.keys(operations)) {
    for (const args of [null, [], {action: operations[op]}, {action: "save"}, {action: "test"},
      {settings: {}}, {path: secret}, {headers: {}}, {limit: 1}, {extra: secret}]) {
      await call(op, {}, {args, expected: 400});
    }
  }
});

test("Only an exact native upload label yields on or off", async () => {
  for (const upload of [true, false]) {
    const label = "Telegram · Upload " + (upload ? "on" : "off");
    assert.deepEqual(await call("telegram_status", {...extra, success: true, label}), {success: true, upload});
  }
  for (const label of ["Telegram · Check settings", "Telegram · Upload off ", secret, false, null]) {
    await call("telegram_status", {success: true, label}, {expected: 502});
  }
});

const settings = {...extra, enabled: true, success: false, startup: false, scheduled: true,
  scope: "selected", reminder: false, upload_reminder: true, reminder_monetized: true,
  minutes: 1, upload_minutes: 525600};
const details = {...extra, success: true, configured: true, settings,
  topics: {published: secret, scheduled: secret, reminder: secret, failure: secret, system: secret, startup: secret}};

test("Details keep the reminder filter independent of upload scope and expose only a count of routes", async () => {
  for (const scope of ["all", "selected", "monetized"]) {
    for (const reminderMonetized of [true, false]) {
      const body = await call("telegram_details",
        {...details, settings: {...settings, scope, reminder_monetized: reminderMonetized}}, {args: {}});
      assert.deepEqual(body, {success: true, configured: true, upload: true, uploaded: false, scheduled: true,
        startup: false, scope, routes: 6, reminder: false, uploadReminder: true, reminderMonetized,
        minutes: 1, uploadMinutes: 525600});
    }
  }
  const disconnected = await call("telegram_details",
    {...details, configured: false, topics: {}, settings: {...settings, enabled: false}});
  assert.equal(disconnected.configured, false);
  assert.equal(disconnected.upload, false);
  assert.equal(disconnected.routes, 0);
});

test("Malformed native settings never become fallback choices", async () => {
  for (const patch of [{configured: "yes"}, {settings: []}, {topics: null}, {topics: []},
    {topics: {unrecognized: secret}}, {topics: {published: 1}}]) {
    await call("telegram_details", {...details, ...patch}, {expected: 502});
  }
  for (const patch of [{scope: secret}, {enabled: 1}, {startup: "false"}, {scheduled: undefined},
    {success: null}, {reminder: {}}, {upload_reminder: 1}, {reminder_monetized: undefined},
    {reminder_monetized: "false"}, {reminder_monetized: 1}, {minutes: 0}, {minutes: 1.5},
    {upload_minutes: 525601}, {upload_minutes: "1"}]) {
    await call("telegram_details", {...details, settings: {...settings, ...patch}}, {expected: 502});
  }
});

const recent = ["uploaded", "scheduled", "system", "reminder", "failure", "upload_reminder"]
  .map((kind, i) => ({kind, state: ["sent", "failed", "unknown", "sending", "skipped", "sent"][i], at: 1800000000 - i}));
const activity = {success: true, checked_at: 1800000001,
  upcoming: ["pending", "missing", "pending", "off", "failed", "sent", "unknown", "skipped", "sending"]
    .map(state => ({...extra, state})),
  recent: recent.map(row => ({...extra, ...row}))};

test("Activity counts pending and skipped upcoming rows separately and returns at most five safe deliveries in order", async () => {
  assert.deepEqual(await call("telegram_activity", activity),
    {success: true, upcoming: 2, skipped: 1, recent: recent.slice(0, 5)});
  assert.deepEqual(await call("telegram_activity", {...activity, upcoming: [], recent: []}),
    {success: true, upcoming: 0, skipped: 0, recent: []});
  assert.deepEqual(await call("telegram_activity", {...activity,
    upcoming: Array(50).fill({state: "skipped", reason: secret}), recent: []}),
    {success: true, upcoming: 0, skipped: 50, recent: []});
  assert.deepEqual(await call("telegram_activity", {...activity, upcoming: Array(50).fill({state: "pending"}),
    recent: recent.slice(5)}), {success: true, upcoming: 50, skipped: 0, recent: recent.slice(5)});
});

test("Activity rejects unknown labels, invalid seconds, malformed lists and oversized results", async () => {
  for (const patch of [{upcoming: null}, {upcoming: [null]}, {upcoming: [{state: secret}]},
    {upcoming: Array(51).fill({state: "pending"})}, {recent: Array(51).fill(recent[0])}, {recent: [null]},
    {recent: {}}, ...[{kind: secret}, {state: secret}, {state: "pending"}, {at: "1"}, {at: -1},
      {at: 1.5}, {at: 1800000000000}].map(row => ({recent: [{...recent[0], ...row}]}))]) {
    await call("telegram_activity", {...activity, ...patch}, {expected: 502});
  }
});

test("Only a missing or refused socket claims shared recovery", async () => {
  for (const failure of ["ENOENT", "ECONNREFUSED"]) {
    await call("telegram_status", {}, {failure, expected: 503});
  }
});

test("Host, SDK, cap and native failures preserve auth status without leaking text or starting recovery", async () => {
  for (const op of Object.keys(operations)) {
    for (const status of [401, 403, 404, 503]) {
      await call(op, {success: false, error: secret, engine_starting: true}, {status, expected: status});
    }
    for (const failure of ["session", "dispatch", "ECONNRESET", "timeout", "stream"]) {
      await call(op, extra, {failure, expected: 502});
    }
    for (const invalid of [null, [secret], secret, {success: false, error: secret}, {success: "true"}]) {
      await call(op, invalid, {expected: 502});
    }
    const valid = {telegram_status: {success: true, label: "Telegram · Upload on"},
      telegram_details: details, telegram_activity: activity}[op];
    await call(op, {...valid, padding: "x".repeat((op === "telegram_status" ? 4 : 256) * 1024)}, {expected: 502});
  }
});
