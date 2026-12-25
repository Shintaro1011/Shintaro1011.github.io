// Calculation question generators for book chapters 5, 7, 8 and 10.
// Each returns { text, answer, wrong:[3], explanation, params }.
import { randInt, pick, shuffle } from "./random.js";

const r4 = (x) => String(Math.round(x * 10000) / 10000);
const yen = (n) => `${n.toLocaleString("ja-JP")}万円`;

function wrongs(answer, candidates, filler) {
  const out = [];
  const seen = new Set([answer]);
  for (const c of candidates) {
    if (out.length === 3) break;
    if (c != null && !seen.has(c) && !/NaN|Infinity|undefined|^-/.test(c)) { seen.add(c); out.push(c); }
  }
  let guard = 0;
  while (out.length < 3 && guard++ < 500) {
    const c = filler();
    if (!seen.has(c)) { seen.add(c); out.push(c); }
  }
  return out;
}

const maskOf = (prefix) => [24, 16, 8, 0].map((b) => Math.floor(((2 ** 32 - 2 ** (32 - prefix)) / 2 ** b)) % 256).join(".");

// ---------- chapter 5 ----------
function subnetHosts(rng) {
  const prefix = randInt(rng, 23, 30);
  const n = 2 ** (32 - prefix);
  const answer = String(n - 2);
  const mask = maskOf(prefix);
  const showPrefix = rng() < 0.4;
  return {
    text: `サブネットマスクが ${showPrefix ? `/${prefix}（${mask}）` : mask} のネットワークで、ホストに割り当てられるIPアドレスはいくつか。`,
    answer, wrong: wrongs(answer, [String(n), String(n - 1), String(n / 2 - 2), String(n * 2 - 2)], () => String(2 ** randInt(rng, 2, 10) - 2)),
    explanation: `マスクの0のビットがホスト部です。ホスト部は ${32 - prefix} ビットなので 2^${32 - prefix} = ${n} 通り。そこから、ホスト部がすべて0（ネットワークアドレス）とすべて1（ブロードキャストアドレス）の2つを除いて ${answer} 個です。`,
    params: { prefix },
  };
}

function networkAddress(rng) {
  const prefix = randInt(rng, 25, 29);
  const first = pick(rng, [192, 172, 10]);
  const second = first === 192 ? 168 : first === 172 ? randInt(rng, 16, 31) : randInt(rng, 0, 255);
  const third = randInt(rng, 0, 255), fourth = randInt(rng, 1, 254);
  const ip = `${first}.${second}.${third}.${fourth}`;
  const size = 2 ** (32 - prefix);
  const net = Math.floor(fourth / size) * size;
  const answer = `${first}.${second}.${third}.${net}`;
  const mask = maskOf(prefix);
  const wrong = wrongs(answer, [`${first}.${second}.${third}.${net + size - 1}`, `${first}.${second}.${third}.0`, `${first}.${second}.${third}.${(net + size) % 256}`, `${first}.${second}.${third}.${fourth}`],
    () => `${first}.${second}.${third}.${randInt(rng, 0, 255)}`);
  return {
    text: `IPアドレス ${ip}、サブネットマスク ${mask} のホストが属するネットワークのネットワークアドレスはどれか。`,
    answer, wrong,
    explanation: `IPアドレスとサブネットマスクをビットごとにANDします。最後の数だけ見れば十分で、${fourth}（${fourth.toString(2).padStart(8, "0")}）AND ${mask.split(".")[3]}（${Number(mask.split(".")[3]).toString(2).padStart(8, "0")}）= ${net}。よって ${answer} です。`,
    params: { ip, prefix },
  };
}

