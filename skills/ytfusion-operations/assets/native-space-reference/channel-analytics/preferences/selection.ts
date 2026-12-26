// Shared by the client mount and server actions. Keep this module dependency-free.
export const LS_DURABLE_KEYS = new Set([
  "theme", "channelStatsMiniPeriod", "channelStatsRpmBasis", "channelStatsPrivacyMode",
  "channelStatsTab", "channelPublishingView", "channelActivityUpcoming",
  "channelActivityHorizon", "channelComparison.v1",
]);

export const MAX_COMPARISON_LENGTH = 16384;
// Native channel_views.js keys. These are column identifiers only.
const columns = new Set([
  "title", "internal_name", "handle", "account", "is_monetized", "ypp",
  "subscriber_count", "video_count", "watch_hours_365d", "views_24h", "views_48h",
  "views_7d", // Older layouts can still contain this retired column.
  "views_30d", "trend", "lastUpload", "lastPublished", "nextPublish",
  "scheduledCount", "lastScheduled", "interval", "typicalTime", "checkedAt",
  "regular", "regularNext", "live", "liveNext", "plannedCount", "nextUpload",
  "lastPlanned", "worker_status", "earnings_24h", "earnings_this_month",
  "earnings_last_month", "earnings_available", "revenueChart",
]);

function isColumns(value: unknown): boolean {
  return Array.isArray(value) && value.length <= columns.size && value.includes("title") &&
    value.every(key => columns.has(key)) && new Set(value).size === value.length;
}

function isLayout(item: unknown): boolean {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;
  const layout = item as Record<string, unknown>;
  const { view, density, custom } = layout;
  if (Object.keys(layout).length !== 4 || !isColumns(layout.columns) ||
      typeof density !== "string" || !["compact", "standard", "comfortable"].includes(density) ||
      typeof view !== "string" || !Array.isArray(custom)) return false;
  if (!["daily", "performance", "publishing", "operations", "revenue", "all", "current"].includes(view)
      && !custom.some((_, index) => view === "saved-" + index)) return false;
  return custom.every(entry =>
    entry && typeof entry === "object" && Object.keys(entry).length === 2 &&
    typeof entry.name === "string" && entry.name.trim().length > 0 &&
    entry.name.length <= 40 && !/[\u0000-\u001f\u007f@]/.test(entry.name) &&
    isColumns(entry.columns));
}

export function isNativeSelection(key: string, value: string): boolean {
  if (!LS_DURABLE_KEYS.has(key) || typeof value !== "string") return false;
  if (key === "channelComparison.v1") {
    if (value.length > MAX_COMPARISON_LENGTH) return false;
    try {
      const parsed: unknown = JSON.parse(value);
      // Native uses JSON.stringify. Reject shadowed fields in duplicate keys.
      return isLayout(parsed) && JSON.stringify(parsed) === value;
    } catch { return false; }
  }
  return value.length <= 512 &&
    (key !== "channelPublishingView" || value === "simple" || value === "advanced");
}
