// Game rules as pure functions. cfg = makeConfig(settings overrides).
import { shuffle, pick } from "./random.js";

export function dayNumber(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}
export const daysBetween = (a, b) => dayNumber(b) - dayNumber(a);

export const xpToNext = (level, cfg) => cfg.xpCurve.base + cfg.xpCurve.step * (level - 1);

export function applyXp(state, gain, cfg) {
  let { level, xp, unspentPoints } = state;
  let leveledUp = 0;
  xp += Math.max(0, gain);
  while (xp >= xpToNext(level, cfg)) {
    xp -= xpToNext(level, cfg);
    level++; leveledUp++; unspentPoints += cfg.pointsPerLevel;
  }
  return { level, xp, unspentPoints, leveledUp };
}

export function recencyFactor(lastCorrectDate, today, cfg) {
  if (!lastCorrectDate) return 1;
  const d = Math.max(0, daysBetween(lastCorrectDate, today));
  const min = cfg.recencyMinFactor;
  return Math.min(1, min + ((1 - min) * d) / cfg.recencyFullDays);
}

export const comboMult = (combo, cfg) => Math.min(2 ** Math.max(0, combo - 1), cfg.comboMultCap);

// known: the question uses a term the player remembers from the term cards.
export function xpForCorrect({ lastCorrectDate, wasInRetryList, combo, stats, known }, today, cfg) {
  const wise = 1 + cfg.xpPerChie * (stats.chie || 0);
  const base = Math.round(cfg.xpPerCorrect * recencyFactor(lastCorrectDate, today, cfg) * comboMult(combo, cfg) * wise * (known ? cfg.knownXpMult : 1));
  return base + (wasInRetryList ? cfg.retryBonusBase + cfg.retryBonusPerKioku * stats.kioku : 0);
}

export const explainXp = (s, cfg) => (cfg.explainXpBase + cfg.explainXpPerChie * s.chie) * ((s.chie || 0) >= 5 ? 2 : 1);
export const maxHp = (s, cfg) => cfg.baseHp + cfg.hpPerLevel * s.tairyoku;
export const timeLimit = (s, cfg) => cfg.timeLimitSec + cfg.mikiriSecPerLevel * s.mikiri;
export const hintsPerRun = (s, cfg) => cfg.baseHints + s.hint;
export const healsPerRun = (s, cfg) => cfg.baseHeals + s.kaifuku;
export const charmsPerWeek = (s, cfg) => cfg.baseCharmsPerWeek + s.kyusoku;

export function idealLevel(startDate, battleDate, today, cfg) {
  const total = daysBetween(startDate, battleDate);
  if (total <= 0) return cfg.targetLevel;
  const t = Math.min(1, Math.max(0, daysBetween(startDate, today) / total));
  // Ideal pace is even XP per day, so the ideal level climbs fast early and slows later.
  let need = 0;
  for (let l = 1; l < cfg.targetLevel; l++) need += xpToNext(l, cfg);
  let xp = need * t, level = 1;
  while (level < cfg.targetLevel && xp >= xpToNext(level, cfg)) { xp -= xpToNext(level, cfg); level++; }
  return level;
}

export function affinity(rec, cfg) {
  if (!rec || rec.answered < cfg.affinityMinAnswers) return "yellow";
  const rate = rec.correct / rec.answered;
  if (rate < cfg.affinityRed) return "red";
  if (rate >= cfg.affinityGreen) return "green";
  return "yellow";
}

