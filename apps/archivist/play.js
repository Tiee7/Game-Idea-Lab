import { chapters, crew, modules, goals, labels, endings, eligible, estimate, restore } from "./game.js";
import { asset } from "../assets.js";
import { sound } from "../sound.js";

const $ = (id) => document.getElementById(id);
const book = $("book"),
  paper = $("paper"),
  dialog = document.querySelector("dialog");
const artwork = [
  "灰鸥号船长叶沅在风雨里掌舵",
  "海浪中的灰鸥号正在驶向砾湾",
  "报务员许晴戴上耳机",
  "老旧铅字机和工卡",
  "老贺伏在轮机旁",
  "码头上的工人扶着乘客登船",
  "风暴中的引航灯",
  "群岛天亮了",
];
const unit = ["", " 户", " 人", ""];
const targets = [goals.light, goals.people, goals.names, 5];
const drawings = modules.flat();
const key = "archivist-v1";
const save = (message) => {
  $("save").textContent = message;
};
let log = [],
  s = restore(log),
  read = new Set();

try {
  const data = JSON.parse(localStorage.getItem(key) || "null");
  if (data) {
    const resumed = restore(data.actions);
    log = data.actions;
    s = resumed;
    read = new Set((data.read || []).filter((k) => Object.hasOwn(endings, k)));
  }
  save(log.length ? "已接续上次航程" : "本机自动保存");
} catch {
  save("无法读取存档");
}

function commit() {
  if (s.ending) read.add(s.ending);
  try {
    localStorage.setItem(key, JSON.stringify({ actions: log, read: [...read] }));
    save("已保存到本机");
  } catch {
    save("未能保存，请勿关闭");
  }
}

function apply(next) {
  const previous = s.phase;
  const state = restore(next);
  s = state;
  log = next;
  commit();
  sound(
    s.phase === "end"
      ? s.ending === "dark"
        ? "loss"
        : "win"
      : previous === "build" && s.phase === "draft"
        ? "rune"
        : "select",
  );
  render();
  if (previous !== s.phase && matchMedia("(max-width:780px)").matches) {
    const panel = s.phase === "route" || s.phase === "end" ? book : paper;
    panel.scrollIntoView({ block: "start" });
  }
}
function act(kind, n = 0) {
  apply([...log, [kind, n]]);
}
function art(id) {
  const file = id >= 4 ? "watch.webp" : "tide.webp";
  const pic = $("engraving");
  const url = asset(file);
  if (pic.getAttribute("src") !== url) pic.src = url;
  pic.style.transform =
    "translate(" + (id % 2 ? "-75%" : "-25%") + "," + (id % 4 >= 2 ? "-75%" : "-25%") + ")";
  pic.alt = artwork[id];
}
function chart() {
  const nodes = [
    [28, 42],
    [105, 30],
    [184, 47],
    [261, 29],
    [340, 38],
    [411, 24],
  ];
  let lines = "",
    points = "";
  const traveled = s.history.length;
  chapters.forEach((c, i) => {
    const [x, y] = nodes[i];
    const done = i < traveled,
      active = i === s.chapter;
    const tone = active || done ? "#fffdf2" : "#9e9e9c";
    if (i > 0) {
      const [a, b] = nodes[i - 1];
      const side = s.history[i]?.path ?? (active ? s.path : null);
      const control = side === 1 ? y + 28 : y - 22;
      lines +=
        '<path d="M' +
        a +
        " " +
        b +
        "Q" +
        (a + x) / 2 +
        " " +
        control +
        " " +
        x +
        " " +
        y +
        '" fill="none" stroke="' +
        tone +
        '" stroke-width="1.3" ' +
        (side === null ? "stroke-dasharray='3 4'" : "") +
        "/>";
    }
    points +=
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      (active ? 7 : 4) +
      '" fill="' +
      (done ? tone : "#1b1b1b") +
      '" stroke="' +
      tone +
      '"/>';
    if (active) points += '<path d="M' + (x - 4) + " " + (y - 11) + 'l4 -8 4 8z" fill="' + tone + '"/>';
    points +=
      '<text x="' + x + '" y="78" text-anchor="middle" fill="' + tone + '">' + c.place + "</text>";
  });
  $("chart").innerHTML = lines + points;
  $("tide").textContent = "第 " + (s.chapter + 1) + " / 6 班潮";
  $("stats").innerHTML = s.stats
    .map((v, i) => "<span>" + labels[i] + "<strong>" + v + "</strong> / " + targets[i] + "</span>")
    .join("");
}

