const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const shortDateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const monthYearFmt = new Intl.DateTimeFormat("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" });

function asUtc(iso: string): Date {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`);
}

/** "2026-11-03" → "3 Nov 2026". */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = asUtc(iso);
  return Number.isNaN(d.getTime()) ? iso : dateFmt.format(d);
}

/** "2026-11-03" → "3 Nov". */
export function formatShortDate(iso: string): string {
  const d = asUtc(iso);
  return Number.isNaN(d.getTime()) ? iso : shortDateFmt.format(d);
}

/** "2026-11-03" → "Nov 26" (chart axis). */
export function formatMonthYear(iso: string): string {
  const d = asUtc(iso);
  return Number.isNaN(d.getTime()) ? iso : monthYearFmt.format(d);
}

/** "14:40" → "2:40 PM". */
export function formatTime(t: string | null | undefined): string {
  if (!t) return "";
  const m = /^(\d{1,2}):(\d{2})/.exec(t);
  if (!m) return t;
  const h = Number(m[1]);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m[2]} ${suffix}`;
}

export function formatDateTime(date: string, time: string | null): string {
  const t = formatTime(time);
  return t ? `${formatDate(date)}, ${t}` : formatDate(date);
}

/** Days between an ISO date and today (UTC). */
export function daysAgo(iso: string, today = new Date()): number {
  const ms = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - asUtc(iso).getTime();
  return Math.round(ms / 86_400_000);
}

export function relativeDay(iso: string, today = new Date()): string {
  const d = daysAgo(iso, today);
  if (d === 0) return "Today";
  if (d === 1) return "Yesterday";
  if (d > 1 && d < 7) return `${d} days ago`;
  return formatDate(iso);
}

/** Today's date as YYYY-MM-DD in the user's own time zone. */
export function todayIso(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format(n);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}
