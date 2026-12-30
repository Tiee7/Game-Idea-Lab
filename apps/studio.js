import { spin, pitch, select, options } from "./reel-engine.js";
import { nightSky } from "./night.js";
import { reelIcon } from "./reel-art.js";

const $ = (id) => document.getElementById(id);
const lockIcon = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <rect x="4" y="10" width="16" height="11" rx="2"/>
  <path d="M8 10V6a4 4 0 0 1 8 0M12 14v3"/><path class="latch" d="M16 6v4"/>
</svg>`;

function promptFor(idea, labels) {
  return [
    `请制作一款可玩的《${idea.title}》原型，类型为${labels.genre}，采用${labels.feel}风格。`,
    idea.summary,
    `主要操作是${labels.action}，目标是${labels.goal}。加入“${labels.twist}”规则。`,
    idea.choice, idea.recovery,
    `${idea.growth}。${idea.loss}。`,
    `场景为${idea.scenery}。${idea.mood}。`,
    "先做一局完整的玩法，提供即时操作反馈、清晰的目标进度和重试入口，支持手机竖屏触控。",
    "验证至少一条成功路线，再验证玩家失误后如何利用反馈改变策略。"
  ].join("\n");
}

export function createStudio(reels, { save, saved, edit, say }) {
  const studio = $("studio"), picker = $("reelPicker");
  nightSky(studio.querySelector(".sky canvas"));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const keys = reels.map(r => r.id);
  let state = Object.fromEntries(reels.map(r => [r.id, r.items[0].id]));
  let locks = [], parent = null, busy = false;
  const history = [];
  let animations = [];
  const cards = new Map();
  for (const reel of reels) {
    const card = document.createElement("div");
    card.dataset.reel = reel.id;
    card.className = "reel";
    card.innerHTML = `
      <button class="hold" data-lock="${reel.id}" aria-pressed="false">
        <span class="reelLabel"><span>${reel.title}</span>${lockIcon}</span>
        <span class="window"><span class="symbol"></span></span>
      </button>
      <button class="choose" data-choose="${reel.id}" aria-haspopup="dialog">
        <span data-value></span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5"/></svg>
      </button>`;
    const hold = card.querySelector(".hold"), choose = card.querySelector(".choose");
    hold.onclick = () => {
      if (busy) return;
      const key = reel.id;
      locks = locks.includes(key) ? locks.filter(k => k !== key) : [...locks, key];
      render();
    };
    choose.onclick = () => { if (!busy) openPicker(reel); };
    cards.set(reel.id, { card, hold, choose, symbol: card.querySelector(".symbol") });
    $("reels").append(card);
  }

  const labels = () => Object.fromEntries(reels.map(({id, items}) =>
    [id, items.find(x => x.id === state[id]).title]));
  function render() {
    if (busy) return;
    const names = labels();
    for (const {id, title} of reels) {
      const {card, hold, choose, symbol} = cards.get(id);
      const locked = locks.includes(id);
      card.classList.toggle("locked", locked);
      hold.setAttribute("aria-pressed", String(locked));
      hold.setAttribute("aria-label", `锁定${title}，${names[id]}`);
      hold.title = locked ? "点按解锁" : "点按锁定";
      choose.setAttribute("aria-label", `选择${title}，当前为${names[id]}`);
      choose.classList.toggle("long", names[id].length > 4);
      choose.querySelector("[data-value]").textContent = names[id];
      symbol.innerHTML = reelIcon(id, names[id]);
    }
    const idea = pitch(reels, state);
    $("reelTitle").textContent = idea.title;
    $("reelPitch").textContent = idea.summary;
    $("reelChoice").textContent = idea.choice;
    $("reelRecovery").textContent = idea.recovery;
    $("reelNumber").textContent = names.genre + " / " + names.feel;
    const collected = saved(idea.values);
    $("reelSave").disabled = collected;
    $("reelSave").querySelector("span").textContent = collected ? "已收藏" : "收藏";
    $("reelUndo").disabled = !history.length;
    $("reelUnlock").disabled = !locks.length;
    const full = locks.length === keys.length;
    $("spin").disabled = $("lever").disabled = full;
    $("spin").title = full ? "请先解锁一格" : "重摇未锁定的格子";
  }

  function openPicker(reel) {
    const key = reel.id;
    const choices = options(reels, state, locks, key);
    $("reelPickName").textContent = reel.layer + " · " + reel.title;
    $("reelHelp").textContent = choices.length < reel.items.length
      ? "已按锁定项筛选。想要更多选项，可先解锁其他格。"
      : "选中后自动锁定，只调整与它不兼容的格子。";
    const list = $("reelItems");
    list.replaceChildren();
    for (const item of choices) {
      const button = document.createElement("button");
      button.dataset.item = item.id;
      button.setAttribute("aria-pressed", String(state[key] === item.id));
      const next = select(reels, state, locks, key, item.id);
      const adjusted = reels.filter(r => r.id !== key && next[r.id] !== state[r.id]);
      const name = document.createElement("strong");
      name.textContent = item.title;
      const caption = document.createElement("span");
      caption.textContent = item.description;
      button.append(name, caption);
      if (adjusted.length) {
        const note = document.createElement("em");
        note.textContent = "同时调整" + adjusted.map(r => r.title).join("、");
        button.append(note);
      }
      button.onclick = () => {
        picker.close();
        remember();
        state = next;
        if (!locks.includes(key)) locks = [...locks, key];
        render();
      };
      list.append(button);
    }
    picker.showModal();
    list.scrollTop = 0;
    list.querySelector('[aria-pressed="true"]')?.focus();
  }
  picker.querySelector(".pickTop button").onclick = () => picker.close();
  picker.onclick = e => {
    if (e.target !== picker) return;
    const { left, right, top, bottom } = picker.getBoundingClientRect();
    if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom)
      picker.close();
  };

  function remember() {
    history.push({ state, locks, parent });
    if (history.length > 50) history.shift();
  }
  function leave() {
    picker.close();
    for (const animation of animations) animation.cancel();
    animations = [];
    busy = false;
    studio.setAttribute("aria-busy", "false");
  }
  function restore(next, source) {
    remember();
    state = next;
    locks = [];
    parent = source;
    render();
  }
  $("reelUndo").onclick = () => {
    if (busy || !history.length) return;
    ({state, locks, parent} = history.pop());
    render();
  };
  $("reelUnlock").onclick = () => { if (!busy) { locks = []; render(); } };

  // Animate a real strip of symbols inside each window. Commit the new idea
  // in one step so copying, editing and saving never see a half-spun ticket.
  async function roll() {
    if (busy || locks.length === keys.length) return;
    const next = spin(reels, state, locks, Math.random().toString());
    if (keys.every(k => next[k] === state[k])) {
      say("符合锁定条件的组合只有这一种，请解锁一格");
      return;
    }
    busy = true;
    studio.setAttribute("aria-busy", "true");
    if (!reduced.matches && Element.prototype.animate) {
      const free = reels.filter(r => !locks.includes(r.id));
      const rolls = free.map(({id, items}, i) => {
        const {symbol} = cards.get(id);
        const strip = document.createElement("span");
        strip.className = "strip";
        const last = items.find(x => x.id === next[id]);
        strip.innerHTML = [reelIcon(id, last.title),
          ...Array.from({length: 5}, (_, n) => {
            const r = reels[(i + n + 1) % reels.length];
            return reelIcon(r.id, r.items[0].title);
          }), symbol.innerHTML].join("");
        symbol.replaceChildren(strip);
        return strip.animate(
          [{transform:"translateY(-600%)"}, {transform:"translateY(6%)",offset:.9},
           {transform:"translateY(0)"}],
          {duration:460 + i*90, easing:"cubic-bezier(.22,.46,.32,1)",fill:"forwards"}
        );
      });
      animations = rolls;
      await Promise.allSettled(rolls.map(a => a.finished));
      if (rolls !== animations) return;
      animations = [];
    }
    remember();
    state = next;
    busy = false;
    render();
    studio.setAttribute("aria-busy", "false");
    const pitchBottom = $("reelPitch").getBoundingClientRect().bottom;
    const room = $("spin").getBoundingClientRect().top - 80;
    if (pitchBottom > innerHeight && room > 0) {
      scrollBy({ top: Math.min(pitchBottom - innerHeight + 18, room),
        behavior: reduced.matches ? "instant" : "smooth" });
    }
    if (!reduced.matches) studio.querySelector(".paper").animate?.(
      [{transform:"translateY(-12px)", opacity:.65}, {transform:"translateY(0)", opacity:1}],
      {duration:240, easing:"ease-out"});
  }

  $("spin").onclick = roll;
  const lever = $("lever");
  lever.onclick = roll;
  lever.onpointerdown = e => {
    if (busy || !e.isPrimary) return;
    lever.setPointerCapture(e.pointerId);
    lever.classList.add("pull");
  };
  lever.onlostpointercapture = () => lever.classList.remove("pull");
  $("reelEdit").onclick = () => { if (!busy) edit(pitch(reels, state), locks, parent); };
  $("reelSave").onclick = () => {
    if (busy) return;
    const id = save(pitch(reels, state), parent);
    if (id) { parent = id; render(); }
  };
  async function copy(text, what) {
    try {
      await navigator.clipboard.writeText(text);
      say(what + "已复制");
    } catch { window.prompt("复制" + what, text); }
  }
  $("reelCopy").onclick = () => {
    if (!busy) copy(promptFor(pitch(reels, state), labels()), "开发提示词");
  };

  // Only public option IDs travel with a link, never notes or local archive IDs.
  if (["http:", "https:"].includes(location.protocol)) {
    $("reelLink").hidden = false;
    $("reelLink").onclick = () => {
      if (busy) return;
      const url = new URL("#studio", location.href);
      url.search = "";
      url.searchParams.set("roll", keys.map(k => state[k]).join("."));
      if (locks.length) url.searchParams.set("hold", locks.join("."));
      copy(url.href, "灵感链接");
    };
    const params = new URLSearchParams(location.search);
    if (params.has("roll")) {
      const ids = params.get("roll").split(".");
      const candidate = Object.fromEntries(keys.map((key, i) => [key, ids[i]]));
      try {
        if (ids.length !== keys.length) throw Error();
        pitch(reels, candidate);
        state = candidate;
        const held = params.get("hold")?.split(".") || [];
        locks = keys.filter(key => held.includes(key));
      } catch {
        say("链接中的组合已不可用，已显示初始示例");
      }
    }
  }
  render();
  return { restore, render, leave };
}
