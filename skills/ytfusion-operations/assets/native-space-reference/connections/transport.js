// Bind private Space actions before loading the native Connections renderer.
export function installConnectionsTransport(page, actions) {
    if (!page || page.id !== 'connectionsPage') throw new Error('Connections page is missing.');
    if (typeof actions.inventory !== 'function' || typeof actions.exportConnection !== 'function') {
        throw new Error('Private Connections actions are unavailable.');
    }
    page.connectionsTransport = async (path, options) => {
        if (path === '/api/connections' && !options.method) {
            return actions.inventory();
        }
        if (path === '/api/connections/export' && options.method === 'POST') {
            const {kind, id} = JSON.parse(options.body);
            if (!['client', 'channel', 'drive'].includes(kind) ||
                typeof id !== 'string' || !id || new TextEncoder().encode(id).length > 1024) {
                throw new Error('Select one saved connection.');
            }
            return actions.exportConnection({kind, id});
        }
        throw new Error('Unsupported Connections action.');
    };
}