// ---------- chapter 7 ----------
function binarySearchMax(rng) {
  const n = pick(rng, [randInt(rng, 9, 1000), 2 ** randInt(rng, 4, 10) - 1, 2 ** randInt(rng, 4, 10)]);
  const k = Math.floor(Math.log2(n)) + 1;
  const answer = String(k);
  return {
    text: `昇順に並んだ ${n} 個のデータから、二分探索法で目的のデータを探す。最大の比較回数は何回か。`,
    answer, wrong: wrongs(answer, [String(k - 1), String(k + 1), String(Math.ceil(n / 2)), String(k + 2)], () => String(randInt(rng, 2, 20))),
    explanation: `二分探索は1回比較するごとに探す範囲がほぼ半分になります。2^${k - 1} = ${2 ** (k - 1)} ≦ ${n} < 2^${k} = ${2 ** k} なので、最大 ${k} 回（[log₂N]＋1回）です。線形探索なら最大 ${n} 回かかります。`,
    params: { n },
  };
}

function stackQueue(rng) {
  const kind = rng() < 0.5 ? "stack" : "queue";
  const ops = [];
  let next = 1, inside = 0, outs = 0;
  while (ops.length < 7) {
    if (inside > 0 && (rng() < 0.4 || next > 5)) { ops.push("out"); inside--; outs++; }
    else { ops.push(next++); inside++; }
  }
  while (outs < 3) { if (inside === 0) { ops.push(next++); inside++; } ops.push("out"); inside--; outs++; }
  const box = [], out = [];
  for (const op of ops) { if (op === "out") out.push(kind === "stack" ? box.pop() : box.shift()); else box.push(op); }
  const box2 = [], out2 = [];
  for (const op of ops) { if (op === "out") out2.push(kind === "stack" ? box2.shift() : box2.pop()); else box2.push(op); }
  const answer = out.join("、");
  const name = kind === "stack" ? "スタック" : "キュー";
  const [inOp, outOp] = kind === "stack" ? ["push", "pop"] : ["enq", "deq"];
  const seq = ops.map((o) => (o === "out" ? outOp : `${inOp}(${o})`)).join(" → ");
  const sorted = [...out].sort((a, b) => a - b).join("、");
  return {
    text: `空の${name}に対して、次の順で操作した。取り出された値を取り出した順に並べたものはどれか。\n${seq}`,
    answer, wrong: wrongs(answer, [out2.join("、"), [...out].reverse().join("、"), sorted], () => shuffle(out, rng).join("、")),
    explanation: kind === "stack"
      ? `スタックは「後入れ先出し（LIFO）」で、最後に入れた値から取り出されます。順に追うと ${answer} です。`
      : `キューは「先入れ先出し（FIFO）」で、最初に入れた値から取り出されます。順に追うと ${answer} です。`,
    params: { kind, ops },
  };
}

// ---------- chapter 8 ----------
function mipsCalc(rng) {
  const cpi = pick(rng, [2, 4, 5, 8, 10]);
  const mhz = cpi * pick(rng, [100, 150, 200, 250, 300, 400, 500]);
  const answer = `${mhz / cpi} MIPS`;
  const ghz = mhz / 1000;
  return {
    text: `クロック周波数 ${ghz >= 1 ? `${ghz}GHz` : `${mhz}MHz`} のCPUで、1命令の実行に平均 ${cpi} クロックかかる（CPI＝${cpi}）。このCPUの性能は約何MIPSか。`,
    answer, wrong: wrongs(answer, [`${mhz * cpi} MIPS`, `${mhz} MIPS`, `${mhz / cpi / 10} MIPS`, `${(mhz / cpi) * 10} MIPS`], () => `${randInt(rng, 1, 200) * 5} MIPS`),
    explanation: `1秒間のクロック数は ${mhz}百万回。1命令に ${cpi} クロックかかるので、1秒間に ${mhz} ÷ ${cpi} = ${mhz / cpi} 百万命令、つまり ${mhz / cpi} MIPS です。`,
    params: { mhz, cpi },
  };
}

