// 科目B original questions in the exam's form. The same shape as bpast.js.
const FROM1 = "ここで，配列の要素番号は1 から始まる。";
const ONE = "次のプログラム中の【】に入れる正しい答えを，解答群の中から選べ。", TWO = "次のプログラム中の【a】と【b】に入れる正しい答えの組合せを，解答群の中から選べ。", SAY = "次の記述中の【】に入れる正しい答えを，解答群の中から選べ。";

export const ORIG = [
  { id: "o1", cat: 1, title: "うるう年の判定",
    text: `${ONE}\n\n関数isLeap は，西暦の年を引数year で受け取り，うるう年ならtrue，そうでなければfalse を返す。うるう年は，4 で割り切れて100 で割り切れない年と，400 で割り切れる年である。`,
    code: `○論理型: isLeap(整数型: year)
  if (【】)
    return true
  endif
  return false`,
    opts: ["(year mod 4 ＝ 0) and (year mod 100 ≠ 0) and (year mod 400 ＝ 0)", "((year mod 4 ＝ 0) and (year mod 100 ≠ 0)) or (year mod 400 ＝ 0)", "((year mod 4 ＝ 0) or (year mod 100 ≠ 0)) and (year mod 400 ＝ 0)", "(year mod 4 ＝ 0) or (year mod 100 ≠ 0) or (year mod 400 ＝ 0)"], ans: 1,
    want: [["isLeap(2024)", "true"], ["isLeap(1900)", "false"], ["isLeap(2000)", "true"], ["isLeap(2023)", "false"]],
    why: "「AでBでない」は両方必要なので and、「～の年と、～の年」はどちらかでよいので or です。(4で割り切れる and 100で割り切れない) or (400で割り切れる) となります。",
    n: ["400 で割り切れる年は必ず 100 でも割り切れるので、真になる年がありません。", null, "400 で割り切れる年しか真になりません。2024年が外れます。", "2023年は 100 で割り切れないだけで真になってしまいます。"],
    tip: "「かつ」は and、「または」は or。かっこのまとまりを文章と合わせる。" },

  { id: "o2", cat: 1, title: "1になるまでの回数",
    text: `${SAY}\n\n関数steps は，正の整数n が1 になるまで，偶数なら2 で割り，奇数なら3 倍して1 を足すことをくり返し，そのくり返した回数を返す。関数steps をsteps(6) として呼び出すと，戻り値は【】である。`,
    code: `○整数型: steps(整数型: n)
  整数型: count ← 0
  while (n ≠ 1)
    if (n mod 2 ＝ 0)
      n ← n ÷ 2 の商
    else
      n ← n × 3 ＋ 1
    endif
    count ← count ＋ 1
  endwhile
  return count`,
    opts: ["6", "7", "8", "9"], ans: 2, call: "steps(6)",
    why: "n は 6 → 3 → 10 → 5 → 16 → 8 → 4 → 2 → 1 と変わります。矢印の数が、くり返した回数の 8 です。",
    n: ["途中で数え終えています。1 になるまで続けます。", "2 から 1 になる最後の1回が抜けています。", null, "出てきた数の個数（6 も入れて9個）です。回数は矢印の数です。"],
    tip: "「値の個数」と「変わった回数」は1つちがう。" },

  { id: "o3", cat: 1, title: "数字の並びを逆にする",
    text: `${TWO}\n\n関数reverse は，正の整数n を引数で受け取り，各桁の数字の並びを逆にした整数を返す。例えば，reverse(1234) の戻り値は4321 である。`,
    code: `○整数型: reverse(整数型: n)
  整数型: r ← 0
  while (n ＞ 0)
    r ← 【a】
    n ← 【b】
  endwhile
  return r`,
    opts: [["r ＋ (n mod 10)", "n ÷ 10 の商"], ["r × 10 ＋ (n mod 10)", "n ÷ 10 の商"], ["r × 10 ＋ (n mod 10)", "n － 10"], ["r ＋ (n mod 10) × 10", "n ÷ 10 の商"]], ans: 1,
    want: [["reverse(1234)", "4321"], ["reverse(57)", "75"]],
    why: "n mod 10 で一の位を取り出し、r × 10 で今までの数字を1桁左へずらしてから足します。n ÷ 10 の商で、使い終わった一の位を消します。r は 4 → 43 → 432 → 4321 と育ちます。",
    n: ["各桁の数字を足した合計になります。", null, "一の位が消えないので、同じ数字を何度も取り出してしまいます。", "取り出した数字を 10 倍しているだけで、今までの数字がずれません。"],
    tip: "一の位を取る＝ mod 10、一の位を消す＝ ÷ 10 の商。" },

  { id: "o4", cat: 2, title: "最大値を求める",
    text: `${TWO}${FROM1}\n\n関数findMax は，要素数1 以上の整数型の配列data を受け取り，要素の最大値を返す。要素の値は負の数のこともある。`,
    code: `○整数型: findMax(整数型の配列: data)
  整数型: m ← 【a】
  整数型: i
  for (i を 2 から dataの要素数 まで 1 ずつ増やす)
    if (【b】)
      m ← data[i]
    endif
  endfor
  return m`,
    opts: [["0", "data[i] ＞ m"], ["0", "data[i] ＜ m"], ["data[1]", "data[i] ＞ m"], ["data[1]", "data[i] ＜ m"]], ans: 2,
    want: [["findMax({3, 8, 5, 9, 2})", "9"], ["findMax({－4, －2, －7})", "－2"]],
    why: "m は「今までで一番大きい値」です。最初は1番目の値を入れ、もっと大きい値が出てきたら入れかえます。0 から始めると、全部が負の数のときに 0 を返してしまいます。",
    n: ["全部が負の数のとき、配列にない 0 を返します。1番目の要素も調べていません。", "大小の向きが逆で、しかも 0 から始まっています。", null, "小さいほうを残すので、最小値になります。"],
    tip: "最大・最小の最初の値は、0 ではなく1番目の要素。" },

  { id: "o5", cat: 2, title: "2番目に大きい値",
    text: `${TWO}${FROM1}\n\n関数second は，全て異なる正の整数を要素にもつ，要素数2 以上の配列data を受け取り，2 番目に大きい値を返す。`,
    code: `○整数型: second(整数型の配列: data)
  整数型: max1 ← 0  /* 最も大きい値 */
  整数型: max2 ← 0  /* 2番目に大きい値 */
  整数型: i
  for (i を 1 から dataの要素数 まで 1 ずつ増やす)
    if (data[i] ＞ max1)
      【a】
      max1 ← data[i]
    elseif (【b】)
      max2 ← data[i]
    endif
  endfor
  return max2`,
    opts: [["max2 ← max1", "data[i] ＞ max2"], ["max2 ← max1", "data[i] ＜ max2"], ["max2 ← data[i]", "data[i] ＞ max2"], ["max2 ← data[i]", "data[i] ＜ max2"]], ans: 0,
    want: [["second({4, 9, 7, 2})", "7"], ["second({3, 5, 8})", "5"], ["second({9, 4, 6})", "6"]],
    why: "いちばん大きい値が新しくなったら、今までの1位が2位に下がります。だから max1 を書きかえる前に max2 ← max1。1位より小さくても、2位より大きければ2位を入れかえます。",
    n: [null, "2位より小さい値で書きかえてしまいます。", "1位と2位に同じ値が入ってしまいます。(3, 5, 8) で 8 が返ります。", "1位と2位が同じ値になり、条件の向きも逆です。"],
    tip: "1位を書きかえる前に、今の1位を2位へ逃がす。" },

  { id: "o6", cat: 2, title: "同じ文字の続きを数える",
    text: `${SAY}${FROM1}\n\n関数runs は，要素数1 以上の文字型の配列s を受け取り，整数を返す。関数runs をruns({"a", "a", "b", "b", "b", "a", "c"}) として呼び出すと，戻り値は【】である。`,
    code: `○整数型: runs(文字型の配列: s)
  整数型: count ← 1
  整数型: i
  for (i を 2 から sの要素数 まで 1 ずつ増やす)
    if (s[i] ≠ s[i － 1])
      count ← count ＋ 1
    endif
  endfor
  return count`,
    opts: ["3", "4", "5", "7"], ans: 1, call: 'runs({"a", "a", "b", "b", "b", "a", "c"})',
    why: "前の文字とちがうときだけ count が増えます。aa、bbb、a、c と、同じ文字のかたまりの数になるので 4 です。1から始まっているのは、最初のかたまりの分です。",
    n: ["文字の種類（a、b、c）の数、または変わり目の数です。count は 1 から始まります。", null, "a から b、b から a、a から c の3か所で増えるだけです。", "文字の個数です。前と同じ文字では増えません。"] },

  { id: "o7", cat: 2, title: "表を右に90度回す",
    text: `${ONE}${FROM1}\n\n関数rotate は，n 行n 列の整数型の二次元配列in を受け取り，表を時計回りに90 度回転させた二次元配列を返す。例えば，{{1, 2, 3}, {4, 5, 6}, {7, 8, 9}} を渡すと，{{7, 4, 1}, {8, 5, 2}, {9, 6, 3}} が返る。`,
    code: `○整数型の二次元配列: rotate(整数型の二次元配列: in)
  整数型: n ← inの行数
  整数型の二次元配列: out ← {n行n列の 0}
  整数型: i, j
  for (i を 1 から n まで 1 ずつ増やす)
    for (j を 1 から n まで 1 ずつ増やす)
      【】 ← in[i, j]
    endfor
  endfor
  return out`,
    opts: ["out[j, i]", "out[j, n － i ＋ 1]", "out[n － j ＋ 1, i]", "out[n － i ＋ 1, n － j ＋ 1]"], ans: 1,
    want: [["rotate({{1, 2, 3}, {4, 5, 6}, {7, 8, 9}})", "{{7, 4, 1}, {8, 5, 2}, {9, 6, 3}}"]],
    why: "1行目の {1, 2, 3} は、回したあと、いちばん右の列に上から並びます。つまり「i 行目 → 右から i 番目の列（n － i ＋ 1 列）」「j 列目 → j 行目」です。",
    n: ["行と列を入れかえただけ（転置）です。左右が逆になります。", null, "反時計回りに回した形です。", "180度回した形です。"],
    tip: "わからなくなったら、角の1つ（in[1, 1]）がどこへ行くかで確かめる。" },

  { id: "o8", cat: 3, title: "ハノイの塔の手数",
    text: `${ONE}\n\nn 枚の円盤を別の棒へ移すには，上のn － 1 枚を一度よけ，いちばん大きい1 枚を移し，よけたn － 1 枚をその上に移す。関数hanoi は，このときの円盤を動かす回数を返す。`,
    code: `○整数型: hanoi(整数型: n)
  if (n ＝ 1)
    return 1
  endif
  return 【】`,
    opts: ["hanoi(n － 1) ＋ 1", "2 × hanoi(n － 1)", "2 × hanoi(n － 1) ＋ 1", "n × hanoi(n － 1) ＋ 1"], ans: 2,
    want: [["hanoi(3)", "7"], ["hanoi(4)", "15"]],
    why: "n － 1 枚を動かすのが「よける」と「のせる」の2回、大きい1枚を動かすのが1回。だから 2 × hanoi(n － 1) ＋ 1。1、3、7、15 と増えます。",
    n: ["n － 1 枚を動かすのは2回です。", "いちばん大きい1枚を動かす1回が抜けています。", null, "動かすのは n 回ではなく2回です。"],
    tip: "文章の手順を、そのまま「小さい自分を何回呼ぶか」に置きかえる。" },

  { id: "o9", cat: 3, title: "再帰と出力の順番",
    text: `${SAY}\n\n手続conv をconv(13) として呼び出すと，【】の順に出力される。`,
    code: `○conv(整数型: n)
  if (n ≧ 2)
    conv(n ÷ 2 の商)
  endif
  (n mod 2) を出力する`,
    opts: ["1，0，1，1", "1，1，0，1", "1，1，1，0", "0，1，0，1"], ans: 1, call: "conv(13)",
    why: "出力の前に conv を呼ぶので、いちばん奥の conv(1) から先に出力されます。conv(1)→1、conv(3)→1、conv(6)→0、conv(13)→1 の順で「1101」。13 の2進数です。",
    n: ["呼び出した順（13、6、3、1）に出力した形です。出力は再帰のあとです。", null, "1 と 0 の数は同じですが、6 mod 2 の 0 が出るのは3番目です。", "奥から戻る順は 1、3、6、13 です。"],
    tip: "再帰の呼出しのあとに書いた処理は、奥から逆の順に動く。" },

  { id: "o10", cat: 4, title: "スタックとキュー",
    text: `${SAY}\n\nクラスStack はスタック，クラスQueue はキューを表す。push とenqueue は要素を追加し，pop とdequeue は要素を取り出して返す。手続test を呼び出すと，【】の順に出力される。`,
    code: `○test()
  Stack: s ← Stack()
  Queue: q ← Queue()
  s.push("A")
  s.push("B")
  s.push("C")
  q.enqueue(s.pop())
  q.enqueue(s.pop())
  s.push("D")
  s.push(q.dequeue())
  while (s.size() が 0 と等しくない)
    s.pop() の戻り値を出力
  endwhile`,
    opts: ["“C”，“D”，“A”", "“B”，“D”，“A”", "“A”，“D”，“C”", "“D”，“C”，“A”"], ans: 0, call: "test()",
    why: "スタックから C、B の順に出て、キューに C、B と並びます。スタックは A の上に D。キューの先頭は先に入れた C なので、それがスタックの上に乗って A、D、C。上から取り出すと C、D、A です。",
    n: [null, "キューは先に入れたほうが先に出ます。B ではなく C です。", "スタックの下から順に出した形です。上（最後に入れたもの）から出ます。", "最後に積んだのは D ではなく、キューから出た C です。"],
    tip: "スタックは後入れ先出し、キューは先入れ先出し。" },

  { id: "o11", cat: 4, title: "輪にして使うキュー",
    text: `${ONE}${FROM1}\n\n大域の配列queue を，末尾の次が先頭に戻る輪とみなして，キューとして使う。変数tail は，次に値を入れる要素番号を表す。関数enqueue は，空きがあれば値を入れてtrue を返し，空きがなければfalse を返す。`,
    code: `大域: 整数型の配列: queue ← {0, 0, 0, 0}
大域: 整数型: tail ← 3   /* 次に値を入れる要素番号 */
大域: 整数型: count ← 2  /* 入っている値の個数 */

○論理型: enqueue(整数型: value)
  if (count ＝ queueの要素数)
    return false
  endif
  queue[tail] ← value
  tail ← 【】
  count ← count ＋ 1
  return true`,
    opts: ["tail ＋ 1", "(tail ＋ 1) mod queueの要素数", "(tail mod queueの要素数) ＋ 1", "(tail mod queueの要素数) － 1"], ans: 2,
    want: [["enqueue(7); tail", "true / 4"], ["enqueue(7); enqueue(8); tail", "true / true / 1"]],
    why: "tail が 4 のとき、次は 1 に戻したい。4 mod 4 ＝ 0 に 1 を足すと 1 になります。1、2、3 のときは、そのまま 1 つ増えます。",
    n: ["4 の次が 5 になり、配列の外に出ます。", "4 の次は 5 mod 4 ＝ 1 でよさそうですが、3 の次が 0 になり、配列の外に出ます。", null, "3 の次が 2 になり、前へ戻ってしまいます。"],
    tip: "番号が 1 から始まるとき、輪の次は（今 mod 個数）＋ 1。" },

  { id: "o12", cat: 4, title: "単方向リストに入れる",
    text: `${TWO}\n\n手続insertAfter は，単方向リストで，引数prev が参照する要素の直後に，値がval の新しい要素を挿入する。クラスListElement のメンバ変数val は要素の値，next は次の要素の参照を表す。`,
    code: `大域: ListElement: listHead  // リストの先頭要素が格納されている

○insertAfter(ListElement: prev, 文字型: val)
  ListElement: node ← ListElement(val)
  【a】
  【b】`,
    opts: [["node.next ← prev.next", "prev.next ← node"], ["prev.next ← node", "node.next ← prev.next"], ["node.next ← prev", "prev.next ← node"], ["prev.next ← node.next", "node.next ← prev"]], ans: 0,
    classes: { ListElement: ["val", "next"] }, init: { listHead: 'ListElement("A", ListElement("B", ListElement("C")))' }, look: "listHead",
    want: [['insertAfter(listHead, "X")', "A → X → B → C"], ['insertAfter(listHead.next, "X")', "A → B → X → C"]],
    why: "先に新しい要素を「次の要素」へつなぎ、そのあとで前の要素を新しい要素へつなぎます。順番を逆にすると、次の要素がどこにあるかわからなくなります。",
    n: [null, "先に prev.next を書きかえるので、もとの次の要素が見失われ、node が自分自身を指します。", "新しい要素が前の要素を指すので、輪になります。", "prev の後ろが切れてしまいます。"],
    tip: "つなぎかえは「新しいほうから先に」。" },

  { id: "o13", cat: 4, title: "2分探索木で探す",
    text: `${SAY}${FROM1}\n\n配列val，left，right で2 分探索木を表す。節i の値はval[i]，左の子はleft[i]，右の子はright[i] であり，子がないときは0 とする。根は節1 である。関数find をfind(6) として呼び出すと，戻り値は【】である。`,
    code: `大域: 整数型の配列: val   ← {8, 3, 10, 1, 6, 14}
大域: 整数型の配列: left  ← {2, 4, 0, 0, 0, 0}
大域: 整数型の配列: right ← {3, 5, 6, 0, 0, 0}

○整数型: find(整数型: x)
  整数型: i ← 1
  整数型: count ← 0
  while (i ≠ 0)
    count ← count ＋ 1
    if (x ＝ val[i])
      return count
    elseif (x ＜ val[i])
      i ← left[i]
    else
      i ← right[i]
    endif
  endwhile
  return －1`,
    opts: ["2", "3", "5", "－1"], ans: 1, call: "find(6)",
    fix: [["val   ←", "val ←"], ["left  ←", "left ←"]],
    why: "8 より小さいので左の節2（値3）へ、3 より大きいので右の節5（値6）へ進んで見つかります。調べた節は 8、3、6 の3つなので、count は 3 です。",
    n: ["見つかった節も数えます。根の 8 から始めて3つ目です。", null, "5 は見つかった節の番号です。返すのは調べた回数の count です。", "6 は木の中にあるので、－1 にはなりません。"],
    tip: "2分探索木は「小さければ左、大きければ右」。" },

  { id: "o14", cat: 5, title: "バブルソート",
    text: `${TWO}${FROM1}\n\n手続bubble は，大域の整数型の配列data の要素を昇順に整列する。外側のくり返しが1 回終わるごとに，まだ整列していない範囲の最大値が，その範囲の末尾に移動する。`,
    code: `大域: 整数型の配列: data ← {5, 2, 4, 1}

○bubble()
  整数型: n ← dataの要素数
  整数型: i, j
  for (i を 1 から n － 1 まで 1 ずつ増やす)
    for (j を 1 から 【a】 まで 1 ずつ増やす)
      if (【b】)
        data[j]とdata[j ＋ 1]の値を入れ替える
      endif
    endfor
  endfor`,
    opts: [["n － i", "data[j] ＞ data[j ＋ 1]"], ["n － i", "data[j] ＜ data[j ＋ 1]"], ["n － i ＋ 1", "data[j] ＞ data[j ＋ 1]"], ["i", "data[j] ＞ data[j ＋ 1]"]], ans: 0,
    want: [["bubble()", "{1, 2, 4, 5}"]], look: "data",
    why: "となり（j ＋ 1）と比べるので、1周目の j は n － 1 まで。周が進むごとに後ろから決まっていくので、n － i まで見ればよくなります。昇順なので、左のほうが大きいときに入れかえます。",
    n: [null, "大きい順（降順）になってしまいます。", "1周目に j が n になり、data[n ＋ 1] を見て配列の外に出ます。", "1周目に最初の2つしか比べないので、最大値が末尾まで届きません。"],
    tip: "j ＋ 1 を見るくり返しは、終わりが1つ手前。" },

  { id: "o15", cat: 5, title: "二分探索",
    text: `${TWO}${FROM1}\n\n関数binSearch は，昇順に整列された配列data から値target を探し，見つかればその要素番号を，なければ－1 を返す。`,
    code: `○整数型: binSearch(整数型の配列: data, 整数型: target)
  整数型: low ← 1
  整数型: high ← dataの要素数
  整数型: mid
  while (low ≦ high)
    mid ← (low ＋ high) ÷ 2 の商
    if (data[mid] ＝ target)
      return mid
    elseif (data[mid] ＜ target)
      【a】
    else
      【b】
    endif
  endwhile
  return －1`,
    opts: [["low ← mid ＋ 1", "high ← mid － 1"], ["low ← mid", "high ← mid"], ["high ← mid － 1", "low ← mid ＋ 1"], ["low ← low ＋ 1", "high ← mid"]], ans: 0,
    want: [["binSearch({2, 5, 7, 11, 13}, 13)", "5"], ["binSearch({2, 5, 7, 11, 13}, 2)", "1"], ["binSearch({2, 5, 7, 11, 13}, 6)", "－1"]],
    why: "まん中が target より小さければ、探すものは右側にあるので low を mid の次へ。大きければ左側なので high を mid の1つ前へ。まん中はもう調べたので、範囲から外します。",
    n: [null, "範囲がせまくならないことがあり、いつまでも終わりません。", "左右が逆です。ないほうを探してしまいます。", "high が mid のままなので、ない値を探すと終わらなくなります。"] },

  { id: "o16", cat: 5, title: "挿入ソートの途中",
    text: `${SAY}${FROM1}\n\n手続insertion をinsertion() として呼び出すと，/*** α ***/ の行を2 回目に実行したときの出力は“【】”となる。`,
    code: `大域: 整数型の配列: data ← {4, 7, 2, 5, 1}

○insertion()
  整数型: i, j, x
  for (i を 2 から dataの要素数 まで 1 ずつ増やす)
    x ← data[i]
    j ← i － 1
    while ((j ≧ 1) and (data[j] ＞ x))
      data[j ＋ 1] ← data[j]
      j ← j － 1
    endwhile
    data[j ＋ 1] ← x
    dataの全要素の値を要素番号の順に空白区切りで出力する  /*** α ***/
  endfor`,
    opts: ["1 2 4 5 7", "2 4 7 5 1", "2 7 4 5 1", "4 7 2 5 1"], ans: 1, call: "insertion()", first: 2,
    why: "1回目（i＝2）の 7 は動きません。2回目（i＝3）は x＝2。7 と 4 を1つずつ後ろへずらして、先頭に 2 を入れるので 2 4 7 5 1。左の3つだけが整列した状態です。",
    n: ["全部終わったあとの形です。", null, "2 と 4 を入れかえただけの形です。ずらすので、4 と 7 の順は変わりません。", "1回目（i＝2）の出力です。"],
    tip: "挿入ソートは「左側はもう整列ずみ」に、次の1つを差しこむ。" },
];
