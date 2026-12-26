// REQUIRED: install the cold-bootstrap overlay before deploying this base file.
// Legacy launcher/revive code below is superseded by the fixed agent-task path;
// ensure-native.sh is read-only. See ../../cold-bootstrap/README.md.
// Generic package — fixed UDS connector for the native YT Upload backend.
//
// Excerpted from the reference Space's privileged host handlers
// (server/src/privileged.ts), keeping ONLY the two YT Upload
// contracts and their handlers, with structure and validation logic
// intact. Instance specifics are replaced by placeholders:
//
//   <SOCKET_PATH>   the native backend's Unix domain socket
//   <COOKIE_JAR>    the native session cookie jar (Netscape format)
//   <LAUNCHER_PATH> the fixed engine launcher used by the revive path
//
// All three live under one per-installation state directory
// (<STATE_DIR>) on the host. No URL, path, header, command, or cookie
// value ever crosses this boundary from the caller: the caller names
// ONE operation from the fixed enum plus a plain-JSON args object,
// the handler maps it to ONE fixed (method, path), validates the
// args per operation before calling, enforces per-operation
// timeouts and response caps, and attaches the native session cookie
// read host-side from the cookie jar. The token endpoint
// /api/gdrive/get-token is deliberately NOT in the map.
//
// Service-on-request revive: a connection-level failure (socket
// missing / ECONNREFUSED before any response) runs the fixed
// launcher once (execFile, no shell, no caller-supplied path or
// args; the launcher is flock-guarded, idempotent, and only starts
// the engine) and retries the operation once; a still-unreachable
// engine returns a concrete 503 {success:false, error:"native
// engine starting", engine_starting:true} body. Native responses —
// success or error — are never retried; timeouts and mid-response
// errors are never revived (the request may already be with native).
//
// The thumbnail contract is the one binary path: ONE GET of the
// native drive_thumbnail endpoint over the same socket/session,
// bytes capped at 512 KiB and returned as base64 + content type; a
// native JSON error passes through as error text, never as bytes.

import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { request as httpRequest } from "node:http";
import { promisify } from "node:util";

import {
  definePrivilegedContracts,
  definePrivilegedHandlers,
  z,
} from "@hatch/space-sdk";

const execFileAsync = promisify(execFile);

export const PrivilegedContracts = definePrivilegedContracts({
  // Native-first connector (phase 2): the full YT Upload operation
  // surface of the native backend over its fixed Unix domain socket.
  // The request carries ONLY an operation name from this fixed enum
  // and a plain-JSON args object — no URL, path, header, or command
  // can be supplied by the caller. The handler maps each operation
  // to one fixed (method, path), validates args per operation,
  // enforces per-operation timeouts and response caps, and always
  // sends the native session cookie read host-side from the fixed
  // cookie jar. The response is only the HTTP status and the body
  // text; the cookie is never part of the result. The contract
  // timeout covers the longest operation (drive_inbox_refresh,
  // 180s) with margin.
  nativeYtUpload: {
    timeoutMs: 200000,
    request: z.object({
      operation: z.enum([
        "settings",
        "init",
        "status",
        "telegram_status",
        "telegram_details",
        "telegram_activity",
        "drive_context",
        "upload_sync",
        "status_refresh_get",
        "project_activity_get",
        "drive_inbox_cached",
        "drive_jobs_get",
        "channel_queue_get",
        "channel_queue_events",
        "staged_get",
        "cleanup_get",
        "drive_migration_get",
        "drive_bridge_status",
        "parallel_settings_get",
        "youtube_upload_history_get",
        "recovery_get",
        "publications",
        "device_profile_get",
        "status_refresh_post",
        "project_activity_refresh",
        "device_reports_recover",
        "device_profile_post",
        "drive_inbox_refresh",
        "drive_jobs_post",
        "drive_jobs_control",
        "drive_jobs_reorder",
        "channel_queue_post",
        "channel_queue_preview",
        "channel_queue_reschedule",
        "channel_queue_bulk_reschedule",
        "channel_queue_randomize",
        "channel_queue_reorder",
        "channel_queue_control",
        "channel_queue_queues",
        "channel_queue_metadata_get",
        "channel_queue_metadata_post",
        "start_post",
        "yt_control_post",
        "cleanup_preview",
        "cleanup_apply",
        "cleanup_retry",
        "cleanup_footage",
        "project_link",
        "project_links",
        "allow_reupload",
        "archive_uploaded",
        "recovery_post",
        "drive_package_delete_preview",
        "drive_package_delete_get",
        "drive_package_delete_post",
        "drive_bridge_config",
        "drive_bridge_test",
        "settings_post",
        "parallel_settings_post",
        "youtube_upload_history_post",
        "staged_delete",
        "storage_get",
        "playlists_get",
        "schedule_reference_get",
        "project_meta_get",
        "imported_meta_get",
        "match_project_post",
        "channel_mapping_post",
        "video_duration_post",
        "extended_music_post",
        "upload_statuses_post",
        "drive_migration_post",
      ]),
      args: z.record(z.string(), z.unknown()).optional(),
    }),
    response: z.object({
      status: z.number(),
      body: z.string(),
    }),
  },
  // Native-first connector (phase 2, thumbnail step): ONE binary GET
  // — the native backend's drive_thumbnail endpoint — over the same
  // fixed Unix domain socket with the same host-side session. The
  // caller names only the asset the native UI's selected row already
  // carries: a job_id in the native 12-hex jobId shape, or the row's
  // own manifestPath (a Drive-root-relative .json path), plus the
  // optional `v` cache-buster the native JS appends. No URL, header,
  // cookie, or arbitrary path crosses this boundary; the native
  // handler validates the job/manifest itself. The response is the
  // HTTP status, the content type, and the image bytes as base64,
  // hard-capped at 512 KiB; a native JSON error is passed through as
  // `error` text, never disguised as image bytes.
  nativeYtUploadThumbnail: {
    timeoutMs: 45000,
    request: z.object({
      job_id: z.string().optional(),
      manifest_path: z.string().optional(),
      v: z.string().optional(),
    }),
    response: z.object({
      status: z.number(),
      content_type: z.string(),
      base64: z.string(),
      error: z.string().nullable(),
    }),
  },
});