function note(text) {
  return '<p class="body">' + text + "</p>";
}
function kicker(text) {
  return '<div class="rubric">' + text + "</div>";
}
function heading(text) {
  return "<h2>" + text + "</h2>";
}
function option(kind, i, title, details, blocked = false) {
  return (
    '<button id="' +
    kind +
    "-" +
    i +
    '" class="choice" data-kind="' +
    kind +
    '" data-i="' +
    i +
    '" ' +
    (blocked ? "disabled" : "") +
    ">" +
    '<span class="index">0' +
    (i + 1) +
    "</span><span><b>" +
    title +
    "</b><small>" +
    details +
    '</small></span><span aria-hidden="true">→</span></button>'
  );
}
function output(delta) {
  return (
    delta
      .map((v, i) => (v ? labels[i] + " +" + v + unit[i] : ""))
      .filter(Boolean)
      .join("　") || "本班无新增产出"
  );
}
function echo() {
  // These details come back only if the player actually visited that place.
  const went = (i) => s.history[i].path;
  if (s.chapter === 1 && went(0) === 0) return "伞下那个人拿门牌垫着，把饭盒里的纸一张张展平。";
  if (s.chapter === 3 && went(1) === 1) return "修桥队认出了管线的走向。老贺把图纸收了起来。";
  if (s.chapter === 4 && went(1) === 0)
    return "姜余从衣襟里掏出那张折成四折的工资条，照着上面的指印比了比。";
  if (s.chapter === 5 && went(4) === 0) return "许晴把留着「未」字的印样压在发报键旁。";
  return "";
}

function story(c) {
  const title = kicker("第" + "一二三四五六"[s.chapter] + "幕　/　" + c.place) + heading(c.title);
  return (
    title +
    note(c.scene) +
    (echo() ? note(echo()) : "") +
    "<blockquote>" +
    c.line +
    "<cite>" +
    c.speaker +
    "</cite></blockquote>" +
    c.routes.map((r, i) => option("route", i, r.title, output(r.bonus))).join("")
  );
}
function construction(c) {
  const route = c.routes[s.path],
    [a, b] = route.pair;
  const first = crew[a].station,
    second = crew[b].station;
  const ready = eligible(s),
    { delta, active } = estimate(s);
  const help = ready
    ? output(delta)
    : s.slots.length === 3
      ? "顺序不符，请清空后重排。"
      : "还需放置 " + (3 - s.slots.length) + " 个不同工位";
  return (
    kicker(c.place + "　/　靠岸施工") +
    heading("流动工站") +
    note(route.reply) +
    '<p class="order">选三人依次开工。<b>' +
    first +
    "必须排在" +
    second +
    "之前。</b></p>" +
    '<div class="slots">' +
    [0, 1, 2]
      .map((i) => "<div>" + ["Ⅰ", "Ⅱ", "Ⅲ"][i] + "　" + (crew[s.slots[i]]?.station ?? "待命") + "</div>")
      .join("") +
    "</div>" +
    '<div class="jobs">' +
    crew
      .map((p, i) =>
        option(
          "crew",
          i,
          p.station + " · " + p.name,
          p.effect,
          s.slots.includes(i) || s.slots.length === 3,
        ),
      )
      .join("") +
    "</div>" +
    '<p class="yield">' +
    help +
    "</p>" +
    (active.length && ready
      ? '<p class="used">生效改装　' + active.map((i) => drawings[i][0]).join("、") + "</p>"
      : "") +
    '<div class="buttons"><button id="clear" ' +
    (!s.slots.length ? "disabled" : "") +
    '>清空</button><button id="run" class="black" ' +
    (ready ? "" : "disabled") +
    ">投产，结束本班</button></div>"
  );
}

