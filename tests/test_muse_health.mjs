// Run with Node 24. No network, native credentials, actual scheduler or SDK.
import {test} from "node:test";
import assert from "node:assert/strict";
import {createMuseHealth} from "../skills/ytfusion-operations/assets/native-space-reference/health/bridge.ts";
import {configureDaily} from "../skills/ytfusion-operations/assets/native-space-reference/health/schedule.ts";
import {installMuseHealth} from "../skills/ytfusion-operations/assets/native-space-reference/health/mount.ts";

const checkedAt = "2026-01-15T12:00:00.000Z";
const ready = {state: "ready", reason: "authenticated", checkedAt, dailyAllowed: false, dailyConfigured:false, useAllowed: false};
const plan = {enabled: false, time: "05:00", timeZone: "Asia/Jakarta", nextRunAt: null};
const owner = {requireOwner: async () => {}, check: async () => ready, use: async () => ready};

test("only the authenticated owner can see status or invoke host controls", async () => {
  let calls = 0;
  const action = async () => { calls++; };
  const api = createMuseHealth({
    requireOwner: async () => { throw new Error("private owner"); },
    check: action, use: action, recoverCold: action, checkDesktop: action,
    readSchedule: action, configureSchedule: action, beginSignIn: action,
  });
  for (const call of Object.values(api)) {
    await assert.rejects(call({enabled:true}), /^Error: Action unconfirmed\./);
  }
  assert.equal(calls, 0);
});

test("health and Desktop project fixed fields, never arbitrary host output", async () => {
  const api = createMuseHealth({...owner, check: async () => ({
    ...ready, lastDailyAt: checkedAt, renewUntil: "private", renewedAt: checkedAt,
    expiresAt: "private", cookie: "private", useAllowed: true,
  }), readSchedule: async () => ({...plan, id:"private"}),
    checkDesktop: async () => ({online:true, control:false, transfer:"true", email:"private"})});
  const row = await api.checkMuseHealth();
  assert.equal(row.daily.lastRunAt, checkedAt);
  assert.equal(row.daily.enabled, false);
  assert.equal(row.daily.available, false);
  assert.equal(api.setMuseDailyHealth, undefined);
  assert.equal(row.useAllowed, true);
  assert.equal(row.dailyAllowed, false);
  assert.doesNotMatch(JSON.stringify(row), /private/);
  assert.deepEqual(await api.checkMuseDesktop(), {online:true, control:false, transfer:null});
  const missing = createMuseHealth(owner);
  assert.equal(missing.checkMuseDesktop, undefined);
  assert.equal(missing.reconnectMuseHealth, undefined);
  assert.equal((await missing.getMuseHealth()).daily.enabled, null);
});

test("only on-use confirmed engine_cold can recover, with fresh post-recovery verification", async () => {
  let boots = 0, uses = 0;
  let native = {state:"cold", reason:"engine_cold", checkedAt};
  const api = createMuseHealth({...owner, check: async () => native,
    use: async () => { uses++; return native; },
    recoverCold: async () => {
      boots++;
      native = {state:"sign_in", reason:"session_expired", checkedAt};
      return "ready";
    }});
  assert.equal((await api.checkMuseHealth()).state, "offline");
  assert.equal(boots, 0);
  const reads = await Promise.all([api.useMuseHealth(), api.useMuseHealth(), api.getMuseHealth()]);
  assert.deepEqual(reads.map(row => row.state), Array(3).fill("needs-sign-in"));
  assert.equal(uses, 2);
  for (const [state, reason, expected] of [
      ["cold", "service_unavailable", "unknown"], ["blocked", "service_unavailable", "blocked"],
      ["stopped", "owner_stopped", "stopped"], ["ready", "private", "unknown"]]) {
    native = {state, reason, checkedAt};
    const row = await api.useMuseHealth();
    assert.equal(row.state, expected);
    assert.doesNotMatch(JSON.stringify(row), /private/);
  }
  assert.equal(boots, 1);
});

test("reconnect requires fresh sign-in status and cannot double dispatch", async () => {
  let attempts = 0;
  let native = ready;
  const api = createMuseHealth({...owner, check: async () => native,
    beginSignIn: async () => { attempts++; native = ready; }});
  await api.reconnectMuseHealth();
  assert.equal(attempts, 0);
  native = {state:"sign_in", reason:"session_rejected", checkedAt};
  assert.equal((await api.checkMuseHealth()).state, "needs-sign-in");
  assert.equal(attempts, 0);
  const [first, duplicate] = await Promise.allSettled([api.reconnectMuseHealth(), api.reconnectMuseHealth()]);
  assert.equal(first.value.state, "ready");
  assert.equal(duplicate.status, "rejected");
  assert.equal(attempts, 1);
});

