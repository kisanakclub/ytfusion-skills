# Native Add Channel with a Desktop client

Use native Channel Manager → Add Channel → Google login. The two main choices
are **Desktop app** and **Web app**. Desktop app has two destinations:

| Destination | Where the browser runs | Where YtFusion saves the channel |
| --- | --- | --- |
| Mac/PC ini | The same computer running local YtFusion | The local Mac/PC installation |
| VPS · callback di Mac/PC | Mac/PC, with an SSH local forward open to the VPS | The VPS installation |
| Web app | Browser opening the registered HTTPS dashboard | The dashboard's installation |

The destination chooser is a compact segmented subcontrol below Desktop app,
with Mac/PC ini and VPS · callback di Mac/PC. Keep its visual weight below the
Desktop/Web method cards. Placement details are available on each button's
hover title. Avoid repeating a local placement paragraph or a separate
localhost-only card. The project selector remains visible when a saved client
exists.

Keep local Mac login as the default on a local installation. On a VPS opened
via HTTP, Desktop app → VPS · callback di Mac/PC is selected initially. HTTPS dashboards
keep the Web app entry. Selecting a destination changes only the instructions
and form visibility, without copying credentials or starting Google consent.

## Context-aware controls

On a VPS, Mac/PC ini is disabled, including in the loopback/tunnel view. Web app
is enabled only at a non-loopback HTTPS VPS dashboard. Local Mac login and the
VPS tunnel use Desktop app. Disabled choices have a hover explanation and are
skipped by arrow-key navigation. On a local Mac, the VPS destination still opens
the supported SSH instructions for a different target. Changing a choice does
not import a client, create a grant or establish a tunnel.

The SSH panel has two visible steps: run the command in the Mac/PC Terminal,
then open Add Channel. Keep the Enter / leave Terminal open hint visible.
Localhost forwarding, password distinctions and Ctrl+C cleanup are under
Cara kerja koneksi ini, collapsed initially. Keep Port & SSH key collapsed too.
The copy/open controls remain disabled until SSH fields are valid. Availability
of a generated link does not prove that the owner has opened the SSH connection.
The small fusionuser button beside User SSH explicitly fills that common
username and immediately rebuilds the command. It leaves the input editable
and focused so another installation's SSH username can still be entered.
An empty field is not proof of the server's user; do not assume fusionuser is
correct for every host or overwrite a custom username automatically.

## VPS procedure

1. On the Add Channel page choose Desktop app → VPS · callback di Mac/PC. Enter the assigned
   SSH username and actual VPS address. Use the fusionuser shortcut when that
   is the assigned SSH user; otherwise type the correct user. Port & SSH key contains SSH port,
   YtFusion service port, local forward port and an optional local private-key
   path. Defaults are 22, 5050 and 15050. Confirm these against the installation.
   Verify SSH forwarding is allowed for the selected key. A key with restrict
   denies forwarding even though ordinary SSH commands and updates work. If the
   client reports administratively prohibited, inspect the actual key/daemon
   policy and obtain authorization for a narrowly limited YtFusion endpoint
   before changing it. Do not remove all key restrictions as a workaround.
2. In the box labelled Jalankan di Terminal Mac/PC click Salin perintah,
   open the owner's Mac/PC Terminal, paste and press Enter. The UI distinguishes
   the SSH password prompt from the later YtFusion app login. The generated ssh -T command prints SSH authentication success, the exact
   browser URL using the chosen local port, the YtFusion login step, and the
   instruction to keep Terminal open until the channel is saved, then Ctrl+C.
   It runs only a printed message and an idle stdin reader on the server.
   SSH authentication success does not by itself prove that a key allows port
   forwarding; opening the app still verifies the forwarded path.
   Keep the Terminal open through Google consent.
   Command copy supports public HTTP dashboards through a browser copy fallback. The
   page displays a safe shell-quoted command with an explicit loopback bind and
   ExitOnForwardFailure. Keep Terminal open. User SSH authentication happens in
   Terminal. Merely generating/copying the command does not establish a tunnel.
