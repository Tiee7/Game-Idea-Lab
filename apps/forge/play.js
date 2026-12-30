import { sound } from "../sound.js";
import { levels, teams, cards, cells, coord, inspect, restore, preview } from "./game.js";
import { reactor, pipes } from "./art.js";

const $ = (id) => document.getElementById(id);
let history = [],
  s = restore([]),
  team = 0,
  at = -1,
  slot = -1,
  testAt = "";
const key = "stellar-forge-v1";
try {
  const list = JSON.parse(localStorage.getItem(key) || "[]");
  s = restore(list);
  history = list;
  $("saved").textContent = list.length ? "接续上次战斗" : "本机自动保存";
} catch {
  $("saved").textContent = "无法读取记录";
}
function update(next) {
  const prev = s;
  s = restore(next);
  history = next;
  clear();
  team = 0;
  try {
    localStorage.setItem(key, JSON.stringify(history));
    $("saved").textContent = "已保存到本机";
  } catch {
    $("saved").textContent = "未能保存";
  }
  if (s.phase === "won" || s.phase === "draft") sound("win");
  else if (s.phase === "lost") sound("loss");
  else if (prev.chapter !== s.chapter) sound("rune");
  else sound("cast");
  show();
}
function clear() {
  at = -1;
  slot = -1;
  testAt = "";
}
function pick(label, fn, id) {
  const b = document.createElement("button");
  b.className = "pick";
  b.id = id;
  b.innerHTML =
    '<i aria-hidden="true">' + label[2] + "</i><b>" + label[0] + "</b><span>" + label[1] + "</span>";
  b.onclick = fn;
  return b;
}
const node = cells.map((i) => {
  const b = document.createElement("button");
  b.id = "node-" + i;
  b.className = "node";
  b.onclick = () => {
    at = i;
    sound("select");
    show();
  };
  $("nodes").append(b);
  return b;
});
for (const [id, list] of [
  ["columns", "ABCD"],
  ["rows", "1234"],
])
  $(id).innerHTML = Array.from(list, (c) => "<span>" + c + "</span>").join("");
