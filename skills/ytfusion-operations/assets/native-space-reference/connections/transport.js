// Bind private Space actions before loading the native Connections renderer.
export function installConnectionsTransport(page, actions) {
    if (!page || page.id !== 'connectionsPage') throw new Error('Connections page is missing.');
    if (typeof actions.inventory !== 'function' || typeof actions.exportConnection !== 'function') {
        throw new Error('Private Connections actions are unavailable.');
    }
    // Ask the shared service panel to recheck. Never resend the original call.
    async function invoke(call) {
        try {
            return await call();
        } catch (error) {
            if (error?.status === 401 || error?.code === 'auth_not_ready') {
                page.ownerDocument?.dispatchEvent(new Event('muse-health-check'));
            }
            throw error;
        }
    }
    page.canCheckConnection = typeof actions.checkConnection === 'function';
    page.connectionsTransport = async (path, options = {}) => {
        if (path === '/api/connections' && !options.method) {
            return invoke(() => actions.inventory());
        }
        if (path === '/api/connections/check' && options.method === 'POST' && page.canCheckConnection) {
            const selection = JSON.parse(options.body);
            if (!['channel', 'drive'].includes(selection?.kind) ||
                typeof selection.id !== 'string' || !selection.id || Object.keys(selection).length !== 2 ||
                new TextEncoder().encode(selection.id).length > 1024) {
                throw new Error('Select one saved channel or Drive workspace.');
            }
            return invoke(() => actions.checkConnection(selection));
        }
        if (path === '/api/connections/export' && options.method === 'POST') {
            const {kind, id} = JSON.parse(options.body);
            if (!['client', 'channel', 'drive'].includes(kind) ||
                typeof id !== 'string' || !id || new TextEncoder().encode(id).length > 1024) {
                throw new Error('Select one saved connection.');
            }
            return invoke(() => actions.exportConnection({kind, id}));
        }
        throw new Error('Unsupported Connections action.');
    };
}
