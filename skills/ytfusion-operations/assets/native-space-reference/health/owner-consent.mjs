// Private host only. The trusted decision channel is independent of the Space
// viewer. Never export the binding, the lock or decision receipts to a client.
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {constants} from 'node:fs';
import {lstat, open} from 'node:fs/promises';
import {isAbsolute, join} from 'node:path';
import {bindNativeHealth} from './native-host.mjs';

// flock follows the inherited open file description. The parent retains the
// descriptor until the entire operation, including policy readback, is done.
// This must be a different lock from native_health.py's short session lock.
function acquire(python, fd) {
    return new Promise((resolve, reject) => {
        const child = spawn(python, ['-I', '-c',
            'import fcntl; fcntl.flock(3, fcntl.LOCK_EX | fcntl.LOCK_NB)'], {
            stdio: ['ignore', 'ignore', 'ignore', fd],
            env: {PATH: '/usr/bin:/bin'}, timeout: 5000, killSignal: 'SIGKILL',
        });
        child.once('error', reject);
        child.once('close', code => code === 0 ? resolve() : reject(new Error('Lock unavailable')));
    });
}

// All four Spaces, the daily adapter and the private operator must resolve
// this same owner-only directory on a local filesystem supporting flock.
export function createPolicyLock(python, stateDir) {
    if (!isAbsolute(python) || !isAbsolute(stateDir)) throw new Error('Host paths required');
    return async function exclusive(action) {
        const directory = await lstat(stateDir);
        if (!directory.isDirectory() || directory.uid !== process.getuid() || (directory.mode & 0o077))
            throw new Error('Private state required');
        const file = await open(join(stateDir, '.muse-policy.lock'), constants.O_CREAT | constants.O_RDWR |
            constants.O_NOFOLLOW | constants.O_NONBLOCK, 0o600);
        try {
            const info = await file.stat();
            if (!info.isFile() || info.uid !== process.getuid() || (info.mode & 0o077) || info.nlink !== 1)
                throw new Error('Private lock required');
            await acquire(python, file.fd);
            return await action();
        } finally {
            await file.close();
        }
    };
}

const promptLifetime = 90_000;

// IDs are stable, server-resolved assignment values. requireOwner must check
// this exact assignment and caller on every invocation. The authenticated
// receipt must come from the host channel, never a browser confirmation flag.
export async function bindOwnerConsent({python, stateDir, ownerId, installationId, deviceLabel,
    requireOwner, requestOwnerDecision}) {
    if (typeof requireOwner !== 'function' || typeof requestOwnerDecision !== 'function' ||
        typeof process.getuid !== 'function' || !constants.O_NOFOLLOW || !constants.O_NONBLOCK ||
        typeof python !== 'string' || !isAbsolute(python) || typeof stateDir !== 'string' || !isAbsolute(stateDir) ||
        ![ownerId, installationId, deviceLabel].every(value => typeof value === 'string' && value.trim()) ||
        deviceLabel.length > 100 || /[\p{Cc}\p{Cf}]/u.test(deviceLabel)) return undefined;
    const exclusive = createPolicyLock(python, stateDir);
    const native = bindNativeHealth(python, stateDir);
    async function verifyOwner() {
        // The bridge's requireOwner contract is void on success, throw on
        // denial. A mistakenly wired boolean predicate must never grant access.
        if (await requireOwner() !== undefined) throw new Error('Owner check unavailable');
    }
    try {
        await verifyOwner();
        await exclusive(async () => {});
    } catch { return undefined; }

    // The bridge keeps policyRevision private and checks it again before
    // applying this exact decision under the native session lock.
    async function confirm(action, title, message) {
        await verifyOwner();
        const requestId = randomUUID();
        const deadline = Date.now() + promptLifetime;
        const request = Object.freeze({requestId, action, deviceLabel, title, message,
            expiresAt: new Date(deadline).toISOString()});
        const controller = new AbortController();
        let timer;
        const timeout = new Promise(resolve => {
            timer = setTimeout(() => resolve(null), promptLifetime);
        });
        try {
            const receipt = await Promise.race([requestOwnerDecision(request, controller.signal), timeout]);
            if (receipt?.decision !== 'approve' || receipt.requestId !== requestId ||
                receipt.action !== action || receipt.ownerId !== ownerId ||
                receipt.installationId !== installationId) return false;
            await verifyOwner();
            return Date.now() < deadline;
        } finally {
            clearTimeout(timer);
            controller.abort();
        }
    }
    return {
        exclusive, readPolicy: native.readPolicy, setUsePolicy: native.setUsePolicy,
        setDevicePolicy: native.setDevicePolicy,
        requireUseApproval: ({enabled}) => enabled
            ? confirm('renew-on', 'Allow renewal',
                'Izinkan Renew on use selama 90 hari untuk sesi YtFusion yang masih valid. Tidak ada jadwal baru atau izin pemulihan sesi yang sudah habis.')
            : confirm('renew-off', 'Turn off renewal',
                'Matikan Renew on use dan cabut izin pemulihan di Muse ini. Sesi saat ini tetap bisa digunakan.'),
        requireDeviceApproval: ({enabled, renewUntil}) => enabled
            ? confirm('trust-on', 'Trust this Muse',
                'Izinkan pemulihan sesi YtFusion yang kedaluwarsa di Muse ini saat dipakai hingga ' + renewUntil + '. Batas izin tetap sama.')
            : confirm('trust-off', 'Turn off recovery',
                'Cabut izin pemulihan sesi di Muse ini. Renew on use tetap aktif hingga ' + renewUntil + '.'),
    };
}