function installation() {
  let pending = Promise.resolve();
  const changes = [];
  const schedule = {...plan};
  const policy = {...ready};
  const host = {
    exclusive: run => {
      const grant = pending.then(run);
      pending = grant.catch(() => {});
      return grant;
    },
    readSchedule: async () => schedule,
    readPolicy: async () => ({...policy}),
    requireApproval: async enabled => {changes.push("approve-" + enabled);},
    setScheduled: async enabled => {changes.push("schedule-" + enabled); schedule.enabled = enabled;},
    setPolicy: async op => {
      changes.push(op);
      policy.dailyConfigured = policy.dailyAllowed = policy.useAllowed = op === "enable-daily";
      return {...policy, state: policy.dailyAllowed ? "ready" : "disabled"};
    },
  };
  const space = () => createMuseHealth({...owner, check: host.readPolicy, readSchedule: host.readSchedule,
    configureSchedule: enabled => configureDaily(host, enabled)});
  return {host, changes, schedule, policy, space};
}

test("two Spaces share one daily schedule, approval and expiry, renewed only on explicit reauthorization", async () => {
  const {space, policy, changes} = installation();
  const [first, second] = await Promise.all([space(),space()].map(api => api.setMuseDailyHealth({enabled:true})));
  assert.equal(first.daily.enabled, true);
  assert.equal(second.dailyAllowed, true);
  assert.deepEqual(changes, ["approve-true", "schedule-true", "enable-daily"]);
  changes.length = 0;
  policy.dailyAllowed = policy.useAllowed = false;
  policy.reason = "policy_expired";
  const api = space();
  assert.equal((await api.checkMuseHealth()).dailyAllowed, false);
  assert.equal((await api.setMuseDailyHealth({enabled:true})).dailyAllowed, true);
  assert.deepEqual(changes, ["approve-true", "enable-daily"]);
  changes.length = 0;
  const after = await api.setMuseDailyHealth({enabled:false});
  assert.equal(after.daily.enabled, false);
  assert.equal(after.dailyAllowed, false);
  assert.deepEqual(changes, ["approve-false", "disable", "schedule-false"]);
});

test("external removal leaves daily renewal independently revocable; use-only is preserved", async () => {
  const {space, policy, schedule, changes} = installation();
  policy.dailyConfigured = policy.dailyAllowed = policy.useAllowed = true;
  await space().setMuseDailyHealth({enabled:false});
  assert.deepEqual(changes, ["approve-false", "disable"]);
  changes.length = 0;
  policy.useAllowed = true;
  schedule.enabled = true;
  const after = await space().setMuseDailyHealth({enabled:false});
  assert.equal(after.useAllowed, true);
  assert.deepEqual(changes, ["approve-false", "schedule-false"]);
});

test("a lost policy read cannot confirm revocation after external schedule removal", async () => {
  const {host, changes, space, policy} = installation();
  policy.dailyConfigured = true;
  const api = space();
  host.readPolicy = async () => ({state:"blocked", dailyAllowed:false, dailyConfigured:null});
  await assert.rejects(api.setMuseDailyHealth({enabled:false}));
  assert.deepEqual(changes, []);
  assert.equal(policy.dailyConfigured, true);
  const offline = createMuseHealth({...owner, check:async () => {throw new Error("lost");},
    readSchedule:host.readSchedule, configureSchedule:async () => changes.push("unconfirmed")});
  await assert.rejects(offline.setMuseDailyHealth({enabled:false}));
  assert.deepEqual(changes, ["unconfirmed"]);
});

test("reject unsupported inputs, unready login, ambiguous schedule and a changed plan during consent", async () => {
  const {space, schedule, policy, host, changes} = installation();
  const api = space();
  for (const payload of [{enabled:true,path:"private"}, {enabled:1}, null, Object.create({enabled:true})]) {
    await assert.rejects(api.setMuseDailyHealth(payload));
  }
  Object.assign(policy, {state:"sign_in", reason:"session_missing"});
  await assert.rejects(api.setMuseDailyHealth({enabled:true}));
  Object.assign(policy, ready);
  for (const invalid of [null, {...plan,time:"25:00"}, {...plan,timeZone:"not-valid"}]) {
    const invalidApi = createMuseHealth({...owner, readSchedule:async () => invalid,
      configureSchedule:async () => changes.push("invalid")});
    assert.equal((await invalidApi.checkMuseHealth()).daily.available, false);
    await assert.rejects(invalidApi.setMuseDailyHealth({enabled:true}));
  }
  host.requireApproval = async () => {schedule.time = "06:00";};
  await assert.rejects(api.setMuseDailyHealth({enabled:true}));
  assert.deepEqual(changes, []);
});

