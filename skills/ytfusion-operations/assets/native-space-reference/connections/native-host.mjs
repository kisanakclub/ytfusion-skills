// Privileged, per-installation adapter. The supplied nativeRequest owns the
// assigned Unix socket, trusted Origin, session, no-store and transport limits.
// Expose checkConnection to Connections and getMuseConnectionSummary to Quick
// Actions. Never expose nativeRequest to a viewer.
const states = new Set(['verified', 'sign_in_required', 'access_denied',
    'not_verified', 'unavailable', 'mismatch']);

function timestamp(value) {
    if (typeof value !== 'string' ||
        !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value) ||
        !Number.isFinite(Date.parse(value))) throw new Error();
    return new Date(value).toISOString();
}

function projectCounts({total, checked, verified, oldestAt}) {
    if (![total, checked, verified].every(Number.isSafeInteger) ||
        total < checked || checked < verified || verified < 0 || (!checked && oldestAt !== null)) {
        throw new Error();
    }
    return {total, checked, verified, oldestAt:checked ? timestamp(oldestAt) : null};
}

export function bindNativeConnectionChecks({requireOwner, nativeRequest}) {
    if (typeof requireOwner !== 'function' || typeof nativeRequest !== 'function') {
        throw new Error('Owner-only native transport required.');
    }
    async function owned(call) {
        try { if (await requireOwner() === false) throw new Error(); }
        catch { throw new Error('Connection check unavailable.'); }
        try { return await call(); }
        catch (error) {
            const safe = new Error('Connection check unavailable.');
            if (error?.status === 401 || error?.code === 'auth_not_ready') safe.status = 401;
            throw safe;
        }
    }
    return {
        checkConnection: input => owned(async () => {
            if (!input || !Object.hasOwn(input, 'kind') || !Object.hasOwn(input, 'id') ||
                Object.keys(input).length !== 2) throw new Error();
            const {kind, id} = input;
            if (!['channel', 'drive'].includes(kind) || typeof id !== 'string' || !id ||
                [...id].length > 200 || id.startsWith('.') || /[\/\\\0]/.test(id) || (kind === 'drive' && id !== 'drive')) {
                throw new Error();
            }
            const result = await nativeRequest('/api/connections/check', {
                method:'POST', headers:{'Content-Type':'application/json', 'X-Requested-With':'YtFusion'},
                body:JSON.stringify({kind, id}),
            });
            if (result.kind !== kind || result.id !== id || !states.has(result.state)) throw new Error();
            return {kind, id, state:result.state, checkedAt:timestamp(result.checkedAt)};
        }),
        getMuseConnectionSummary: () => owned(async () => {
            const {channel, drive} = await nativeRequest('/api/connections/checks', {method:'GET'});
            return {channel:projectCounts(channel), drive:projectCounts(drive)};
        }),
    };
}
