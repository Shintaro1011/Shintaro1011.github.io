// Two devices played apart (one of them offline): combine both sides.
// base = the state both started from. What grew on each side is added; anything else comes from the side that changed it,
// or from the device used last when both did.
import { xpToNext, daysBetween } from "./rules.js";
import { makeConfig } from "./config.js";

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
// The db may hand keys back in another order, so compare with sorted keys.
const canon = (v) => (Array.isArray(v) ? `[${v.map(canon).join()}]` : isObj(v) ? `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join()}}` : JSON.stringify(v ?? null));
const same = (a, b) => canon(a) === canon(b);

// One value. add: numbers are counters.
function tri(b, m, t, mineLast, add) {
  if (same(m, t) && !(add && (typeof m === "number" || isObj(m)))) return m;
  if (same(m, b)) return t;
  if (same(t, b)) return m;
  if (add && typeof m === "number" && typeof t === "number") return m + t - (typeof b === "number" ? b : 0);
  if (isObj(m) && isObj(t)) return each(b, m, t, mineLast, add);
  return mineLast ? m : t;
}
function each(b, m, t, mineLast, add) {
  const out = {};
  for (const k of new Set([...Object.keys(t || {}), ...Object.keys(m || {})])) {
    const v = tri(b?.[k], m?.[k], t?.[k], mineLast, add);
    if (v !== undefined) out[k] = v;
  }
  return out;
}
// A list: what either side added stays, what either side removed goes.
function lists(b, m, t, key, max = Infinity) {
  b = b || []; m = m || []; t = t || [];
  const has = (l, x) => l.some((y) => key(y) === key(x));
  return [...t.filter((x) => has(m, x) || !has(b, x)), ...m.filter((x) => !has(t, x) && !has(b, x))].slice(-max);
}
// Counted per day or week: another date starts from zero, and the later date wins.
function dated(b, m, t, field, mineLast) {
  if (m[field] !== t[field]) return (m[field] || "") > (t[field] || "") ? m : t;
  return each(b?.[field] === m[field] ? b : { [field]: m[field] }, m, t, mineLast, true);
}
function players(b, m, t, mineLast, cfg) {
  const total = (p) => { let x = p.xp; for (let l = 1; l < p.level; l++) x += xpToNext(l, cfg); return x; };
  let level = 1, xp = Math.max(total(m), total(t), total(m) + total(t) - total(b));
  while (xp >= xpToNext(level, cfg)) { xp -= xpToNext(level, cfg); level++; }
  return { ...each(b, m, t, mineLast, false), level, xp };
}
function streaks(m, t) {
  if (m.lastPlayDate === t.lastPlayDate) return m.count >= t.count ? m : t;
  const [late, early] = (m.lastPlayDate || "") > (t.lastPlayDate || "") ? [m, t] : [t, m];
  // A device that had not heard of the streak counted from one: its days follow on without a gap.
  const days = early.lastPlayDate ? daysBetween(early.lastPlayDate, late.lastPlayDate) : Infinity;
  if (late.count < early.count && days <= late.count) return { ...late, count: early.count + days, charms: Math.max(late.charms, early.charms) };
  return late;
}

export function mergeStates(b, m, t) {
  b = JSON.parse(JSON.stringify(b)); m = JSON.parse(JSON.stringify(m)); t = JSON.parse(JSON.stringify(t));
  const last = (m.updatedAt || 0) >= (t.updatedAt || 0), top = last ? m : t;
  const out = each(b, m, t, last, false);
  for (const k of ["records", "sections", "studyLog", "secret", "kb"]) out[k] = each(b[k], m[k], t[k], last, true);
  for (const id of Object.keys(out.kb.done || {})) out.kb.done[id].perfect = !!(m.kb.done?.[id]?.perfect || t.kb.done?.[id]?.perfect);
  for (const [id, r] of Object.entries(out.kb.ex || {})) { // the later answer decides whether it is right now
    const a = m.kb.ex?.[id], c = t.kb.ex?.[id];
    if (a && c) { const l = a.last === c.last ? (last ? a : c) : a.last > c.last ? a : c; r.last = l.last; r.ok = l.ok; }
  }
  out.player = players(b.player, m.player, t.player, last, makeConfig(top.settings?.overrides || {}));
  out.streak = streaks(m.streak, t.streak);
  out.daily = dated(b.daily, m.daily, t.daily, "date", last);
  if (m.daily.date === t.daily.date) out.daily.rewarded = m.daily.rewarded || t.daily.rewarded;
  out.weekly = dated(b.weekly, m.weekly, t.weekly, "week", last);
  out.misses = m.misses.date === t.misses.date ? { ...top.misses, list: lists(b.misses.date === m.misses.date ? b.misses.list : [], m.misses.list, t.misses.list, (x) => x.key) } : dated(b.misses, m.misses, t.misses, "date", last);
  // Things under way come whole: half a quest from each side would not fit together.
  const whole = (f) => tri(canon(f(b)), canon(f(m)), canon(f(t)), last, false) === canon(f(m)) ? f(m) : f(t);
  const quest = whole((s) => [s.run, s.tower.run]);
  out.run = quest[0];
  out.tower = { ...top.tower, best: Math.max(m.tower.best || 0, t.tower.best || 0), run: quest[1] };
  out.lastRun = whole((s) => s.lastRun);
  const terms = {};
  for (const k of new Set([...Object.keys(t.cards.terms), ...Object.keys(m.cards.terms)])) { const x = whole((s) => s.cards.terms[k]); if (x) terms[k] = x; }
  out.cards = { ...out.cards, terms, session: whole((s) => s.cards.session), waiting: lists(b.cards.waiting, m.cards.waiting, t.cards.waiting, (x) => x.key, 30) };
  out.mock = { ...out.mock, active: whole((s) => s.mock.active), last: whole((s) => s.mock.last), history: lists(b.mock.history, m.mock.history, t.mock.history, canon, 50) };
  out.updatedAt = Math.max(m.updatedAt || 0, t.updatedAt || 0) + 1;
  return out;
}
