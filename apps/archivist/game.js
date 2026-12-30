// Save signed-off decisions as a log, not trusted totals. A revision can always
// replay a voyage under its own rules without mutating another tab's objects.
export const crew = [
  { station: "轮机", name: "老贺", effect: "下次产能 +1，上限 5" },
  { station: "灯室", name: "闻昭", effect: "灯时增加当前产能" },
  { station: "吊架", name: "姜余", effect: "转移 2 户" },
  { station: "印室", name: "许晴", effect: "补录 2 人" },
];
const route = (title, bonus, pair, reply) => ({ title, bonus, pair, reply });
export const chapters = [
  {
    place: "盐岛",
    title: "盐岛那一页",
    art: 0,
    scene:
      "开航前，港务处送来一本薄得透光的名册。盐岛那一页写着「空」。我拿望远镜看了看，码头上有人撑着一把破伞。伞沿伸出一只手，数着我们船上的空位。",
    line: "「叶船长，封港前只够跑六班潮。引航灯得亮满十八小时，后面的船才出得去。」",
    speaker: "闻昭",
    routes: [
      route(
        "压低转速，贴岸接人",
        [0, 2, 0],
        [2, 1],
        "那把伞先上了船。伞下的人说自己还得回去，替隔壁摘门牌。",
      ),
      route(
        "加速驶向盐仓，接通岸电",
        [2, 0, 0],
        [0, 1],
        "我们把灯接进晒盐场。灯光照亮一排宿舍，窗户里同时举起十几盏煤油灯。",
      ),
    ],
  },
  {
    place: "砾湾",
    title: "工钱写在背面",
    art: 1,
    scene:
      "砾湾的起重机停在半空。吊钩上拴着一只饭盒，里面塞满工资条。纸上有工号、班次和工钱。把纸翻过来，才看得到人名。",
    line: "「每个名字后头都有一枚指印。我认得我爹那枚，他右手缺了一块。」",
    speaker: "姜余",
    routes: [
      route(
        "倒车靠吊钩，取工资条",
        [0, 0, 2],
        [2, 3],
        "姜余摊平那沓纸，找了很久。他把最底下一张折成四折，贴胸收好。",
      ),
      route(
        "抢过浅滩，带走修桥队",
        [0, 2, 0],
        [0, 2],
        "修桥的人自己搭了块跳板。最后一个上来，回身把板也捞上了船。",
      ),
    ],
  },
  {
    place: "雾井",
    title: "请慢一点念",
    art: 2,
    scene:
      "岸台通知我们，补录表的格子已经用完。许晴把自己的交接班记录剪成纸条，塞进机器。有人在雾里一字一顿地报姓名。",
    line: "「我跟他们说，名字里的字要是难写，就讲一句家里怎么叫你。」",
    speaker: "许晴",
    routes: [
      route(
        "熄机漂航，留出静默频道",
        [0, 0, 2],
        [3, 1],
        "无线电里空了半分钟，才有个低低的声音说，家里都叫我阿尺。",
      ),
      route(
        "顺流追上灯船，借一盘电缆",
        [2, 0, 0],
        [1, 0],
        "两条船并着走。灯船的人把电缆放过来，又往缆上搭了件干外套。",
      ),
    ],
  },
  {
    place: "铁砧",
    title: "借一炉火",
    art: 4,
    scene:
      "老贺把一枚扳手抵在耳边，听得比听电报还仔细。岸上锅炉房的工人说，船再往前开半里，就是图纸上那条早该拆掉的蒸汽管。",
    line: "「你听，还有气。厂子停了八年，底下有人一直替咱们看火。」",
    speaker: "老贺",
    routes: [
      route(
        "回舵下风口，找看炉人",
        [0, 2, 0],
        [2, 0],
        "炉房门打开，先跑出来一条老狗。老贺认出了它，叫的却是上代看炉人的名字。",
      ),
      route(
        "顶流进厂，把蒸汽送到灯室",
        [2, 0, 0],
        [0, 1],
        "老贺在压力表上划了一个小点。八年前最后一次停炉，指针也停在这里。",
      ),
    ],
  },
  {
    place: "纸港",
    title: "谁盖了这个章",
    art: 3,
    scene:
      "厂印还压在铅字机上。通知书一张张滑下来，上面印着「自愿留守」。墨迹湿得能在指腹上抹开。姜余从排字架上挑出一枚小小的铅字，问我还认不认得。",
    line: "「是个『未』字。盖章的时候，让他们给拿掉了。」",
    speaker: "姜余",
    routes: [
      route(
        "横靠印厂，运走铅字和原件",
        [0, 0, 2],
        [3, 0],
        "许晴把那个字嵌回原处。她留了两份印样，一份夹进名册，一份缝进救生衣。",
      ),
      route(
        "穿过窄汊，接走夜班排字工",
        [0, 2, 0],
        [1, 2],
        "排字工上船后第一件事，是把我们救生圈上已经褪色的船名重新描了一遍。",
      ),
    ],
  },
  {
    place: "尾灯屿",
    title: "最后一班潮",
    art: 6,
    scene:
      "浪从驾驶室的窗顶翻过去，碎在甲板上。引航灯第三次转过来时，我看见了一条接一条跟在我们身后的小船。它们都没挂港务旗。",
    line: "「船长，他们问，到了对岸，念名字的时候，能不能让家里人也听见。」",
    speaker: "许晴",
    routes: [
      route(
        "绕灯塔半圈，把名单播给全港",
        [0, 0, 2],
        [1, 3],
        "我把舵轮卡在半圈。许晴开口念第一行。海面上一声汽笛，又一声。",
      ),
      route(
        "满舵向北，替船队拖住灯船",
        [2, 0, 0],
        [0, 1],
        "缆绳吃紧，灰鸥号往下一沉。我们身后那条摇摇晃晃的灯线，终于稳住了。",
      ),
    ],
  },
];

