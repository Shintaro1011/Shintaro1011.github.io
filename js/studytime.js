// 勉強時間: seconds per day the player spent on questions and the term dictionary.
// log = { "YYYY-MM-DD": seconds }
import { dayNumber } from "./rules.js";

export const IDLE_MS = 3 * 60 * 1000;   // no touch for 3 minutes: not studying
export const TICK_CAP_MS = 30 * 1000;   // one tick never counts more than this (phone asleep etc.)

export const addStudy = (log, day, sec) => ({ ...(log || {}), [day]: ((log || {})[day] || 0) + sec });

// Seconds to add since the last tick.
export function studySeconds({ last, lastInput, now, studying, visible }) {
  if (!studying || !visible || now - lastInput > IDLE_MS) return 0;
  return Math.round(Math.min(Math.max(0, now - last), TICK_CAP_MS) / 1000);
}

const pad = (n) => String(n).padStart(2, "0");
function fromDay(n) {
  const d = new Date(n * 86400000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function studySummary(log, today) {
  log = log || {};
  const t = dayNumber(today);
  const dow = (new Date(t * 86400000).getUTCDay() + 6) % 7; // Monday = 0
  const entries = Object.entries(log);
  const sum = (f) => entries.filter(([d]) => f(d)).reduce((a, [, s]) => a + s, 0);
  const byMonth = {};
  for (const [d, s] of entries) byMonth[d.slice(0, 7)] = (byMonth[d.slice(0, 7)] || 0) + s;
  return {
    today: log[today] || 0,
    week: sum((d) => dayNumber(d) >= t - dow && dayNumber(d) <= t),
    month: sum((d) => d.slice(0, 7) === today.slice(0, 7)),
    total: sum(() => true),
    studyDays: entries.filter(([, s]) => s >= 60).length,
    days: Array.from({ length: 14 }, (_, i) => { const date = fromDay(t - 13 + i); return { date, sec: log[date] || 0 }; }),
    months: Object.entries(byMonth).sort((a, b) => b[0].localeCompare(a[0])).map(([month, sec]) => ({ month, sec })),
  };
}

export function fmtStudy(sec) {
  const m = Math.floor(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)}時間${m % 60}分` : `${m}分`;
}