3. Open Add Channel from step 2 in the UI. Log into that YtFusion installation
   again if requested. The URL uses 127.0.0.1 with the chosen local port.
   That address forwards the VPS app to the Mac browser. It does not require
   running native YtFusion on the Mac. Its browser login session is separate
   from the public IP/domain session. The contextual VPS login note explains
   this route; use the existing VPS app credentials, then native redirects back
   to Add Channel. A login page alone is not an OAuth or tunnel failure. Select
   an existing Desktop project stored on that VPS. The tunnel selector also
   lists Desktop clients previously installed alongside a Web client even when
   localhost has no separate binding. Only request a Desktop JSON upload when
   the needed client is absent. This selection reads existing files and leaves
   the Web binding and original JSON unchanged.
4. Enter the internal channel key, then connect Google and choose the intended
   YouTube/Brand channel in the assigned browser profile. The tunneled page and
   callback must use the same browser session and local address. Do not paste
   an OAuth callback into chat or public HTTP forms.
5. Verify the saved channel in the VPS Channel Manager. For operator acceptance,
   verify the real UC ID via the saved grant before starting channel work.
   Close the tunnel with Ctrl+C after success, then inspect the channel through
   the ordinary VPS dashboard. Verify identity independently through the saved
   grant before claiming a specific channel is connected.

The native service receives the callback through the SSH connection, with its
existing pending-state, PKCE, session, validation and channel commit logic.
No callback file or separate receiver script is used by this VPS UI procedure.
A Desktop JSON saved only on the Mac must be uploaded in the VPS's tunneled
page. Reuse any matching Desktop client already stored on the VPS instead. The API Setup Mac install action saves to the Mac. Its
readiness indicator does not prove a Desktop client has reached the VPS.

## Muse route and reuse

Muse's existing VM onboarding uses the maintained channel helper, a real Mac
loopback receiver and authorized private device file handoff described in
[muse-onboarding](muse-onboarding.md). Keep that supported route when the host
already supplies device file transfer. SSH availability on arbitrary Muse VMs
has not been demonstrated. The native Mac login + private channel transfer path
also remains available for an already connected channel.

## UI source and evidence

Reuse src/templates/add_channel.html, partials/channel_ssh_login.html,
partials/channel_auth_map.html, static/css/channel_ssh_login.css,
static/css/google_connection.css and static/js/channel_ssh_login.js from the
assigned native revision. The Connection guide groups both local and VPS SSH
under Desktop app, with Web app alongside. Preserve local Mac JSON upload,
existing-client selection, independent destination selection, keyboard support
and no side effects from switching tabs. Desktop/Web options identify their
JSON type. The project card marks JSON Desktop tersimpan or JSON Web tersimpan.
Connection grants (token.pickle) are created after Google sign-in; Token files
imports an existing matching client JSON and token pair.

Anonymous UI references from source ab6811d0 (4 December 2026) are [local Mac login](../assets/add-channel-localhost.png),
[installed Desktop project](../assets/add-channel-desktop-installed.png),
[SSH setup](../assets/add-channel-desktop-ssh.png),
[contextual VPS login](../assets/login-vps-tunnel.png) and
[connection guide](../assets/add-channel-connection-guide.png). The companion
preview_add_channel.py exercises local Mac, VPS IP, loopback and HTTPS layouts,
new/saved clients, command copy, ports/key paths, keyboard and 320/390px widths.
Those fixture checks establish UI behavior, including the username shortcut,
custom-user editing and keyboard activation. They do not establish live Google
consent or channel identity by themselves.

The printed guidance and Ctrl+C teardown were exercised on a separate SSH
forward on 4 December 2026: the app login returned HTTP 200, then Ctrl+C removed
the local listener. The owner then completed a real Desktop Google consent on
the assigned VPS. A separate read-only YouTube channels.list(mine=true) call
using the saved grant verified the intended channel ID/title; the stored
client type, project and refresh-token presence were also checked. This proves
the connection path, not uploads, Analytics or every host/key policy. Previously
started ssh -N commands remain silent; guidance appears with the new generated
command.
