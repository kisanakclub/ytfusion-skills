import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile, execFileSync} from 'node:child_process';
import {promisify} from 'node:util';
import {copyFile, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {bindNativeHealth, HEALTH_BOOTSTRAP_SOURCE} from '../skills/ytfusion-operations/assets/native-space-reference/health/native-host.mjs';
import {createMuseHealth} from '../skills/ytfusion-operations/assets/native-space-reference/health/bridge.ts';
import {installConnectionsTransport} from '../skills/ytfusion-operations/assets/native-space-reference/connections/transport.js';
import {bindNativeConnectionChecks} from '../skills/ytfusion-operations/assets/native-space-reference/connections/native-host.mjs';
import {installMuseSetup} from '../skills/ytfusion-operations/assets/native-space-reference/health/setup.ts';

test('Quick Actions and Connections share one real cold claim without starting a service', async t => {
    const dir = await mkdtemp(join(tmpdir(), 'health-claim-'));
    t.after(() => rm(dir, {recursive:true, force:true}));
    const helper = fileURLToPath(new URL('../skills/ytfusion-operations/assets/native-space-reference/host/bootstrap-claim.py', import.meta.url));
    const reports = [], dispatched = [];
    const run = promisify(execFile);
    const cold = async () => ({state:'cold', reason:'engine_cold', checkedAt:new Date().toISOString()});
    const space = () => createMuseHealth({
        requireOwner: async () => {}, check:cold, use:cold,
        async recoverCold() {
            const {stdout} = await run('python3', ['-I', helper, 'claim', HEALTH_BOOTSTRAP_SOURCE], {
                encoding:'utf8', env:{PATH:process.env.PATH, BOOTSTRAP_STATE_DIR:dir},
            });
            const result = JSON.parse(stdout);
            reports.push(result.result);
            if (result.result === 'claimed') dispatched.push(result.claim_id);
            return result.state;
        },
    });
    const quick = space(), connections = space();
    assert.equal((await quick.checkMuseHealth()).state, 'offline');
    assert.deepEqual(reports, []);
    const rows = await Promise.all([quick.useMuseHealth(), connections.useMuseHealth()]);
    assert.deepEqual(rows.map(row => row.state), ['starting', 'starting']);
    assert.deepEqual(reports.sort(), ['claimed', 'coalesced']);
    assert.equal(dispatched.length, 1);
    assert.ok(dispatched[0]);
    await writeFile(join(dir, 'native-health.stopped'), '');
    assert.equal((await quick.useMuseHealth()).state, 'blocked');
    assert.equal(reports.at(-1), 'blocked');
    assert.equal(dispatched.length, 1);
});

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

test('only the owner can explicitly check one saved target, summaries read counts only', async () => {
    let allowed = false, fail = false;
    const calls = [];
    const checkedAt = '2026-12-17T00:13:30.000Z';
    const channel = {total:2, checked:1, verified:1, oldestAt:checkedAt};
    const drive = {total:1, checked:0, verified:0, oldestAt:null};
    const actions = bindNativeConnectionChecks({
        requireOwner:async () => { if (!allowed) throw new Error('private'); },
        nativeRequest:async (path, options) => {
            calls.push([path,options]);
            if (fail) throw {status:401,detail:'private'};
            if (options.method === 'GET') return {channel:{...channel,owner:'private'},drive,raw:'private'};
            return {...JSON.parse(options.body), checkedAt, state:'verified', raw:'private'};
        },
    });
    const ownerDocument = new EventTarget();
    const page = {id:'connectionsPage',ownerDocument};
    const quick = {ownerDocument,isConnected:true};
    const base = {inventory:async () => ({}), exportConnection:async () => ({})};
    installConnectionsTransport(page,base);
    assert.equal(page.canCheckConnection,false);
    const selection = {kind:'channel',id:'fixture'};
    const check = () => page.connectionsTransport('/api/connections/check',
        {method:'POST',body:JSON.stringify(selection)});
    await assert.rejects(check(),/Unsupported/);
    installConnectionsTransport(page,{...base, checkConnection:actions.checkConnection});
    const dispose = installMuseSetup(quick, {getMuseConnectionSummary:actions.getMuseConnectionSummary});
    assert.equal(page.canCheckConnection,true);
    assert.equal(quick.getMuseSetup,undefined);
    await assert.rejects(check(),/^Error: Connection check unavailable/);
    assert.equal(await quick.getMuseConnectionSummary(),null);
    allowed = true;
    for (const bad of [{...selection,kind:'client'}, {...selection,url:'private'},
            {kind:'drive',id:'arbitrary'}, {...selection,id:''}, {kind:'channel',id:'../other'},
            {kind:'channel',id:'x'.repeat(201)}, {kind:'channel',id:'a\\b'}]) {
        await assert.rejects(actions.checkConnection(bad),/^Error: Connection check unavailable/);
    }
    assert.equal(calls.length,0);
    assert.deepEqual(await quick.getMuseConnectionSummary(), {channel,drive});
    assert.deepEqual(calls, [['/api/connections/checks', {method:'GET'}]]);
    assert.deepEqual(await check(), {...selection, checkedAt, state:'verified'});
    assert.deepEqual(calls[1], ['/api/connections/check', {
        method:'POST',headers:{'Content-Type':'application/json','X-Requested-With':'YtFusion'},
        body:JSON.stringify(selection),
    }]);
    let rechecks = 0;
    ownerDocument.addEventListener('muse-health-check', () => { rechecks++; });
    fail = true;
    await assert.rejects(check(),{status:401});
    assert.equal(rechecks,1);
    for (let i=0; i<2; i++) assert.equal(await quick.getMuseConnectionSummary(),null);
    assert.equal(rechecks,2);
    assert.equal(calls.filter(([,o]) => o.method === 'POST').length,2);
    dispose();
    assert.equal(quick.getMuseConnectionSummary,undefined);
});
