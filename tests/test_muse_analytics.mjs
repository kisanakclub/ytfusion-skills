// Node 24. In-memory mock for the two reference mount bridges. No native API.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { runInNewContext } from "node:vm";
import { isNativeSelection, LS_DURABLE_KEYS } from "../skills/ytfusion-operations/assets/native-space-reference/channel-analytics/preferences/selection.ts";

const kit = new URL("../skills/ytfusion-operations/assets/native-space-reference/", import.meta.url);
const key = "channelComparison.v1";
const columns = ["title", "views_48h", "live", "regular", "plannedCount", "lastUpload", "account"];
const layout = {view: "saved-0", density: "compact", columns, custom: [{name: "Daily", columns}]};

test("YPP and older seven-day columns use existing layouts only", () => {
  for (const field of ["ypp", "views_7d"]) {
    const columns = ["title", field];
    const saved = {...layout, columns, custom: [{name: "Review", columns}]};
    assert.ok(isNativeSelection(key, JSON.stringify(saved)));
    assert.equal(isNativeSelection(field, "true"), false);
    assert.equal(isNativeSelection(key, JSON.stringify({...saved, [field]: true})), false);
  }
});

test("comparison preferences accept native layouts without admitting channel or search data", () => {
  const accept = value => isNativeSelection(key, JSON.stringify(value));
  assert.ok(accept(layout));
  for (const view of ["daily", "performance", "publishing", "operations", "revenue", "all", "current"]) {
    assert.ok(accept({...layout, view}));
  }
  for (const invalid of [
    {query: "search"}, {account: "example"}, {view: "saved-1"}, {density: "huge"},
    {columns: ["title", "bad"]}, {columns: ["title", "title"]}, {columns: ["live"]},
    {custom: [{name: "work", columns, account: "private"}]}, {custom: [{name: "a".repeat(41), columns}]},
    {custom: [{name: "example@example.invalid", columns}]}
  ]) assert.equal(accept({...layout, ...invalid}), false);
  assert.equal(isNativeSelection(key, "{"), false);
  assert.equal(isNativeSelection("channelPublishingView", "advanced"), true);
  assert.equal(isNativeSelection("channelPublishingView", "unknown"), false);
  assert.equal(isNativeSelection("theme", "x".repeat(513)), false);
  assert.equal(isNativeSelection("searchInput", "text"), false);
});

for (const file of ["channel-analytics/mount/mount.ts", "cold-bootstrap/channel-analytics/mount.ts"]) {
  const source = readFileSync(new URL(file, kit), "utf8");
  test(file + " maps status reads only and stops on missing calendar or YPP assets", async () => {
    const route = source.slice(source.indexOf("const GAP_SCHEDULE"), source.indexOf("let transportInstalled"));
    const routeNative = runInNewContext(stripTypeScriptTypes(route) + "\nrouteNative");
    const status = routeNative("GET", "/api/status", {operation_type: "other"});
    assert.deepEqual({...status}, {operation: "status_get"});
    assert.ok(routeNative("POST", "/api/status", {}).gap);
    assert.ok(routeNative("POST", "/api/channel-publishing/schedule", {}).gap);
    assert.ok(routeNative("GET", "/api/hds/yt_upload/channel_queue", {}).gap);

    const mount = source.slice(source.indexOf("const CSS_ORDER =")).replace("export async function", "async function");
    for (const missing of ["js/channel_calendar.js", "js/channel_ypp.js"]) {
      const NATIVE_ASSETS = new Proxy({}, {get: (_, key) => key === missing ? undefined : "asset"});
      const boot = runInNewContext(stripTypeScriptTypes(mount) + "\nmountNativeAnalytics", {NATIVE_ASSETS});
      await assert.rejects(boot({}), {message: "Missing native Analytics asset: " + missing});
    }
  });

  test(file + " keeps oversized layouts in session without dropping privacy", async t => {
    t.mock.timers.enable({apis: ["setTimeout"]});
    const storage = source.slice(source.indexOf("const lsMemory ="), source.indexOf("// ---- native page-link guard"));
    const writes = [], help = {};
    const api = {
      async getNativeLocalStorage() { return {entries: {[key]: JSON.stringify(layout), search: "ignore"}}; },
      async setNativeLocalStorage({entries}) { writes.push({...entries}); },
    };
    const bridge = runInNewContext(stripTypeScriptTypes(storage) + "\n({lsShim, hydrateLocalStorage})", {
      api, LS_DURABLE_KEYS, isNativeSelection, clearTimeout, setTimeout, document: {querySelector: () => help},
    });
    await bridge.hydrateLocalStorage();
    const store = bridge.lsShim;
    assert.equal(store.getItem(key), JSON.stringify(layout));
    assert.equal(store.getItem("search"), null);
    store.setItem(key, store.getItem(key));
    t.mock.timers.tick(300);
    assert.equal(writes.length, 0);
    const many = n => JSON.stringify({...layout, custom: Array.from({length: n}, (_,i) => ({name: "View " + i, columns}))});
    const valid = many(10), oversized = many(180);
    assert.ok(valid.length > 512 && oversized.length > 16384);
    store.setItem(key, valid);
    t.mock.timers.tick(300);
    assert.deepEqual(writes[0], {[key]: valid});
    store.setItem(key, oversized);
    store.setItem("channelStatsPrivacyMode", "true");
    t.mock.timers.tick(300);
    assert.equal(store.getItem(key), oversized);
    assert.match(help.textContent, /Session only/);
    assert.deepEqual(writes[1], {channelStatsPrivacyMode: "true"});
  });
}