export const modules = [
  [
    ["蓄汽鼓", "轮机排首位，灯时 +2"],
    ["双层吊篮", "吊架排末位，转移 +2 户"],
    ["复写纸", "印室排首位，补录 +2 人"],
  ],
  [
    ["联动轴", "轮机紧接吊架，产能再 +1"],
    ["信号旗", "灯室在吊架前，转移 +2 户"],
    ["铜字盒", "印室在轮机前，补录 +2 人"],
  ],
  [
    ["夜航镜", "本班有灯室，灯时 +1"],
    ["随船医箱", "本班有吊架，转移 +1 户"],
    ["便携电台", "本班有印室，补录 +1 人"],
  ],
  [
    ["长缆", "吊架紧接轮机，转移 +3 户"],
    ["分流阀", "灯室排末位，灯时 +3"],
    ["排字架", "印室排末位，补录 +3 人"],
  ],
  [
    ["流动灯标", "最后一班灯时 +3"],
    ["加挂驳船", "最后一班转移 +3 户"],
    ["公用喇叭", "最后一班补录 +3 人"],
  ],
];

export const goals = { light: 18, people: 15, names: 15 };
export const endings = {
  dark: [
    "雾里的回声",
    6,
    "灯熄得比预计早。我们把船横在风口，轮流拉响汽笛。天亮后，水面上漂着一张工资条，正面朝下。许晴拿铅笔，把露在上面的名字描了一遍。",
  ],
  empty: [
    "空白航次",
    1,
    "港务处把我们的航次誊得很漂亮。六行黑字，每一行都写着灯亮了多久。最后一列是空的。我问那一列填什么。办事员说，乘客。",
  ],
  voices: [
    "隔海点名",
    2,
    "电台把名单念到第二天中午。有些名字念了三遍，始终没有人应声。许晴把耳机摘下来，搁在身旁那把空椅子上。",
  ],
  refuge: [
    "没有工号的人",
    5,
    "人都睡在候船厅。清早有人来发补偿，照着旧册点名。一个排字工把自己的号码牌横过来，用指甲在背面一笔一画地刻起字。",
  ],
  witness: [
    "有人应答",
    7,
    "念到阿尺，一个老人先答了声到，又回头招手。人群里挤出第二个、第三个阿尺。许晴笑着把那张表撕成三份，每个人都领到一张。天亮得刚好够看清彼此。",
  ],
};
export const labels = ["灯时", "转移", "补录", "产能"];
export function newLog() {
  return {
    chapter: 0,
    phase: "route",
    path: null,
    slots: [],
    deck: [],
    history: [],
    stats: [0, 0, 0, 2],
    ending: null,
  };
}

