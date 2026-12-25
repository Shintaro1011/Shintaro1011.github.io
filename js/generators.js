// Calculation question generators (book chapters 2-3).
// Each returns { text, answer, wrong:[3], explanation, params }.
import { randInt, pick, shuffle } from "./random.js";
import { GENERATORS2 } from "./generators2.js";

const bin8 = (v) => (v & 0xff).toString(2).padStart(8, "0");
const hex4 = (v) => (v & 0xffff).toString(16).toUpperCase().padStart(4, "0");
const toSigned8 = (v) => ((v & 0xff) << 24) >> 24;

// Fill wrong answers: take candidates in order, skip duplicates/answer, then use filler().
function wrongs(answer, candidates, filler) {
  const out = [];
  const seen = new Set([answer]);
  for (const c of candidates) {
    if (out.length === 3) break;
    if (!seen.has(c)) { seen.add(c); out.push(c); }
  }
  let guard = 0;
  while (out.length < 3 && guard++ < 200) {
    const c = filler();
    if (!seen.has(c)) { seen.add(c); out.push(c); }
  }
  return out;
}

function hexFracToDec(rng) {
  const digits = rng() < 0.6 ? 1 : 2;
  let v;
  do { v = randInt(rng, 1, 16 ** digits - 1); } while (v % 16 === 0 && digits === 2);
  const hexDigits = v.toString(16).toUpperCase().padStart(digits, "0");
  const hex = "0." + hexDigits;
  const value = v / 16 ** digits;
  const answer = String(value);
  const asDecimalDigits = "0." + String(v).replace(/^0+/, "");
  const wrong = wrongs(answer, [
    asDecimalDigits,
    String(v / 10 ** String(v).length),
    String(value + 1 / 16),
    String(Math.abs(value - 1 / 16)),
  ], () => String(randInt(rng, 1, 255) / 256));
  return {
    text: `16進数の小数 ${hex} を10進数で表したものはどれか。`,
    answer, wrong,
    explanation: `16進数の小数点以下の桁の重みは 1/16、1/256、…です。${hex} は ${v} ÷ ${16 ** digits} = ${answer} になります。16進数の${hexDigits}を10進数の数字のように読まないよう注意しましょう。`,
    params: { hex },
  };
}

function binToDec(rng) {
  const v = randInt(rng, 1, 255);
  const bin = bin8(v);
  const answer = String(v);
  const reversed = parseInt(bin.split("").reverse().join(""), 2);
  const wrong = wrongs(answer, [String(reversed), String(v + 1), String(v - 1), String(v * 2)],
    () => String(randInt(rng, 0, 255)));
  const terms = bin.split("").map((b, i) => (b === "1" ? 2 ** (7 - i) : 0)).filter(Boolean);
  return {
    text: `2進数 ${bin} を10進数で表したものはどれか。`,
    answer, wrong,
    explanation: `1が立っている桁の重みを足します：${terms.join(" + ")} = ${v}。`,
    params: { bin },
  };
}

function decToBin(rng) {
  const dec = randInt(rng, 1, 255);
  const answer = bin8(dec);
  const wrong = wrongs(answer, [
    answer.split("").reverse().join(""), bin8(dec + 1), bin8(dec - 1), bin8(dec ^ 0x10),
  ], () => bin8(randInt(rng, 0, 255)));
  return {
    text: `10進数 ${dec} を8ビットの2進数で表したものはどれか。`,
    answer, wrong,
    explanation: `${dec} を 128、64、32、16、8、4、2、1 の重みの和に分けると ${answer} になります。2で割り続けて余りを下から読む方法でも求められます。`,
    params: { dec },
  };
}

function binToHex(rng) {
  const bits = rng() < 0.5 ? 8 : 16;
  const v = randInt(rng, 1, 2 ** bits - 1);
  const bin = v.toString(2).padStart(bits, "0");
  const answer = v.toString(16).toUpperCase().padStart(bits / 4, "0");
  const groups = bin.match(/.{4}/g);
  const asDec = groups.map((g) => String(parseInt(g, 2))).join("");
  const swapped = answer.split("").reverse().join("");
  const wrong = wrongs(answer, [swapped, asDec, (v ^ 1).toString(16).toUpperCase().padStart(bits / 4, "0")],
    () => randInt(rng, 1, 2 ** bits - 1).toString(16).toUpperCase().padStart(bits / 4, "0"));
  return {
    text: `2進数 ${groups.join(" ")} を16進数で表したものはどれか。`,
    answer, wrong,
    explanation: `2進数を下から4桁ずつ区切り、それぞれを16進数の1桁にします：${groups.map((g) => `${g}→${parseInt(g, 2).toString(16).toUpperCase()}`).join("、")}。`,
    params: { bin },
  };
}

function twosComplementNeg(rng) {
  const n = randInt(rng, 1, 127);
  const answer = bin8(256 - n);
  const ones = bin8(255 - n);
  const signMag = bin8(0x80 | n);
  const wrong = wrongs(answer, [ones, signMag, bin8(n)], () => bin8(randInt(rng, 128, 255)));
  return {
    text: `10進数 −${n} を、8ビットの2の補数表現で表したものはどれか。`,
    answer, wrong,
    explanation: `まず +${n} を2進数にすると ${bin8(n)}。全ビットを反転すると ${ones}、それに1を加えた ${answer} が −${n} です。反転だけで止める（1の補数）間違いに注意。`,
    params: { n },
  };
}

