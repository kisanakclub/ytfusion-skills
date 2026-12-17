// Run with Node 24. No network, native credentials, actual scheduler or SDK.
import {test} from "node:test";
import assert from "node:assert/strict";
import {createMuseHealth} from "../skills/ytfusion-operations/assets/native-space-reference/health/bridge.ts";
import {configureDaily, midnightProposal} from "../skills/ytfusion-operations/assets/native-space-reference/health/schedule.ts";
import {installMuseHealth} from "../skills/ytfusion-operations/assets/native-space-reference/health/mount.ts";

const checkedAt = "2026-01-15T12:00:00.000Z";
const ready = {state: "ready", reason: "authenticated", checkedAt, dailyAllowed: false, dailyConfigured:false,
  useAllowed: false, renewalMode: "off"};
const plan = {enabled: false, time: "05:00", timeZone: "Asia/Jakarta", nextRunAt: null};
const owner = {requireOwner: async () => {}, check: async () => ready, use: async () => ready};

test("only the authenticated owner can see status or invoke host controls", async () => {
  let calls = 0;
  const action = async () => { calls++; };
  const api = createMuseHealth({
    requireOwner: async () => { throw new Error("private owner"); },
    check: action, use: action, recoverCold: action, checkDesktop: action,
    readSchedule: action, configureSchedule: action, beginSignIn: action,
    onUse: {exclusive:action, readPolicy:action, requireUseApproval:action, setUsePolicy:action,
      requireDeviceApproval:action, setDevicePolicy:action},
  });
  for (const call of Object.values(api)) {
    await assert.rejects(call({enabled:true}), /^Error: Action unconfirmed\./);
  }
  assert.equal(calls, 0);
});

