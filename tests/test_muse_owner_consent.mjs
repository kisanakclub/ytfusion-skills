// Run with Node 24 on a local filesystem. No SDK, user state or actual login.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {chmod, mkdtemp, rm, symlink, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createMuseHealth} from '../skills/ytfusion-operations/assets/native-space-reference/health/bridge.ts';
import {bindNativeHealth} from '../skills/ytfusion-operations/assets/native-space-reference/health/native-host.mjs';
import {bindOwnerConsent, createPolicyLock} from '../skills/ytfusion-operations/assets/native-space-reference/health/owner-consent.mjs';

const python = execFileSync('python3', ['-I', '-c', 'import sys; print(sys.executable)'], {encoding:'utf8'}).trim();
const assignment = {ownerId:'owner', installationId:'installation', deviceLabel:'Synthetic Muse'};
const approve = ({requestId, action}) => ({requestId, action, decision:'approve',
    ownerId:assignment.ownerId, installationId:assignment.installationId});

async function installation(t) {
    const stateDir = await mkdtemp(join(tmpdir(), 'muse-test-'));
    t.after(() => rm(stateDir, {recursive:true, force:true}));
    await writeFile(join(stateDir, 'native_health.py'), `
import json, os, pathlib, sys
path = pathlib.Path("fixture.json")
data = json.loads(path.read_text()) if path.exists() else dict(
    checkedAt="2026-01-01T00:00:00Z", deviceSupported=True, deviceEnabled=False,
    dailyConfigured=False, dailyAllowed=False, useAllowed=False, renewalMode="off", policyRevision="a"*64)
operation = sys.argv[1]
if operation not in ("check", "use", "inspect-policy"):
    assert data["policyRevision"] == os.environ["NATIVE_POLICY_REVISION"]
    if operation in ("approve-use", "revoke-use"):
        enabled = operation == "approve-use"
        data.update(renewalMode="use" if enabled else "off", useAllowed=enabled, deviceEnabled=False,
                    renewUntil="2099-01-01T00:00:00Z" if enabled else None)
    else:
        assert operation in ("approve-device", "revoke-device")
        data["deviceEnabled"] = operation == "approve-device"
    data["policyRevision"] = chr(ord(data["policyRevision"][0])+1)*64
    path.write_text(json.dumps(data))
print(json.dumps(dict(data, state="disabled" if operation=="revoke-use" else "ready", reason="authenticated")))
`);
    const host = {python, stateDir, ...assignment, requireOwner:async () => {}};
    const native = bindNativeHealth(python, stateDir);
    const space = async requestOwnerDecision => createMuseHealth({
        ...native, requireOwner:host.requireOwner, onUse:await bindOwnerConsent({...host, requestOwnerDecision}),
    });
    return {host, space, native};
}

test('trusted decisions are distinct for renewal and recovery, with the same deadline', async t => {
    const {space} = await installation(t);
    const prompts = [];
    const api = await space(async request => { prompts.push(request); return approve(request); });
    const use = await api.setMuseUseHealth({enabled:true});
    assert.equal(use.useAllowed, true);
    assert.equal(use.deviceEnabled, false);
    const trust = await api.setMuseDeviceHealth({enabled:true});
    assert.equal(trust.deviceEnabled, true);
    assert.equal(trust.renewUntil, use.renewUntil);
    assert.equal((await api.setMuseDeviceHealth({enabled:false})).useAllowed, true);
    assert.equal((await api.setMuseUseHealth({enabled:false})).renewalMode, 'off');
    assert.deepEqual(prompts.map(row => row.action), ['renew-on', 'trust-on', 'trust-off', 'renew-off']);
    assert.equal(new Set(prompts.map(row => row.requestId)).size, 4);
    assert.ok(prompts.every(row => row.deviceLabel === assignment.deviceLabel));
    assert.match(prompts[0].message, /90 hari/);
    assert.ok(prompts[1].message.includes(use.renewUntil));
    assert.doesNotMatch(JSON.stringify(prompts), /policyRevision|[a-f]{64}|ownerId|installationId/);
    assert.doesNotMatch(JSON.stringify(trust), /policyRevision|requestId|ownerId|installationId/);
});

test('missing capabilities and insecure state do not expose controls', async t => {
    const {host, space} = await installation(t);
    assert.equal((await space()).setMuseUseHealth, undefined);
    const denied = await bindOwnerConsent({...host, requestOwnerDecision:approve,
        requireOwner:async () => { throw new Error('unauthorized'); }});
    assert.equal(denied, undefined);
    assert.equal(await bindOwnerConsent({...host, requestOwnerDecision:approve,
        requireOwner:async () => false}), undefined);
    await symlink('native_health.py', join(host.stateDir, '.muse-policy.lock'));
    assert.equal((await space(approve)).setMuseDeviceHealth, undefined);
    await chmod(host.stateDir, 0o755);
    await assert.rejects(createPolicyLock(python, host.stateDir)(() => assert.fail()), /Private state/);
});

test('denied, replayed and mismatched approvals leave the same policy intact', async t => {
    const {space, native} = await installation(t);
    let stale;
    const decide = [
        req => { stale = approve(req); return {...stale, decision:'deny'}; },
        () => stale, () => true, req => ({...approve(req), action:'trust-on'}),
        req => ({...approve(req), ownerId:'other'}), req => ({...approve(req), installationId:'other'}),
    ];
    const api = await space(req => decide.shift()(req));
    const before = await native.readPolicy();
    for (let i = decide.length; i; i--) await assert.rejects(api.setMuseUseHealth({enabled:true}));
    assert.equal(decide.length, 0);
    assert.deepEqual(await native.readPolicy(), before);
});

test('expired decision dismisses the trusted prompt and does not change policy', async t => {
    const {space, native} = await installation(t);
    let signal;
    const api = await space((req, abort) => {
        signal = abort;
        t.mock.method(Date, 'now', () => Date.parse(req.expiresAt));
        return approve(req);
    });
    const before = await native.readPolicy();
    await assert.rejects(api.setMuseUseHealth({enabled:true}));
    assert.equal(signal.aborted, true);
    assert.deepEqual(await native.readPolicy(), before);
});

test('independent Space and daily adapters cannot enter while confirmation is pending', async t => {
    const {host, space} = await installation(t);
    const another = await space(approve);
    const daily = createPolicyLock(python, host.stateDir);
    const first = await space(async req => {
        await assert.rejects(another.setMuseUseHealth({enabled:true}));
        await assert.rejects(daily(() => assert.fail()), /Lock unavailable/);
        return approve(req);
    });
    assert.equal((await first.setMuseUseHealth({enabled:true})).useAllowed, true);
    assert.equal(await daily(() => 'released'), 'released');
});