function cacheAccess(rng) {
  const hit = pick(rng, [0.8, 0.85, 0.9, 0.95, 0.75]);
  const cache = pick(rng, [5, 10, 20]);
  const mem = pick(rng, [50, 60, 80, 100, 120]);
  const v = hit * cache + (1 - hit) * mem;
  const answer = `${r4(v)}ナノ秒`;
  return {
    text: `キャッシュメモリのアクセス時間が ${cache}ナノ秒、主記憶のアクセス時間が ${mem}ナノ秒、キャッシュのヒット率が ${Math.round(hit * 100)}% のとき、実効アクセス時間は何ナノ秒か。`,
    answer, wrong: wrongs(answer, [`${r4((1 - hit) * cache + hit * mem)}ナノ秒`, `${r4((cache + mem) / 2)}ナノ秒`, `${r4(hit * cache + mem)}ナノ秒`, `${r4(hit * cache)}ナノ秒`], () => `${randInt(rng, 5, 120)}ナノ秒`),
    explanation: `実効アクセス時間 ＝ キャッシュの時間 × ヒット率 ＋ 主記憶の時間 ×（1 − ヒット率）。${cache} × ${hit} ＋ ${mem} × ${r4(1 - hit)} = ${r4(v)} ナノ秒です。`,
    params: { hit, cache, mem },
  };
}

function availabilityCombo(rng) {
  const a = pick(rng, [0.8, 0.9, 0.95, 0.7, 0.6]), b = pick(rng, [0.8, 0.9, 0.95, 0.7, 0.99]);
  const mode = rng() < 0.5 ? "series" : "parallel";
  const series = a * b, par = 1 - (1 - a) * (1 - b);
  const v = mode === "series" ? series : par;
  const answer = r4(v);
  return {
    text: mode === "series"
      ? `稼働率 ${a} の装置Aと、稼働率 ${b} の装置Bを直列に接続した（両方動いているときだけシステムが動く）。システム全体の稼働率はいくらか。`
      : `稼働率 ${a} の装置Aと、稼働率 ${b} の装置Bを並列に接続した（どちらか一方でも動いていればシステムが動く）。システム全体の稼働率はいくらか。`,
    answer, wrong: wrongs(answer, [r4(mode === "series" ? par : series), r4((a + b) / 2), r4((1 - a) * (1 - b)), r4(Math.min(a, b))], () => r4(randInt(rng, 50, 99) / 100)),
    explanation: mode === "series"
      ? `直列は「両方とも動く確率」なので掛け算です。${a} × ${b} = ${r4(series)}。`
      : `並列は「両方とも止まる確率」を1から引きます。1 −（1 − ${a}）×（1 − ${b}）= 1 − ${r4(1 - a)} × ${r4(1 - b)} = ${r4(par)}。`,
    params: { a, b, mode },
  };
}

function mtbfAvailability(rng) {
  const mttr = pick(rng, [10, 20, 25, 40, 50, 100]);
  const mtbf = mttr * pick(rng, [4, 9, 19, 3, 24]);
  const v = mtbf / (mtbf + mttr);
  const answer = r4(v);
  return {
    text: `ある装置の MTBF（平均故障間隔）が ${mtbf}時間、MTTR（平均修理時間）が ${mttr}時間のとき、稼働率はいくらか。`,
    answer, wrong: wrongs(answer, [r4(mttr / (mtbf + mttr)), r4(mttr / mtbf), r4(1 - mttr / mtbf), r4(mtbf / (mtbf + 2 * mttr))], () => r4(randInt(rng, 50, 99) / 100)),
    explanation: `稼働率 ＝ MTBF ÷（MTBF ＋ MTTR）。動いている時間 ÷ 全体の時間 という意味です。${mtbf} ÷（${mtbf} ＋ ${mttr}）= ${answer}。`,
    params: { mtbf, mttr },
  };
}