function fixedPointNeg(rng) {
  let units;
  do { units = randInt(rng, 1, 127); } while (units % 16 === 0);
  const x = units / 16;
  const answer = bin8(256 - units);
  const ones = bin8(255 - units);
  const signMag = bin8(0x80 | units);
  const wrong = wrongs(answer, [ones, signMag, bin8(units)], () => bin8(randInt(rng, 128, 255)));
  return {
    text: `10進数 −${x} を、8ビットの固定小数点形式の2進数で表したものはどれか。小数点の位置は上位4ビットと下位4ビットの間とし、負数は2の補数表現を用いる。`,
    answer, wrong,
    explanation: `+${x} は整数部4ビット・小数部4ビットで ${bin8(units)}（${x}×16 = ${units} を8ビットにしたもの）。反転して1を加えた ${answer} が −${x} です。`,
    params: { x },
  };
}

function logicalShiftRight(rng) {
  const v = randInt(rng, 0x1000, 0xffff);
  const n = randInt(rng, 1, 3);
  const hex = hex4(v);
  const answer = hex4(v >>> n);
  const arith = hex4(((v << 16) >> 16) >> n);
  const wrong = wrongs(answer, [arith, hex4(v << n), hex4(v >>> (n + 1)), hex4(v >>> (n === 1 ? 2 : n - 1))],
    () => hex4(randInt(rng, 0, 0xffff)));
  return {
    text: `16ビットのレジスタに16進数 ${hex} が入っている。これを${n}ビット右に論理シフトした値はどれか。`,
    answer, wrong,
    explanation: `${hex} を2進数にすると ${(v).toString(2).padStart(16, "0").match(/.{4}/g).join(" ")}。右に${n}ビットずらし、空いた上位桁を0で埋めると ${(v >>> n).toString(2).padStart(16, "0").match(/.{4}/g).join(" ")} = ${answer} です。`,
    params: { hex, n },
  };
}

function arithShiftRight(rng) {
  const v = randInt(rng, 128, 255);
  const n = randInt(rng, 1, 3);
  const bin = bin8(v);
  const answer = bin8(toSigned8(v) >> n);
  const logical = bin8(v >>> n);
  const wrong = wrongs(answer, [logical, bin8(v << n), bin8(toSigned8(v) >> (n + 1))],
    () => bin8(randInt(rng, 0, 255)));
  return {
    text: `負の数を2の補数で表す8ビットの2進数 ${bin} を、${n}ビット右に算術シフトしたものはどれか。`,
    answer, wrong,
    explanation: `算術シフトでは符号ビットを残し、空いた上位桁を符号ビット（ここでは1）で埋めます。${bin} → ${answer}。0で埋めると論理シフトになってしまいます。`,
    params: { bin, n },
  };
}

function shiftAddMultiply(rng) {
  const n = randInt(rng, 1, 4);
  const answer = String(2 ** n + 1);
  const wrong = wrongs(answer, [String(2 ** n), String(2 ** n + 2), String(2 ** (n + 1)), String(n + 1)],
    () => String(randInt(rng, 2, 40)));
  const op = pick(rng, ["加える", "足す"]);
  return {
    text: `正の整数 x をレジスタに入れ、「${n}ビット左にシフトしてから x を${op}」操作をした。結果は x の何倍か。ここで、あふれは発生しないものとする。`,
    answer, wrong,
    explanation: `左に${n}ビットシフトすると 2^${n} = ${2 ** n} 倍。そこに x を足すので ${2 ** n} + 1 = ${answer} 倍です。`,
    params: { n },
  };
}

function bitOp(rng, kind) {
  const a = randInt(rng, 1, 255), b = randInt(rng, 1, 255);
  const sa = bin8(a), sb = bin8(b);
  const res = { AND: a & b, OR: a | b, XOR: a ^ b };
  const name = { AND: "論理積（AND）", OR: "論理和（OR）", XOR: "排他的論理和（XOR）" }[kind];
  const rule = { AND: "両方が1のときだけ1", OR: "どちらかが1なら1", XOR: "異なるときだけ1" }[kind];
  const answer = bin8(res[kind]);
  const others = Object.keys(res).filter((k) => k !== kind).map((k) => bin8(res[k]));
  const wrong = wrongs(answer, [...others, bin8(~res[kind])], () => bin8(randInt(rng, 0, 255)));
  return {
    text: `8ビットのデータ ${sa} と ${sb} の${name}をとった結果はどれか。`,
    answer, wrong,
    explanation: `${kind}は、各ビットで「${rule}」です。${sa} ${kind} ${sb} = ${answer}。`,
    params: { a: sa, b: sb },
  };
}

const FINITE = ["0.5", "0.25", "0.125", "0.375", "0.625", "0.75", "0.875", "0.0625", "0.1875", "0.3125"];
const INFINITE = ["0.1", "0.2", "0.3", "0.4", "0.6", "0.7", "0.8", "0.9", "0.05", "0.15"];

function infiniteFraction(rng) {
  const answer = pick(rng, INFINITE);
  const others = shuffle(FINITE, rng).slice(0, 3);
  return {
    text: `次の10進小数のうち、2進数で表すと無限小数になるものはどれか。`,
    answer, wrong: others,
    explanation: `0.5、0.25、0.125、0.0625 … の組み合わせで表せる数は、2進数でも有限の桁で表せます。${answer} はこれらの和で表せないので無限小数になります。（${others.join("、")} は表せます。）`,
    params: { answer, others },
  };
}

export const GENERATORS = {
  hexFracToDec, binToDec, decToBin, binToHex, twosComplementNeg, fixedPointNeg,
  logicalShiftRight, arithShiftRight, shiftAddMultiply,
  andMask: (rng) => bitOp(rng, "AND"),
  orMask: (rng) => bitOp(rng, "OR"),
  xorOp: (rng) => bitOp(rng, "XOR"),
  infiniteFraction,
  ...GENERATORS2,
};
