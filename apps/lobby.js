import { salvo } from "./salvo/collection.js";
import { arcadeOrder } from "./arcade-order.js";

const $ = (s) => document.querySelector(s);
const icon = (id) => `<svg aria-hidden="true" class="icon"><use href="#${id}"/></svg>`;
const esc = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const key = "gil-favorites-v1";
let favorites = new Set(),
  onlySaved = false,
  category = "全部",
  gallery,
  position;
try {
  favorites = new Set(JSON.parse(localStorage.getItem(key)));
} catch {}
const url = (g) => "apps/" + g.prototype.replace(/index\.html$/, "");
const favorite = (g, hero = false) =>
  `<button data-keep="${g.id}" class="keep ${hero ? "chip" : ""}" aria-label="收藏${esc(g.title)}" aria-pressed="${favorites.has(g.id)}">${icon(favorites.has(g.id) ? "loved" : "heart")}${hero ? (favorites.has(g.id) ? "已收藏" : "收藏") : ""}</button>`;
const mobile = matchMedia("(max-width: 700px)");
const kinds = $("#kind-picker");
const viewer = $("#viewer");
let games = [];
const sets = ["salvo", "fps", "tps"];
const initialSet = new URLSearchParams(location.search).get("set");
let collection = sets.includes(initialSet) ? initialSet : "";
function selectSet(value) {
  collection = value;
  const address = new URL(location.href);
  if (value) address.searchParams.set("set", value);
  else address.searchParams.delete("set");
  history.replaceState(null, "", address);
}
$("#salvo-tabs").onclick = e => {
  if (e.target.dataset.set === undefined) return;
  selectSet(e.target.dataset.set);
  search.value = "";
  render();
  browse();
};

// Restore a visit only on the way back to this tab's catalog, never on a fresh homepage.
const returnKey = "gil-catalog-return";
function remember(g) {
  const card = $(`#cards [data-view="${g.id}"]`)?.closest("article");
  if (!card) return;
  const state = { id: g.id, saved: onlySaved, category, collection, query: $("#search").value, top: card.getBoundingClientRect().top };
  try {
    sessionStorage.setItem(returnKey, JSON.stringify(state));
  } catch {}
}
function takeVisit() {
  try {
    const raw = sessionStorage.getItem(returnKey);
    sessionStorage.removeItem(returnKey);
    if (location.hash === "#games" || performance.getEntriesByType("navigation")[0]?.type === "back_forward") {
      const visit = JSON.parse(raw);
      if (visit && games.some(g => g.id === visit.id)) return visit;
    }
  } catch {}
}
function updateTab() {
  const catalog = !mobile.matches || $("#games").getBoundingClientRect().top < 90;
  $("#home").classList.toggle("active", !catalog);
  $("#all").classList.toggle("active", catalog && !onlySaved);
  $("#favs").classList.toggle("active", catalog && onlySaved);
}
function browse() {
  $("#games").scrollIntoView({ block: "start" });
  updateTab();
}
window.addEventListener("scroll", updateTab, { passive: true });
mobile.addEventListener("change", updateTab);
window.addEventListener("pageshow", (e) => {
  if (e.persisted) {
    takeVisit();
    viewer.close();
    updateTab();
  }
});