function transferTime(rng) {
  const eff = pick(rng, [0.5, 0.8, 0.6, 0.4]);
  const mbps = pick(rng, [10, 20, 50, 100]);
  const mbyte = Math.round(mbps * eff * pick(rng, [1, 2, 3, 4, 5, 10]) / 8 * 8) / 8 * 1;
  const sec = (mbyte * 8) / (mbps * eff);
  const answer = `${r4(sec)}秒`;
  return {
    text: `${mbyte}Mバイトのファイルを、${mbps}Mビット/秒の回線で送る。回線の伝送効率が ${Math.round(eff * 100)}% のとき、転送にかかる時間は何秒か。`,
    answer, wrong: wrongs(answer, [`${r4(mbyte / (mbps * eff))}秒`, `${r4((mbyte * 8) / mbps)}秒`, `${r4((mbyte * 8 * eff) / mbps)}秒`, `${r4(sec * 2)}秒`], () => `${randInt(rng, 1, 40)}秒`),
    explanation: `バイトをビットに直す（×8）のを忘れずに。${mbyte}Mバイト × 8 = ${mbyte * 8}Mビット。実際に使える速さは ${mbps} × ${eff} = ${r4(mbps * eff)}Mビット/秒なので、${mbyte * 8} ÷ ${r4(mbps * eff)} = ${r4(sec)}秒です。`,
    params: { mbyte, mbps, eff },
  };
}

function samplingData(rng) {
  const khz = pick(rng, [8, 16, 11, 40, 44]);
  const bits = pick(rng, [8, 16]);
  const sec = pick(rng, [1, 5, 10, 60]);
  const kb = (khz * 1000 * bits * sec) / 8 / 1000;
  const answer = `${kb.toLocaleString("ja-JP")}kバイト`;
  return {
    text: `音声を ${khz}kHz でサンプリング（標本化）し、1回のサンプリングを ${bits}ビットで記録する。${sec}秒間の音声のデータ量は何kバイトか（1kバイト＝1000バイト、圧縮しない）。`,
    answer, wrong: wrongs(answer, [`${(kb * 8).toLocaleString("ja-JP")}kバイト`, `${(kb / sec).toLocaleString("ja-JP")}kバイト`, `${(kb * 2).toLocaleString("ja-JP")}kバイト`, `${(kb / 2).toLocaleString("ja-JP")}kバイト`], () => `${randInt(rng, 1, 9999)}kバイト`),
    explanation: `${khz}kHz は1秒に ${khz * 1000} 回記録するという意味です。${khz * 1000}回 × ${bits}ビット × ${sec}秒 = ${khz * 1000 * bits * sec}ビット。8で割ってバイトにすると ${khz * 125 * bits * sec}バイト = ${kb.toLocaleString("ja-JP")}kバイトです。`,
    params: { khz, bits, sec },
  };
}

// ---------- chapter 10 ----------
function depreciation(rng) {
  const years = pick(rng, [4, 5, 6, 8, 10]);
  const cost = years * pick(rng, [20, 30, 50, 60, 100]);
  const elapsed = randInt(rng, 1, years - 1);
  const per = cost / years;
  const v = cost - per * elapsed;
  const answer = yen(v);
  return {
    text: `${yen(cost)}で買った機械を、耐用年数 ${years}年・残存価額0円の定額法で減価償却する。${elapsed}年が過ぎたときの帳簿上の価値はいくらか。`,
    answer, wrong: wrongs(answer, [yen(per * elapsed), yen(cost - per * (elapsed + 1)), yen(per), yen(cost - per * (elapsed - 1))], () => yen(randInt(rng, 1, cost))),
    explanation: `定額法は毎年同じ額だけ価値を減らします。1年あたり ${cost} ÷ ${years} = ${per}万円。${elapsed}年で ${per * elapsed}万円減るので、${cost} − ${per * elapsed} = ${v}万円です。`,
    params: { cost, years, elapsed },
  };
}

