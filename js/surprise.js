// More hidden extras. Spec: ネタバレ注意_開かないでください/隠し要素.md (3〜5)
import { daysBetween } from "./rules.js";
import { pick } from "./random.js";

export const jstHour = (date) => (date.getUTCHours() + 9) % 24;

// Special days: correct answers give double XP all day.
export function specialDay(today, battleDate) {
  const md = today.slice(5);
  const left = daysBetween(today, battleDate);
  if (left === 100) return { key: "d100", name: "決戦100日前", xpMult: 2, note: "決戦まで、あと100日。今日だけ、正解の経験値が2倍！" };
  if (left === 30) return { key: "d30", name: "決戦30日前", xpMult: 2, note: "残り30日。今日だけ、正解の経験値が2倍！" };
  if (left === 1) return { key: "eve", name: "決戦前夜", xpMult: 2, note: "いよいよ明日が決戦。最後の仕上げ、正解の経験値が2倍！" };
  if (md === "12-24" || md === "12-25") return { key: "xmas", name: "聖夜の加護", xpMult: 2, note: "聖夜の加護で、今日だけ正解の経験値が2倍！" };
  if (md >= "01-01" && md <= "01-03") return { key: "newyear", name: "新春の加護", xpMult: 2, note: "あけましておめでとう！ 三が日は正解の経験値が2倍！" };
  return null;
}

export const TITLES = {
  combo5: { name: "五連撃の使い手", hint: "続けて正解すると…" },
  combo10: { name: "十連撃の伝説", hint: "もっと続けて正解すると…" },
  speed: { name: "閃光の解答者", hint: "とても速く正解すると…" },
  night: { name: "真夜中の勇者", hint: "みんなが寝ている時間に…" },
  morning: { name: "朝焼けの勇者", hint: "早起きして…" },
  streak7: { name: "七日の誓い", hint: "毎日続けると…" },
  streak30: { name: "不屈の勇者", hint: "ずっと続けると…" },
  boss3: { name: "門番殺し", hint: "ボスをたくさん倒すと…" },
  rare3: { name: "銀色の狩人", hint: "めったに会えない敵を…" },
  lv50: { name: "峠を越えし者", hint: "レベルを上げると…" },
  retry10: { name: "七転び八起き", hint: "前に間違えた問題に何度も勝つと…" },
  perfect: { name: "無傷の帰還", hint: "一度もダメージを受けずに…" },
};

// ctx: facts at the moment of a correct answer (or the end of a run).
export function newTitles(have, ctx) {
  const got = [];
  const check = (id, ok) => { if (ok && !have[id]) got.push(id); };
  check("combo5", ctx.combo >= 5);
  check("combo10", ctx.combo >= 10);
  check("speed", ctx.answerSec <= 5);
  check("night", ctx.hour >= 0 && ctx.hour < 5);
  check("morning", ctx.hour >= 5 && ctx.hour < 7);
  check("streak7", ctx.streak >= 7);
  check("streak30", ctx.streak >= 30);
  check("boss3", ctx.bossCleared >= 3);
  check("rare3", ctx.rareKills >= 3);
  check("lv50", ctx.level >= 50);
  check("retry10", ctx.retryClears >= 10);
  check("perfect", ctx.perfectRun);
  return got;
}

// Treasure chest found after beating an enemy.
export const CHEST_CHANCE = 0.06;
export function openChest(rng) {
  return pick(rng, [
    { kind: "hint", text: "問いかけの巻物（この冒険で答える前のAI質問＋1）" },
    { kind: "heal", text: "回復の薬（この冒険の回復＋1）" },
    { kind: "hp", text: "命の泉の水（HPが全快した）" },
    { kind: "seed", text: "力の種（次の正解の経験値が2倍）" },
  ]);
}
