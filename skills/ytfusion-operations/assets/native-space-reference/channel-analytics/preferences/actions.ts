// Generic package — UI-preferences actions for the native frontend's
// localStorage bridge.
//
// Keep these two defineAction entries and their key allowlist in sync
// with connector/action-wrappers.ts. They persist the native frontend's
// localStorage selection keys to the Space's durable
// native_local_storage table (see schema.ts in this folder) so the
// mount's localStorage bridge can hydrate before the native scripts
// boot and save selections back afterwards. UI selections only —
// never analytics data.
//
// In the reference Space these entries sit directly in the Actions
// map in server/src/actions.ts and use that module's own imports;
// here they are wrapped in a named object with the same imports the
// production module carries, so the file stands alone — merge the
// entries into your Actions map (see wiring-example.ts), or paste
// the two entries inline and drop the wrapper, exactly as
// production has them.

import { defineAction, z } from "@hatch/space-sdk";
import * as schema from "./schema";

export const NativeLocalStorageActions = {
  getNativeLocalStorage: defineAction({
    description:
      "Returns the saved native Channel Statistics preferences for theme, mini-chart period, RPM basis, privacy mode, active tab, Publishing view and activity filters. Missing selections use the native defaults.",
    request: z.object({}),
    response: z.object({
      entries: z.record(z.string(), z.string()),
    }),
    async handler(ctx): Promise<{ entries: Record<string, string> }> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.nativeLocalStorage);
      const entries: Record<string, string> = {};
      for (const row of rows) {
        if (isNativeSelection(row.key, row.value)) {
          entries[row.key] = row.value;
        }
      }
      return { entries };
    },
  }),

  setNativeLocalStorage: defineAction({
    description:
      "Persists values for the allowlisted native-frontend localStorage keys (same allowlist as getNativeLocalStorage) from the mount's localStorage bridge. Keys outside the allowlist are rejected; values are bounded UI selection strings. Stores UI selections only — never analytics data.",
    request: z.object({
      entries: z
        .record(z.string().max(64), z.string().max(512))
        .refine((entries) => Object.keys(entries).length <= 16, {
          message: "at most 16 entries per save",
        }),
    }),
    response: z.object({ saved: z.number() }),
    async handler(
      ctx,
      args,
    ): Promise<{ saved: number }> {
      for (const [key, value] of Object.entries(args.entries)) {
        if (!isNativeSelection(key, value)) {
          throw new Error(
            `setNativeLocalStorage: Invalid preference for "${key}".`,
          );
        }
      }
      const db = ctx.db<typeof schema>();
      let saved = 0;
      for (const [key, value] of Object.entries(args.entries)) {
        await db
          .insert(schema.nativeLocalStorage)
          .values({ key, value, updatedAt: new Date() })
          .onConflictDoUpdate({
            target: schema.nativeLocalStorage.key,
            set: { value, updatedAt: new Date() },
          });
        saved++;
      }
      return { saved };
    },
  }),
};

// The exact localStorage keys the bundled native Channel Statistics
// frontend (the YtFusion sources @ <GIT_REV>: base.html,
// channel_statistics.html inline script, channel_activity.js,
// channel_publishing.js) reads and writes. The mount bridges only
// these keys to durable storage; any other key stays in the bridge's
// in-memory map for the session.
const NATIVE_LOCAL_STORAGE_KEYS: string[] = [
  "theme",
  "channelStatsMiniPeriod",
  "channelStatsRpmBasis",
  "channelStatsPrivacyMode",
  "channelStatsTab",
  "channelPublishingView",
  "channelActivityUpcoming",
  "channelActivityHorizon",
];

function isNativeSelection(key: string, value: string): boolean {
  return NATIVE_LOCAL_STORAGE_KEYS.includes(key) &&
    (key !== "channelPublishingView" || value === "simple" || value === "advanced");
}