function breakEven(rng) {
  const varRate = pick(rng, [0.4, 0.5, 0.6, 0.75, 0.8]);
  const fixed = Math.round((1 - varRate) * pick(rng, [200, 400, 500, 800, 1000, 1200]));
  const v = Math.round(fixed / (1 - varRate));
  const answer = yen(v);
  const sales = pick(rng, [1000, 2000]);
  return {
    text: `売上高 ${yen(sales)}のとき変動費が ${yen(Math.round(sales * varRate))}、固定費が ${yen(fixed)}の会社がある。損益分岐点の売上高はいくらか。`,
    answer, wrong: wrongs(answer, [yen(Math.round(fixed / varRate)), yen(fixed + Math.round(sales * varRate)), yen(Math.round(fixed * (1 - varRate))), yen(fixed * 2)], () => yen(randInt(rng, 100, 3000))),
    explanation: `変動費率 ＝ 変動費 ÷ 売上高 = ${varRate}。損益分岐点売上高 ＝ 固定費 ÷（1 − 変動費率）= ${fixed} ÷ ${r4(1 - varRate)} = ${v}万円。この売上高で利益がちょうど0になります。`,
    params: { fixed, varRate },
  };
}

function profitCalc(rng) {
  const sales = randInt(rng, 10, 40) * 100;
  const cogs = Math.round(sales * pick(rng, [0.5, 0.6, 0.7]));
  const sga = randInt(rng, 2, 6) * 50;
  const nonInc = randInt(rng, 1, 8) * 10, nonExp = randInt(rng, 1, 8) * 10;
  const ask = pick(rng, ["gross", "op", "ord"]);
  const gross = sales - cogs, op = gross - sga, ord = op + nonInc - nonExp;
  const name = { gross: "売上総利益", op: "営業利益", ord: "経常利益" }[ask];
  const v = { gross, op, ord }[ask];
  const answer = yen(v);
  return {
    text: `次の損益の数字から、${name}を求めよ。\n売上高 ${sales}／売上原価 ${cogs}／販売費及び一般管理費 ${sga}／営業外収益 ${nonInc}／営業外費用 ${nonExp}（単位：万円）`,
    answer, wrong: wrongs(answer, [yen(gross), yen(op), yen(ord), yen(op - nonInc - nonExp), yen(sales - sga)], () => yen(randInt(rng, 1, 3000))),
    explanation: `売上総利益 ＝ 売上高 − 売上原価 = ${gross}。営業利益 ＝ 売上総利益 − 販管費 = ${op}。経常利益 ＝ 営業利益 ＋ 営業外収益 − 営業外費用 = ${ord}。${name}は ${v}万円です。`,
    params: { sales, cogs, sga, nonInc, nonExp, ask },
  };
}

function fifoInventory(rng) {
  const lots = [
    { label: "月初の在庫", qty: randInt(rng, 2, 6) * 10, price: randInt(rng, 8, 12) * 10 },
    { label: "1回目の仕入れ", qty: randInt(rng, 2, 6) * 10, price: randInt(rng, 11, 15) * 10 },
    { label: "2回目の仕入れ", qty: randInt(rng, 2, 6) * 10, price: randInt(rng, 14, 18) * 10 },
  ];
  const totalQty = lots.reduce((s, l) => s + l.qty, 0);
  const issue = Math.min(totalQty - 10, lots[0].qty + randInt(rng, 1, lots[1].qty / 10) * 10);
  let need = issue, cost = 0; const steps = [];
  for (const l of lots) { const t = Math.min(need, l.qty); if (t) steps.push(`${t}個 × ${l.price}円`); cost += t * l.price; need -= t; }
  let needL = issue, costL = 0;
  for (const l of [...lots].reverse()) { const t = Math.min(needL, l.qty); costL += t * l.price; needL -= t; }
  const avg = Math.round((lots.reduce((s, l) => s + l.qty * l.price, 0) / totalQty) * issue);
  const answer = `${cost.toLocaleString("ja-JP")}円`;
  return {
    text: `商品の受け払いが次のとおりのとき、${issue}個を払い出した。先入先出法で計算した払出額はいくらか。\n${lots.map((l) => `${l.label}：${l.qty}個（単価${l.price}円）`).join("／")}`,
    answer, wrong: wrongs(answer, [`${costL.toLocaleString("ja-JP")}円`, `${avg.toLocaleString("ja-JP")}円`, `${(issue * lots[0].price).toLocaleString("ja-JP")}円`, `${(issue * lots[2].price).toLocaleString("ja-JP")}円`], () => `${(randInt(rng, 50, 500) * 10).toLocaleString("ja-JP")}円`),
    explanation: `先入先出法は、先に仕入れたものから先に払い出します。${steps.join(" ＋ ")} = ${cost.toLocaleString("ja-JP")}円です。`,
    params: { lots, issue },
  };
}