export function eligible(s) {
  if (s.phase !== "build" || s.slots.length !== 3) return false;
  const [a, b] = chapters[s.chapter].routes[s.path].pair;
  return s.slots.includes(a) && s.slots.indexOf(a) < s.slots.indexOf(b);
}

export function estimate(s) {
  if (s.phase !== "build") return null;
  const order = s.slots;
  const [m, l, h, p] = [0, 1, 2, 3].map((x) => order.indexOf(x));
  const has = (a, b) => a >= 0 && a < b;
  const [light, people, names] = chapters[s.chapter].routes[s.path].bonus;
  const delta = [
    light + (l >= 0 ? s.stats[3] : 0),
    people + (h >= 0 ? 2 : 0),
    names + (p >= 0 ? 2 : 0),
    Number(m >= 0),
  ];
  const active = [];
  function bonus(id, condition, index, amount) {
    if (s.deck.includes(id) && condition) {
      active.push(id);
      delta[index] += amount;
    }
  }
  bonus(0, m === 0, 0, 2);
  bonus(1, h === 2, 1, 2);
  bonus(2, p === 0, 2, 2);
  bonus(3, has(h, m) && m === h + 1, 3, 1);
  bonus(4, has(l, h), 1, 2);
  bonus(5, has(p, m), 2, 2);
  bonus(6, l >= 0, 0, 1);
  bonus(7, h >= 0, 1, 1);
  bonus(8, p >= 0, 2, 1);
  bonus(9, has(m, h) && h === m + 1, 1, 3);
  bonus(10, l === 2, 0, 3);
  bonus(11, p === 2, 2, 3);
  bonus(12, true, 0, 3);
  bonus(13, true, 1, 3);
  bonus(14, true, 2, 3);
  delta[3] = Math.min(5 - s.stats[3], delta[3]);
  return { delta, active };
}

export function ending([light, people, names]) {
  if (light < goals.light) return "dark";
  if (people >= goals.people) return names >= goals.names ? "witness" : "refuge";
  return names >= goals.names ? "voices" : "empty";
}

export function apply(s, action) {
  const [kind, n] = action;
  if (kind === "navigate" && s.phase === "route" && [0, 1].includes(n)) {
    s.path = n;
    s.phase = "build";
  } else if (
    kind === "place" &&
    s.phase === "build" &&
    [0, 1, 2, 3].includes(n) &&
    !s.slots.includes(n) &&
    s.slots.length < 3
  ) {
    s.slots.push(n);
  } else if (kind === "clear" && s.phase === "build" && s.slots.length) {
    s.slots = [];
  } else if (kind === "run" && eligible(s)) {
    const { delta } = estimate(s);
    s.stats = s.stats.map((v, i) => v + delta[i]);
    s.history.push({ path: s.path, slots: [...s.slots], delta });
    if (s.chapter === chapters.length - 1) {
      s.phase = "end";
      s.ending = ending(s.stats);
    } else s.phase = "draft";
  } else if (kind === "install" && s.phase === "draft" && [0, 1, 2].includes(n)) {
    s.deck.push(s.chapter * 3 + n);
    s.chapter++;
    s.path = null;
    s.slots = [];
    s.phase = "route";
  } else return false;
  return true;
}

// Recompute totals and enforce legal actions when resuming browser state.
export function restore(actions) {
  if (!Array.isArray(actions)) throw new TypeError("无效航海日志");
  const s = newLog();
  for (const action of actions) {
    if (!Array.isArray(action) || !apply(s, action)) throw new Error("无法还原的操作");
  }
  return s;
}
