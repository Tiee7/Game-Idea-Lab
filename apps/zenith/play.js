import { campaign, $, reduced } from "../field-kit.js";
import { sound } from "../sound.js";
import { asset } from "../assets.js";
import { start, names, beasts, choose, support, step, launch, divert } from "./game.js";
let kit,
  scene,
  pair = [],
  strikes = [],
  roster = [];
const atlas = asset("beasts.webp");
function build() {
  roster = beasts.map(([name, life, attack], n) => {
    const b = document.createElement("button");
    b.innerHTML = "<span></span><b></b>";
    b.title = name + " · 生命 " + life + " · 攻击 " + attack + " · " + support(n);
    Object.assign(b.firstChild.style, {
      backgroundImage: 'url("' + atlas + '")',
      backgroundPosition: ((n % 4) * 100) / 3 + "% " + (n > 3 ? 100 : 0) + "%",
    });
    b.onclick = () => {
      if (choose(kit.s, n)) {
        sound("select");
        kit.draw();
      }
    };
    $("#roster").append(b);
    return b;
  });
}
function render(s) {
  const active = s.state === "duel",
    plan = s.state === "plan",
    lead = s.team[0];
  const waiting = lead !== undefined && s.rest === lead;
  $("#launch").textContent = s.state === "cleared" ? "扩建商道" : "迎战";
  $("#launch").disabled = !(s.state === "cleared" || (plan && s.team.length === 2 && !waiting));
  $("#heat").disabled = $("#fort").disabled = !active || !s.charge || !!s.fire;
  const buff = s.team.length === 2 ? support(s.team[1]) : "";
  $("#reporter").textContent = waiting
    ? "前锋需要休整，请更换"
    : plan && buff
      ? "援护 · " + buff + "　/　敌方装甲 " + s.foe.armor
      : s.log;
  $("#pulse").textContent = (active ? s.beat + 1 : Math.max(1, s.beat)) + " / 7";
  roster.forEach((b, n) => {
    b.hidden = !s.owned.includes(n);
    b.style.display = b.hidden ? "none" : "";
    b.disabled = !plan;
    b.setAttribute("aria-pressed", s.team.includes(n));
    b.lastChild.textContent = s.team[0] === n ? "前锋" : s.team[1] === n ? "援护" : beasts[n][0];
  });
  [...document.querySelectorAll("#vitals div")].forEach((el, n) => {
    const hp = n ? s.target : s.health,
      id = n ? s.foe.id : lead;
    el.firstChild.textContent =
      id === undefined
        ? "选择前锋"
        : beasts[id][0] +
          "　" +
          hp +
          " 血 · " +
          (n ? s.foe.attack : beasts[id][2] + Math.floor(s.round / 2)) +
          " 攻";
    el.lastChild.max = n ? s.foe.hp : id === undefined ? 1 : beasts[id][1] + s.round * 2;
    el.lastChild.value = id === undefined ? 0 : hp;
    const sprite = pair[n];
    sprite.setVisible(id !== undefined);
    if (id !== undefined) sprite.setFrame(id);
  });
}
function impact(s) {
  sound(s.hit.harm ? "slash" : "parry");
  if (reduced) return;
  const hit = scene.add
    .text(526, 166, "−" + s.hit.hit, { font: "bold 41px Georgia", color: "#ffebad" })
    .setOrigin(0.5);
  strikes.push(hit);
  scene.tweens.add({ targets: hit, y: 108, alpha: 0, duration: 680, onComplete: () => hit.destroy() });
  for (let j = 0; j < 16; j++) {
    let spark = scene.add.circle(490, 273, 1.8 + (j % 4), 0xffce74);
    strikes.push(spark);
    scene.tweens.add({
      targets: spark,
      x: 490 + Math.sin(j * 7.6) * (40 + 8 * j),
      y: 273 + Math.cos(j * 7.6) * (70 + 5 * j),
      alpha: 0,
      duration: 440,
      onComplete: () => spark.destroy(),
    });
  }
}
function create() {
  scene = this;
  this.add.image(480, 230, "kingdom").setDisplaySize(960, 640).setAlpha(0.59);
  const ink = this.add.graphics();
  for (const x of [238, 722]) {
    ink.lineStyle(2, 0xffc979, 0.52);
    ink.strokeEllipse(x, 396, 380, 47);
    ink.strokeEllipse(x, 396, 315, 33);
    for (let j = 0; j < 14; j++)
      ink.lineBetween(
        x + 145 * Math.cos(j * 0.45),
        396 + 15 * Math.sin(j * 0.45),
        x + 188 * Math.cos(j * 0.45),
        396 + 23 * Math.sin(j * 0.45),
      );
  }
  ink.lineStyle(3, 0xffc969, 0.7);
  ink.lineBetween(362, 409, 598, 409);
  for (let i = 0; i < 4; i++) ink.strokeCircle(414 + 44 * i, 409, 9);
  const book = this.textures.get("book");
  for (let i = 0; i < 8; i++)
    book.add(i, 0, Math.round((i % 4) * 443.5), i < 4 ? 0 : 423, 443, i < 4 ? 423 : 464);
  pair = [238, 722].map((x, n) => {
    const unit = this.add.image(x, 255, "book", n + 1).setDisplaySize(337, 337);
    unit.setBlendMode(Phaser.BlendModes.SCREEN);
    unit.setFlipX(n === 1);
    if (n === 1) unit.setTint(0xad78ff);
    return unit;
  });
  build();
  kit = campaign({
    id: "zenith",
    names,
    start: (i) => {
      for (const e of strikes) if (e.active) e.destroy();
      strikes = [];
      return start(i);
    },
    report: (s) => ({
      left: "商印 " + (s.owned.length - 4) + "/4",
      right: "供能 " + s.charge,
      win: "全线通商",
      loss: s.health ? "商路封闭" : "前锋战败",
      summary: "取得 " + (s.owned.length - 4) + " 枚商印　·　" + s.score + " 分",
      score: s.score,
    }),
    render,
    canPause: (s) => s.state === "duel",
    keydown(e) {
      if ("12345678".includes(e.key)) roster[e.key - 1]?.click();
      if (e.code === "Space") {
        e.preventDefault();
        $("#launch").click();
      }
      if (e.code === "KeyA") $("#heat").click();
      if (e.code === "KeyS") $("#fort").click();
    },
  });
  $("#launch").onclick = () => {
    if (launch(kit.s)) {
      sound("cast");
      kit.draw();
    }
  };
  for (let [key, p] of [
    ["#heat", 1],
    ["#fort", 2],
  ])
    $(key).onclick = () => {
      if (divert(kit.s, p)) {
        sound("lock");
        kit.draw();
      }
    };
}
function update(t, dt) {
  const s = kit.s;
  if (kit.paused) return;
  if (s.state === "duel") {
    const last = s.pulse;
    step(s, Math.min(dt, 90) / 1000);
    if (last !== s.pulse) {
      impact(s);
      kit.draw();
    }
  }
  for (let j = 0; j < 2; j++) {
    const v = pair[j],
      turn = j === 1 ? -1 : 1;
    const distance =
      reduced || s.state !== "duel" ? 0 : Math.max(0, 1 - Math.abs(s.age - (j ? 0.16 : 0.92)) / 0.16);
    v.x = (j ? 722 : 238) + turn * distance * 99;
    v.y = 255 - distance * 10;
    v.setAlpha((j ? s.target : s.health) ? 1 : 0.25);
    if (j === 1) v.setTint(s.pulse && s.age < 0.12 ? 0xff9a75 : 0xce95ff);
  }
  $(".stage").dataset.beat = s.beat;
}
new Phaser.Game({
  type: Phaser.CANVAS,
  width: 960,
  height: 466,
  parent: "scene",
  backgroundColor: "#130a22",
  audio: { noAudio: true },
  scene: {
    preload() {
      this.load.image("kingdom", asset("plate.webp"));
      this.load.image("book", atlas);
    },
    create,
    update,
  },
  banner: false,
});
