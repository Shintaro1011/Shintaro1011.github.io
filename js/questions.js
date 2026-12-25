// Turn a "point" (要点) into one concrete 4-choice question.
import { GENERATORS } from "./generators.js";
import { shuffle, pick } from "./random.js";

// avoid: texts never to repeat (this quest). soft: texts to skip while others are left (earlier quests).
export function buildQuestion(point, rng, avoid = [], soft = []) {
  let base;
  if (point.kind === "calc") {
    base = GENERATORS[point.generator](rng);
  } else {
    const left = point.variants.filter((x) => !avoid.includes(x.text));
    const fresh = left.filter((x) => !soft.includes(x.text));
    const v = pick(rng, fresh.length ? fresh : left.length ? left : point.variants);
    base = { ...v, explanation: [v.explanation, point.explanation].filter(Boolean).join("\n") };
  }
  const choices = shuffle([base.answer, ...base.wrong], rng);
  return {
    pointId: point.id,
    text: base.text,
    choices,
    correctIndex: choices.indexOf(base.answer),
    explanation: base.explanation,
  };
}

export function pointsInRange(points, progress) {
  return points.filter((p) => p.chapter < progress.chapter || (p.chapter === progress.chapter && p.page <= progress.page));
}

// Book chapters with printed page ranges (PDF page − 14).
export const CHAPTERS = [
  { n: 2, title: "第2章 2進数", start: 33, end: 68 }, { n: 3, title: "第3章 論理演算", start: 69, end: 104 },
  { n: 4, title: "第4章 データベース", start: 105, end: 156 }, { n: 5, title: "第5章 ネットワーク", start: 157, end: 196 },
  { n: 6, title: "第6章 セキュリティ", start: 197, end: 232 }, { n: 7, title: "第7章 アルゴリズムとデータ構造", start: 233, end: 274 },
  { n: 8, title: "第8章 テクノロジの計算問題", start: 275, end: 308 }, { n: 9, title: "第9章 ビジネスの要点", start: 309, end: 334 },
  { n: 10, title: "第10章 ビジネスの計算問題", start: 335, end: 366 },
];

export function bossChapters(progress) {
  return CHAPTERS.filter((c) => c.n < progress.chapter || (c.n === progress.chapter && progress.page >= c.end)).map((c) => c.n);
}

export const chapterPoints = (points, n) => points.filter((p) => p.chapter === n);

// Exam-style questions (bosses and strong enemies) available for a chapter at the current reading progress.
export const examPool = (exams, progress, chapter) => pointsInRange(exams, progress).filter((e) => e.chapter === chapter);

// Past questions (item.letter) keep IPA's ア〜エ order: their explanations name choices by letter.
export function buildExam(item, rng) {
  const at = item.letter ? "アイウエ".indexOf(item.letter) : -1;
  const choices = at >= 0 ? [...item.wrong.slice(0, at), item.answer, ...item.wrong.slice(at)] : shuffle([item.answer, ...item.wrong], rng);
  return { pointId: item.id, exam: true, text: item.text, choices, correctIndex: choices.indexOf(item.answer), explanation: item.explanation,
    ...(item.src ? { src: item.src } : {}),
    ...Object.fromEntries(["notes", "steps", "trap", "img", "table"].filter((k) => item[k] != null).map((k) => [k, item[k]])) };
}

// ---- recently asked questions (kept across quests so the same one does not come back soon) ----
export const RECENT_MAX = 150;
export const recentKey = (q) => (q.exam || q.cloze ? q.pointId : q.text);
export function rememberRecent(list, key) {
  const out = (list || []).filter((k) => k !== key);
  out.push(key);
  return out.slice(-RECENT_MAX);
}

// ---- fill-in-the-blank term checks: "{answer|wrong|wrong|wrong}" marks a blank ----
export function parseCloze(text) {
  const out = [];
  const re = /\{([^}]*)\}/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const [answer, ...wrong] = m[1].split("|");
    out.push({ answer, wrong });
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function buildCloze(item, rng) {
  const parts = parseCloze(item.text);
  const blanks = [];
  const shown = parts.map((x) => {
    if (typeof x === "string") return x;
    const choices = shuffle([x.answer, ...x.wrong], rng);
    blanks.push({ choices, correctIndex: choices.indexOf(x.answer) });
    return blanks.length - 1;
  });
  const full = parts.map((x) => (typeof x === "string" ? x : x.answer)).join("");
  return {
    pointId: item.id, cloze: true, term: item.term,
    text: `用語の意味チェック：「${item.term}」の説明の空欄を埋めよ。`,
    parts: shown, blanks,
    choices: blanks.flatMap((b) => b.choices),
    explanation: `${item.term}：${full}`,
  };
}

export const clozeOk = (q, picks) => q.blanks.every((b, k) => picks[k] === b.correctIndex);

export const CLOZE_CHANCE = 1 / 3;

// The question an enemy asks. used: keys already asked in this quest; recent: keys asked in earlier quests.
// Bosses: exam questions of their chapter, then that chapter's points. Strong enemies: an exam question of
// the enemy's chapter when one is left, else the enemy's own question. Normal: sometimes a term check of the
// enemy's chapter (same section first), else the enemy's own question. clozeOnly (term road): term checks only.
export function pickQuestion({ enemy, strong, boss, clozeOnly = false, exams, clozes = [], points, progress, used, recent = [], rng }) {
  const notUsed = (items) => items.filter((e) => !used.includes(e.id));
  const fresh = (items) => { const a = notUsed(items), b = a.filter((e) => !recent.includes(e.id)); return b.length ? b : a; };
  const fromPoint = (p) => {
    let q = buildQuestion(p, rng, used, recent);
    for (let i = 0; i < 8 && used.includes(q.text); i++) q = buildQuestion(p, rng, used, recent); // calc questions are random
    return q;
  };
  if (boss) {
    const ex = fresh(exams.filter((e) => e.chapter === boss));
    if (ex.length) return buildExam(pick(rng, ex), rng);
    const pts = chapterPoints(points, boss);
    const left = pts.filter((p) => !p.variants || p.variants.some((v) => !used.includes(v.text)));
    return fromPoint(pick(rng, left.length ? left : pts));
  }
  if (clozeOnly) { // term road: only term checks, the enemy's chapter (and section) first
    const all = fresh(pointsInRange(clozes, progress));
    const cs = all.filter((c) => c.chapter === enemy.chapter);
    const same = cs.filter((c) => c.section === enemy.section);
    const from = same.length ? same : cs.length ? cs : all;
    if (from.length) return buildCloze(pick(rng, from), rng);
    return fromPoint(enemy);
  }
  if (strong) {
    const ex = fresh(examPool(exams, progress, enemy.chapter));
    if (ex.length) return buildExam(pick(rng, ex), rng);
    return fromPoint(enemy);
  }
  if (rng() < CLOZE_CHANCE) {
    const cs = fresh(pointsInRange(clozes, progress).filter((c) => c.chapter === enemy.chapter));
    const same = cs.filter((c) => c.section === enemy.section);
    if (cs.length) return buildCloze(pick(rng, same.length ? same : cs), rng);
  }
  return fromPoint(enemy);
}
