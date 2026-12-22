// Generic package — the two Space actions that expose the connector.
//
// These are the thin defineAction wrappers from the reference Space's
// server actions: each one only forwards to its typed privileged
// contract via ctx.executePrivileged and returns { status, body }
// (or the thumbnail's status / content_type / base64 / error). The
// operation enum is repeated here on purpose: the action request
// schema is the client-visible contract, the privileged contract is
// the host-side contract, and the two must name exactly the same
// operations. Assumes the host file already imports defineAction, z,
// PrivilegedContracts, and the PrivilegedResponse type from the
// Space SDK. In the reference Space these entries sit directly in
// the Actions map; here they are wrapped in a named object so the
// file stands alone — merge the entries into your Actions map.
// Bind requireOwner(ctx): Promise<void> on the server. It must verify
// the authenticated, non-delegated owner of this installation on every
// Telegram read. Resolve void on success and reject on any uncertainty.

export const NativeYtUploadActions = {
  nativeYtUploadCall: defineAction({
    description:
      "Phase-2 native-first connector: one thin call to the native YtFusion YT Upload backend over its private Unix socket, through the typed privileged nativeYtUpload contract only. The caller names one operation from the contract's fixed enum plus a plain-JSON args object; the contract maps it to one fixed native endpoint, validates the args, and attaches the host-side native session. Returns the operation name plus the native HTTP status and body text. Telegram reads take no arguments and return only filtered summaries. Validation/transport errors return structured 400/502 failures without weakening guards or replaying work. No spawnTask, no host file reads outside the declared contract, and no session cookie or secret is ever part of the result.",
    privileged: [PrivilegedContracts.nativeYtUpload],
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
      operation: z.string(),
      status: z.number(),
      body: z.string(),
    }),
    async handler(
      ctx,
      args,
    ): Promise<{ operation: string; status: number; body: string }> {
      const isTelegramRead = args.operation.startsWith("telegram_");
      if (isTelegramRead) {
        try {
          if (typeof requireOwner !== "function" || await requireOwner(ctx) !== undefined) {
            throw new Error("Owner check unavailable");
          }
        } catch {
          return {
            operation: args.operation,
            status: 403,
            body: JSON.stringify({ success: false, error: "Owner access required." }),
          };
        }
      }
      let result: PrivilegedResponse<
        typeof PrivilegedContracts.nativeYtUpload
      >;
      try {
        result = await ctx.executePrivileged(
          PrivilegedContracts.nativeYtUpload,
          { operation: args.operation, args: args.args },
        );
      } catch (err) {
        // Dispatch-level connector failure (privileged worker
        // unavailable, contract mismatch, worker timeout): return it
        // as a structured native-shaped error body naming the
        // concrete failure, never as a handler throw — a throw
        // reaches the browser only as the framework's generic 500
        // ("Something went wrong. Please try again."), which the
        // native UI cannot display or act on. Dispatch failure does
        // NOT prove the backend did not run: keep the result uncertain
        // and never automatically replay a mutation.
        const detail = isTelegramRead
          ? "Telegram information is unavailable."
          : err instanceof Error
            ? (err.message.split("\n")[0] ?? "unknown error")
            : "unknown error";
        return {
          operation: args.operation,
          status: 502,
          body: JSON.stringify({
            success: false,
            error: `Native connector call ${args.operation} failed: ${detail}`,
          }),
        };
      }
      return {
        operation: args.operation,
        status: result.status,
        body: result.body,
      };
    },
  }),

  nativeYtUploadThumbnail: defineAction({
    description:
      "Phase-2 thumbnail connector: fetches ONE native Drive-package thumbnail (the native backend's drive_thumbnail endpoint) over the private Unix socket through the typed privileged nativeYtUploadThumbnail contract only. The caller names the asset exactly as the native UI's selected row carries it — a native 12-hex job_id, or the row's Drive-root-relative manifest .json path, plus the optional v cache-buster. Returns the native HTTP status, the image content type, and the bytes as base64 (512 KiB cap enforced host-side); a native JSON error is returned as error text, never as image bytes. No session cookie or secret is ever part of the result.",
    privileged: [PrivilegedContracts.nativeYtUploadThumbnail],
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
    async handler(
      ctx,
      args,
    ): Promise<{
      status: number;
      content_type: string;
      base64: string;
      error: string | null;
    }> {
      let result: PrivilegedResponse<
        typeof PrivilegedContracts.nativeYtUploadThumbnail
      >;
      try {
        result = await ctx.executePrivileged(
          PrivilegedContracts.nativeYtUploadThumbnail,
          {
            job_id: args.job_id,
            manifest_path: args.manifest_path,
            v: args.v,
          },
        );
      } catch (err) {
        throw new Error(
          `nativeYtUploadThumbnail: the native thumbnail connector is not available in this runtime: ${
            err instanceof Error
              ? (err.message.split("\n")[0] ?? "unknown error")
              : "unknown error"
          }`,
        );
      }
      return {
        status: result.status,
        content_type: result.content_type,
        base64: result.base64,
        error: result.error,
      };
    },
  }),
};
