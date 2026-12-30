import { sound } from "./sound.js";
export const $ = (q) => document.querySelector(q);
export const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
// Common controls for multi-stage games. Rules and artwork live in the game.
export function campaign({ id, names, start, report, render, keydown, tick, canPause }) {
  let records = {},
    s,
    paused = false,
    last = performance.now(),
    saved = false;
  try {
    Object.assign(records, JSON.parse(localStorage.getItem(id + ".v1")));
  } catch {}
  // On phones the current area doubles as a native level picker.
  const area = $("#area");
  const selector = document.createElement("label");
  selector.className = "area-picker";
  const levels = document.createElement("select");
  levels.setAttribute("aria-label", "选择关卡");
  area.before(selector);
  selector.append(area, levels);
  levels.onchange = () => reset(levels.selectedIndex);
  const maps = names.map((name, i) => {
    const b = document.createElement("button");
    b.textContent = String(i + 1).padStart(2, "0");
    b.title = name;
    b.setAttribute("aria-label", name);
    b.onclick = () => reset(i);
    $("#maps").append(b);
    levels.add(new Option(b.textContent + "　" + name + (records[i] === undefined ? "" : " ✓"), i));
    return b;
  });
  const kit = {
    get s() {
      return s;
    },
    get paused() {
      return paused;
    },
    draw,
    reset,
    pause,
  };
  function reset(i) {
    s = start(i);
    paused = false;
    saved = false;
    last = performance.now();
    area.textContent = names[i];
    levels.selectedIndex = i;
    draw();
  }
  function pause() {
    if (!canPause?.(s) && !paused) return;
    paused = !paused;
    last = performance.now();
    draw();
  }
  function draw() {
    const win = s.state === "won",
      over = win || s.state === "lost",
      result = report(s);
    if (over && !saved) {
      saved = true;
      sound(win ? "win" : "loss");
      if (win) {
        if (records[s.i] === undefined) levels.options[s.i].text += " ✓";
        if (records[s.i] === undefined || result.score > records[s.i]) records[s.i] = result.score;
        try {
          localStorage.setItem(id + ".v1", JSON.stringify(records));
        } catch {}
      }
    }
    $(".stage").dataset.state = paused ? "pause" : s.state;
    $(".stage").dataset.level = s.i;
    $("#result").hidden = !paused && !over;
    $("#next").textContent = paused
      ? "继续"
      : win
        ? s.i === names.length - 1
          ? "返回起点"
          : "进入下一关"
        : "重试";
    $("#result strong").textContent = paused ? "已暂停" : win ? result.win : result.loss;
    $("#result p").textContent = result.summary;
    $("#left").textContent = result.left;
    $("#right").textContent = result.right;
    $("#reset").disabled = false;
    $("#pause").hidden = !canPause;
    $("#pause").disabled = !(paused || canPause?.(s));
    $("#pause").textContent = paused ? "继续" : "暂停";
    $("#best").textContent =
      records[s.i] === undefined
        ? "已完成 " + Object.keys(records).length + " / " + names.length
        : "最佳成绩　" + records[s.i] + " 分";
    maps.forEach((b, i) => {
      b.setAttribute("aria-pressed", i === s.i);
      b.classList.toggle("done", records[i] !== undefined);
    });
    render(s, kit);
    for (const button of document.querySelectorAll(".controls button:not(#pause, #reset)"))
      button.inert = paused;
  }
  $("#reset").onclick = () => reset(s.i);
  $("#next").onclick = () => (paused ? pause() : reset(s.state === "won" ? (s.i + 1) % names.length : s.i));
  $("#pause").onclick = pause;
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest("textarea,input,select")) return;
    if (e.code === "KeyR") reset(s.i);
    else if (e.code === "KeyP") pause();
    else if (!$("#result").hidden) {
      if (e.code === "Space") {
        e.preventDefault();
        $("#next").click();
      }
    } else keydown?.(e, s, kit);
  });
  function stop() {
    if (!paused) pause();
  }
  addEventListener("blur", stop);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  function loop(now) {
    const dt = Math.min(0.09, Math.max(0, (now - last) / 1000));
    last = now;
    if (!paused && !saved) tick(s, dt, kit);
    requestAnimationFrame(loop);
  }
  reset(0);
  if (tick) requestAnimationFrame(loop);
  return kit;
}