test("lost schedule response never grants renewal or retries blindly; cancellation disables first", async () => {
  const {space, schedule, host, changes, policy} = installation();
  const api = space();
  host.setScheduled = async () => { changes.push("lost"); schedule.enabled = true; throw new Error("private"); };
  await assert.rejects(api.setMuseDailyHealth({enabled:true}), /^Error: Action unconfirmed\./);
  assert.deepEqual(changes, ["approve-true", "lost"]);
  assert.equal(policy.dailyAllowed, false);
  await api.setMuseDailyHealth({enabled:true});
  assert.deepEqual(changes.slice(2), ["approve-true","enable-daily"]);
  await assert.rejects(api.setMuseDailyHealth({enabled:false}));
  assert.deepEqual(changes.slice(4), ["approve-false","disable","lost"]);
  const result = await api.checkMuseHealth();
  assert.equal(result.daily.enabled, true);
  assert.equal(result.dailyAllowed, false);
});

test("a scheduler or policy acknowledgement without readback is unconfirmed", async () => {
  const {host, changes, space, schedule} = installation();
  host.setScheduled = async () => {};
  await assert.rejects(space().setMuseDailyHealth({enabled:true}));
  assert.deepEqual(changes, ["approve-true"]);
  schedule.enabled = true;
  host.setPolicy = async () => ({...ready, dailyAllowed:true, useAllowed:true});
  await assert.rejects(space().setMuseDailyHealth({enabled:true}));
});

test("mount coalesces opening, checks after rejection, pauses hidden and disposes cleanly", async () => {
  const doc = Object.assign(new EventTarget(), {hidden:false});
  const page = Object.assign(new EventTarget(), {ownerDocument:doc, isConnected:true});
  const events = [];
  const calls = [];
  const api = createMuseHealth({...owner,
    use: async () => {calls.push("use"); return ready;},
    check: async () => {calls.push("check"); return ready;},
  });
  page.addEventListener("muse-health-update", event => events.push(event.detail.state));
  const destroy = installMuseHealth(page, api);
  await Promise.all([page.getMuseHealth(), page.checkMuseHealth()]);
  doc.dispatchEvent(new Event("muse-health-check"));
  await page.getMuseHealth();
  doc.hidden = true;
  doc.dispatchEvent(new Event("visibilitychange"));
  doc.dispatchEvent(new Event("muse-health-check"));
  doc.hidden = false;
  doc.dispatchEvent(new Event("visibilitychange"));
  await page.getMuseHealth();
  destroy();
  doc.dispatchEvent(new Event("visibilitychange"));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(calls, ["use", "check", "use"]);
  assert.deepEqual(events, Array(3).fill("ready"));
  assert.equal(page.getMuseHealth, undefined);
});

test("lost visibility read or action response clears stale Connected status without replay", async () => {
  const doc = Object.assign(new EventTarget(), {hidden:false});
  const page = Object.assign(new EventTarget(), {ownerDocument:doc, isConnected:true});
  const events = [];
  let attempts = 0;
  const api = createMuseHealth(owner);
  api.setMuseDailyHealth = async () => {attempts++; throw new Error("private");};
  page.addEventListener("muse-health-update", event => events.push(event.detail.state));
  const destroy = installMuseHealth(page, api);
  await page.getMuseHealth();
  api.useMuseHealth = async () => {throw new Error("private");};
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal((await page.getMuseHealth()).state, "unknown");
  await page.checkMuseHealth();
  await assert.rejects(page.setMuseDailyHealth({enabled:true}), /^Error: Action unconfirmed$/);
  assert.equal((await page.getMuseHealth()).daily.enabled, null);
  assert.equal(attempts, 1);
  assert.deepEqual(events, ["ready", "unknown", "ready", "unknown"]);
  destroy();
});

test("native 401 during an opening probe or schedule change reconciles once before showing Connected", async () => {
  for (const duringChange of [false, true]) {
    const doc = Object.assign(new EventTarget(), {hidden:false});
    const page = Object.assign(new EventTarget(), {ownerDocument:doc, isConnected:true});
    const events = [], calls = [];
    const pending = Promise.withResolvers();
    const api = {
      useMuseHealth: async () => { calls.push("use"); return duringChange ? ready : pending.promise; },
      setMuseDailyHealth: async () => { calls.push("change"); return pending.promise; },
      checkMuseHealth: async () => { calls.push("check"); return {state:"needs-sign-in"}; },
    };
    page.addEventListener("muse-health-update", event => events.push(event.detail.state));
    const destroy = installMuseHealth(page, api);
    if (duringChange) await page.getMuseHealth();
    events.length = 0;
    const waiting = duringChange ? page.setMuseDailyHealth({enabled:true}) : page.getMuseHealth();
    await Promise.resolve();
    doc.dispatchEvent(new Event("muse-health-check"));
    doc.dispatchEvent(new Event("muse-health-check"));
    assert.equal(calls.includes("check"), false);
    pending.resolve(ready);
    assert.equal((await waiting).state, "needs-sign-in");
    assert.equal((await page.getMuseHealth()).state, "needs-sign-in");
    assert.deepEqual(calls, duringChange ? ["use","change","check"] : ["use","check"]);
    assert.deepEqual(events, ["needs-sign-in"]);
    destroy();
  }
});
