// In-memory owner and fake browser only. Run with Node 24.
import {test} from "node:test";
import assert from "node:assert/strict";
import {createMuseHealth} from "../skills/ytfusion-operations/assets/native-space-reference/health/bridge.ts";
import {installMuseHealth} from "../skills/ytfusion-operations/assets/native-space-reference/health/mount.ts";

const checkedAt = "2026-01-15T12:00:00.000Z";
const ready = {state:"ready", reason:"authenticated", checkedAt, dailyAllowed:false,
  dailyConfigured:false, useAllowed:true, renewalMode:"use"};
const starting = {...ready, state:"starting", reason:"starting"};

function mount(t, api) {
  const doc = Object.assign(new EventTarget(), {hidden:false});
  const page = Object.assign(new EventTarget(), {ownerDocument:doc, isConnected:true});
  const events = [];
  page.addEventListener("muse-health-update", event => events.push(event.detail.reason));
  const dispose = installMuseHealth(page, api);
  t.after(dispose);
  function hidden(value) {
    doc.hidden = value;
    doc.dispatchEvent(new Event("visibilitychange"));
  }
  return {page, hidden, events, dispose};
}

test("legacy hosts without an on-use action still check the session passively", async t => {
  let count = 0;
  const {page} = mount(t, {checkMuseHealth:async () => {count++; return ready;}});
  assert.equal((await page.getMuseHealth()).state, "ready");
  assert.equal(count, 1);
});

test("cold opening waits passively, then finishes one approved use without a scheduler or toggle", async t => {
  t.mock.timers.enable({apis:["setTimeout"]});
  const calls = [];
  let cold = true, warming = true;
  const api = createMuseHealth({
    requireOwner: async () => {},
    use: async () => {
      calls.push("use");
      return cold ? {...ready, state:"cold", reason:"engine_cold"} :
        {...ready, reason:"renewed", renewedAt:checkedAt};
    },
    recoverCold: async () => { calls.push("recover"); cold = false; return "starting"; },
    check: async () => {
      calls.push("check");
      if (warming) { warming = false; return starting; }
      return ready;
    },
  });
  const {page, events} = mount(t, api);
  assert.equal((await page.getMuseHealth()).state, "starting");
  t.mock.timers.tick(5000);
  assert.equal((await page.getMuseHealth()).state, "starting");
  t.mock.timers.tick(5000);
  assert.equal((await page.getMuseHealth()).renewedAt, checkedAt);
  t.mock.timers.tick(30000);
  await page.getMuseHealth();
  assert.deepEqual(calls, ["use","recover","check","check","use"]);
  assert.deepEqual(events, ["starting","starting","renewed"]);
});

test("a passive recovery, revoked permission or an ordinary sign-in request cannot trigger renewal", async t => {
  t.mock.timers.enable({apis:["setTimeout"]});
  for (const result of [ready, {...ready,useAllowed:false}, {...ready,state:"needs-sign-in"}]) {
    let uses = 0, checks = 0;
    const passive = result === ready;
    const {page, dispose} = mount(t, {
      useMuseHealth: async () => { uses++; return passive ? ready : starting; },
      checkMuseHealth: async () => passive && ++checks === 1 ? starting : result,
    });
    await page.getMuseHealth();
    if (passive) assert.equal((await page.checkMuseHealth()).state, "starting");
    t.mock.timers.tick(5000);
    assert.equal(await page.getMuseHealth(), result);
    assert.equal(uses, 1);
    dispose();
  }
});

test("an expired cold opening can resume once only with confirmed device permission", async t => {
  t.mock.timers.enable({apis:["setTimeout"]});
  for (const deviceEnabled of [true, false, undefined]) {
    const calls = [];
    const expired = {...ready, state:"needs-sign-in", reason:"session_expired",
      useAllowed:false, deviceEnabled};
    const {page, dispose} = mount(t, {
      useMuseHealth: async () => {
        calls.push("use");
        return calls.length === 1 ? starting : expired;
      },
      checkMuseHealth: async () => { calls.push("check"); return expired; },
    });
    assert.equal(page.setMuseDeviceHealth, undefined);
    await page.getMuseHealth();
    t.mock.timers.tick(5000);
    assert.equal((await page.getMuseHealth()).state, "needs-sign-in");
    await page.checkMuseHealth();
    assert.deepEqual(calls, deviceEnabled ? ["use","check","use","check"] : ["use","check","check"]);
    dispose();
  }
});

test("device consent uses the same single pending change and teardown as other controls", async t => {
  const changes = [], pending = Promise.withResolvers();
  const {page, dispose} = mount(t, {
    useMuseHealth: async () => ready,
    setMuseDeviceHealth: async input => { changes.push(input); return pending.promise; },
  });
  await page.getMuseHealth();
  const change = page.setMuseDeviceHealth({enabled:true});
  await assert.rejects(page.setMuseDeviceHealth({enabled:false}), /Unavailable/);
  pending.resolve({...ready,deviceEnabled:true});
  assert.equal((await change).deviceEnabled, true);
  assert.deepEqual(changes, [{enabled:true}]);
  dispose();
  assert.equal(page.setMuseDeviceHealth, undefined);
});

