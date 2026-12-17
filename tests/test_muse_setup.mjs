// Node 24. Synthetic owner checkpoints, no network, real accounts or tasks.
import {test} from "node:test";
import assert from "node:assert/strict";
import {createMuseSetup, installMuseSetup} from "../skills/ytfusion-operations/assets/native-space-reference/health/setup.ts";

const checkedAt = "2026-01-15T12:00:00.000Z";
const existing = {mode: "existing", checkedAt};
const milestones = {appAndSkills: true, service: true, accountsAndSpaces: true, finalChecks: true};
const owner = {requireOwner: async () => {}};
const read = evidence => createMuseSetup({...owner, readSetup: async () => evidence}).getMuseSetup();

test("each access checks the current owner before reading a setup checkpoint", async () => {
  let allowed = true, reads = 0;
  const api = createMuseSetup({
    requireOwner: async () => { if (!allowed) throw new Error("private host detail"); },
    readSetup: async () => { reads++; return existing; },
  });
  await api.getMuseSetup();
  allowed = false;
  await assert.rejects(api.getMuseSetup(), /^Error: Setup unavailable$/);
  assert.equal(reads, 1);
});

test("missing or stale evidence never turns an existing installation into a fresh setup", async () => {
  const row = await read({...existing, state: "ready", percent: 100,
    milestones: {service: "connected"}, activeSpaces: {quickActions: true}});
  assert.equal(row.mode, "existing");
  assert.equal(row.state, "review");
  assert.equal(row.percent, null);
  assert.equal(row.nextAction, "review-setup");
  assert.deepEqual(row.phases, Array(4).fill("unknown"));
  assert.equal(row.versions.spaces, null);
  assert.equal((await read({mode: "fresh", checkedAt})).percent, 0);
  for (const invalid of [null, {checkedAt}, {...existing, checkedAt: "invalid"}]) {
    const missing = await read(invalid);
    assert.equal(missing.state, "unknown");
    assert.equal(missing.percent, null);
  }
});

test("project only verified milestones, installed versions and a fixed same-task next action", async () => {
  const evidence = {
    ...existing, milestones: {appAndSkills: true, service: true, accountsAndSpaces: false},
    appRevision: "a".repeat(40), skillsRevision: "b".repeat(40),
    activeSpaces: {quickActions: true, upload: true, analytics: false, connections: false},
    task: {state: "needs-action", taskId: "setup_1-2", nextAction: "open-desktop",
      command: "private command", instructions: "private details"},
    installationId: "private binding", email: "private email", password: "private value",
  };
  const row = await read(evidence);
  assert.deepEqual(row, {
    ...existing, state: "needs-action", nextAction: "open-desktop", taskId: "setup_1-2",
    phases: ["verified", "verified", "pending", "unknown"], percent: 50,
    versions: {app: "aaaaaaaa", skills: "bbbbbbbb", spaces: 2},
  });
  const changed = await read({...evidence, task: {...evidence.task, nextAction: "private action"}});
  assert.equal(changed.nextAction, "open-task");
  const invalid = await read({...evidence, appRevision: "private", skillsRevision: "private",
    task: {...evidence.task, taskId: "../private"}});
  assert.equal(invalid.taskId, null);
  assert.equal(invalid.nextAction, "review-setup");
  assert.deepEqual(invalid.versions, {app: null, skills: null, spaces: 2});
  const completed = await read({...evidence, milestones, activeSpaces: undefined});
  assert.equal(completed.percent, 100);
  assert.equal(completed.state, "complete");
  assert.equal(completed.nextAction, null);
  assert.equal(completed.taskId, null);
});

test("unsupported setup stays unbound, mount is passive and old results cannot cross owners", async () => {
  const page = {isConnected: true};
  installMuseSetup(page, createMuseSetup(owner));
  assert.equal(page.getMuseSetup, undefined);
  let reads = 0, release;
  const dispose = installMuseSetup(page, {
    getMuseSetup() { reads++; return new Promise(resolve => { release = resolve; }); },
  });
  assert.equal(reads, 0);
  const pending = page.getMuseSetup();
  assert.equal(reads, 1);
  const disposeNew = installMuseSetup(page, createMuseSetup({...owner,
    readSetup: async () => { throw new Error("private read failure"); }}));
  dispose();
  release(await read({...existing, milestones}));
  assert.equal((await pending).state, "unknown");
  assert.equal((await page.getMuseSetup()).state, "unknown");
  installMuseSetup(page, {});
  assert.equal(page.getMuseSetup, undefined);
  disposeNew();
  assert.equal(page.getMuseSetup, undefined);
});
