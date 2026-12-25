// Daily streak, weekly charms, daily quest. Dates are Japan-time "YYYY-MM-DD".
import { dayNumber, daysBetween } from "./rules.js";

const pad = (n) => String(n).padStart(2, "0");
const fromDayNumber = (n) => { const d = new Date(n * 86400000); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };

export function todayJst(now = new Date()) {
  const d = new Date(now.getTime() + 9 * 3600000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function weekKey(ymd) {
  const n = dayNumber(ymd);
  const dow = (new Date(n * 86400000).getUTCDay() + 6) % 7; // Monday = 0
  return fromDayNumber(n - dow);
}

export function refillCharms(streak, today, cap) {
  const wk = weekKey(today);
  if (streak.lastRefillWeek === wk) return streak;
  return { ...streak, charms: cap, lastRefillWeek: wk };
}

// Call when the player answers their first question of a day.
export function updateStreak(streak, today, cap) {
  if (streak.lastPlayDate === today) return streak;
  const s = refillCharms({ ...streak, usedCharms: 0, broken: false }, today, cap);
  if (!s.lastPlayDate) return { ...s, count: 1, lastPlayDate: today };
  const missed = daysBetween(s.lastPlayDate, today) - 1;
  if (missed <= 0) return { ...s, count: s.count + 1, lastPlayDate: today };
  if (s.charms >= missed) return { ...s, count: s.count + 1, charms: s.charms - missed, usedCharms: missed, lastPlayDate: today };
  return { ...s, count: 1, broken: s.count > 1, lastPlayDate: today };
}

export function updateDaily(daily, today, cfg) {
  const d = daily.date === today ? { ...daily } : { date: today, done: 0, rewarded: false };
  d.done++;
  let reward = 0;
  if (!d.rewarded && d.done >= cfg.dailyQuestCount) { d.rewarded = true; reward = cfg.dailyQuestXp; }
  return { daily: d, reward };
}

export function recordWeekly(weekly, today, section, ok) {
  const wk = weekKey(today);
  let w = { ...weekly, sections: { ...weekly.sections } };
  if (w.week !== wk) {
    const last = w.week && w.answered ? { week: w.week, answered: w.answered, correct: w.correct, sections: w.sections } : w.last;
    w = { ...w, week: wk, answered: 0, correct: 0, sections: {}, last };
  }
  const sec = { ...(w.sections[section] || { answered: 0, correct: 0 }) };
  sec.answered++; if (ok) sec.correct++;
  w.sections[section] = sec;
  w.answered++; if (ok) w.correct++;
  return w;
}

// Last week's result, to show once at the start of a new week.
export function weeklyToShow(weekly, today) {
  const wk = weekKey(today);
  if (!weekly.last || weekly.shownFor === wk || weekly.last.week === wk) return null;
  return weekly.last;
}