test("returning during a passive check coalesces visibility changes before rendering", async t => {
  const calls = [], pending = Promise.withResolvers();
  const {page, hidden, events} = mount(t, {
    useMuseHealth: async () => { calls.push("use"); return {...ready,reason:"renewed"}; },
    checkMuseHealth: async () => { calls.push("check"); return pending.promise; },
  });
  await page.getMuseHealth();
  const check = page.checkMuseHealth();
  await Promise.resolve();
  hidden(true);
  hidden(false);
  hidden(false);
  assert.deepEqual(calls, ["use","check"]);
  pending.resolve(ready);
  assert.equal((await check).reason, "renewed");
  assert.deepEqual(calls, ["use","check","use"]);
  assert.deepEqual(events, ["renewed","renewed"]);
});

test("a hidden, detached or disposed panel drops pending use and stale poll results", async t => {
  t.mock.timers.enable({apis:["setTimeout"]});
  for (const action of ["hide","detach","dispose"]) {
    const calls = [], pending = Promise.withResolvers();
    const {page, hidden, events, dispose} = mount(t, {
      useMuseHealth: async () => { calls.push("use"); return starting; },
      checkMuseHealth: async () => { calls.push("check"); return pending.promise; },
    });
    await page.getMuseHealth();
    t.mock.timers.tick(5000);
    const poll = page.getMuseHealth();
    await Promise.resolve();
    hidden(true);
    hidden(false);
    if (action === "hide") hidden(true);
    if (action === "detach") page.isConnected = false;
    if (action === "dispose") dispose();
    pending.resolve(ready);
    assert.equal((await poll).state, "unknown");
    t.mock.timers.tick(30000);
    assert.deepEqual(calls, ["use","check"]);
    assert.deepEqual(events, ["starting"]);
    dispose();
  }
});

test("fresh passive returns stay quiet until expiry, stale age or a hidden rejection", async t => {
  t.mock.timers.enable({apis:["setTimeout","Date"], now:Date.parse(checkedAt)});
  let calls = 0;
  const {page, hidden} = mount(t, {
    useMuseHealth: async () => ({
      ...ready, useAllowed:false, renewalMode:"off", checkedAt:new Date().toISOString(),
      expiresAt:new Date(Date.now() + (++calls === 1 ? 10000 : 1800000)).toISOString(),
    }),
  });
  await page.getMuseHealth();
  async function foreground(ms, rejection = false) {
    hidden(true);
    t.mock.timers.tick(ms);
    if (rejection) page.ownerDocument.dispatchEvent(new Event("muse-health-check"));
    hidden(false);
    await page.getMuseHealth();
    return calls;
  }
  assert.equal(await foreground(5000), 1);
  assert.equal(await foreground(5000), 2);
  assert.equal(await foreground(60000), 3);
  assert.equal(await foreground(2000, true), 4);
  t.mock.timers.tick(3600000);
  assert.equal(calls, 4);
});

test("stalled transport or native probes release coalesced readers and discard late green results", async t => {
  t.mock.timers.enable({apis:["setTimeout","Date"], now:Date.parse(checkedAt)});
  for (const native of [false, true]) {
    const pending = Promise.withResolvers(), calls = [];
    const use = async () => ready;
    const check = async () => {
      calls.push("check");
      return calls.length === 1 ? pending.promise : {
        ...ready, state:native ? "sign_in" : "needs-sign-in", reason:"session_expired",
      };
    };
    const {page, events, dispose} = mount(t, native ?
      createMuseHealth({requireOwner:async () => {}, use, check}) :
      {useMuseHealth:use, checkMuseHealth:check});
    await page.getMuseHealth();
    let checks = 0, disposed = false;
    page.addEventListener("muse-health-checking", () => { checks++; });
    page.addEventListener("muse-health-dispose", () => { disposed = true; });
    const stalled = page.checkMuseHealth();
    assert.equal(page.checkMuseHealth(), stalled);
    await new Promise(resolve => setImmediate(resolve));
    t.mock.timers.tick(12000);
    assert.equal((await stalled).state, "unknown");
    assert.equal((await page.checkMuseHealth()).state, "needs-sign-in");
    pending.resolve(ready);
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(events, ["authenticated","state_unavailable","session_expired"]);
    assert.equal((await page.getMuseHealth()).state, "needs-sign-in");
    assert.equal(checks, 2);
    assert.equal(calls.length, 2);
    dispose();
    assert.equal(disposed, true);
  }
});
