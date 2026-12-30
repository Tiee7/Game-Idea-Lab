import { sound } from "../sound.js";

const $ = (id) => document.getElementById(id);
const clamp = (n) => Math.min(1, Math.max(0, n));

// The shell owns input and presentation only. Each title owns its simulation.
export function launch(slug, view, { meta, create, step, draw }) {
  document.documentElement.style.setProperty("--tone", meta.tone);
  document.title = meta.title + " · Game Idea Lab";
  $("name").textContent = meta.title;
  document.body.insertAdjacentHTML(
    "beforeend",
    `
    <main>
      <div id="stats">
        <div id="vital"><span>✚</span><b id="hp"></b><div><i></i></div></div>
        <b id="progress"></b><b id="meter"></b><b id="score"></b>
      </div>
      <div class="stage">
        <canvas aria-label="${meta.title}战场"></canvas>
        <div id="stick" aria-label="移动摇杆"><i></i><span>${meta.move || "移动"}</span></div>
        <div id="overlay">
          <div id="intro">
            <div id="type"></div><h1></h1>
            <p id="objective"></p><p id="advice"></p>
            <div class="buttons"><button id="start" disabled>开始作战</button>
            <button id="restart" hidden>重开</button></div>
          </div>
        </div>
      </div>
      <div id="deck">
        <div id="orders">
          <strong id="goal"></strong>
          <span id="hint"></span>
        </div>
        <button id="fire">开火</button>
        <button id="skill">${meta.skill}<i></i></button>
      </div>
    </main>`,
  );
  const stage = document.querySelector(".stage"),
    canvas = document.querySelector("canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const touch = matchMedia("(pointer:coarse)");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const storageKey = "salvo-best-" + slug;
  const keys = new Set(),
    pointers = new Map();
  let s = create(),
    phase = "ready",
    best = 0;
  let width,
    height,
    last,
    pending = 0,
    soundAt = 0,
    hurt = 0;
  let jx = 0,
    jy = 0,
    tap = false,
    cast = false,
    turn = 0;
  const i = {
    x: 0,
    y: 0,
    ax: 0.5,
    ay: 0.46,
    turn: 0,
    aiming: false,
    fire: false,
    skill: false,
    reduced: reduce.matches,
  };
  try {
    best = Number(localStorage.getItem(storageKey)) || 0;
  } catch {}
  const text = (id, str) => {
    str = String(str ?? "");
    if ($(id).textContent !== str) $(id).textContent = str;
  };
  const how = () =>
    touch.matches
      ? meta.aim === "turn"
        ? "左杆移动，滑动视野转身并开火"
        : meta.aim === "auto"
          ? "左杆移动，按住屏幕开火"
          : "左杆移动，按住目标拖动射击"
      : "WASD 移动　" +
        (meta.aim === "turn" ? "拖动转向" : meta.aim === "auto" ? "按住开火" : "鼠标瞄准") +
        "　空格开火　E 技能　P 暂停";
  text("goal", meta.objective);

  function paint() {
    if (!width || !height) return;
    ctx.save();
    draw(ctx, s, width, height, i);
    ctx.restore();
    if (hurt > 0 && !i.reduced) {
      ctx.strokeStyle = "rgba(255,70,70," + Math.min(0.75, hurt * 4) + ")";
      ctx.lineWidth = 12;
      ctx.strokeRect(0, 0, width, height);
    }
    text("hp", Math.ceil(Math.max(0, s.hp)));
    $("vital").classList.toggle("danger", s.hp <= s.maxHp * 0.28);
    $("vital").querySelector("i").style.transform = "scaleX(" + clamp(s.hp / s.maxHp) + ")";
    text("progress", s.progress || meta.mode);
    text("meter", s.meter);
    text("score", String(Math.floor(s.score)).padStart(5, "0"));
    text("hint", phase === "play" && s.hint ? s.hint : how());
    const ready = clamp(s.ready ?? 1);
    $("skill").classList.toggle("cool", ready < 0.999);
    $("skill").querySelector("i").style.transform = "scaleX(" + ready + ")";
  }
  function size() {
    const rect = canvas.getBoundingClientRect();
    // The offline player hides the iframe before replacing its document.
    // A collapsed playfield has no usable camera or radar projection.
    if (rect.width < 12 || rect.height < 12) {
      width = height = 0;
      return;
    }
    width = Math.round(rect.width);
    height = Math.round(rect.height);
    const ratio = Math.min(devicePixelRatio, 2, 1800 / Math.max(width, height));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    Object.assign(i, { width, height, aspect: width / height, reduced: reduce.matches });
    paint();
  }
  function stick(x, y) {
    jx = x;
    jy = y;
    $("stick").firstElementChild.style.transform = `translate(${x * 28}px,${y * 28}px)`;
  }
  function clear() {
    keys.clear();
    pointers.clear();
    turn = 0;
    tap = cast = false;
    stick(0, 0);
    Object.assign(i, { x: 0, y: 0, fire: false, skill: false, turn: 0 });
    $("fire").classList.remove("held");
    $("skill").classList.remove("held");
  }
  function show(next) {
    phase = next;
    clear();
    last = undefined;
    pending = 0;
    stage.dataset.state = next;
    const playing = next === "play",
      paused = next === "paused",
      won = next === "won",
      ready = next === "ready";
    $("overlay").hidden = playing;
    $("restart").hidden = !paused;
    $("pause").disabled = !playing && !paused;
    $("pause").setAttribute("aria-label", paused ? "继续" : "暂停");
    $("pause").setAttribute("aria-pressed", String(paused));
    $("fire").disabled = $("skill").disabled = !playing;
    if (!playing) {
      text("type", view + "　/　" + meta.mode + (best ? "　最高 " + best : ""));
      document.querySelector("h1").textContent = ready
        ? meta.title
        : paused
          ? "已暂停"
          : won
            ? "作战成功"
            : "作战失败";
      text(
        "objective",
        ready ? meta.pitch : paused ? meta.controls : (s.reason || meta.objective) + "　得分 " + s.score,
      );
      text("advice", ready ? meta.controls : meta.tip);
      text("start", ready ? "开始作战" : paused ? "继续战斗" : "再战一局");
    }
    paint();
  }
  function begin(fresh) {
    if (fresh) {
      s = create();
      hurt = 0;
      Object.assign(i, { ax: 0.5, ay: 0.46, aiming: false });
    }
    show("play");
    sound("select");
  }
  const pause = () => {
    if (phase === "play") show("paused");
    else if (phase === "paused") begin(false);
  };
  $("start").onclick = () => begin(phase !== "paused");
  $("restart").onclick = () => begin(true);
  $("pause").onclick = pause;
  const suspend = () => {
    if (phase === "play") pause();
    else clear();
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) suspend();
  });
  window.addEventListener("blur", suspend);
  window.addEventListener("pagehide", suspend);
  window.addEventListener("keydown", (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.code === "KeyP" || e.code === "Escape") {
      if (!e.repeat) pause();
      return;
    }
    if (e.code === "KeyR" && phase !== "ready") {
      if (!e.repeat) begin(true);
      return;
    }
    if (phase !== "play") return;
    if (!/^(Key[WASDE]|Arrow(Left|Right|Up|Down)|Space|Shift(Left|Right))$/.test(e.code)) return;
    e.preventDefault();
    keys.add(e.code);
    if (!e.repeat && e.code === "Space") tap = true;
    if (!e.repeat && ["KeyE", "ShiftLeft", "ShiftRight"].includes(e.code)) cast = true;
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  const held = (kind) => [...pointers.values()].some((p) => p.kind === kind);
  function point(e, p) {
    const rect = canvas.getBoundingClientRect();
    if (p?.kind === "stick") {
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y,
        dist = Math.max(30, Math.hypot(dx, dy));
      stick(dx / dist, dy / dist);
    } else if (!p || p.kind === "aim") {
      if (meta.aim === "turn" && p) turn += (e.clientX - p.x) / rect.width;
      if (p) p.x = e.clientX;
      i.ax = clamp((e.clientX - rect.left) / rect.width);
      i.ay = clamp((e.clientY - rect.top) / rect.height);
      i.aiming = true;
    }
  }
  function bind(el, action) {
    el.oncontextmenu = (e) => e.preventDefault();
    el.onpointerdown = (e) => {
      if (phase !== "play") return;
      e.preventDefault();
      const kind = e.button === 2 ? "skill" : action;
      if (kind === "stick" && held(kind)) return;
      el.setPointerCapture(e.pointerId);
      const p = { kind, x: e.clientX, y: e.clientY };
      pointers.set(e.pointerId, p);
      point(e, p);
      if (kind === "aim" || kind === "fire") tap = true;
      if (kind === "skill") cast = true;
    };
    el.onpointermove = (e) => {
      const p = pointers.get(e.pointerId);
      if (phase === "play" && (p || (el === canvas && e.pointerType === "mouse" && meta.aim === "direct")))
        point(e, p);
    };
    el.onpointerup =
      el.onpointercancel =
      el.onlostpointercapture =
        (e) => {
          if (pointers.get(e.pointerId)?.kind === "stick") stick(0, 0);
          pointers.delete(e.pointerId);
        };
  }
  bind($("stick"), "stick");
  bind(canvas, "aim");
  bind($("fire"), "fire");
  bind($("skill"), "skill");
  $("skill").onclick = (e) => {
    if (!e.detail) cast = true;
  };
  $("fire").onclick = (e) => {
    if (!e.detail) tap = true;
  };
  const key = (code) => Number(keys.has(code));
  const dt = 1 / 60;
  function tick() {
    i.x = jx || key("KeyD") - key("KeyA");
    i.y = jy || key("KeyS") - key("KeyW");
    const dx = key("ArrowRight") - key("ArrowLeft"),
      dy = key("ArrowDown") - key("ArrowUp");
    if (dx || dy) {
      i.aiming = true;
      i.ax = clamp(i.ax + dx * dt * 0.68);
      i.ay = clamp(i.ay + dy * dt * 0.82);
    }
    i.turn = turn + dx * dt * 0.45;
    i.fire = !!(tap || held("aim") || held("fire") || key("Space"));
    i.skill = !!(cast || held("skill") || key("KeyE") || key("ShiftLeft") || key("ShiftRight"));
    turn = 0;
    tap = cast = false;
    const hp = s.hp;
    step(s, i, dt);
    hurt = hp > s.hp ? 0.18 : hurt - dt;
    if (s.fx && (s.fx !== "shot" || performance.now() >= soundAt)) {
      if (s.fx === "shot") soundAt = performance.now() + 95;
      sound(s.fx === "skill" ? "cast" : s.fx);
    }
    s.fx = "";
    if (s.state !== "play") {
      best = Math.max(best, s.score);
      try {
        localStorage.setItem(storageKey, String(best));
      } catch {}
      sound(s.state === "won" ? "win" : "loss");
      show(s.state);
    }
  }
  function frame(t) {
    if (phase === "play") {
      pending += last === undefined ? 0 : Math.max(0, Math.min(0.2, (t - last) / 1000));
      last = t;
      while (pending + 1e-9 >= dt && phase === "play") {
        pending -= dt;
        tick();
      }
      if (phase === "play") {
        $("fire").classList.toggle("held", i.fire);
        $("skill").classList.toggle("held", i.skill);
        paint();
      }
    }
    requestAnimationFrame(frame);
  }
  size();
  show("ready");
  $("start").disabled = false;
  new ResizeObserver(size).observe(stage);
  requestAnimationFrame(frame);
}
