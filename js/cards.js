// 用語カード: flip cards for terms the player could not read in a question, with tell-apart cards for look-alikes.
// cards = {
//   terms:   { [term]: { step, known, due, day, hot?, xpDay?, seen?, fable? } }
//            step: times remembered in a row (rank = min 3); known: last answer was 覚えた; day: last graded; hot: added by a miss or by hand (ms)
//   waiting: [{ key, terms, q }]  missed questions, asked again once all their terms are known
//   session: null | { date, queue: [item], done, xp, told: [group index], offered: [key] }
//            item: { t: "flip", term, repeat? } | { t: "tell", group, term, choices } | { t: "retry", key, q }
// }
import { glossaryFor } from "./glossary.js";
import { dayNumber } from "./rules.js";
import { shuffle } from "./random.js";
import { reshuffle } from "./revenge.js";

export const SESSION_MAX = 10, TERMS_PER_MISS = 3, WAITING_MAX = 30, CARD_XP = 2, RETRY_XP = 10;
const INTERVALS = [3, 7, 14, 30];
export const RANKS = [null, "銅", "銀", "金"];

export const newCards = () => ({ terms: {}, waiting: [], session: null });

const plusDays = (day, n) => new Date((dayNumber(day) + n) * 86400000).toISOString().slice(0, 10);
const card = (c, term) => c.terms[term] || { step: 0, known: false, due: null, day: null };
const put = (c, term, x) => ({ ...c, terms: { ...c.terms, [term]: x } });

// ---------- adding ----------
// The right answer and the choice mistaken for it come first (that pair was mixed up), then terms in the right answer and the text.
export function missTerms(q, picked, glossary) {
  if (q.cloze) return glossary[q.term] ? [q.term] : [];
  const right = q.choices[q.correctIndex], wrong = q.choices[picked];
  const out = [right, wrong].filter((t) => t && Object.hasOwn(glossary, t));
  for (const x of glossaryFor([right, q.text], glossary)) if (!out.includes(x.term)) out.push(x.term);
  return out.slice(0, TERMS_PER_MISS);
}

export const addHot = (c, term, today, now, seen) =>
  put(c, term, { ...card(c, term), known: false, due: today, hot: now, ...(seen ? { seen } : {}) });

export function missCards(c, { q, key, terms, today, now }) {
  let out = c;
  terms.forEach((t, i) => { out = addHot(out, t, today, now - i / 10, q.cloze ? "" : seenText(q.text, t)); });
  if (q.cloze || !terms.length) return out; // a term check is the card itself: nothing to ask again
  return { ...out, waiting: [...out.waiting.filter((w) => w.key !== key), { key, terms, q }].slice(-WAITING_MAX) };
}

// The part of the question around the term.
export function seenText(text, term, max = 80) {
  const t = text.replace(/\s+/g, " ");
  if (t.length <= max) return t;
  const at = Math.max(0, t.indexOf(term));
  const from = Math.max(0, Math.min(at - Math.floor((max - term.length) / 2), t.length - max));
  return `${from ? "…" : ""}${t.slice(from, from + max)}${from + max < t.length ? "…" : ""}`;
}

// ---------- grading ----------
export function gradeCard(c, term, grade, today) {
  const x = { ...card(c, term) };
  if (grade === "good") {
    if (x.day !== today || !x.step) x.step++; // one step a day
    x.known = true;
    x.due = plusDays(today, INTERVALS[Math.min(x.step, INTERVALS.length) - 1]);
  } else {
    x.step = Math.max(0, Math.min(x.step, 3) - 1);
    x.known = false;
    x.due = plusDays(today, 1);
  }
  x.day = today;
  delete x.hot;
  return put(c, term, x);
}
export const cardRank = (c, term) => Math.min(3, card(c, term).step);
export const knownTerms = (c, terms) => terms.filter((t) => card(c, t).known);

// Missed or hand-added terms (newest first), then terms whose review day has come.
export function dueTerms(c, today) {
  const all = Object.keys(c.terms);
  const hot = all.filter((t) => c.terms[t].hot).sort((a, b) => c.terms[b].hot - c.terms[a].hot);
  const due = all.filter((t) => !c.terms[t].hot && c.terms[t].due && c.terms[t].due <= today)
    .sort((a, b) => (c.terms[a].due < c.terms[b].due ? -1 : c.terms[a].due > c.terms[b].due ? 1 : 0));
  return [...hot, ...due];
}

