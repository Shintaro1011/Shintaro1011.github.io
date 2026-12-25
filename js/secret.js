// Hidden extras. Spec: ネタバレ注意_開かないでください/隠し要素.md
import { daysBetween } from "./rules.js";

export const RARE_CHANCE = 0.03;
export const RARE_TIME_SEC = 30;
export const RARE_XP_MULT = 10;
export const isRare = (rng) => rng() < RARE_CHANCE;

export function pendingLetter(secret, level, battleDate, today) {
  const shown = (secret && secret.lettersShown) || {};
  const left = daysBetween(today, battleDate);
  if (left >= 0 && left <= 7 && !shown.final7) return "final7";
  if (level >= 20 && !shown.lv20) return "lv20";
  if (level >= 10 && !shown.lv10) return "lv10";
  return null;
}

export function letterText(key, maou, best, worst) {
  if (key === "lv10") return `勇者よ。\n貴様がここまで来るとは思わなかった。${best ? `…特に「${best}」は、なかなかやるようだな。` : ""}\nだが調子に乗るなよ。わが城の門は、まだはるか遠い。\n――${maou}`;
  if (key === "lv20") return `…勇者よ。\n部下たちが次々と倒されている。${best ? `「${best}」の守りは、もはや貴様には通じぬらしい。` : ""}\nこれ以上強くなられては困る。…いや、困ってなどいない。断じて。\n――${maou}`;
  return `勇者よ。決戦まで、あと7日を切った。\n${worst ? `貴様の弱点は分かっている。「${worst}」だ。決戦の日、そこを突いてやる。` : "貴様に弱点などないというのか…？ 決戦の日を楽しみにしているぞ。"}\n震えて待つがよい。\n――${maou}`;
}