function render() {
  const q = $("#search").value.trim().toLowerCase();
  const term = q.replace("第三人人称", "第三人称").replace("动作肉鸽", "肉鸽动作").replace(/游戏$/, "") || q;
  const found = games.filter(
    (g) =>
      (!collection || (collection === "salvo" ? salvo.has(g.id) : salvo.get(g.id) === collection)) &&
      (!onlySaved || favorites.has(g.id)) &&
      (category === "全部" || g.arcade.categories.includes(category)) &&
      [g.title, ...g.arcade.categories, g.arcade.pitch, g.arcade.mode].join(" ").toLowerCase().includes(term),
  );
  $("#favs").setAttribute("aria-pressed", onlySaved);
  $("#filters").hidden = !!collection;
  $("#salvo-tabs").hidden = !collection;
  for (const tab of document.querySelectorAll("#salvo-tabs button"))
    tab.setAttribute("aria-pressed", String(tab.dataset.set === collection));
  $("#list-title").textContent = collection ? "射击专场" : onlySaved ? "我的收藏" : "可玩 DEMO";
  $("#count").textContent = found.length + " 款";
  for (const btn of document.querySelectorAll("[data-kind]"))
    btn.setAttribute("aria-pressed", btn.dataset.kind === category);
  const activeExtra = ![...$("#filters").children].some((btn) => btn.dataset.kind === category);
  $("#more").textContent = activeExtra ? category : "更多";
  $("#more").setAttribute("aria-label", activeExtra ? "更改分类，当前" + category : "更多类型");
  $("#more").classList.toggle("selected", activeExtra);
  $("#cards").innerHTML =
    found
      .map(
        (g) => `<article>
 <a class="game" href="${url(g)}" aria-label="试玩${esc(g.title)}"><img loading="lazy" decoding="async" src="apps/covers/${g.prototype.split("/")[0]}.webp" alt="${esc(g.arcade.screens[0].caption)}"></a>
 ${favorite(g)}
 <div class="meta"><h3><a href="${url(g)}">${esc(g.title)}</a></h3>
 <button data-view="${g.id}" aria-label="查看${esc(g.title)}截图">${icon("camera")}截图</button>
 <a class="mobile try" href="${url(g)}" aria-label="试玩${esc(g.title)}">${icon("play")}试玩</a></div>
 <div class="tags">${[...g.arcade.categories, g.arcade.mode].map((t) => `<span>${esc(t)}</span>`).join("")}</div></article>`,
      )
      .join("") ||
    `<p id="empty">${onlySaved && !favorites.size ? "还没有收藏，点 DEMO 旁的爱心即可收藏。" : "没有符合条件的 DEMO。"}<button id="reset">显示全部</button></p>`;
  if (q)
    $("#cards").insertAdjacentHTML(
      "beforeend",
      `<a class="explore" href="apps/?genre=${encodeURIComponent(term)}#mix">在组合台查找「${esc(q)}」类型 ↗</a>`,
    );
  const featured = games.find((g) => g.arcade.banner);
  if (featured) {
    $("#feature").hidden = false;
    $("#feature").style.backgroundImage = 'url("apps/' + featured.arcade.banner + '")';
    $("#feature").innerHTML =
      `<div><small>${icon("star")}本期精选</small><h2>${esc(featured.title)}</h2><p>${esc(featured.arcade.pitch)}</p><div class="actions">
  <a href="${url(featured)}" class="chip hot">${icon("play")}试玩 DEMO</a>${favorite(featured, true)}</div></div>`;
  }
  updateTab();
}
function show(index) {
  const shots = gallery.arcade.screens;
  position = (index + shots.length) % shots.length;
  const shot = shots[position];
  $("#shot-title").textContent = gallery.title;
  $("#shot").src = "apps/" + shot.file;
  $("#shot").alt = shot.caption;
  $("#caption").textContent = position + 1 + " / " + shots.length + "　" + shot.caption;
  $("#start").href = url(gallery);
  $(".prev").disabled = $(".next").disabled = shots.length < 2;
  if (!$("#viewer").open) $("#viewer").showModal();
}
function filter(saved) {
  if (collection) selectSet("");
  onlySaved = saved;
  category = "全部";
  $("#search").value = "";
  kinds.close();
  render();
}
const search = $("#search");
search.oninput = () => {
  render();
  if (mobile.matches) browse();
};
search.onfocus = () => { if (mobile.matches) browse(); };
search.onkeydown = (e) => {
  if (e.key === "Enter" && !e.isComposing) search.blur();
};
$("#find").onclick = () => {
  if (onlySaved || category !== "全部") filter(false);
  browse();
  search.focus({ preventScroll: true });
};
$("#home").onclick = (e) => {
  e.preventDefault();
  window.scrollTo(0, 0);
};
$("#all").onclick = (e) => {
  e.preventDefault();
  filter(false);
  browse();
};
$("#favs").onclick = () => {
  filter(mobile.matches || !onlySaved);
  browse();
};
function choose(e) {
  const btn = e.target.closest("button");
  if (btn?.id === "more") {
    kinds.showModal();
    btn.setAttribute("aria-expanded", true);
  } else if (btn?.dataset.kind) {
    category = btn.dataset.kind;
    kinds.close();
    render();
    if (mobile.matches) browse();
  }
}
$("#filters").onclick = $("#kinds").onclick = choose;
kinds.onclose = () => $("#more").setAttribute("aria-expanded", false);
for (const dialog of [kinds, viewer]) {
  dialog.querySelector(".close").onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) dialog.close();
  };
}
document.onclick = (e) => {
  const gameLink = e.target.closest('#cards a[href], #start');
  if (gameLink && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
    const game = games.find(g => url(g) === gameLink.getAttribute("href"));
    if (game) remember(game);
  }
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id === "reset") filter(false);
  if (b.dataset.view) showGame(b.dataset.view);
  if (b.dataset.keep) {
    const id = b.dataset.keep;
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    try {
      localStorage.setItem(key, JSON.stringify([...favorites]));
    } catch {
      $("#message").textContent = "浏览器不允许保存，收藏只在本页保留";
    }
    const parent = b.closest("#feature") ? "#feature" : "#cards";
    render();
    $(parent + ' [data-keep="' + id + '"]')?.focus({ preventScroll: true });
  }
};
function showGame(id) {
  gallery = games.find((g) => g.id === id);
  show(0);
}
// Horizontal drag changes the screenshot. Keep vertical scrolling and pinch zoom native.
let swipe;
const shot = $("#shot");
shot.onpointerdown = (e) => {
  if (e.pointerType === "mouse" || !e.isPrimary) {
    swipe = null;
    return;
  }
  shot.setPointerCapture(e.pointerId);
  swipe = { x: e.clientX, y: e.clientY };
};
// Claim only a one-finger horizontal swipe. Otherwise the browser may treat it
// as a fling and swallow the next tap on the launch button.
shot.addEventListener("touchmove", (e) => {
  if (!swipe || e.touches.length !== 1 || !e.cancelable) return;
  const { clientX, clientY } = e.touches[0];
  if (Math.abs(clientX - swipe.x) > Math.abs(clientY - swipe.y)) e.preventDefault();
}, { passive: false });
shot.onpointercancel = () => { swipe = null; };
shot.onpointerup = (e) => {
  if (!swipe) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) > Math.max(36, Math.abs(dy) * 1.4)) show(position - Math.sign(dx));
};
$(".prev").onclick = () => show(position - 1);
$(".next").onclick = () => show(position + 1);
$("#viewer").onkeydown = (e) => {
  if (e.key === "ArrowRight") show(position + 1);
  if (e.key === "ArrowLeft") show(position - 1);
};
try {
  const r = await fetch("ideas/designs.json");
  if (!r.ok) throw Error();
  games = (await r.json()).filter((g) => g.prototype && g.arcade);
  games.sort(arcadeOrder);
  const primary = ["全部", "解谜", "动作", "策略", "射击"];
  const other = [...new Set(games.flatMap((g) => g.arcade.categories))]
    .filter((n) => !primary.includes(n))
    .sort((a, b) => a.localeCompare(b, "zh"));
  for (const name of [...primary, ...other]) {
    const b = document.createElement("button");
    b.textContent = b.dataset.kind = name;
    if (primary.includes(name)) $("#filters").append(b.cloneNode(true));
    $("#kinds").append(b);
  }
  const more = document.createElement("button");
  more.id = "more";
  more.setAttribute("aria-controls", "kind-picker");
  more.setAttribute("aria-haspopup", "dialog");
  more.setAttribute("aria-expanded", "false");
  $("#filters").append(more);
  const visit = initialSet && performance.getEntriesByType("navigation")[0]?.type !== "back_forward" ? null : takeVisit();
  if (visit) {
    if (sets.includes(visit.collection)) selectSet(visit.collection);
    onlySaved = visit.saved;
    category = visit.category;
    search.value = visit.query;
  }
  render();
  if (visit || location.hash === "#games") {
    browse();
    if (visit) {
      const card = $(`#cards [data-view="${visit.id}"]`)?.closest("article");
      const head = $("#games .head").getBoundingClientRect();
      if (card) {
        const top = Math.max(head.bottom + 6, Math.min(visit.top, innerHeight - card.offsetHeight - 80));
        window.scrollBy(0, card.getBoundingClientRect().top - top);
      }
    }
  }
} catch {
  $("#cards").textContent = "DEMO 目录读取失败，请刷新重试。";
}
