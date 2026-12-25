// "今日のリベンジ": questions missed today, asked again apart from quests.
// misses = { date: "YYYY-MM-DD", list: [{ key, enemyId, q }] }  (q: the question as it was asked)
import { shuffle } from "./random.js";

export function addMiss(misses, today, entry) {
  const list = misses && misses.date === today ? misses.list : [];
  if (list.some((x) => x.key === entry.key)) return { date: today, list };
  return { date: today, list: [...list, entry] };
}
export const todayMisses = (misses, today) => (misses && misses.date === today ? misses.list : []);
export const clearMiss = (misses, key) => ({ ...misses, list: misses.list.filter((x) => x.key !== key) });

// Ask it again with the choices in a new order (past questions keep IPA's ア〜エ order).
export function reshuffle(q, rng) {
  if (q.exam && q.src) return q;
  if (q.cloze) {
    const blanks = q.blanks.map((b) => { const choices = shuffle(b.choices, rng); return { choices, correctIndex: choices.indexOf(b.choices[b.correctIndex]) }; });
    return { ...q, blanks, choices: blanks.flatMap((b) => b.choices) };
  }
  const choices = shuffle(q.choices, rng);
  return { ...q, choices, correctIndex: choices.indexOf(q.choices[q.correctIndex]) };
}