test("health and Desktop project fixed fields, never arbitrary host output", async () => {
  const api = createMuseHealth({...owner, check: async () => ({
    ...ready, lastDailyAt: checkedAt, renewUntil: "private", renewedAt: checkedAt,
    expiresAt: "private", cookie: "private", useAllowed: true, renewalMode:"use", policyRevision:"private",
  }), readSchedule: async () => ({...plan, id:"private"}),
    checkDesktop: async () => ({online:true, control:false, transfer:"true", email:"private"})});
  const row = await api.checkMuseHealth();
  assert.equal(row.daily.lastAttemptAt, checkedAt);
  assert.equal(row.daily.lastRunAt, null);
  assert.equal(row.daily.enabled, false);
  assert.equal(row.daily.available, false);
  assert.equal(api.setMuseDailyHealth, undefined);
  assert.equal(api.setMuseUseHealth, undefined);
  assert.equal(api.setMuseDeviceHealth, undefined);
  assert.equal(row.useAvailable, false);
  assert.equal(row.renewalMode, "use");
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

function onUseInstallation() {
  let pending = Promise.resolve();
  const changes = [];
  const policy = {...ready, policyRevision:"a".repeat(64)};
  const check = async () => ({...policy});
  const onUse = {
    exclusive: run => {
      const grant = pending.then(run);
      pending = grant.catch(() => {});
      return grant;
    },
    readPolicy: check,
    requireUseApproval: async request => {
      changes.push(["approve", request.days, request.mode]);
      return true;
    },
    setUsePolicy: async (enabled, revision) => {
      assert.equal(revision, policy.policyRevision);
      changes.push(["apply",enabled]);
      policy.renewalMode = enabled ? "use" : "off";
      policy.useAllowed = enabled;
      policy.reason = "authenticated";
      return {...policy, state:enabled ? "ready" : "disabled"};
    },
  };
  const space = (extra = {}) => createMuseHealth({...owner, check, use:check, onUse, ...extra});
  return {onUse, policy, changes, space};
}

test("Renew on use needs no scheduler, deduplicates across Spaces and reports changes in the same panel", async () => {
  const {space, policy, changes} = onUseInstallation();
  const api = space();
  const doc = Object.assign(new EventTarget(), {hidden:false});
  const page = Object.assign(new EventTarget(), {ownerDocument:doc, isConnected:true});
  const updates = [], navigation = [];
  page.addEventListener("muse-health-update", event => updates.push(event.detail.renewalMode));
  const dispose = installMuseHealth(page, {...api, openMuseSystemStatus: (...args) => navigation.push(args)});
  assert.equal((await page.getMuseHealth()).useAvailable, true);
  assert.equal(page.setMuseDailyHealth, undefined);
  page.openMuseSystemStatus("ignored");
  assert.deepEqual(navigation, [[]]);
  const [enabled] = await Promise.all([page.setMuseUseHealth({enabled:true}), space().setMuseUseHealth({enabled:true})]);
  assert.deepEqual(changes, [["approve",90,"off"], ["apply",true]]);
  assert.equal(enabled.renewalMode, "use");
  assert.equal(enabled.daily.enabled, null);
  assert.equal(enabled.dailyConfigured, false);
  assert.equal(enabled.useAllowed, true);
  assert.equal(Object.hasOwn(enabled, "policyRevision"), false);
  Object.assign(policy, {reason:"policy_expired", useAllowed:false});
  assert.equal((await page.setMuseUseHealth({enabled:true})).useAllowed, true);
  assert.equal((await page.setMuseUseHealth({enabled:false})).renewalMode, "off");
  assert.deepEqual(changes.slice(2), [["approve",90,"use"],["apply",true],["approve",0,"use"],["apply",false]]);
  assert.deepEqual(updates, ["off","use","use","off"]);
  dispose();
  assert.equal(page.setMuseUseHealth, undefined);
  assert.equal(page.openMuseSystemStatus, undefined);
});

test("unverified, conflicting and offline use policy choices fail before the approval prompt", async () => {
  const {space, onUse, policy, changes} = onUseInstallation();
  assert.equal(space({onUse:{...onUse,requireUseApproval:null}}).setMuseUseHealth, undefined);
  for (const input of [{enabled:true,days:99}, {enabled:1}, null]) await assert.rejects(space().setMuseUseHealth(input));
  for (const readSchedule of [async () => null, async () => ({...plan,enabled:true})]) {
    const api = space({readSchedule});
    assert.equal((await api.getMuseHealth()).useAvailable, false);
    await assert.rejects(api.setMuseUseHealth({enabled:true}));
  }
  for (const bad of [{renewalMode:null}, {dailyConfigured:null}, {state:"cold",reason:"engine_cold"},
      {state:"sign_in",reason:"session_expired"}, {renewalMode:"daily",dailyConfigured:true}]) {
    Object.assign(policy, ready, bad);
    const api = space();
    assert.equal((await api.getMuseHealth()).useAvailable, false);
    for (const enabled of [true,false]) await assert.rejects(api.setMuseUseHealth({enabled}));
  }
  assert.deepEqual(changes, []);
});

test("owner confirmation is session-bound and a reply never replaces readback", async () => {
  const {space, onUse, policy, changes} = onUseInstallation();
  onUse.requireUseApproval = async () => false;
  await assert.rejects(space().setMuseUseHealth({enabled:true}));
  onUse.requireUseApproval = async () => { policy.policyRevision = "c".repeat(64); return true; };
  await assert.rejects(space().setMuseUseHealth({enabled:true}));
  onUse.requireUseApproval = async () => true;
  let ownerChecks = 0;
  await assert.rejects(space({requireOwner:async () => {
    if (++ownerChecks > 1) throw new Error("Owner changed");
  }}).setMuseUseHealth({enabled:true}));
  assert.deepEqual(changes, []);
  onUse.setUsePolicy = async () => ({...ready, renewalMode:"use", useAllowed:true});
  await assert.rejects(space().setMuseUseHealth({enabled:true}));
});

const future = () => new Date(Date.now() + 7 * 86400000).toISOString();

test("new permission can renew immediately, without re-enrolling, retrying or losing warnings", async () => {
  for (const reason of ["enabled","renewed","renewal_unavailable","device_unavailable"]) {
    const {space, policy, onUse} = onUseInstallation();
    const enroll = onUse.setUsePolicy;
    onUse.setUsePolicy = async (...args) => {
      await enroll(...args);
      Object.assign(policy,{renewUntil:future(), renewedAt:reason === "renewed" ? checkedAt : null});
      return {...policy,reason};
    };
    let uses = 0;
    const api = space({use:async () => {
      uses++;
      policy.renewedAt = checkedAt;
      return {...policy,reason:"renewed"};
    }});
    const result = await api.setMuseUseHealth({enabled:true});
    if (reason.endsWith("unavailable")) assert.equal(result.reason, reason);
    else assert.equal(result.renewedAt, checkedAt);
    await api.setMuseUseHealth({enabled:true});
    assert.equal(uses, reason === "enabled" ? 1 : 0);
  }
});

function deviceInstallation() {
  const fixture = onUseInstallation();
  const {policy, changes, onUse} = fixture;
  Object.assign(policy, {renewalMode:"use", useAllowed:true, renewUntil:future(),
    deviceSupported:true, deviceEnabled:false, deviceKey:"private"});
  onUse.requireDeviceApproval = async request => {
    changes.push(["confirm",request]);
    return true;
  };
  onUse.setDevicePolicy = async (enabled, revision) => {
    assert.equal(revision,policy.policyRevision);
    changes.push(["apply",enabled]);
    policy.deviceEnabled = enabled;
    return {...policy,reason:enabled ? "enabled" : "authenticated"};
  };
  return fixture;
}

test("separate device approval is bound to the current deadline, shared across Spaces and revocable", async () => {
  const {space, changes, policy} = deviceInstallation();
  const api = space({readSchedule:async () => plan});
  const {renewUntil,policyRevision} = policy;
  assert.equal((await api.getMuseHealth()).deviceAvailable, true);
  const [row] = await Promise.all([api.setMuseDeviceHealth({enabled:true}), space().setMuseDeviceHealth({enabled:true})]);
  assert.equal(row.deviceEnabled,true);
  assert.equal(row.renewUntil,renewUntil);
  assert.doesNotMatch(JSON.stringify(row),/private|policyRevision|deviceKey|deviceSupported/);
  const revoked = await api.setMuseDeviceHealth({enabled:false});
  assert.equal(revoked.deviceEnabled,false);
  assert.equal(revoked.useAllowed,true);
  assert.equal(revoked.renewUntil,renewUntil);
  assert.deepEqual(changes,[
    ["confirm",{enabled:true,mode:"use",renewUntil,policyRevision}],["apply",true],
    ["confirm",{enabled:false,mode:"use",renewUntil,policyRevision}],["apply",false],
  ]);
});

test("device changes need supported and active on-use consent with no schedule conflict", async () => {
  const {space, policy, changes, onUse} = deviceInstallation();
  for (const name of Object.keys(onUse)) {
    assert.equal(space({onUse:{...onUse,[name]:null}}).setMuseDeviceHealth,undefined);
  }
  for (const input of [null, {enabled:"yes"}, {enabled:true,renewUntil:future()}])
    await assert.rejects(space().setMuseDeviceHealth(input));
  for (const readSchedule of [async () => null, async () => ({...plan,enabled:true})]) {
    const api = space({readSchedule});
    assert.equal((await api.getMuseHealth()).deviceAvailable,false);
    await assert.rejects(api.setMuseDeviceHealth({enabled:true}));
  }
  const baseline = {...policy};
  for (const invalid of [{renewalMode:"off",useAllowed:false},
      {renewalMode:"daily",dailyConfigured:true,dailyAllowed:true}, {useAllowed:false},
      {renewUntil:null}, {renewUntil:"1970-01-01T00:00:00Z"}, {deviceSupported:false},
      {deviceEnabled:"true"}, {state:"sign_in",reason:"session_expired"}]) {
    Object.assign(policy,baseline,invalid);
    const api = space();
    assert.equal((await api.getMuseHealth()).deviceAvailable,false);
    await assert.rejects(api.setMuseDeviceHealth({enabled:true}));
  }
  Object.assign(policy,baseline,{policyRevision:"invalid"});
  await assert.rejects(space().setMuseDeviceHealth({enabled:true}));
  assert.deepEqual(changes,[]);
});

test("device changes fail closed on refusal, reassignment, stale policy or unconfirmed readback", async () => {
  for (const override of [{policyRevision:"c".repeat(64)}, {renewUntil:future().replace(/^\d{4}/,"2099")},
      {deviceSupported:false}, {deviceEnabled:true}, {useAllowed:false}]) {
    const {space, changes, policy, onUse} = deviceInstallation();
    onUse.requireDeviceApproval = async () => { Object.assign(policy,override); return true; };
    await assert.rejects(space().setMuseDeviceHealth({enabled:true}));
    assert.deepEqual(changes,[]);
  }
  const {space, onUse, changes, policy} = deviceInstallation();
  onUse.requireDeviceApproval = async () => false;
  await assert.rejects(space().setMuseDeviceHealth({enabled:true}));
  onUse.requireDeviceApproval = async () => true;
  let owners = 0;
  await assert.rejects(space({requireOwner:async () => {
    if (++owners > 1) throw new Error("private");
  }}).setMuseDeviceHealth({enabled:true}));
  assert.deepEqual(changes,[]);
  onUse.setDevicePolicy = async () => ({...policy,deviceEnabled:true});
  await assert.rejects(space().setMuseDeviceHealth({enabled:true}));
});

test("expired trusted device can restore on use without exposing consent controls or a secret", async () => {
  const {space,policy} = deviceInstallation();
  policy.deviceEnabled = true;
  const api = space({onUse:undefined,
    check:async () => ({...policy,state:"sign_in",reason:"session_expired",useAllowed:false,renewUntil:null}),
    use:async () => ({...policy,reason:"restored",renewedAt:checkedAt})});
  const expired = await api.checkMuseHealth();
  assert.equal(expired.state,"needs-sign-in");
  assert.equal(expired.deviceEnabled,true);
  assert.equal(expired.deviceAvailable,false);
  assert.equal(expired.useAllowed,false);
  assert.equal(api.setMuseDeviceHealth,undefined);
  const restored = await api.useMuseHealth();
  assert.equal(restored.reason,"restored");
  assert.equal(restored.state,"ready");
  assert.doesNotMatch(JSON.stringify([expired,restored]),/deviceKey|private|policyRevision/);
  Object.assign(policy,{deviceEnabled:false, reason:"device_unavailable"});
  assert.equal((await space().getMuseHealth()).reason,"device_unavailable");
});

function installation() {
  let pending = Promise.resolve();
  const changes = [];
  const schedule = midnightProposal();
  const policy = {...ready, policyRevision:"a".repeat(64)};
  const host = {
    exclusive: run => {
      const grant = pending.then(run);
      pending = grant.catch(() => {});
      return grant;
    },
    readSchedule: async () => schedule,
    readPolicy: async () => ({...policy}),
    requireApproval: async (enabled, _plan, revision) => {
      if (enabled) assert.equal(revision, policy.policyRevision);
      changes.push("approve-" + enabled);
      return true;
    },
    setScheduled: async enabled => {changes.push("schedule-" + enabled); schedule.enabled = enabled;},
    setPolicy: async (op, revision) => {
      if (op === "enable-daily" && revision !== policy.policyRevision)
        throw new Error("Session changed");
      changes.push(op);
      policy.dailyConfigured = policy.dailyAllowed = policy.useAllowed = op === "enable-daily";
      policy.renewalMode = policy.dailyConfigured ? "daily" : "off";
      return {...policy, state: policy.dailyAllowed ? "ready" : "disabled"};
    },
  };
  const space = () => createMuseHealth({...owner, check: host.readPolicy, readSchedule: host.readSchedule,
    configureSchedule: enabled => configureDaily(host, enabled)});
  return {host, changes, schedule, policy, space};
}

test("two Spaces share one daily schedule, approval and expiry, renewed only on explicit reauthorization", async () => {
  const {space, policy, changes} = installation();
  const initial = await space().checkMuseHealth();
  assert.equal(initial.daily.enabled, false);
  assert.equal(initial.daily.nextRunAt, null);
  assert.deepEqual(changes, []);
  const [first, second] = await Promise.all([space(),space()].map(api => api.setMuseDailyHealth({enabled:true})));
  assert.equal(first.daily.enabled, true);
  assert.equal(first.daily.time, "00:00");
  assert.equal(first.daily.timeZone, "Asia/Jakarta");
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
  policy.renewalMode = "daily";
  await space().setMuseDailyHealth({enabled:false});
  assert.deepEqual(changes, ["approve-false", "disable"]);
  changes.length = 0;
  policy.useAllowed = true;
  policy.renewalMode = "use";
  schedule.enabled = true;
  const after = await space().setMuseDailyHealth({enabled:false});
  assert.equal(after.useAllowed, true);
  assert.deepEqual(changes, ["approve-false", "schedule-false"]);
});

test("a daily approval cannot replace a concurrent use-only policy", async () => {
  const {space, host, changes, policy} = installation();
  host.requireApproval = async () => { policy.renewalMode = "use"; policy.useAllowed = true; return true; };
  await assert.rejects(space().setMuseDailyHealth({enabled:true}));
  assert.equal((await space().getMuseHealth()).daily.available, false);
  assert.deepEqual(changes, []);
});

test("daily authorization stays bound to the approved session while the scheduler is running", async () => {
  const {space, host, changes, schedule, policy} = installation();
  const api = space();
  const revision = policy.policyRevision;
  host.setScheduled = async enabled => {
    schedule.enabled = enabled;
    policy.policyRevision = "b".repeat(64);
  };
  const apply = host.setPolicy;
  const revisions = [];
  host.setPolicy = (op, expected) => { revisions.push(expected); return apply(op, expected); };
  await assert.rejects(api.setMuseDailyHealth({enabled:true}));
  assert.deepEqual(revisions, [revision]);
  assert.deepEqual(changes, ["approve-true"]);
  const current = await api.checkMuseHealth();
  assert.equal(current.daily.enabled, true);
  assert.equal(current.dailyAllowed, false);
  assert.equal(current.renewalMode, "off");
  assert.equal(Object.hasOwn(current, "policyRevision"), false);
});

test("missing revisions and declined approvals leave the scheduler untouched", async () => {
  const {space, host, changes, policy} = installation();
  for (const revision of [undefined, "", "unverified"]) {
    policy.policyRevision = revision;
    await assert.rejects(space().setMuseDailyHealth({enabled:true}));
  }
  policy.policyRevision = "b".repeat(64);
  host.requireApproval = async () => false;
  await assert.rejects(space().setMuseDailyHealth({enabled:true}));
  assert.deepEqual(changes, []);
});

test("a lost policy read cannot confirm revocation after external schedule removal", async () => {
  const {host, changes, space, policy} = installation();
  policy.dailyConfigured = true;
  policy.renewalMode = "daily";
  const api = space();
  host.readPolicy = async () => ({state:"blocked", dailyAllowed:false, dailyConfigured:null});
  await assert.rejects(api.setMuseDailyHealth({enabled:false}));
  assert.deepEqual(changes, []);
  assert.equal(policy.dailyConfigured, true);
  const offline = createMuseHealth({...owner, check:async () => {throw new Error("lost");},
    readSchedule:host.readSchedule, configureSchedule:async () => changes.push("unconfirmed")});
  await assert.rejects(offline.setMuseDailyHealth({enabled:false}));
  assert.deepEqual(changes, []);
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
  host.requireApproval = async () => {schedule.time = "06:00"; return true;};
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
