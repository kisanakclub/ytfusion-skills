import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {copyFile, mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {bindNativeHealth} from '../skills/ytfusion-operations/assets/native-space-reference/health/native-host.mjs';
import {createMuseHealth} from '../skills/ytfusion-operations/assets/native-space-reference/health/bridge.ts';
import {installConnectionsTransport} from '../skills/ytfusion-operations/assets/native-space-reference/connections/transport.js';

test('private helper in an unassigned installation cannot become ready or accept arbitrary actions', async t => {
    const dir = await mkdtemp(join(tmpdir(), 'health-test-'));
    t.after(() => rm(dir, {recursive:true, force:true}));
    const python = execFileSync('python3', ['-I', '-c', 'import sys; print(sys.executable)'], {encoding:'utf8'}).trim();
    const native = bindNativeHealth(python, dir);
    const api = createMuseHealth({...native, requireOwner:async () => {}});
    assert.equal((await api.getMuseHealth()).state, 'unknown');
    await copyFile(new URL('../skills/ytfusion-operations/assets/native-space-reference/host/native_health.py', import.meta.url),
        join(dir, 'native_health.py'));
    const status = await api.useMuseHealth();
    assert.equal(status.state, 'blocked');
    assert.equal(status.reason, 'identity_unverified');
    assert.equal(JSON.stringify(status).includes(dir), false);
    assert.equal(api.setMuseDailyHealth, undefined);
    assert.equal(api.setMuseUseHealth, undefined);
    assert.equal(api.setMuseDeviceHealth, undefined);
    assert.equal(status.renewalMode, null);
    assert.equal((await native.readPolicy()).reason, 'identity_unverified');
    assert.throws(() => native.setUsePolicy(true));
    assert.throws(() => native.setUsePolicy('yes', 'f'.repeat(64)));
    assert.equal((await native.setUsePolicy(true, 'f'.repeat(64))).reason, 'identity_unverified');
    assert.throws(() => native.setDevicePolicy(true));
    assert.throws(() => native.setDevicePolicy(false, 'malformed'));
    assert.throws(() => native.setDevicePolicy('approve-device', 'f'.repeat(64)));
    for (const enabled of [true,false]) {
        assert.equal((await native.setDevicePolicy(enabled, 'f'.repeat(64))).reason, 'identity_unverified');
    }
    assert.throws(() => native.setPolicy('enable-use'));
    assert.throws(() => native.setPolicy('enable-daily'));
    assert.throws(() => native.setPolicy('enable-daily', 'malformed'));
    assert.equal((await native.setPolicy('enable-daily', 'a'.repeat(64))).reason, 'identity_unverified');
    assert.throws(() => native.setPolicy('login'));
    assert.throws(() => native.setPolicy('daily'));
});

test('only a native authentication error requests a fresh check, without replay', async () => {
    const page = {id:'connectionsPage', ownerDocument:new EventTarget()};
    let checks = 0, calls = 0;
    page.ownerDocument.addEventListener('muse-health-check', () => { checks++; });
    installConnectionsTransport(page, {
        inventory:async () => { calls++; throw {status:401}; },
        exportConnection:async () => { calls++; throw {status:502}; },
    });
    await assert.rejects(page.connectionsTransport('/api/connections', {}), {status:401});
    assert.deepEqual([checks,calls], [1,1]);
    await assert.rejects(page.connectionsTransport('/api/connections/export',
        {method:'POST',body:JSON.stringify({kind:'client',id:'fixture'})}), {status:502});
    assert.deepEqual([checks,calls], [1,2]);
});
