// 科目B trace drills (all original programs). ref = the same job written in JavaScript, used only by the tests.
import { randInt, shuffle } from "./random.js";

export const LEVELS = [
  { n: 1, title: "変数と計算", note: "← は「右の値を左に入れる」" },
  { n: 2, title: "条件分岐（if）", note: "真なら中へ、偽なら次へ" },
  { n: 3, title: "くり返し（for・while）", note: "何回まわるか、いつ抜けるか" },
  { n: 4, title: "配列", note: "番号は1から始まる" },
];
const nums = (rng, n, lo, hi) => Array.from({ length: n }, () => randInt(rng, lo, hi));
const distinct = (rng, n, lo, hi) => shuffle(Array.from({ length: hi - lo + 1 }, (_, k) => lo + k), rng).slice(0, n);

export const ITEMS = [
  { id: "b1-1", level: 1, title: "代入の順番",
    code: `○整数型: calc(整数型: x)
  整数型: y
  y ← x ＋ 3
  x ← y × 2
  y ← x － y
  return y`,
    args: (r) => ({ x: randInt(r, 4, 9) }), ref: ({ x }) => x + 3,
    goal: { q: "calc は、どんな値を返す？", a: "もとの x に 3 を足した値", w: ["もとの x を 2 倍した値", "もとの x と同じ値", "いつも 3"], why: "x と y は途中で何度も書きかわります。最後は (x＋3)×2 から (x＋3) を引くので、x＋3 が残ります。" },
    tip: "代入すると、前の値は消える。いつも「今の値」を使う。" },
  { id: "b1-2", level: 1, title: "値の入れかえ",
    code: `○swap(整数型: a, 整数型: b)
  整数型: tmp
  tmp ← a
  a ← b
  b ← tmp`,
    args: (r) => { const [a, b] = distinct(r, 2, 1, 9); return { a, b }; }, check: (x, v) => v.a === x.b && v.b === x.a,
    goal: { q: "終わったとき、a と b はどうなる？", a: "a と b の値が入れかわる", w: ["両方とも、もとの a の値になる", "両方とも、もとの b の値になる", "もとのまま変わらない"], why: "a の値を tmp に逃がしてから上書きするので、もとの a が消えません。" },
    tip: "入れかえには、一時的に置く変数（tmp）が必要。整列の問題で必ず出る形。" },
  { id: "b1-3", level: 1, title: "入れかえの失敗例",
    code: `○swapNg(整数型: a, 整数型: b)
  a ← b
  b ← a`,
    args: (r) => { const [a, b] = distinct(r, 2, 1, 9); return { a, b }; }, check: (x, v) => v.a === x.b && v.b === x.b,
    goal: { q: "終わったとき、a と b はどうなる？", a: "両方とも、もとの b の値になる", w: ["a と b の値が入れかわる", "両方とも、もとの a の値になる", "もとのまま変わらない"], why: "1つ目の代入で、もとの a は消えます。2つ目で b に入るのは、書きかわったあとの a です。" },
    tip: "上から1行ずつ。「同時に入れかわる」と考えない。" },
  { id: "b1-4", level: 1, title: "商と余り",
    code: `○整数型: digits(整数型: n)
  整数型: tens, ones
  tens ← n ÷ 10 の商
  ones ← n mod 10
  return tens ＋ ones`,
    args: (r) => ({ n: randInt(r, 2, 9) * 10 + randInt(r, 1, 9) }), ref: ({ n }) => Math.floor(n / 10) + (n % 10),
    goal: { q: "2けたの n を渡すと、何を返す？", a: "十の位と一の位を足した値", w: ["n を 10 で割った商", "n の一の位", "十の位と一の位を入れかえた数"], why: "10 で割った商が十の位、余りが一の位です。mod は余りを求める計算です。" },
    tip: "mod は「割った余り」。÷ 10 の商と mod 10 で、数字を1けたずつ取り出せる。" },

  { id: "b2-1", level: 2, title: "大きいほう",
    code: `○整数型: larger(整数型: a, 整数型: b)
  整数型: m
  if (a ＞ b)
    m ← a
  else
    m ← b
  endif
  return m`,
    args: (r) => { const [a, b] = distinct(r, 2, 1, 20); return { a, b }; }, ref: ({ a, b }) => Math.max(a, b),
    goal: { q: "larger は、何を返す？", a: "a と b の大きいほう", w: ["a と b の小さいほう", "いつも a", "a と b の差"], why: "a が大きければ a、そうでなければ b が m に入ります。" },
    tip: "if と else は、どちらか片方だけが動く。" },
  { id: "b2-2", level: 2, title: "偶数と奇数",
    code: `○整数型: step(整数型: n)
  整数型: r
  if (n mod 2 ＝ 0)
    r ← n ÷ 2 の商
  else
    r ← n × 3 ＋ 1
  endif
  return r`,
    args: (r) => ({ n: randInt(r, 5, 20) }), ref: ({ n }) => (n % 2 ? n * 3 + 1 : n / 2),
    goal: { q: "step は、何をする？", a: "偶数なら半分に、奇数なら3倍して1を足す", w: ["偶数なら3倍して1を足し、奇数なら半分にする", "いつも半分にする", "2で割った余りを返す"], why: "n mod 2 ＝ 0 は「2で割った余りが0」、つまり偶数のとき真です。" },
    tip: "n mod 2 ＝ 0 は偶数の決まり文句。" },
  { id: "b2-3", level: 2, title: "料金を決める（elseif）",
    code: `○整数型: price(整数型: age, 整数型: num)
  整数型: fee
  if (age ≤ 5)
    fee ← 0
  elseif (age ≤ 12)
    fee ← 500
  else
    fee ← 1000
  endif
  return fee × num`,
    args: (r) => ({ age: randInt(r, 3, 18), num: randInt(r, 2, 4) }), ref: ({ age, num }) => (age <= 5 ? 0 : age <= 12 ? 500 : 1000) * num,
    goal: { q: "12歳が1人のとき、返す値は？", a: "500", w: ["0", "1000", "12"], why: "age ≤ 5 は偽、次の age ≤ 12 は 12 も含むので真。fee は 500 です。" },
    tip: "elseif は上から順に調べて、最初に真になったところだけが動く。≤ は同じ値も含む。" },
  { id: "b2-4", level: 2, title: "and と or",
    code: `○整数型: point(整数型: x, 整数型: y)
  整数型: p ← 0
  if ((x ≥ 60) and (y ≥ 60))
    p ← x ＋ y
  elseif ((x ≥ 60) or (y ≥ 60))
    p ← 1
  endif
  return p`,
    args: (r) => ({ x: randInt(r, 4, 9) * 10, y: randInt(r, 4, 9) * 10 }), ref: ({ x, y }) => (x >= 60 && y >= 60 ? x + y : x >= 60 || y >= 60 ? 1 : 0),
    goal: { q: "1 が返るのは、どんなとき？", a: "片方だけが 60 以上のとき", w: ["両方が 60 以上のとき", "両方が 60 より小さいとき", "x と y が同じとき"], why: "両方60以上なら先に and の行で真になります。or の行まで来て真になるのは、片方だけのときです。" },
    tip: "and は両方とも真で真、or は片方でも真なら真。" },

  { id: "b3-1", level: 3, title: "1からnまで足す",
    code: `○整数型: sum(整数型: n)
  整数型: s ← 0
  整数型: i
  for (i を 1 から n まで 1 ずつ増やす)
    s ← s ＋ i
  endfor
  return s`,
    args: (r) => ({ n: randInt(r, 4, 6) }), ref: ({ n }) => (n * (n + 1)) / 2,
    goal: { q: "sum は、何を返す？", a: "1 から n までの合計", w: ["n の 2 倍", "1 から n までの積", "くり返した回数"], why: "s に i を1つずつ足しこんでいくので、1＋2＋…＋n になります。" },
    tip: "「0 で始めて、足しこむ」は合計の決まった形。" },
  { id: "b3-2", level: 3, title: "2ずつ増やす",
    code: `○整数型: oddSum(整数型: n)
  整数型: s ← 0
  整数型: i
  for (i を 1 から n まで 2 ずつ増やす)
    s ← s ＋ i
  endfor
  return s`,
    args: (r) => ({ n: randInt(r, 6, 10) }), ref: ({ n }) => { let s = 0; for (let i = 1; i <= n; i += 2) s += i; return s; },
    goal: { q: "oddSum は、何を返す？", a: "1 から n までの奇数の合計", w: ["1 から n までの偶数の合計", "1 から n までの合計", "1 から n までの奇数の個数"], why: "i は 1、3、5 … と進むので、足されるのは奇数だけです。" },
    tip: "「何ずつ」を見落とさない。n をこえたら、中へは入らない。" },
  { id: "b3-3", level: 3, title: "半分にしていく（while）",
    code: `○整数型: halve(整数型: n)
  整数型: c ← 0
  while (n ＞ 1)
    n ← n ÷ 2 の商
    c ← c ＋ 1
  endwhile
  return c`,
    args: (r) => ({ n: randInt(r, 6, 20) }), ref: ({ n }) => Math.floor(Math.log2(n)),
    goal: { q: "halve は、何を返す？", a: "n が 1 になるまで 2 で割った回数", w: ["n を 2 で割った商", "n を 2 で割った余り", "n より小さい偶数の個数"], why: "割るたびに c が1ふえるので、c は割った回数です。" },
    tip: "while は、中へ入る前に毎回条件を調べる。" },
  { id: "b3-4", level: 3, title: "各けたを足す",
    code: `○整数型: digitSum(整数型: n)
  整数型: s ← 0
  while (n ＞ 0)
    s ← s ＋ (n mod 10)
    n ← n ÷ 10 の商
  endwhile
  return s`,
    args: (r) => ({ n: randInt(r, 1, 9) * 100 + randInt(r, 1, 9) * 10 + randInt(r, 1, 9) }), ref: ({ n }) => String(n).split("").reduce((a, d) => a + Number(d), 0),
    goal: { q: "digitSum は、何を返す？", a: "n の各けたの数字の合計", w: ["n のけた数", "n の一の位", "n を逆から並べた数"], why: "一の位を足してから 10 で割って切り落とす、をくり返します。" },
    tip: "mod 10 で一の位を取り、÷ 10 の商で一の位を捨てる。" },
  { id: "b3-5", level: 3, title: "くり返しの中のif",
    code: `○整数型: evenSum(整数型: n)
  整数型: s ← 0
  整数型: i
  for (i を 1 から n まで 1 ずつ増やす)
    if (i mod 2 ＝ 0)
      s ← s ＋ i
    endif
  endfor
  return s`,
    args: (r) => ({ n: randInt(r, 5, 7) }), ref: ({ n }) => { let s = 0; for (let i = 2; i <= n; i += 2) s += i; return s; },
    goal: { q: "evenSum は、何を返す？", a: "1 から n までの偶数の合計", w: ["1 から n までの奇数の合計", "1 から n までの偶数の個数", "1 から n までの合計"], why: "i が偶数のときだけ s に足します。" },
    tip: "偽のときは何もせず、次の i へ進む。" },
  { id: "b3-6", level: 3, title: "あとで調べる（do〜while）",
    code: `○整数型: twice(整数型: x)
  整数型: c ← 0
  do
    x ← x × 2
    c ← c ＋ 1
  while (x ＜ 50)
  return c`,
    args: (r) => ({ x: randInt(r, 4, 14) }), ref: ({ x }) => { let c = 0; do { x *= 2; c++; } while (x < 50); return c; },
    goal: { q: "x が 100 で始まると、何を返す？", a: "1", w: ["0", "2", "終わらない"], why: "do〜while は先に中を1回動かしてから条件を調べます。だから、はじめから50以上でも1回は動きます。" },
    tip: "while は0回のこともある。do〜while は必ず1回は動く。" },
  { id: "b3-7", level: 3, title: "二重のくり返し",
    code: `○整数型: stairs(整数型: n)
  整数型: c ← 0
  整数型: i, j
  for (i を 1 から n まで 1 ずつ増やす)
    for (j を 1 から i まで 1 ずつ増やす)
      c ← c ＋ 1
    endfor
  endfor
  return c`,
    args: (r) => ({ n: randInt(r, 3, 4) }), ref: ({ n }) => (n * (n + 1)) / 2,
    goal: { q: "stairs の返す値は、どれと同じ？", a: "1 から n までの合計", w: ["n × n", "n × n × n", "n"], why: "内側は i 回まわります。i が 1、2、…、n と変わるので、全部で 1＋2＋…＋n 回です。" },
    tip: "内側が全部終わってから、外側が1つ進む。" },

  { id: "b4-1", level: 4, title: "配列の合計",
    code: `○整数型: total(整数型の配列: data)
  整数型: s ← 0
  整数型: i
  for (i を 1 から dataの要素数 まで 1 ずつ増やす)
    s ← s ＋ data[i]
  endfor
  return s`,
    args: (r) => ({ data: nums(r, 4, 1, 9) }), ref: ({ data }) => data.reduce((a, b) => a + b, 0),
    goal: { q: "total は、何を返す？", a: "配列の値を全部足した数", w: ["配列の要素の個数", "配列のいちばん大きい値", "番号（i）の合計"], why: "足しているのは番号の i ではなく、その場所に入っている data[i] です。" },
    tip: "i は「何番目か」、data[i] は「そこに入っている値」。" },
  { id: "b4-2", level: 4, title: "いちばん大きい値",
    code: `○整数型: maxOf(整数型の配列: data)
  整数型: m ← data[1]
  整数型: i
  for (i を 2 から dataの要素数 まで 1 ずつ増やす)
    if (data[i] ＞ m)
      m ← data[i]
    endif
  endfor
  return m`,
    args: (r) => ({ data: distinct(r, 5, 1, 20) }), ref: ({ data }) => Math.max(...data),
    goal: { q: "＞ を ＜ に変えると、何を返す？", a: "いちばん小さい値", w: ["いちばん大きい値", "最初の値", "最後の値"], why: "今の m より小さい値を見つけるたびに書きかえるので、最後にいちばん小さい値が残ります。" },
    tip: "「仮の1番」を決めて、それをこえたら書きかえる。" },
  { id: "b4-3", level: 4, title: "条件に合う個数",
    code: `○整数型: countOver(整数型の配列: data, 整数型: x)
  整数型: c ← 0
  整数型: i
  for (i を 1 から dataの要素数 まで 1 ずつ増やす)
    if (data[i] ≥ x)
      c ← c ＋ 1
    endif
  endfor
  return c`,
    args: (r) => { const data = distinct(r, 5, 1, 12); return { data, x: data[randInt(r, 0, 4)] }; }, ref: ({ data, x }) => data.filter((v) => v >= x).length,
    goal: { q: "countOver は、何を返す？", a: "x 以上の値の個数", w: ["x 以上の値の合計", "x より大きい値の個数", "x が入っている場所の番号"], why: "≥ なので x と同じ値も数えます。足しているのは 1 なので、合計ではなく個数です。" },
    tip: "＋ 1 なら個数、＋ data[i] なら合計。" },
  { id: "b4-4", level: 4, title: "値を探す（線形探索）",
    code: `○整数型: find(整数型の配列: data, 整数型: x)
  整数型: i
  for (i を 1 から dataの要素数 まで 1 ずつ増やす)
    if (data[i] ＝ x)
      return i
    endif
  endfor
  return －1`,
    args: (r) => { const all = distinct(r, 6, 1, 15), data = all.slice(0, 5); return { data, x: r() < 0.25 ? all[5] : data[randInt(r, 1, 4)] }; }, ref: ({ data, x }) => { const k = data.indexOf(x); return k < 0 ? -1 : k + 1; },
    goal: { q: "find は、何を返す？", a: "x が最初に見つかった番号（なければ －1）", w: ["x の値そのもの（なければ －1）", "x と同じ値の個数", "x が最後に見つかった番号（なければ －1）"], why: "見つけたらすぐ return するので、最初の番号です。返しているのは値ではなく i です。" },
    tip: "return に来たら、くり返しの途中でもそこで終わる。" },
  { id: "b4-5", level: 4, title: "前の値を足しこむ（累積和）",
    code: `○整数型の配列: running(整数型の配列: data)
  整数型: i
  for (i を 2 から dataの要素数 まで 1 ずつ増やす)
    data[i] ← data[i － 1] ＋ data[i]
  endfor
  return data`,
    args: (r) => ({ data: nums(r, 5, 1, 6) }), ref: ({ data }) => { let s = 0; return data.map((v) => (s += v)); },
    goal: { q: "終わったとき、data[3] は何になっている？", a: "もとの1番目から3番目までの合計", w: ["もとの2番目と3番目の合計", "もとの3番目の値", "全部の値の合計"], why: "data[2] はすでに書きかわっているので、data[3] にはもとの1番目の分も入ります。" },
    tip: "data[i － 1] は「書きかわったあとの1つ前」。" },
  { id: "b4-6", level: 4, title: "偶数だけ集める",
    code: `○整数型の配列: pickEven(整数型の配列: data)
  整数型の配列: out ← {}
  整数型: i
  for (i を 1 から dataの要素数 まで 1 ずつ増やす)
    if (data[i] mod 2 ＝ 0)
      outの末尾 に data[i] の値 を追加する
    endif
  endfor
  return out`,
    args: (r) => ({ data: shuffle([randInt(r, 1, 5) * 2, randInt(r, 1, 5) * 2, randInt(r, 0, 4) * 2 + 1, randInt(r, 1, 9), randInt(r, 1, 9)], r) }), ref: ({ data }) => data.filter((v) => v % 2 === 0),
    goal: { q: "pickEven は、何を返す？", a: "偶数だけを、もとの順に並べた配列", w: ["偶数だけを、小さい順に並べた配列", "偶数番目の値を集めた配列", "奇数を 0 に変えた配列"], why: "調べているのは番号ではなく値です。前から順に末尾へ追加するので、順番はもとのままです。" },
    tip: "{} は空の配列。末尾に追加すると要素数が1ふえる。" },
  { id: "b4-7", level: 4, title: "となりと入れかえる",
    code: `○整数型の配列: bubble(整数型の配列: data)
  整数型: i, tmp
  for (i を 1 から dataの要素数 － 1 まで 1 ずつ増やす)
    if (data[i] ＞ data[i ＋ 1])
      tmp ← data[i]
      data[i] ← data[i ＋ 1]
      data[i ＋ 1] ← tmp
    endif
  endfor
  return data`,
    args: (r) => ({ data: distinct(r, 4, 1, 9) }), ref: ({ data }) => { const d = [...data]; for (let i = 0; i < d.length - 1; i++) if (d[i] > d[i + 1]) [d[i], d[i + 1]] = [d[i + 1], d[i]]; return d; },
    goal: { q: "1回終わったとき、必ず言えることは？", a: "いちばん大きい値が最後にある", w: ["全部が小さい順に並んでいる", "いちばん小さい値が最初にある", "もとの逆の順に並んでいる"], why: "大きいほうを右へ送りつづけるので、最大の値が最後に着きます。全部並ぶとは限りません。これをくり返すのがバブルソートです。" },
    tip: "バブルソートの1周分。入れかえの3行は「値の入れかえ」と同じ形。" },
  { id: "b4-8", level: 4, title: "逆の順にする",
    code: `○整数型の配列: reverse(整数型の配列: data)
  整数型: n ← dataの要素数
  整数型: i, tmp
  for (i を 1 から n ÷ 2 の商 まで 1 ずつ増やす)
    tmp ← data[i]
    data[i] ← data[n － i ＋ 1]
    data[n － i ＋ 1] ← tmp
  endfor
  return data`,
    args: (r) => ({ data: distinct(r, 5, 1, 9) }), ref: ({ data }) => [...data].reverse(),
    goal: { q: "n まで（最後まで）くり返すと、どうなる？", a: "もとの順にもどってしまう", w: ["同じように逆の順になる", "小さい順に並ぶ", "全部同じ値になる"], why: "半分まで来たところで逆順は完成しています。続けると、もう一度入れかえてもとにもどります。" },
    tip: "n － i ＋ 1 は「後ろから i 番目」。1番目の相手は n 番目。" },
  { id: "b4-9", level: 4, title: "1つずつ右へずらす",
    code: `○整数型の配列: rotate(整数型の配列: data)
  整数型: n ← dataの要素数
  整数型: i, last
  last ← data[n]
  for (i を n から 2 まで 1 ずつ減らす)
    data[i] ← data[i － 1]
  endfor
  data[1] ← last
  return data`,
    args: (r) => ({ data: distinct(r, 5, 1, 9) }), ref: ({ data }) => [data[data.length - 1], ...data.slice(0, -1)],
    goal: { q: "rotate は、何をする？", a: "全部を1つ右へずらし、最後の値を先頭に置く", w: ["全部を1つ左へずらし、最初の値を最後に置く", "逆の順に並べる", "最初と最後だけを入れかえる"], why: "後ろから順に「1つ前の値」を入れるので、右へずれます。" },
    tip: "右へずらすときは後ろから。前からだと、同じ値で上書きされていく。" },
];
export const itemById = (id) => ITEMS.find((x) => x.id === id);
