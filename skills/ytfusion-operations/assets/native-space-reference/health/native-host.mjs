// Privileged host only. Resolve these two paths from the locked assignment.
// Never expose this object, or the policy methods, to a Space client.
import {execFile} from 'node:child_process';
import {isAbsolute, join} from 'node:path';
import {promisify} from 'node:util';

const execute = promisify(execFile);

export function bindNativeHealth(python, stateDir) {
    if (!isAbsolute(python) || !isAbsolute(stateDir)) throw new Error('Host paths required');
    const helper = join(stateDir, 'native_health.py');
    async function invoke(operation) {
        try {
            const {stdout} = await execute(python, ['-I', helper, operation], {
                cwd: stateDir, timeout: 30000, maxBuffer: 8192,
                env: {PATH: '/usr/bin:/bin'}, windowsHide: true,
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
        readPolicy: () => invoke('check'),
        setPolicy: operation => {
            if (operation !== 'enable-daily' && operation !== 'disable')
                throw new Error('Unsupported schedule action');
            return invoke(operation);
        },
    };
}
