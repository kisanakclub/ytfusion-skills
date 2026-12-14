// Run with node --experimental-strip-types recovery-replay-fixture.mjs.
// Exercise the actual Upload bridge and the required cold recovery fragment.
// Use a disposable SDK stub. No socket, account or production engine is involved.
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const mount = await readFile(new URL("../mount/mount.ts", import.meta.url), "utf8");
const overlay = await readFile(new URL("../../cold-bootstrap/yt-upload/mount-bootstrap.ts.fragment", import.meta.url), "utf8");
const [poller, cold] = overlay.split("// ---- bridge cold branch (inside the bridge function) ----");
const start = mount.indexOf("const READ_OPERATIONS");
const end = mount.indexOf("// Fase 4 engine-starting budget", start);
const bridge = mount.indexOf("const bridge: Bridge");
const loop = mount.indexOf("    for (;;) {", bridge);
const tail = mount.indexOf("        break;", loop);
const finish = mount.indexOf("// ---- navigation (history)", tail);
assert(cold && start > 0 && end > start && bridge > end && loop > bridge && tail > loop && finish > tail);

const dir = await mkdtemp(join(tmpdir(), "yt-replay-"));
try {
  const file = join(dir, "bridge.ts");
  await writeFile(file, `
    const document = {querySelector: () => null};
    const inflightReads = new Map();
    const sleep = async () => {};
    const hideConnectorError = () => {}, showConnectorError = () => {}, describeActionError = String;
    export const api = {getbootstrapstate: async () => ({state: 'ready'})};
    ${mount.slice(start, end)}
    ${poller}
    ${mount.slice(bridge, loop)}
    ${cold}
        }
    ${mount.slice(tail, finish)}
    export {bridge};
  `);
  const runtime = await import(pathToFileURL(file).href);
  for (const [operation, args, replay] of [
    ["drive_inbox_refresh", {}, false],
    ["schedule_reference_get", {channel:"fictional", refresh:true}, false],
    ["schedule_reference_get", {channel:"fictional"}, true],
    ["drive_inbox_cached", {}, true],
    ["publications", {pairs:[]}, true],
  ]) {
    let calls = 0;
    runtime.api.nativeYtUploadCall = async () => ++calls === 1
      ? {status:503, body:'{"engine_starting":true}'}
      : {status:200, body:'{}'};
    const results = await Promise.all([runtime.bridge(operation, args), runtime.bridge(operation, args)]);
    assert.equal(calls, replay ? 2 : 1, operation);
    assert.deepEqual(results.map(r => r.status), replay ? [200,200] : [503,503]);
  }
  let attempts = 0;
  runtime.api.nativeYtUploadCall = async () => {
    if (++attempts === 1) return {status:503, body:'{"engine_starting":true}'};
    throw new Error("lost replay");
  };
  await assert.rejects(runtime.bridge("publications", {pairs:[]}), /lost replay/);
  assert.equal(attempts, 2, "A lost replay must end this request");
  console.log("Upload recovery passed. Concurrent reads coalesce, cached reads replay once, explicit refreshes stay stopped.");
} finally {
  await rm(dir, {recursive:true, force:true});
}
