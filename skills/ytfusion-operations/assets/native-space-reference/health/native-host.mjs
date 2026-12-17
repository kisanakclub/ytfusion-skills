// Privileged host only. Resolve these two paths from the locked assignment.
// Never expose this object, or the policy methods, to a Space client.
import {execFile} from 'node:child_process';
import {isAbsolute, join} from 'node:path';
import {promisify} from 'node:util';

const execute = promisify(execFile);

// Quick Actions and Connections share the existing general-purpose source.
// A Space slug is not a valid bootstrap-claim.py source.
export const HEALTH_BOOTSTRAP_SOURCE = 'manual';

function validRevision(value) {
    return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

export function bindNativeHealth(python, stateDir) {
    if (!isAbsolute(python) || !isAbsolute(stateDir)) throw new Error('Host paths required');
    const helper = join(stateDir, 'native_health.py');
    async function invoke(operation, revision) {
        try {
            const {stdout} = await execute(python, ['-I', helper, operation], {
                cwd: stateDir, timeout: 30000, maxBuffer: 8192,
                env: {PATH: '/usr/bin:/bin', ...(revision && {NATIVE_POLICY_REVISION:revision})},
                windowsHide: true,
            });
            const row = JSON.parse(stdout);
            if (typeof row?.state !== 'string' || typeof row.dailyAllowed !== 'boolean' ||
                typeof row.useAllowed !== 'boolean') throw new Error();
            return row;
        } catch {
            throw new Error('Native health check unavailable');
        }
    }
    return {
        check: () => invoke('check'),
        use: () => invoke('use'),
        readPolicy: () => invoke('inspect-policy'),
        setUsePolicy: (enabled, revision) => {
            if (typeof enabled !== 'boolean' || !validRevision(revision))
                throw new Error('Invalid renewal choice');
            return invoke(enabled ? 'approve-use' : 'revoke-use', revision);
        },
        setDevicePolicy: (enabled, revision) => {
            if (typeof enabled !== 'boolean' || !validRevision(revision))
                throw new Error('Invalid device choice');
            return invoke(enabled ? 'approve-device' : 'revoke-device', revision);
        },
        setPolicy: (operation, revision) => {
            if (operation === 'disable') return invoke('disable-daily');
            if (operation !== 'enable-daily' || !validRevision(revision))
                throw new Error('Invalid daily renewal choice');
            // A previous helper must reject this operation instead of applying
            // its legacy, unbound enable-daily command during a rolling upgrade.
            return invoke('approve-daily', revision);
        },
    };
}