// ---------- session ----------
// ctx = { today, chapterOf, upto, groups, rng }
const groupOf = (groups, term) => groups.findIndex((g) => g.terms.includes(term));

export function buildSession(c, ctx) {
  const { today, chapterOf, upto, groups } = ctx;
  const terms = dueTerms(c, today).filter((t) => chapterOf[t] != null).slice(0, SESSION_MAX);
  const fresh = (t) => !c.terms[t] && !terms.includes(t) && chapterOf[t] > 0 && chapterOf[t] <= upto;
  // Fill up with unseen terms: look-alikes of this session's terms first, then the current chapter backwards.
  for (const t of [...terms]) { const g = groups[groupOf(groups, t)]; if (g) terms.push(...g.terms.filter(fresh)); }
  for (const t of Object.keys(chapterOf).sort((a, b) => chapterOf[b] - chapterOf[a])) {
    if (terms.length >= SESSION_MAX) break;
    if (fresh(t)) { const g = groups[groupOf(groups, t)]; terms.push(...(g ? [t, ...g.terms.filter((x) => x !== t && fresh(x))] : [t])); }
  }
  const queue = terms.slice(0, SESSION_MAX).map((term) => ({ t: "flip", term }));
  return settle({ ...c, session: { date: today, queue, done: 0, xp: 0, told: [], offered: [] } }, ctx);
}
export const currentItem = (c) => (c.session && c.session.queue[0]) || null;

// When the queue runs out, offer the missed questions whose terms are all known now.
function settle(c, ctx) {
  const s = c.session;
  if (s.queue.length) return c;
  const ready = c.waiting.filter((w) => !s.offered.includes(w.key) && knownTerms(c, w.terms).length === w.terms.length);
  if (!ready.length) return c;
  return { ...c, session: { ...s, offered: [...s.offered, ...ready.map((w) => w.key)], queue: ready.map((w) => ({ t: "retry", key: w.key, q: reshuffle(w.q, ctx.rng) })) } };
}
const advance = (c, extra, ctx) => settle({ ...c, session: { ...c.session, done: c.session.done + 1, queue: [...c.session.queue.slice(1), ...extra] } }, ctx);

// grade: "again" | "unsure" | "good"
export function gradeFlip(c, grade, ctx) {
  const it = currentItem(c), extra = [];
  let out = it.repeat ? c : gradeCard(c, it.term, grade, ctx.today); // the first answer of the session decides
  if (grade === "again") extra.push({ t: "flip", term: it.term, repeat: true });
  else {
    const k = groupOf(ctx.groups, it.term), g = ctx.groups[k];
    if (g && !out.session.told.includes(k)) {
      const met = g.terms.filter((t) => card(out, t).day);
      if (met.length >= 2) {
        extra.push({ t: "tell", group: k, term: shuffle(met, ctx.rng)[0], choices: shuffle(g.terms, ctx.rng) });
        out = { ...out, session: { ...out.session, told: [...out.session.told, k] } };
      }
    }
  }
  return advance(out, extra, ctx);
}
export function answerTell(c, term, ctx) {
  const it = currentItem(c);
  let out = c;
  if (term !== it.term) for (const t of [it.term, term]) out = gradeCard(out, t, "unsure", ctx.today);
  return advance(out, [], ctx);
}
export function answerRetry(c, ok, ctx) {
  const it = currentItem(c);
  if (ok) return advance({ ...c, waiting: c.waiting.filter((w) => w.key !== it.key) }, [], ctx);
  let out = c;
  for (const t of (c.waiting.find((w) => w.key === it.key) || { terms: [] }).terms) out = gradeCard(out, t, "unsure", ctx.today);
  return advance(out, [], ctx);
}
export const skipRetry = (c, ctx) => advance(c, [], ctx);

// What a tell-apart card asks: the group's own wording, else the meaning with the term itself hidden.
export const tellAsk = (group, term, glossary) => (group.ask && group.ask[term]) || glossary[term].split(term).join("◯◯");

export function cardXp(c, term, today) {
  const x = card(c, term);
  return x.xpDay === today ? { cards: c, xp: 0 } : { cards: put(c, term, { ...x, xpDay: today }), xp: CARD_XP };
}
