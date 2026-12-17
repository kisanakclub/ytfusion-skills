// Node 24, synthetic host only. No SDK, scheduler, credentials or native work.
import {test} from "node:test";
import assert from "node:assert/strict";
import {createBeforeMuseWork, MuseWorkUnavailable} from
  "../skills/ytfusion-operations/assets/native-space-reference/health/work.ts";

const ready = {
  checkedAt: "2026-03-01T04:00:00Z", state: "ready", reason: "authenticated",
  renewalMode: "off", useAllowed: false, dailyAllowed: false, dailyConfigured: false,
};

test("accepted start and continuation each request use, regardless of renewal consent", async () => {
  const calls = [];
  let status = ready;
  const before = createBeforeMuseWork({
    requireOwner: async () => {},
    check: async () => { calls.push("check"); return ready; },
    use: async () => { calls.push("use"); return status; },
  });
  await before();
  status = {...ready, renewalMode: "use", useAllowed: true, reason: "renewed"};
  await before();
  status = {...ready, renewalMode: "use", reason: "policy_expired"};
  await before();
  assert.deepEqual(calls, ["use", "use", "use"]);
});

test("unavailable native work pauses once with a filtered reason and no agent or retry", async () => {
  let uses = 0, unexpected = 0, status;
  const forbidden = async () => { unexpected++; throw Error("private"); };
  const before = createBeforeMuseWork({
    requireOwner: async () => {},
    use: async () => { uses++; return status; },
    check: forbidden, recoverCold: forbidden, beginSignIn: forbidden,
    readSchedule: forbidden, configureSchedule: forbidden,
  });
  const cases = [
    ["cold", "engine_cold", "offline"],
    ["starting", "starting", "starting"],
    ["sign_in", "session_rejected", "needs-sign-in"],
    ["stopped", "owner_stopped", "stopped"],
    ["blocked", "active_work_present", "blocked"],
    ["ready", "private", "unknown"],
  ];
  for (const [state, reason, expected] of cases) {
    status = {...ready, state, reason, secret: "private"};
    await assert.rejects(before(), error => {
      assert.ok(error instanceof MuseWorkUnavailable);
      assert.equal(error.state, expected);
      assert.equal(error.reason, expected === "unknown" ? "state_unavailable" : reason);
      assert.doesNotMatch(JSON.stringify(error) + error.message, /private/);
      return true;
    });
  }
  assert.equal(uses, cases.length);
  assert.equal(unexpected, 0);
});

test("lost or unauthorized ownership blocks native work without disclosing host errors", async () => {
  let authorized = false, uses = 0;
  const before = createBeforeMuseWork({
    requireOwner: async () => { if (!authorized) throw Error("private"); },
    check: async () => ready,
    use: async () => { uses++; authorized = false; return ready; },
  });
  const denied = {name: "MuseWorkUnavailable", state: "unknown", reason: "state_unavailable"};
  await assert.rejects(before(), denied);
  assert.equal(uses, 0);
  authorized = true;
  await assert.rejects(before(), denied);
  assert.equal(uses, 1);
});