// Choose enemies for one run: never the same point twice, spread over sections,
// up to 2 retry-list points first, weak sections weighted, at least one favourable (green) point.
// focus: { [chapter]: "more" | "off" } from the quest setup.
export function pickEnemies(points, records, sections, rng, cfg, focus = {}) {
  let usable = points.filter((p) => focus[p.chapter] !== "off");
  if (usable.length === 0) usable = points;
  if (usable.length === 0) return [];
  const n = Math.min(cfg.enemiesPerRun, usable.length);
  const aff = (p) => affinity(sections[p.section], cfg);
  const out = shuffle(usable.filter((p) => records[p.id]?.inRetryList), rng).slice(0, Math.min(cfg.retryPerRun ?? 2, n));
  const bySection = {};
  for (const p of usable) (bySection[p.section] ||= []).push(p);
  const secWeight = (sec) => {
    const p = bySection[sec][0];
    return (aff(p) === "red" ? 2 : 1) * (focus[p.chapter] === "more" ? 4 : 1);
  };
  // Chapters with many sections should not crowd out the rest: share each chapter's weight among its sections.
  const secsOfChapter = {};
  for (const sec of Object.keys(bySection)) { const ch = bySection[sec][0].chapter; secsOfChapter[ch] = (secsOfChapter[ch] || 0) + 1; }
  const weight = (sec) => secWeight(sec) / secsOfChapter[bySection[sec][0].chapter];
  let usedSecs = new Set(out.map((p) => p.section));
  while (out.length < n) {
    let secs = Object.keys(bySection).filter((sec) => !usedSecs.has(sec) && bySection[sec].some((p) => !out.includes(p)));
    if (!secs.length) { usedSecs = new Set(); secs = Object.keys(bySection).filter((sec) => bySection[sec].some((p) => !out.includes(p))); }
    const total = secs.reduce((a, sec) => a + weight(sec), 0);
    let r = rng() * total;
    const sec = secs.find((x) => (r -= weight(x)) < 0) || secs[secs.length - 1];
    out.push(pick(rng, bySection[sec].filter((p) => !out.includes(p))));
    usedSecs.add(sec);
  }
  const greens = usable.filter((p) => aff(p) === "green" && !out.includes(p));
  if (greens.length && !out.some((p) => aff(p) === "green") && out.length > 1) out[out.length - 1] = pick(rng, greens);
  return shuffle(out, rng);
}

// ---------- enemy HP: how many right answers it takes ----------
export function enemyMaxHp({ strong, boss, guardian }, cfg) {
  if (boss) return cfg.bossHp;
  if (guardian) return cfg.guardianHp;
  return strong ? cfg.strongHp : cfg.normalHp;
}
// A run saved while HP was still points of damage: the same share of the new HP, rounded up.
export function convertRun(run, cfg) {
  if (!run || run.hits) return run;
  const max = run.rare || run.revenge ? 1 : enemyMaxHp({ strong: !!(run.strong && run.strong[run.index]), boss: !!run.boss, guardian: !!run.guardian }, cfg);
  return { ...run, hits: true, enemyMax: max, enemyHp: Math.min(max, Math.ceil((run.enemyHp / (run.enemyMax || run.enemyHp || 1)) * max)) };
}

// 見切り5: correct within 10 seconds gives 1.5x XP.
export const speedBonus = (stats, answerSec) => ((stats.mikiri || 0) >= 5 && answerSec <= 10 ? 1.5 : 1);

// Road chosen before a quest: "hard" makes every enemy strong; "normal" about 1 in 5.
export const strongFlags = (n, road, rng) => Array.from({ length: n }, () => road === "hard" || (road !== "term" && rng() < 0.2));

// Settings the player may change. Numbers: [min, max]. Strings/dates validated.
export const TUNABLE = {
  timeLimitSec: [10, 600], xpPerCorrect: [1, 1000], recencyFullDays: [1, 60], targetLevel: [2, 999],
  enemiesPerRun: [1, 20], affinityRed: [0, 1], affinityGreen: [0, 1], dailyQuestCount: [1, 30],
};
export function sanitizeOverrides(input) {
  const out = {};
  for (const [k, [min, max]] of Object.entries(TUNABLE)) {
    if (input[k] === undefined || input[k] === "") continue;
    const n = Number(input[k]);
    if (Number.isFinite(n) && n >= min && n <= max) out[k] = n;
  }
  for (const k of ["gameName", "maouName"]) {
    const v = typeof input[k] === "string" ? input[k].trim().slice(0, 30) : "";
    if (v) out[k] = v;
  }
  const d = input.battleDate;
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const [y, m, dd] = d.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, dd));
    if (dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === dd) out.battleDate = d;
  }
  return out;
}

// HP the player loses on a miss: weak-section (red) enemies hit for 2. Revenge and the rare one do not hit.
export const damageTaken = ({ aff, rare = false, revenge = false }) => (rare || revenge ? 0 : aff === "red" ? 2 : 1);

// What happens after an answer: a miss on a normal enemy moves on to the next one.
export function nextStep({ ok, defeated, boss, hp }) {
  if (hp <= 0) return "retreat";
  if (defeated) return "nextEnemy";
  if (!ok && !boss) return "nextEnemy";
  return "sameEnemy";
}
