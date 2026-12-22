/**
 * Pilott runs on Sri Lanka's clock (UTC+5:30, no daylight saving) wherever the server or the reader
 * is. A hosted server is usually on UTC, so "9:00 AM" typed into a form would otherwise be stored,
 * and shown to someone else, five and a half hours off.
 */
const OFFSET_MINUTES = 330;

/**
 * The same moment, shifted so its local fields (getHours, getMonth, date-fns `format`) read Sri
 * Lanka's clock on any machine. For reading only: never store it or compare it with a real date.
 */
export function onSriLankaClock(d: Date) {
  return new Date(d.getTime() + (OFFSET_MINUTES + d.getTimezoneOffset()) * 60_000);
}

/** Right now, with Sri Lanka's hours, day and month in its local fields. */
export function sriLankaNow() {
  return onSriLankaClock(new Date());
}

/** The calendar day in Sri Lanka as yyyy-mm-dd. */
export function dayKey(d: Date = new Date()) {
  const s = onSriLankaClock(d);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(s.getDate())}`;
}

const LOCAL = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?$/;

/**
 * What a date or date-and-time field holds ("2026-12-22", "2026-12-22T14:30") as the real moment.
 * Null when it is empty, not a date, or not in this century (a mistyped year such as 0026).
 */
export function parseSriLanka(v: string | null | undefined): Date | null {
  const m = v?.trim().match(LOCAL);
  if (!m) return null;
  const [, year, month, day, hour = "00", minute = "00"] = m;
  if (Number(year) < 2000 || Number(year) > 2100) return null;
  const d = new Date(`${year}-${month}-${day}T${hour}:${minute}:00+05:30`);
  // 31 February does not exist, but JavaScript would quietly turn it into 3 March.
  return Number.isNaN(d.getTime()) || dayKey(d) !== `${year}-${month}-${day}` ? null : d;
}