function manMonths(rng) {
  const people = pick(rng, [2, 3, 4, 5, 6, 8]);
  const months = pick(rng, [2, 3, 4, 5, 6]);
  const total = people * months;
  const answer = `${months}か月`;
  return {
    text: `作業量が ${total}人月のシステム開発を、${people}人で行う。全員が同じペースで作業するとき、何か月かかるか。`,
    answer, wrong: wrongs(answer, [`${total * people}か月`, `${total}か月`, `${months + 1}か月`, `${Math.max(1, months - 1)}か月`], () => `${randInt(rng, 1, 30)}か月`),
    explanation: `人月は「1人が1か月でこなす作業量」です。${total}人月 ÷ ${people}人 = ${months}か月。`,
    params: { total, people },
  };
}

function criticalPath(rng) {
  const [a, b, c, d, e] = [0, 0, 0, 0, 0].map(() => randInt(rng, 2, 9));
  const paths = { "A→B": a + b, "A→E→D": a + e + d, "C→D": c + d };
  const v = Math.max(...Object.values(paths));
  const answer = `${v}日`;
  return {
    text: `次の作業からなるプロジェクトの所要日数（最短で終わる日数）は何日か。\nA（${a}日）とC（${c}日）は最初に始められる。BはAの後、EはAの後、DはCとEの両方が終わってから始める。BとDが終わればプロジェクト完了。`,
    answer, wrong: wrongs(answer, [`${Math.min(...Object.values(paths))}日`, `${a + b + c + d + e}日`, `${a + c + d}日`, `${v + 1}日`], () => `${randInt(rng, 4, 30)}日`),
    explanation: `始めから終わりまでの経路は A→B（${a + b}日）、A→E→D（${a + e + d}日）、C→D（${c + d}日）の3本。いちばん長い経路（クリティカルパス）の ${v}日が、プロジェクト全体の日数です。`,
    params: { a, b, c, d, e },
  };
}

function expectedValue(rng) {
  const p1 = pick(rng, [0.1, 0.2, 0.3, 0.4]), p2 = pick(rng, [0.3, 0.4, 0.5]);
  const p3 = Math.round((1 - p1 - p2) * 10) / 10;
  const vals = [randInt(rng, 5, 20) * 100, randInt(rng, 1, 8) * 100, randInt(rng, 0, 3) * 100];
  const items = [{ p: p1, v: vals[0] }, { p: p2, v: vals[1] }, { p: p3, v: vals[2] }];
  const v = Math.round(items.reduce((s, it) => s + it.p * it.v, 0));
  const answer = yen(v);
  return {
    text: `新商品の売れ行きの予想は、好調（確率${p1}）なら利益 ${vals[0]}万円、普通（確率${p2}）なら ${vals[1]}万円、不調（確率${p3}）なら ${vals[2]}万円である。利益の期待値はいくらか。`,
    answer, wrong: wrongs(answer, [yen(Math.round((vals[0] + vals[1] + vals[2]) / 3)), yen(vals[0] + vals[1] + vals[2]), yen(Math.round(p1 * vals[0])), yen(vals[1])], () => yen(randInt(rng, 1, 2000))),
    explanation: `期待値は「値 × 確率」の合計です。${vals[0]}×${p1} ＋ ${vals[1]}×${p2} ＋ ${vals[2]}×${p3} = ${v}万円。`,
    params: { items },
  };
}

export const GENERATORS2 = {
  subnetHosts, networkAddress, binarySearchMax, stackQueue,
  mipsCalc, cacheAccess, availabilityCombo, mtbfAvailability, transferTime, samplingData,
  depreciation, breakEven, profitCalc, fifoInventory, manMonths, criticalPath, expectedValue,
};