function draft(c) {
  const row = s.history[s.chapter],
    [light, people, names] = row.delta;
  const flag =
    people >= 3
      ? "姜余把湿透的铺盖晾在烟囱边。甲板上的新乘客来回换位置，替它们避开火星。"
      : names >= 3
        ? "许晴在刚刻好的名字上扑了一把细沙。过一会儿，墨就不会沾手了。"
        : light >= 4
          ? "引航灯照到甲板。每扫过一次，船舱里就有人把手表往前拨一点。"
          : "老贺往锅炉边挂了一只搪瓷杯。热得能烫手的时候，他就知道该换班了。";
  return (
    kicker(c.place + "　/　换班记录") +
    heading("从岸上带走一件") +
    note(flag) +
    '<p class="yield">' +
    output(row.delta) +
    "</p>" +
    note("从下一班潮开始，选中的改装持续生效。") +
    modules[s.chapter].map(([title, text], i) => option("draft", i, title, text)).join("")
  );
}
function epilogue() {
  const [name, , text] = endings[s.ending];
  const sent = s.history.at(-1).path === 0;
  const finalLine =
    s.ending === "witness" && s.history[2].path !== 0
      ? "清晨，岸台在广播里念出第一批复工名单。排字工找出一枚铅字，补在「自愿留守」前面。上岸的人排着队，把改好的印样一张一张带走。"
      : text;
  return (
    kicker("终章　/　已读 " + read.size + " 份结局，共 5 份") +
    heading(name) +
    note(
      sent
        ? "引航灯扫过第六座岛，许晴把念过的纸条插在舱壁的缝里。"
        : "船头转向北面。舵轮上留着缆绳绷紧时，我指甲掐出的四道印。",
    ) +
    note(finalLine) +
    "<hr/>" +
    note("灯时 " + s.stats[0] + "，转移 " + s.stats[1] + " 户，补录 " + s.stats[2] + " 人。") +
    '<div class="buttons"><button id="readlog">本次航程</button><button id="again" class="black">重读一遍</button></div>'
  );
}

function render() {
  const c = chapters[s.chapter];
  const image =
    s.phase === "route"
      ? c.art
      : s.phase === "build"
        ? [1, 3, 2, 4, 3, 6][s.chapter]
        : s.phase === "draft"
          ? [4, 5, 3, 1, 2][s.chapter]
          : endings[s.ending][1];
  art(image);
  chart();
  book.dataset.phase = s.phase;
  book.dataset.chapter = s.chapter + 1;
  $("undo").disabled = !log.length;
  paper.innerHTML =
    s.phase === "route"
      ? story(c)
      : s.phase === "build"
        ? construction(c)
        : s.phase === "draft"
          ? draft(c)
          : epilogue();
}
function showJournal() {
  const rows = s.history.map(
    (h, i) =>
      "<li><b>" +
      chapters[i].place +
      "　" +
      chapters[i].routes[h.path].title +
      "</b><p>" +
      h.slots.map((id) => crew[id].station).join(" → ") +
      "</p><p>" +
      output(h.delta) +
      "</p></li>",
  );
  const changes = s.deck.map((id) => "<li><b>" + drawings[id][0] + "</b>　" + drawings[id][1] + "</li>");
  $("inside").innerHTML =
    heading("航海日志") +
    note("灯时不足十八，船队将失去航标。灯时达标后，转移十五户及补录十五人是两道独立的关口。") +
    "<h3>靠岸记录</h3><ol>" +
    rows.join("") +
    "</ol>" +
    (!rows.length ? "尚未完成第一班。" : "") +
    "<h3>在用改装</h3><ol>" +
    changes.join("") +
    "</ol>" +
    (!changes.length ? "每班结束后选择一张改装图。" : "") +
    "<h3>已读终章</h3>" +
    ([...read].map((id) => "《" + endings[id][0] + "》").join("　") || "航程尚未结束。");
  dialog.showModal();
}
function ask() {
  if (!log.length) return;
  $("inside").innerHTML =
    heading("从盐岛重开？") +
    note("当前航程将被替换。已读过的终章会留在航海日志里。") +
    '<div class="buttons"><button id="keep">继续本班</button><button id="new" class="black">重新出航</button></div>';
  dialog.showModal();
  $("keep").onclick = () => dialog.close();
  $("new").onclick = () => {
    dialog.close();
    apply([]);
  };
}
$("journal").onclick = showJournal;
$("restart").onclick = ask;
$("undo").onclick = () => {
  if (log.length) apply(log.slice(0, -1));
};
paper.onclick = (event) => {
  const b = event.target.closest("button");
  if (!b || b.disabled) return;
  const { kind, i } = b.dataset;
  if (kind) act({ route: "navigate", crew: "place", draft: "install" }[kind], +i);
  else if (b.id === "again") ask();
  else if (b.id === "readlog") showJournal();
  else act(b.id);
};
window.addEventListener("keydown", (e) => {
  if (dialog.open || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.code === "Enter" && s.phase === "build" && e.target.tagName !== "BUTTON") {
    e.preventDefault();
    $("run").click();
  }
  if (/^Digit[1-4]$/.test(e.code))
    paper.querySelector('[data-i="' + (Number(e.code.at(-1)) - 1) + '"]')?.click();
});
render();
