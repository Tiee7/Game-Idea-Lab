import { asset } from "../assets.js";
import { sound } from "../sound.js";
import { start, command, threat, levels, coord, crops, modes, remaining, plan } from "./game.js";

document.body.style.setProperty("--cut", 'url("' + asset("cut.webp") + '")');
const el = (id) => document.getElementById(id);
let s = start(),
  undo = [],
  mode = 0,
  seed = 0,
  at = -1;

const groupButtons = (id, labels, cb) =>
  labels.map((label, i) => {
    const b = document.createElement("button");
    b.id = id + "-" + (id === "map" ? i + 1 : i);
    b.textContent = label;
    b.onclick = () => cb(i);
    el(id === "cell" ? "grid" : id + "s").append(b);
    return b;
  });
for (const [id, labels] of [
  ["rows", "12345"],
  ["cols", "ABCDE"],
]) {
  for (const label of labels) {
    const tag = document.createElement("span");
    tag.textContent = label;
    el(id).append(tag);
  }
}
const maps = groupButtons(
  "map",
  levels.map((_, i) => i + 1),
  restart,
);
maps.forEach((b, i) => (b.title = levels[i].name));
const teams = groupButtons("mode", modes, choose);
const seeds = groupButtons("seed", crops, (i) => {
  seed = i;
  at = -1;
  sound("select");
  paint();
});
const grid = groupButtons("cell", Array(25).fill(""), (i) => {
  const action = plan(s, mode, i, seed);
  at = action ? i : -1;
  sound(action ? "lock" : "dodge");
  paint(
    !action
      ? [
          "选一块已经成熟的田地。",
          "九格内需要有雾地或未成熟作物。",
          "选择已揭开且与新种子不同的一块作物。",
        ][mode]
      : "",
  );
});
const prompts = [
  "收割一整片相邻同类作物，揭开周围的雾地。",
  "揭开所选田地周围九格，明早全部成熟。今天鸦不会来。",
  "每关一次。选新种子，替换一格作物并揭开四邻。明早成熟，今天鸦不会来。",
];
function restart(i) {
  s = start(i);
  mode = seed = 0;
  at = -1;
  undo = [];
  sound("select");
  paint();
}
function choose(i) {
  if (teams[i].disabled) return;
  mode = i;
  at = -1;
  sound("select");
  paint();
}
function paint(msg = "") {
  const target = threat(s),
    action = plan(s, mode, at, seed),
    map = levels[s.level],
    over = s.phase !== "play",
    won = s.phase === "won";
  el("name").textContent = "田 " + (s.level + 1) + " / " + map.name;
  el("remaining").textContent = "待收 " + remaining(s) + " 格";
  el("days").innerHTML = "余 <strong>" + (map.days - s.day) + "</strong> 天";
  el("threat").textContent = over
    ? { won: "粮入满仓", raided: "种粮失守", expired: "霜降封田" }[s.phase]
    : target === -1
      ? "鸦在盘旋"
      : "鸦盯上 " + coord(target);
  el("loss").textContent = "失窃 " + s.stolen.length + " / 3 格";
  el("legend").textContent = over
    ? "共收 " + (25 - remaining(s) - s.stolen.length) + " 格"
    : modes[mode] + " · " + (action ? "选中 " + action.group.length + " 格" : "请选择地块");
  maps.forEach((b, i) => b.setAttribute("aria-current", s.level === i));
  teams.forEach((b, i) => {
    b.disabled = over || (i === 2 && s.used);
    b.setAttribute("aria-pressed", mode === i);
  });
  seeds.forEach((b, i) => b.setAttribute("aria-pressed", seed === i));
  el("seeds").hidden = over || mode !== 2;
  grid.forEach((b, i) => {
    const t = s.tiles[i],
      young = t.ready > s.day,
      taken = s.stolen.includes(i);
    const occupied = t.seen && t.crop >= 0,
      name = !t.seen
        ? "雾地"
        : taken
          ? "已被偷"
          : !occupied
            ? "空地"
            : crops[t.crop] + (young ? "还需" + (t.ready - s.day) + "天" : "成熟");
    const preview = action?.group.includes(i);
    b.disabled = over;
    b.className =
      (!t.seen ? "fog" : taken ? "taken" : !occupied ? "empty" : young ? "young" : "") +
      (preview ? " preview" : "");
    b.setAttribute("aria-label", coord(i) + " " + name + (target === i ? " 鸦的目标" : ""));
    b.setAttribute("aria-pressed", !!preview);
    b.innerHTML = !t.seen
      ? "?"
      : taken
        ? "×"
        : !occupied
          ? ""
          : '<span aria-hidden="true" class="ink kind' +
            t.crop +
            '"></span>' +
            (young ? "<i>" + (t.ready - s.day) + "</i>" : "") +
            (target === i ? '<span class="alert">鸦</span>' : "");
  });
  el("undo").disabled = !undo.length;
  el("ok").disabled = !over && !action;
  el("ok").textContent = over ? (won && s.level < 4 ? "下一块田" : "再试一次") : "确认" + modes[mode];
  const preview =
    action &&
    modes[mode] +
      (mode === 2 ? "为" + crops[seed] : action.group.length + " 格") +
      "，揭雾 " +
      action.reveal.length +
      " 格。" +
      (action.loss < 0 ? "今日无失窃。" : "将被偷走 " + coord(action.loss) + "。");
  el("guide").textContent = over
    ? won
      ? "这片田已收完。" + (s.stolen.length ? "试试能不能一格也不丢。" : "鸦只尝到了秋风。")
      : s.phase === "expired"
        ? "天数用完了，巡田催熟或改种连片能节约收割天数。"
        : "乌鸦已偷走三格，先收有「鸦」标记的地块。"
    : preview || msg || prompts[mode];
}
el("undo").onclick = () => {
  if (!undo.length) return;
  s = undo.pop();
  at = -1;
  mode = 0;
  sound("dodge");
  paint();
};
el("reset").onclick = () => restart(s.level);
el("ok").onclick = () => {
  if (s.phase !== "play") return restart(s.level + Number(s.phase === "won" && s.level < 4));
  const snapshot = structuredClone(s),
    action = plan(s, mode, at, seed);
  if (!command(s, mode, at, seed)) return;
  undo.push(snapshot);
  sound(s.phase === "won" ? "win" : s.phase !== "play" ? "loss" : action.loss >= 0 ? "hurt" : "cast");
  mode = 0;
  at = -1;
  paint(action.loss >= 0 ? "鸦偷走了 " + coord(action.loss) + "。下次记得提前收割目标。" : "");
};
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const quick = { KeyR: "reset", KeyZ: "undo", Digit1: "mode-0", Digit2: "mode-1", Digit3: "mode-2" };
  if (e.code === "Enter" && at >= 0) {
    e.preventDefault();
    el("ok").click();
  }
  if (quick[e.code]) el(quick[e.code]).click();
});
paint();
