// Messages for asking Claude about the current question.
const LABELS = ["ア", "イ", "ウ", "エ"];

const NUMS = ["①", "②", "③", "④", "⑤"];

export function tutorMessages({ question, answered, history = [], ask }) {
  const q = question;
  const choices = q.cloze
    ? q.blanks.map((b, k) => `空欄${NUMS[k]}：${b.choices.map((c) => `「${c}」`).join(" ")}`).join(" ／ ")
    : q.choices.map((c, i) => `${LABELS[i]}「${c}」`).join(" ");
  const correct = q.cloze
    ? q.blanks.map((b, k) => `${NUMS[k]}「${b.choices[b.correctIndex]}」`).join("、")
    : `${LABELS[q.correctIndex]}「${q.choices[q.correctIndex]}」`;
  const text = q.cloze ? `${q.text}
${q.parts.map((x) => (typeof x === "number" ? `（${NUMS[x]}）` : x)).join("")}` : q.text;
  const rule = answered
    ? `プレイヤーはもう答えました。正解は ${correct} です。参考の解説：${q.explanation}`
    : "プレイヤーはまだ答えていません。答えそのもの（どの選択肢が正しいか、正しい値）は絶対に言わないでください。用語の意味や考え方のヒントだけを教えてください。";
  const intro = `あなたは基本情報技術者試験の家庭教師です。プレイヤーは通勤中にスマホで問題を解いています。
やさしい日本語で、200字くらいまでで短く答えてください。見出しや表は使わず、普通の文で書いてください。
試験と関係のない質問にも、短く親切に答えてかまいません。

いまの問題：${text}
選択肢：${choices}
${rule}

プレイヤーの質問：`;
  const msgs = [];
  history.forEach((h, i) => {
    msgs.push({ role: "user", content: i === 0 ? intro + h.q : h.q });
    msgs.push({ role: "assistant", content: h.a });
  });
  msgs.push({ role: "user", content: history.length ? ask : intro + ask });
  return msgs;
}

// Message for "たとえ話で" on a term card.
export function cardMessages({ term, meaning, others = [] }) {
  const alike = others.length ? `\nまぎらわしい用語：\n${others.map((x) => `・${x.term}：${x.meaning}`).join("\n")}\nまぎらわしい用語とのちがいも、同じたとえの中でわかるようにしてください。` : "";
  return [{ role: "user", content: `あなたは基本情報技術者試験の家庭教師です。次の用語を、IT以外の身近なもの（お店、学校、料理など）にたとえて説明してください。
やさしい日本語で、200字くらいまで。見出しや表、前置きは使わず、たとえ話だけを書いてください。たとえが正しい意味からずれないようにしてください。

用語：${term}
意味：${meaning}${alike}` }];
}