const crews = teams.map((t, i) =>
  pick(
    t,
    () => {
      team = i;
      sound("select");
      show();
    },
    "team-" + i,
  ),
);
$("crew").append(...crews);
function report(entry) {
  const { holes, groups, lit } = entry;
  return lit ? "单环接通" : holes + " 漏口 · " + groups + " 区";
}
const command = () => [team, at, slot];
function show() {
  const status = inspect(s.board),
    playing = s.phase === "forge",
    draft = s.phase === "draft",
    lv = levels[s.chapter],
    move = preview(s, ...command());
  $("wave").textContent = "第 " + (s.chapter + 1) + " / 8 波 · " + lv.name;
  $("label").textContent = playing
    ? "距霜潮抵达"
    : draft
      ? "单环接通"
      : s.phase === "won"
        ? "全线点燃"
        : "霜潮已至";
  $("dial").innerHTML = reactor(s.steps, lv.limit);
  $("ports").textContent = status.holes;
  $("zones").textContent = status.groups;
  node.forEach((b, i) => {
    const active = move?.tiles.includes(i) || false;
    b.setAttribute("aria-pressed", active);
    b.setAttribute(
      "aria-label",
      coord(i) + " " + [..."上右下左"].filter((_, d) => s.board[i] & (1 << d)).join("、"),
    );
    b.innerHTML = pipes(s.board, i, status.lit);
    b.disabled = !playing;
  });
  crews.forEach((b, i) => {
    b.setAttribute("aria-pressed", team === i);
    b.disabled = !playing;
  });
  $("stock").textContent = "符牌 · 待抽 " + s.pool.length + " 张";
  $("hand").replaceChildren(
    ...s.hand.map((k, i) => {
      const b = pick(
        cards[k],
        () => {
          slot = slot === i ? -1 : i;
          sound("select");
          show();
        },
        "card-" + i,
      );
      b.setAttribute("aria-pressed", i === slot);
      b.disabled = !playing;
      return b;
    }),
  );
  const result = testAt === command().join(",") && playing;
  $("probe").classList.toggle("result", result);
  $("probe").textContent = !playing
    ? status.lit
      ? "星火已汇流"
      : "炉心冻结"
    : result
      ? "试压反馈\n" + report(s.log.at(-1))
      : move
        ? coord(at) +
          " · 选中 " +
          move.tiles.length +
          " 格\n" +
          (Math.abs(move.turn) === 2 ? "转半圈" : move.turn > 0 ? "顺转 90°" : "逆转 90°") +
          " · 耗 " +
          move.cost +
          " 步"
        : "选择工队\n再点一座炉心";
  $("fire").disabled = (playing && !move) || draft;
  $("fire").textContent = playing || draft ? "执行" : s.phase === "won" ? "新战役" : "再试本波";
  $("test").disabled = !move || !s.probes || result;
  $("test").textContent = "试压 " + s.probes;
  $("undo").disabled = !history.length;
  $("restart").disabled = !s.log.length;
  $("next").hidden = !draft;
  if (draft) {
    $("award").textContent = "霜潮退去。为下一波选一张入库，或跳过以提高抽到旧牌的机会。";
    $("draft").replaceChildren(
      ...[...s.draft, -1].map((id, i) =>
        pick(
          cards[id] || ["跳过", "不加牌", "→"],
          () => update([...history, ["draft", id]]),
          "draft-" + i,
        ),
      ),
    );
  }
  $("message").textContent = draft
    ? "下一波将从整副牌中重新抽三张。"
    : s.phase === "won"
      ? "八座星炉全亮了。整条山谷的城灯一盏接一盏醒来。"
      : s.phase === "lost"
        ? "可用指令已耗尽。撤回去试试停时或雕凿。"
        : at >= 0 && !move
          ? "本次不会改变炉阵，请换一个目标或符牌。"
          : slot >= 0
            ? cards[s.hand[slot]][0] + " · " + cards[s.hand[slot]][1] + "。再点该牌取消。"
            : !s.chapter && !s.log.length
              ? "提示 · 先派翼卫调整第二排，再观察哪一列还有漏口。"
              : "漏口归零仍可能分成多环。将所有炉心连成一个区。";
  $("log").textContent =
    s.log
      .map(
        (entry) =>
          (entry.op === "test" ? "试压 " : "执行 ") +
          teams[entry.team][0] +
          " " +
          coord(entry.i) +
          (entry.card == null ? "" : " · " + cards[entry.card][0]) +
          " → " +
          report(entry),
      )
      .join("\n") || "本波尚未下令";
  $("library").textContent = "牌库 / " + s.deck.map((k) => cards[k][0]).join("、");
}
$("test").onclick = () => {
  if (!preview(s, ...command())) return;
  const pos = at,
    unit = team,
    rune = slot;
  update([...history, ["test", ...command()]]);
  at = pos;
  team = unit;
  slot = rune;
  testAt = command().join(",");
  show();
};
$("fire").onclick = () => {
  if (s.phase === "won") return update([]);
  if (s.phase === "lost") return $("restart").click();
  if (preview(s, ...command())) update([...history, ["fire", ...command()]]);
};
$("restart").onclick = () => update(history.slice(0, history.length - s.log.length));
$("undo").onclick = () => update(history.slice(0, -1));
addEventListener("keydown", (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const code = {
    Digit1: "team-0",
    Digit2: "team-1",
    Digit3: "team-2",
    KeyQ: "card-0",
    KeyW: "card-1",
    KeyE: "card-2",
    KeyT: "test",
    KeyZ: "undo",
  }[e.code];
  if (code) $(code)?.click();
  if (e.code === "Enter" && at >= 0) {
    e.preventDefault();
    $("fire").click();
  }
});
show();