export const PrivilegedHandlers = definePrivilegedHandlers(PrivilegedContracts, {
  async nativeYtUpload({ operation, args }) {
    // Fixed Unix domain socket + fixed cookie jar — never from
    // input, never a TCP address, never public. Every operation is
    // session-authenticated: a missing cookie file or session is a
    // hard failure (never anonymous, never forged).
    const SOCKET_PATH =
      "<SOCKET_PATH>";
    const COOKIE_FILE =
      "<COOKIE_JAR>";
    const BASE = "/api/hds/yt_upload";
    const MAX_ARGS_BYTES = 64 * 1024;
    const KiB = 1024;
    const READ_TIMEOUT_MS = 30000;
    const WRITE_TIMEOUT_MS = 120000;
    const isTelegramRead = operation.startsWith("telegram_");
    const telegramFailure = (status: number) => ({
      status: Number.isInteger(status) && status >= 400 && status <= 599 ? status : 502,
      body: JSON.stringify({ success: false, error: "Telegram information is unavailable." }),
    });

    // Connector-boundary errors are TAGGED, not surfaced as bare
    // handler throws: the dispatch at the bottom of this handler
    // converts a tagged validation/transport error into a structured
    // { status, body } result ({success:false, error}) in the native
    // response shape, which the native UI displays verbatim. A bare
    // throw reaches the browser only as the action framework's
    // generic 500 ("Something went wrong. Please try again."), which
    // hides the concrete cause. The guards themselves are unchanged:
    // a validation error still means native is never called, and a
    // transport error still means the call failed — only the error
    // SURFACE changes.
    type ConnectorError = Error & {
      connectorKind?: "validation" | "transport";
    };
    const bad = (msg: string): never => {
      const err: ConnectorError = new Error(`nativeYtUpload: ${msg}`);
      err.connectorKind = "validation";
      throw err;
    };
    const transportError = (msg: string): ConnectorError => {
      const err: ConnectorError = new Error(`nativeYtUpload: ${msg}`);
      err.connectorKind = "transport";
      return err;
    };

    // ---- args hygiene: plain JSON only, bounded ----
    const rawArgs: Record<string, unknown> = args ?? {};
    const checkPlainJson = (v: unknown, depth: number): void => {
      if (depth > 32) bad("args are nested too deeply.");
      if (v === null) return;
      const t = typeof v;
      if (t === "string" || t === "boolean") return;
      if (t === "number") {
        if (!Number.isFinite(v as number)) {
          bad("args must contain only finite numbers.");
        }
        return;
      }
      if (Array.isArray(v)) {
        for (const item of v) checkPlainJson(item, depth + 1);
        return;
      }
      if (t === "object") {
        for (const val of Object.values(v as Record<string, unknown>)) {
          checkPlainJson(val, depth + 1);
        }
        return;
      }
      bad(
        "args must be plain JSON (objects, arrays, strings, numbers, booleans, null only).",
      );
    };
    try {
    checkPlainJson(rawArgs, 0);
    if (
      new TextEncoder().encode(JSON.stringify(rawArgs)).length > MAX_ARGS_BYTES
    ) {
      bad("args exceed the 64 KiB cap and were rejected.");
    }

    // ---- per-operation arg validators ----
    const reqStr = (a: Record<string, unknown>, key: string): string => {
      const v = a[key];
      if (typeof v !== "string" || v.length === 0) {
        bad(
          `operation "${operation}" requires args.${key} to be a non-empty string.`,
        );
      }
      return v as string;
    };
    const exactFields = (input: unknown, keys: string[]): Record<string, unknown> => {
      if (
        !input || typeof input !== "object" || Array.isArray(input) ||
        Object.keys(input).length !== keys.length ||
        keys.some(key => !Object.prototype.hasOwnProperty.call(input, key))
      ) {
        bad(`operation "${operation}" expects exactly these fields: ${keys.join(", ")}.`);
      }
      return input as Record<string, unknown>;
    };
    // projectRef as the native handlers parse it (app.py
    // _hds_project_ref): either a legacy non-empty string, or the
    // typed-ref object the native JS sends — a plain object with
    // string projectType and string projectKey (batchKey an optional
    // string). The value passes through unchanged; native validates
    // it via _HDSProjectRef.parse. Anything else (array, number,
    // null, missing, or an object missing the typed fields) is
    // rejected here with the same error style as reqStr.
    const reqProjectRef = (a: Record<string, unknown>): unknown => {
      const v = a.projectRef;
      if (typeof v === "string" && v.length > 0) return v;
      if (v !== null && typeof v === "object" && !Array.isArray(v)) {
        const rec = v as Record<string, unknown>;
        if (
          typeof rec.projectType === "string" &&
          typeof rec.projectKey === "string" &&
          (rec.batchKey === undefined || typeof rec.batchKey === "string")
        ) {
          return v;
        }
      }
      bad(
        `operation "${operation}" requires args.projectRef to be a non-empty string or a typed ref object {projectType, projectKey, batchKey?}.`,
      );
    };
    const optStr = (a: Record<string, unknown>, key: string): string | undefined => {
      const v = a[key];
      if (v === undefined || v === null) return undefined;
      if (typeof v !== "string") {
        bad(`operation "${operation}" requires args.${key} to be a string.`);
      }
      return v as string;
    };
    const optBool = (a: Record<string, unknown>, key: string): boolean | undefined => {
      const v = a[key];
      if (v === undefined || v === null) return undefined;
      if (typeof v !== "boolean") {
        bad(`operation "${operation}" requires args.${key} to be a boolean.`);
      }
      return v as boolean;
    };
    const reqArray = (
      a: Record<string, unknown>,
      key: string,
      min: number,
      max: number,
    ): unknown[] => {
      const v = a[key];
      if (!Array.isArray(v) || v.length < min || v.length > max) {
        bad(
          `operation "${operation}" requires args.${key} to be an array of ${min}..${max} items.`,
        );
      }
      return v as unknown[];
    };
    const optInt = (
      a: Record<string, unknown>,
      key: string,
      min: number,
      max: number,
    ): number | undefined => {
      const v = a[key];
      if (v === undefined || v === null) return undefined;
      if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) {
        bad(
          `operation "${operation}" requires args.${key} to be an integer in ${min}..${max}.`,
        );
      }
      return v as number;
    };
    // Path-segment ids: conservative charset, no traversal, encoded.
    const pathId = (a: Record<string, unknown>, key: string): string => {
      const v = reqStr(a, key);
      if (!/^[A-Za-z0-9._~-]+$/.test(v) || v.includes("..")) {
        bad(
          `operation "${operation}" requires args.${key} to be a plain id (letters, digits, ".", "_", "-", "~").`,
        );
      }
      return encodeURIComponent(v);
    };
    const qs = (pairs: [string, string][]): string =>
      pairs.length === 0
        ? ""
        : `?${pairs.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")}`;

    type Built = { path: string; body?: unknown };
    type OpSpec = {
      method: "GET" | "POST" | "DELETE";
      timeoutMs: number;
      capBytes: number;
      build: (a: Record<string, unknown>) => Built;
    };
    const get = (
      path: string,
      capBytes: number,
      timeoutMs: number = READ_TIMEOUT_MS,
    ): OpSpec => ({
      method: "GET",
      timeoutMs,
      capBytes,
      build: () => ({ path }),
    });
    const post = (
      path: string,
      build: (a: Record<string, unknown>) => { body?: unknown },
      capBytes: number = 64 * KiB,
    ): OpSpec => ({
      method: "POST",
      timeoutMs: WRITE_TIMEOUT_MS,
      capBytes,
      build: (a) => ({ path, body: build(a).body }),
    });
    const emptyBody = (): { body: unknown } => ({ body: {} });

    // The Private panel also supports writes. No part of its payload,
    // including the choice of action, may come from the viewer.
    const telegramRead = (action: "status" | "get" | "activity"): OpSpec => ({
      method: "POST",
      timeoutMs: READ_TIMEOUT_MS,
      capBytes: (action === "status" ? 4 : 256) * KiB,
      build: () => {
        exactFields(args === undefined ? {} : args, []);
        return { path: `${BASE}/telegram`, body: { action } };
      },
    });

    // Native responses contain owner, channel, device and delivery data.
    // Build each summary from validated scalars inside this privileged handler.
    const telegramSummary = (body: string) => {
      const record = (value: unknown): value is Record<string, unknown> =>
        !!value && typeof value === "object" && !Array.isArray(value);
      const choice = (value: unknown, choices: string[]) =>
        typeof value === "string" && choices.includes(value);
      const integer = (value: unknown, max: number) =>
        typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max;
      const invalid = () => transportError("Invalid Telegram response.");
      const data: unknown = JSON.parse(body);
      if (!record(data) || data.success !== true) throw invalid();
      if (operation === "telegram_status") {
        if (data.label !== "Telegram · Upload on" && data.label !== "Telegram · Upload off") {
          throw invalid();
        }
        return { success: true, upload: data.label === "Telegram · Upload on" };
      }
      if (operation === "telegram_details") {
        const { configured, settings, topics } = data;
        const routes = ["published", "scheduled", "failure", "reminder", "system", "startup"];
        if (
          typeof configured !== "boolean" || !record(settings) || !record(topics) ||
          Object.entries(topics).some(([key, label]) => !routes.includes(key) || typeof label !== "string") ||
          typeof settings.enabled !== "boolean" || typeof settings.startup !== "boolean" ||
          typeof settings.success !== "boolean" || typeof settings.scheduled !== "boolean" ||
          typeof settings.reminder !== "boolean" || typeof settings.upload_reminder !== "boolean" ||
          typeof settings.reminder_monetized !== "boolean" ||
          !choice(settings.scope, ["all", "selected", "monetized"]) ||
          !integer(settings.minutes, 525600) || !integer(settings.upload_minutes, 525600)
        ) throw invalid();
        return {
          success: true, configured, upload: settings.enabled, startup: settings.startup,
          uploaded: settings.success, scheduled: settings.scheduled, scope: settings.scope,
          routes: Object.keys(topics).length, reminder: settings.reminder,
          uploadReminder: settings.upload_reminder, minutes: settings.minutes,
          uploadMinutes: settings.upload_minutes, reminderMonetized: settings.reminder_monetized,
        };
      }
      if (operation !== "telegram_activity" ||
          !Array.isArray(data.upcoming) || data.upcoming.length > 50 ||
          !Array.isArray(data.recent) || data.recent.length > 50) throw invalid();
      const kinds = ["uploaded", "scheduled", "failure", "system", "upload_reminder", "reminder"];
      const states = ["sent", "unknown", "failed", "skipped", "sending"];
      const reminderStates = [...states, "pending", "missing", "off"];
      let upcoming = 0;
      let skipped = 0;
      for (const item of data.upcoming) {
        if (!record(item) || !choice(item.state, reminderStates)) throw invalid();
        if (item.state === "pending") upcoming++;
        if (item.state === "skipped") skipped++;
      }
      const lastUnixSecond = 253_402_300_799; // End of year 9999, rejects millisecond timestamps.
      const recent = data.recent.map(item => {
        if (!record(item) || !choice(item.kind, kinds) || !choice(item.state, states) ||
            !integer(item.at, lastUnixSecond)) throw invalid();
        return { kind: item.kind, state: item.state, at: item.at };
      });
      return { success: true, upcoming, skipped, recent: recent.slice(0, 5) };
    };

    const CHANNEL_QUEUE_CONTROL_ACTIONS = [
      "retry_failed",
      "pause",
      "resume",
      "stop",
      "cancel",
      "withdraw",
      "cancel_waiting",
      "delete_queue",
      "delete_empty_queues",
      "clear_completed",
    ];

    const OPS: Record<string, OpSpec> = {
      // ---- READ (30s) ----
      settings: get(`${BASE}/settings`, 64 * KiB),
      init: get(`${BASE}/init`, 4 * 1024 * KiB),
      status: get(`${BASE}/status`, 256 * KiB),
      telegram_status: telegramRead("status"),
      telegram_details: telegramRead("get"),
      telegram_activity: telegramRead("activity"),
      drive_context: get(`${BASE}/drive_context`, 64 * KiB),
      upload_sync: get(`/api/hds/upload_sync`, 64 * KiB),
      status_refresh_get: get(`${BASE}/status_refresh`, 64 * KiB),
      project_activity_get: get(`${BASE}/project_activity`, 4 * 1024 * KiB),
      drive_inbox_cached: get(
        `${BASE}/drive_inbox?cached_only=true`,
        2 * 1024 * KiB,
      ),
      drive_jobs_get: get(`${BASE}/drive_jobs`, 256 * KiB),
      channel_queue_get: get(`${BASE}/channel_queue`, 256 * KiB),
      channel_queue_events: {
        method: "GET",
        timeoutMs: READ_TIMEOUT_MS,
        capBytes: 64 * KiB,
        build: (a) => {
          const limit = optInt(a, "limit", 1, 100) ?? 50;
          const queueId = optStr(a, "queue_id");
          return {
            path: `${BASE}/channel_queue/events${qs([
              ["queue_id", queueId ?? ""],
              ["limit", String(limit)],
            ])}`,
          };
        },
      },
      staged_get: get(`${BASE}/staged`, 64 * KiB),
      cleanup_get: get(`${BASE}/cleanup`, 64 * KiB),
      drive_migration_get: get(`${BASE}/drive_migration`, 64 * KiB),
      drive_bridge_status: get(`/api/hds/drive_bridge/status`, 64 * KiB),
      parallel_settings_get: get(`${BASE}/parallel_settings`, 64 * KiB),
      youtube_upload_history_get: {
        method: "GET",
        timeoutMs: READ_TIMEOUT_MS,
        capBytes: 64 * KiB,
        build: (a) => {
          const pairs: [string, string][] = [];
          const project = optStr(a, "project");
          const source = optStr(a, "source");
          const batch = optStr(a, "batch");
          if (project !== undefined) pairs.push(["project", project]);
          if (source !== undefined) pairs.push(["source", source]);
          if (batch !== undefined) pairs.push(["batch", batch]);
          return { path: `/api/hds/youtube_upload_history${qs(pairs)}` };
        },
      },
      recovery_get: get(`${BASE}/recovery`, 64 * KiB),
      // Local cache lookup. POST carries the channel/video pairs, never a refresh flag.
      publications: {
        method: "POST",
        timeoutMs: READ_TIMEOUT_MS,
        capBytes: 1024 * KiB,
        build: (a) => {
          const pairs = a.pairs;
          if (
            Object.keys(a).length !== 1 || !Array.isArray(pairs) || pairs.length > 250 ||
            pairs.some((pair) =>
              !Array.isArray(pair) || pair.length !== 2 ||
              typeof pair[0] !== "string" || !pair[0] || Array.from(pair[0]).length > 255 ||
              typeof pair[1] !== "string" || !/^[A-Za-z0-9_-]{11}$/.test(pair[1])
            )
          ) {
            bad("publications expects only pairs of channel and video ID (maximum 250).");
          }
          return { path: `${BASE}/publications`, body: { pairs } };
        },
      },
      device_profile_get: get(`${BASE}/device_profile`, 64 * KiB),
      // ---- WRITE (POST unless noted, 120s) ----
      status_refresh_post: post(`${BASE}/status_refresh`, (a) => {
        // Sync now needs native ID migration and checks for its acknowledgement.
        const body: Record<string, unknown> = {};
        for (const key of ["full", "retryFailed", "migrateIds"]) {
          if (a[key] === undefined) continue;
          if (typeof a[key] !== "boolean") {
            bad(`operation "status_refresh_post" requires args.${key} to be a boolean.`);
          }
          body[key] = a[key];
        }
        if (Object.values(body).filter(Boolean).length > 1) {
          bad(
            'operation "status_refresh_post" accepts at most one of full, retryFailed or migrateIds.',
          );
        }
        return { body };
      }),
      project_activity_refresh: post(
        `${BASE}/project_activity/refresh`,
        emptyBody,
      ),
      device_reports_recover: post(`${BASE}/device_reports/recover`, emptyBody),
      device_profile_post: post(`${BASE}/device_profile`, (a) => {
        if (typeof a.name !== "string") {
          bad(
            'operation "device_profile_post" requires args.name to be a string.',
          );
        }
        if (typeof a.address !== "string") {
          bad(
            'operation "device_profile_post" requires args.address to be a string.',
          );
        }
        return { body: { name: a.name, address: a.address } };
      }),
      drive_inbox_refresh: {
        method: "GET",
        timeoutMs: 180000,
        capBytes: 2 * 1024 * KiB,
        build: () => ({
          path: `${BASE}/drive_inbox?stream=true&refresh=true&cached_only=false`,
        }),
      },
      drive_jobs_post: post(`${BASE}/drive_jobs`, (a) => {
        const kind = a.kind;
        if (
          kind !== "send" &&
          kind !== "metadata" &&
          kind !== "import" &&
          kind !== "sync"
        ) {
          bad(
            'operation "drive_jobs_post" requires args.kind to be one of send|metadata|import|sync.',
          );
        }
        if (a.jobs !== undefined && a.jobs !== null) {
          reqArray(a, "jobs", 1, 100);
        }
        optStr(a, "manifestPath");
        optStr(a, "videoPath");
        return { body: a };
      }),
      drive_jobs_control: {
        method: "POST",
        timeoutMs: WRITE_TIMEOUT_MS,
        capBytes: 64 * KiB,
        build: (a) => {
          const jobId = pathId(a, "job_id");
          const action = a.action;
          if (
            action !== "stop" &&
            action !== "retry" &&
            action !== "archive" &&
            action !== "restore"
          ) {
            bad(
              'operation "drive_jobs_control" requires args.action to be one of stop|retry|archive|restore.',
            );
          }
          return {
            path: `${BASE}/drive_jobs/${jobId}/control`,
            body: { action },
          };
        },
      },
      drive_jobs_reorder: post(`${BASE}/drive_jobs/reorder`, (a) => {
        reqArray(a, "order", 0, 10000);
        return { body: a };
      }),
      channel_queue_post: post(`${BASE}/channel_queue`, (a) => {
        reqArray(a, "jobs", 1, 100);
        optBool(a, "start_paused");
        return { body: a };
      }),
      channel_queue_preview: post(`${BASE}/channel_queue/preview`, (a) => {
        if (!Array.isArray(a.jobs)) {
          bad('operation "channel_queue_preview" requires args.jobs to be an array.');
        }
        reqStr(a, "time_zone");
        reqStr(a, "view_date");
        const grid = a.grid_duration;
        if (
          typeof grid !== "number" ||
          !Number.isInteger(grid) ||
          grid < 1 ||
          grid > 1440
        ) {
          bad(
            'operation "channel_queue_preview" requires args.grid_duration to be an integer in 1..1440.',
          );
        }
        return { body: a };
      }),
      channel_queue_reschedule: post(`${BASE}/channel_queue/reschedule`, (a) => {
        reqStr(a, "id");
        reqStr(a, "run_at");
        optBool(a, "save");
        return { body: a };
      }),
      channel_queue_bulk_reschedule: post(
        `${BASE}/channel_queue/bulk_reschedule`,
        (a) => {
          reqStr(a, "queue_id");
          if (!Array.isArray(a.jobs)) {
            bad(
              'operation "channel_queue_bulk_reschedule" requires args.jobs to be an array.',
            );
          }
          optBool(a, "save");
          return { body: a };
        },
      ),
      channel_queue_randomize: post(`${BASE}/channel_queue/randomize`, (a) => {
        reqStr(a, "queue_id");
        if (!Array.isArray(a.jobs)) {
          bad('operation "channel_queue_randomize" requires args.jobs to be an array.');
        }
        optBool(a, "save");
        return { body: a };
      }),
      channel_queue_reorder: post(`${BASE}/channel_queue/reorder`, (a) => {
        reqStr(a, "queue_id");
        reqArray(a, "order", 0, 10000);
        optStr(a, "kind");
        optBool(a, "save");
        return { body: a };
      }),
      channel_queue_control: post(`${BASE}/channel_queue/control`, (a) => {
        if (
          typeof a.action !== "string" ||
          !CHANNEL_QUEUE_CONTROL_ACTIONS.includes(a.action)
        ) {
          bad(
            `operation "channel_queue_control" requires args.action to be one of ${CHANNEL_QUEUE_CONTROL_ACTIONS.join("|")}.`,
          );
        }
        optStr(a, "queue_id");
        optStr(a, "id");
        optStr(a, "channel");
        return { body: a };
      }),
      channel_queue_queues: post(`${BASE}/channel_queue/queues`, (a) => {
        optStr(a, "channel");
        optStr(a, "mode");
        optStr(a, "name");
        optBool(a, "separate");
        return { body: a };
      }),
      channel_queue_metadata_get: {
        method: "GET",
        timeoutMs: READ_TIMEOUT_MS,
        capBytes: 64 * KiB,
        build: (a) => ({
          path: `${BASE}/channel_queue/metadata${qs([["id", reqStr(a, "id")]])}`,
        }),
      },
      channel_queue_metadata_post: post(`${BASE}/channel_queue/metadata`, (a) => {
        const id = reqStr(a, "id");
        const { patch, repair, expected } = a;
        const retry = optBool(a, "retry");
        if (patch !== undefined && (!patch || typeof patch !== "object" || Array.isArray(patch))) {
          bad('operation "channel_queue_metadata_post" requires args.patch to be an object.');
        }
        if (repair !== undefined && repair !== "thumbnail" && repair !== "playlist") {
          bad('operation "channel_queue_metadata_post" can repair only a thumbnail or playlist.');
        }
        if ([patch !== undefined, retry === true, repair !== undefined].filter(Boolean).length !== 1) {
          bad(
            'operation "channel_queue_metadata_post" requires exactly one of patch, retry: true or repair.',
          );
        }
        if (retry) return { body: { id, retry } };
        // Both edits and repairs use the revision read from this exact job.
        if (typeof expected !== "number" || !Number.isFinite(expected)) {
          bad('operation "channel_queue_metadata_post" requires the job revision in args.expected.');
        }
        return { body: repair !== undefined ? { id, expected, repair } : { id, expected, patch } };
      }),
      start_post: post(`${BASE}/start`, (a) => {
        reqArray(a, "jobs", 1, 10000);
        if (a.destination !== undefined && a.destination !== "youtube") {
          bad('operation "start_post" requires args.destination to be "youtube".');
        }
        return { body: a };
      }),
      yt_control_post: post(`${BASE}/control`, (a) => {
        const action = a.action;
        if (
          action !== "resume" &&
          action !== "stop" &&
          action !== "skip" &&
          action !== "clear_completed" &&
          action !== "reset" &&
          action !== "remove" &&
          action !== "reorder"
        ) {
          bad(
            'operation "yt_control_post" requires args.action to be one of resume|stop|skip|clear_completed|reset|remove|reorder.',
          );
        }
        return { body: a };
      }),
      cleanup_preview: post(`${BASE}/cleanup/preview`, (a) => {
        reqProjectRef(a);
        return { body: a };
      }),
      cleanup_apply: post(`${BASE}/cleanup/apply`, (a) => {
        reqProjectRef(a);
        const plan = a.cleanup_plan;
        if (!plan || typeof plan !== "object" || Array.isArray(plan)) {
          bad(
            'operation "cleanup_apply" requires args.cleanup_plan to be an object.',
          );
        }
        return { body: a };
      }),
      cleanup_retry: post(`${BASE}/cleanup/retry`, emptyBody),
      cleanup_footage: post(`${BASE}/cleanup/footage`, (a) => {
        const { action, planId } = a;
        if (action !== "view" && action !== "keep" && action !== "retry") {
          bad("Choose view, keep or retry for the saved footage review.");
        }
        // Native resolves the files from the local plan. The viewer never
        // supplies filenames, paths, or a replacement selection.
        const fields = ["action", "planId", "projectRef"];
        if (action !== "view") fields.push("confirm");
        if (action === "retry") fields.push("reviewToken");
        exactFields(a, fields);
        if (typeof planId !== "string" || !/^[0-9a-f]{32}$/.test(planId)) {
          bad("Select a saved footage plan.");
        }
        const ref = reqProjectRef(a) as Record<string, unknown>;
        const batch = ref.projectType === "batch";
        if (!batch && ref.projectType !== "single") {
          bad("Select a local single or batch project.");
        }
        exactFields(ref, batch ? ["projectType", "projectKey", "batchKey"] : ["projectType", "projectKey"]);
        for (const key of batch ? ["projectKey", "batchKey"] : ["projectKey"]) {
          const value = reqStr(ref, key);
          if (value === "." || value === ".." || !/^[A-Za-z0-9._-]+$/.test(value)) {
            bad("Invalid local footage project key.");
          }
        }
        if (action !== "view" && a.confirm !== true) {
          bad("Confirm the footage decision before saving it.");
        }
        // Only the native engine verifies the signed list, user and expiry.
        // Never downgrade a missing or malformed token to a legacy retry.
        if (action === "retry" &&
            !/^[0-9a-f]{64}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{43}$/.test(reqStr(a, "reviewToken"))) {
          bad("Reopen the footage review and confirm the current list.");
        }
        return { body: a };
      }),
      project_link: post(`${BASE}/project_link`, (a) => {
        optStr(a, "manifestPath");
        optStr(a, "review");
        if (
          typeof a.manifestPath !== "string" &&
          typeof a.review !== "string"
        ) {
          bad(
            'operation "project_link" requires args.manifestPath or args.review (string).',
          );
        }
        optStr(a, "localId");
        optStr(a, "remoteId");
        optStr(a, "relation");
        return { body: a };
      }),
      project_links: post(`${BASE}/project_links`, (a) => {
        exactFields(a, ["relation", "pairs"]);
        if (a.relation !== "same" && a.relation !== "different") {
          bad("Choose same or different for the selected project pairs.");
        }
        const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
        for (const item of reqArray(a, "pairs", 1, 200)) {
          const pair = exactFields(item, ["manifestPath", "localId", "remoteId"]);
          const local = reqStr(pair, "localId"), remote = reqStr(pair, "remoteId");
          // Bulk review accepts server-issued handles only. Native rechecks
          // eligibility and returns a separate result for each submitted pair.
          if (
            !/^review:[0-9a-f]{64}$/.test(reqStr(pair, "manifestPath")) ||
            !(uuid.test(local) || /^legacy:[0-9a-f]{64}$/.test(local)) ||
            !uuid.test(remote) || local === remote
          ) {
            bad("Select eligible project pairs from the current review list.");
          }
        }
        return { body: a };
      }),
      allow_reupload: post(`${BASE}/allow_reupload`, (a) => {
        reqProjectRef(a);
        optStr(a, "manifestPath");
        return { body: a };
      }),
      archive_uploaded: post(`${BASE}/archive_uploaded`, (a) => {
        reqProjectRef(a);
        return { body: a };
      }),
      recovery_post: post(`${BASE}/recovery`, (a) => {
        reqStr(a, "id");
        optStr(a, "videoId");
        optBool(a, "confirmedAbsent");
        optBool(a, "resumeSession");
        optStr(a, "studioReview");
        if ([a.videoId, a.confirmedAbsent, a.resumeSession].filter(Boolean).length !== 1) {
          bad("Choose exactly one upload recovery action.");
        }
        return { body: a };
      }),
      drive_package_delete_preview: post(
        `${BASE}/drive_package_delete/preview`,
        (a) => {
          const packages = reqArray(a, "packages", 1, 100);
          for (const p of packages) {
            if (!p || typeof p !== "object" || Array.isArray(p)) {
              bad(
                'operation "drive_package_delete_preview" requires each package to be an object {manifestPath, jobId}.',
              );
            }
            const rec = p as Record<string, unknown>;
            if (typeof rec.manifestPath !== "string" || typeof rec.jobId !== "string") {
              bad(
                'operation "drive_package_delete_preview" requires each package to carry string manifestPath and jobId.',
              );
            }
          }
          return { body: a };
        },
      ),
      drive_package_delete_get: {
        method: "GET",
        timeoutMs: READ_TIMEOUT_MS,
        capBytes: 64 * KiB,
        build: (a) => ({
          path: `${BASE}/drive_package_delete/${pathId(a, "plan_id")}`,
        }),
      },
      drive_package_delete_post: {
        method: "POST",
        timeoutMs: WRITE_TIMEOUT_MS,
        capBytes: 64 * KiB,
        build: (a) => ({
          path: `${BASE}/drive_package_delete/${pathId(a, "plan_id")}`,
        }),
      },
      drive_bridge_config: post(`/api/hds/drive_bridge/config`, (a) => {
        if ("root" in a) {
          bad(
            'operation "drive_bridge_config" never accepts a root change — the bridge root is immutable through this connector.',
          );
        }
        if (typeof a.enabled !== "boolean") {
          bad('operation "drive_bridge_config" requires args.enabled to be a boolean.');
        }
        return { body: { enabled: a.enabled } };
      }),
      drive_bridge_test: post(`/api/hds/drive_bridge/test`, (a) => {
        if (a.write === true) {
          bad(
            'operation "drive_bridge_test" never allows a write probe — args.write must be false.',
          );
        }
        const root = optStr(a, "root");
        const body: Record<string, unknown> = { write: false };
        if (root !== undefined) body.root = root;
        return { body };
      }),
      settings_post: post(`${BASE}/settings`, (a) => {
        if (a.installationRole !== "local" && a.installationRole !== "vps") {
          bad(
            'operation "settings_post" requires args.installationRole to be "local" or "vps".',
          );
        }
        return { body: { installationRole: a.installationRole } };
      }),
      parallel_settings_post: post(`${BASE}/parallel_settings`, (a) => {
        for (const [key, v] of Object.entries(a)) {
          if (typeof v !== "number" || !Number.isFinite(v)) {
            bad(
              `operation "parallel_settings_post" requires every value to be a number (args.${key} is not).`,
            );
          }
        }
        return { body: a };
      }),
      youtube_upload_history_post: post(`/api/hds/youtube_upload_history`, (a) => {
        if (a.action !== "mark_manual" && a.action !== "remove_latest_manual") {
          bad(
            'operation "youtube_upload_history_post" requires args.action to be mark_manual or remove_latest_manual.',
          );
        }
        reqStr(a, "project_name");
        optStr(a, "url");
        optStr(a, "channel");
        return { body: a };
      }),
      staged_delete: {
        method: "DELETE",
        timeoutMs: WRITE_TIMEOUT_MS,
        capBytes: 64 * KiB,
        build: (a) => ({ path: `${BASE}/staged/${pathId(a, "job_id")}` }),
      },
      // ---- phase-2 step B additions: fixed reads/writes the bundled
      // native frontend calls that step A's operation set did not cover
      // (header disk space, playlist picker, booking schedule reference,
      // local-project metadata editor, filename auto-match, channel
      // target mapping, duration probe, extension music inventory, and
      // the shared sync control's per-project status read). Same rules:
      // fixed paths, validated args, session attached host-side. ----
      storage_get: get(`${BASE}/storage`, 64 * KiB),
      playlists_get: {
        method: "GET",
        timeoutMs: READ_TIMEOUT_MS,
        capBytes: 64 * KiB,
        build: (a) => ({
          path: `${BASE}/playlists${qs([["channel", reqStr(a, "channel")]])}`,
        }),
      },
      schedule_reference_get: {
        method: "GET",
        timeoutMs: READ_TIMEOUT_MS,
        capBytes: 256 * KiB,
        build: (a) => {
          const pairs: [string, string][] = [["channel", reqStr(a, "channel")]];
          if (optBool(a, "refresh") === true) pairs.push(["refresh", "1"]);
          else pairs.push(["cache_only", "1"]);
          return { path: `${BASE}/schedule_reference${qs(pairs)}` };
        },
      },
      project_meta_get: {
        method: "GET",
        timeoutMs: READ_TIMEOUT_MS,
        capBytes: 256 * KiB,
        build: (a) => {
          const pairs: [string, string][] = [["project", reqStr(a, "project")]];
          const source = optStr(a, "source");
          const batch = optStr(a, "batch");
          if (source !== undefined) pairs.push(["source", source]);
          if (batch !== undefined) pairs.push(["batch", batch]);
          return { path: `${BASE}/meta${qs(pairs)}` };
        },
      },
      imported_meta_get: {
        method: "GET",
        timeoutMs: READ_TIMEOUT_MS,
        capBytes: 256 * KiB,
        build: (a) => ({
          path: `${BASE}/imported_meta${qs([["video_path", reqStr(a, "video_path")]])}`,
        }),
      },
      match_project_post: post(`${BASE}/match_project`, (a) => {
        reqStr(a, "filename");
        return { body: { filename: a.filename } };
      }),
      channel_mapping_post: post(`${BASE}/channel_mapping`, (a) => {
        reqStr(a, "hds_channel");
        reqStr(a, "target_channel_id");
        return {
          body: {
            hds_channel: a.hds_channel,
            target_channel_id: a.target_channel_id,
          },
        };
      }),
      video_duration_post: post(`${BASE}/video_duration`, (a) => {
        reqStr(a, "path");
        return { body: { path: a.path } };
      }),
      extended_music_post: post(
        `${BASE}/extended_music`,
        (a) => {
          const body: Record<string, unknown> = {};
          const project = optStr(a, "project");
          if (project !== undefined) body.project = project;
          if (a.projectRef !== undefined && a.projectRef !== null) {
            if (
              typeof a.projectRef !== "object" ||
              Array.isArray(a.projectRef)
            ) {
              bad(
                'operation "extended_music_post" requires args.projectRef to be an object when present.',
              );
            }
            body.projectRef = a.projectRef;
          }
          if (body.project === undefined && body.projectRef === undefined) {
            bad(
              'operation "extended_music_post" requires args.project or args.projectRef.',
            );
          }
          return { body };
        },
        256 * KiB,
      ),
      drive_migration_post: post(`${BASE}/drive_migration`, (a) => {
        const action = a.action;
        if (
          action !== "preview" &&
          action !== "apply" &&
          action !== "resume" &&
          action !== "finalize" &&
          action !== "resolve_receipt"
        ) {
          bad(
            'operation "drive_migration_post" requires args.action to be one of preview|apply|resume|finalize|resolve_receipt.',
          );
        }
        optStr(a, "reviewId");
        optStr(a, "receiptId");
        optStr(a, "selected");
        return { body: a };
      }),
      upload_statuses_post: post(
        `/api/hds/upload_statuses`,
        (a) => {
          const projects = reqArray(a, "projects", 1, 500);
          for (const p of projects) {
            if (typeof p !== "string") {
              bad(
                'operation "upload_statuses_post" requires args.projects to be an array of strings.',
              );
            }
          }
          return { body: { projects } };
        },
        256 * KiB,
      ),
    };

    const spec = OPS[operation] as OpSpec | undefined;
    if (!spec) {
      bad(`unknown operation "${operation}".`);
    }
    const built = (spec as OpSpec).build(rawArgs);

    // Read the native session cookie host-side from the single fixed
    // cookie jar (Netscape format). The value is used only as the
    // Cookie header on this socket request — it is never returned,
    // logged, or included in any result. A missing file or cookie is
    // a hard failure: never fall back to anonymous, never forge one.
    let jar: string;
    try {
      jar = await readFile(COOKIE_FILE, "utf8");
    } catch {
      throw transportError(
        "the native session cookie file is missing or unreadable on the host — no native session is available.",
      );
    }
    let sessionValue: string | null = null;
    for (const rawLine of jar.split("\n")) {
      const line = rawLine.startsWith("#HttpOnly_")
        ? rawLine.slice("#HttpOnly_".length)
        : rawLine;
      if (!line || line.startsWith("#")) continue;
      const fields = line.split("\t");
      if (fields.length < 7) continue;
      const [domain, , , , , name, ...valueParts] = fields;
      if (
        (domain === "127.0.0.1" || domain === ".127.0.0.1") &&
        name === "session"
      ) {
        sessionValue = valueParts.join("\t").trim();
        break;
      }
    }
    if (!sessionValue) {
      throw transportError(
        "no \"session\" cookie for 127.0.0.1 was found in the native session cookie file — no native session is available.",
      );
    }

    // Node's official http.request with socketPath: a Unix domain
    // socket IPC to the same native app — no TCP, no tunnel, no
    // proxy involvement. Host header fixed to 127.0.0.1 (the host
    // the native session cookie belongs to); per-operation timeout;
    // any response larger than the operation's cap is rejected. Only
    // { status, body } is returned; request headers and the cookie
    // never leave the host.
    const payload =
      built.body === undefined ? null : JSON.stringify(built.body);
    const headers: Record<string, string> = {
      Host: "127.0.0.1",
      Cookie: `session=${sessionValue}`,
    };
    if (operation === "publications" || isTelegramRead) {
      headers.Origin = "http://127.0.0.1";
      headers["X-Requested-With"] = "YtFusion";
    }
    if (payload !== null) {
      headers["Content-Type"] = "application/json";
      headers["Content-Length"] = String(Buffer.byteLength(payload));
    }
    const capBytes = (spec as OpSpec).capBytes;
    const timeoutMs = (spec as OpSpec).timeoutMs;

    // ---- service-on-request revive (Fase 4 lifecycle) ----
    // The native engine runs under a host service that may be down
    // when a call arrives (VM resume, service stopped). A failure at
    // CONNECTION level — the socket file is missing (ENOENT) or a
    // stale socket refuses the connection (ECONNREFUSED) before any
    // response arrives — proves nothing reached native, so the call
    // runs the fixed home-persisted launcher ONCE (execFile, no
    // shell, no caller-supplied path or args; the launcher is
    // flock-guarded and idempotent and only starts the engine) and
    // then retries the same operation exactly ONCE. Any native
    // response — success or error — ends the matter: it is returned
    // untouched and never retried. A timeout or a mid-response error
    // is NOT connection-level (the request may already be with
    // native) and is never revived or retried. If the retry also
    // fails at connection level, the caller gets a concrete 503
    // engine_starting body instead of a transport error, so the
    // mount can keep the native loading state and re-check.
    const LAUNCHER_PATH =
      "<LAUNCHER_PATH>";
    const LAUNCHER_WAIT_MS = 20000;
    const ENGINE_STARTING_BODY = JSON.stringify({
      success: false,
      error: "native engine starting",
      engine_starting: true,
    });
    const CONNECTION_FAILURE: unique symbol = Symbol(
      "nativeYtUploadConnectionFailure",
    );
    type TaggedError = Error & { [CONNECTION_FAILURE]?: true };
    const isConnectionFailure = (err: unknown): boolean =>
      err instanceof Error &&
      (err as TaggedError)[CONNECTION_FAILURE] === true;
    const isConnectionErrorCode = (err: unknown): boolean => {
      const code = (err as { code?: unknown } | null)?.code;
      return code === "ENOENT" || code === "ECONNREFUSED";
    };
    const runLauncherOnce = async (): Promise<void> => {
      try {
        await execFileAsync(LAUNCHER_PATH, [], {
          timeout: LAUNCHER_WAIT_MS,
          maxBuffer: 64 * KiB,
        });
      } catch {
        // The launcher's own outcome (still starting past the wait,
        // a non-zero exit, a missing script) never decides this
        // call: the single retry below does. If the engine is still
        // unreachable the caller gets the engine_starting 503.
      }
    };

    const sendOnce = (): Promise<{ status: number; body: string }> =>
      new Promise<{ status: number; body: string }>((resolve, reject) => {
        const fail = (detail: string) =>
          reject(
            transportError(
              `request to the native backend failed: ${detail}`,
            ),
          );
        const failConnection = (detail: string) => {
          const err: TaggedError = new Error(
            `nativeYtUpload: request to the native backend failed: ${detail}`,
          );
          err[CONNECTION_FAILURE] = true;
          reject(err);
        };
        // True once the native response callback has fired: from
        // that moment a native response exists and no failure of
        // this attempt may be treated as connection-level.
        let sawResponse = false;
        const req = httpRequest(
          {
            socketPath: SOCKET_PATH,
            path: built.path,
            method: (spec as OpSpec).method,
            headers,
            timeout: timeoutMs,
          },
          (res) => {
            sawResponse = true;
            const chunks: Buffer[] = [];
            let total = 0;
            res.on("data", (chunk: Buffer) => {
              total += chunk.length;
              if (total > capBytes) {
                req.destroy();
                fail(
                  `the native backend response for operation "${operation}" exceeds its ${capBytes}-byte cap and was rejected.`,
                );
                return;
              }
              chunks.push(chunk);
            });
            res.on("end", () => {
              const status = res.statusCode ?? 0;
              if (status <= 0) {
                fail("the native backend response carried no HTTP status.");
                return;
              }
              resolve({
                status,
                body: Buffer.concat(chunks).toString("utf8"),
              });
            });
            res.on("error", (err) => {
              fail(
                err.message.split("\n")[0]?.slice(0, 200) ?? "unknown error",
              );
            });
          },
        );
        req.on("timeout", () => {
          req.destroy();
          fail(
            `the native backend did not respond within ${timeoutMs / 1000} seconds.`,
          );
        });
        req.on("error", (err) => {
          const detail =
            err.message.split("\n")[0]?.slice(0, 200) ?? "unknown error";
          if (!sawResponse && isConnectionErrorCode(err)) {
            failConnection(detail);
            return;
          }
          fail(detail);
        });
        if (payload !== null) req.write(payload);
        req.end();
      }).then(response => {
        if (!isTelegramRead) return response;
        if (response.status !== 200) return telegramFailure(response.status);
        return { status: 200, body: JSON.stringify(telegramSummary(response.body)) };
      });

    try {
      return await sendOnce();
    } catch (firstErr) {
      if (!isConnectionFailure(firstErr)) throw firstErr;
      await runLauncherOnce();
      try {
        return await sendOnce();
      } catch (retryErr) {
        if (isConnectionFailure(retryErr)) {
          return { status: 503, body: ENGINE_STARTING_BODY };
        }
        throw retryErr;
      }
    }
    } catch (err) {
      // Connector error boundary: a tagged validation error (400 —
      // native was never called) or transport error (502 — timeout,
      // response cap, or a socket failure after connect) returns as
      // a structured native-shaped error body the native UI displays
      // verbatim, instead of a handler throw the action framework
      // masks as a generic 500. Untagged errors are programming
      // errors and still throw.
      const kind = (err as ConnectorError | null)?.connectorKind;
      // Even parse and socket errors can quote private data or host paths.
      if (isTelegramRead) return telegramFailure(kind === "validation" ? 400 : 502);
      if (kind === "validation" || kind === "transport") {
        return {
          status: kind === "validation" ? 400 : 502,
          body: JSON.stringify({
            success: false,
            error: err instanceof Error ? err.message : String(err),
          }),
        };
      }
      throw err;
    }
  },
  async nativeYtUploadThumbnail({ job_id, manifest_path, v }) {
    // Same fixed socket + cookie jar as nativeYtUpload; the session
    // value is used only as the Cookie header on this socket request
    // and never crosses the boundary.
    const SOCKET_PATH =
      "<SOCKET_PATH>";
    const COOKIE_FILE =
      "<COOKIE_JAR>";
    const CAP_BYTES = 512 * 1024;
    const TIMEOUT_MS = 30000;

    const bad = (msg: string): never => {
      throw new Error(`nativeYtUploadThumbnail: ${msg}`);
    };

    // ---- args validation: the native asset forms only ----
    if (job_id === undefined && manifest_path === undefined) {
      bad("either job_id or manifest_path is required.");
    }
    if (job_id !== undefined && !/^[0-9a-f]{12}$/.test(job_id)) {
      bad(
        `job_id "${job_id}" is not in the native 12-hex jobId shape and was rejected.`,
      );
    }
    if (manifest_path !== undefined) {
      const p = manifest_path;
      if (
        typeof p !== "string" ||
        p.length === 0 ||
        p.length > 1024 ||
        !p.endsWith(".json") ||
        p.startsWith("/") ||
        p.includes("\\") ||
        // eslint-disable-next-line no-control-regex
        /[\u0000-\u001f\u007f]/.test(p) ||
        p.split("/").some((seg) => seg === ".." || seg === "")
      ) {
        bad(
          "manifest_path is not a Drive-root-relative manifest .json path and was rejected.",
        );
      }
    }
    if (v !== undefined && !/^[A-Za-z0-9._-]{1,128}$/.test(v)) {
      bad("v is not in the native cache-buster shape and was rejected.");
    }

    const pairs: [string, string][] = [];
    if (manifest_path !== undefined) pairs.push(["manifestPath", manifest_path]);
    if (job_id !== undefined) pairs.push(["jobId", job_id]);
    if (v !== undefined) pairs.push(["v", v]);
    const path =
      "/api/hds/yt_upload/drive_thumbnail?" +
      pairs.map(([k, val]) => `${k}=${encodeURIComponent(val)}`).join("&");

    let jar: string;
    try {
      jar = await readFile(COOKIE_FILE, "utf8");
    } catch {
      throw new Error(
        "nativeYtUploadThumbnail: the native session cookie file is missing or unreadable on the host — no native session is available.",
      );
    }
    let sessionValue: string | null = null;
    for (const rawLine of jar.split("\n")) {
      const line = rawLine.startsWith("#HttpOnly_")
        ? rawLine.slice("#HttpOnly_".length)
        : rawLine;
      if (!line || line.startsWith("#")) continue;
      const fields = line.split("\t");
      if (fields.length < 7) continue;
      const [domain, , , , , name, ...valueParts] = fields;
      if (
        (domain === "127.0.0.1" || domain === ".127.0.0.1") &&
        name === "session"
      ) {
        sessionValue = valueParts.join("\t").trim();
        break;
      }
    }
    if (!sessionValue) {
      throw new Error(
        "nativeYtUploadThumbnail: no \"session\" cookie for 127.0.0.1 was found in the native session cookie file — no native session is available.",
      );
    }

    return await new Promise<{
      status: number;
      content_type: string;
      base64: string;
      error: string | null;
    }>((resolve, reject) => {
      const fail = (detail: string) =>
        reject(
          new Error(
            `nativeYtUploadThumbnail: request to the native backend failed: ${detail}`,
          ),
        );
      const req = httpRequest(
        {
          socketPath: SOCKET_PATH,
          path,
          method: "GET",
          headers: { Host: "127.0.0.1", Cookie: `session=${sessionValue}` },
          timeout: TIMEOUT_MS,
        },
        (res) => {
          const chunks: Buffer[] = [];
          let total = 0;
          res.on("data", (chunk: Buffer) => {
            total += chunk.length;
            if (total > CAP_BYTES) {
              req.destroy();
              fail(
                `the native thumbnail response exceeds the ${CAP_BYTES}-byte cap and was rejected.`,
              );
              return;
            }
            chunks.push(chunk);
          });
          res.on("end", () => {
            const status = res.statusCode ?? 0;
            if (status <= 0) {
              fail("the native backend response carried no HTTP status.");
              return;
            }
            const body = Buffer.concat(chunks);
            const contentType = String(res.headers["content-type"] ?? "");
            if (contentType.startsWith("image/")) {
              resolve({
                status,
                content_type: contentType,
                base64: body.toString("base64"),
                error: null,
              });
              return;
            }
            // Native JSON error (e.g. 404 {"success":false,...}):
            // pass the concrete body through as the error — never
            // disguise it as image bytes.
            resolve({
              status,
              content_type: "",
              base64: "",
              error:
                body.toString("utf8").slice(0, 300) ||
                `the native backend answered HTTP ${status} without an image.`,
            });
          });
          res.on("error", (err) => {
            fail(err.message.split("\n")[0]?.slice(0, 200) ?? "unknown error");
          });
        },
      );
      req.on("timeout", () => {
        req.destroy();
        fail(
          `the native backend did not respond within ${TIMEOUT_MS / 1000} seconds.`,
        );
      });
      req.on("error", (err) => {
        fail(err.message.split("\n")[0]?.slice(0, 200) ?? "unknown error");
      });
      req.end();
    });
  },
});
