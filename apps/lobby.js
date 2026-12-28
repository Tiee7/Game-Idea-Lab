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
let games = [];
function render() {
  const q = $("#search").value.trim().toLowerCase();
  const term = q.replace("第三人人称", "第三人称").replace("动作肉鸽", "肉鸽动作").replace(/游戏$/, "") || q;
  const found = games.filter(
    (g) =>
      (!onlySaved || favorites.has(g.id)) &&
      (category === "全部" || g.arcade.categories.includes(category)) &&
      [g.title, ...g.arcade.categories, g.arcade.pitch, g.arcade.mode].join(" ").toLowerCase().includes(term),
  );
  $("#favs").setAttribute("aria-pressed", onlySaved);
  $("#all").classList.toggle("active", !onlySaved);
  $("#count").textContent = found.length + " 款";
  for (const btn of document.querySelectorAll("[data-kind]"))
    btn.setAttribute("aria-pressed", btn.dataset.kind === category);
  const activeExtra = [...$("#kinds").children].some((btn) => btn.dataset.kind === category);
  $("#more").textContent = activeExtra ? category : "更多类型";
  $("#more").classList.toggle("selected", activeExtra);
  $("#cards").innerHTML =
    found
      .map(
        (g) => `<article>
 <a class="game" href="${url(g)}" aria-label="开始${esc(g.title)}"><img loading="lazy" decoding="async" src="apps/covers/${g.prototype.split("/")[0]}.webp" alt="${esc(g.arcade.screens[0].caption)}"></a>
 ${favorite(g)}
 <div class="meta"><h3><a href="${url(g)}">${esc(g.title)}</a></h3>
 <button data-view="${g.id}" aria-label="查看${esc(g.title)}截图">${icon("camera")}截图</button></div>
 <div class="tags">${[...g.arcade.categories, g.arcade.mode].map((t) => `<span>${esc(t)}</span>`).join("")}</div></article>`,
      )
      .join("") ||
    `<p id="empty">${onlySaved && !favorites.size ? "还没有收藏，点击游戏右上角的爱心即可收藏。" : "没有符合条件的游戏。"}<button id="reset">显示全部</button></p>`;
  if (q)
    $("#cards").insertAdjacentHTML(
      "beforeend",
      `<a class="explore" href="apps/?genre=${encodeURIComponent(term)}#mix">在组合台查找「${esc(q)}」类型 ↗</a>`,
    );
  const featured = games.find((g) => g.id === "gdd.beacon") || games.find((g) => g.arcade.banner);
  if (featured) {
    $("#feature").hidden = false;
    $("#feature").style.backgroundImage =
      'url("apps/' + (featured.arcade.banner || featured.arcade.screens.at(-1).file) + '")';
    $("#feature").innerHTML =
      `<div><small>${icon("star")}本期精选</small><h1>${esc(featured.title)}</h1><p>${esc(featured.arcade.pitch)}</p><div class="actions">
  <a href="${url(featured)}" class="chip hot">${icon("play")}开始游戏</a>${favorite(featured, true)}</div></div>`;
  }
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
  onlySaved = saved;
  category = "全部";
  $("#search").value = "";
  expand(false);
  render();
}
$("#search").oninput = render;
$("#all").onclick = () => filter(false);
$("#favs").onclick = () => {
  filter(!onlySaved);
  $("#games").scrollIntoView();
};
function expand(open) {
  $("#kinds").hidden = !open;
  $("#more").setAttribute("aria-expanded", open);
}
function choose(e) {
  if (e.target.id === "more") {
    expand($("#kinds").hidden);
  } else if (e.target.dataset.kind) {
    category = e.target.dataset.kind;
    expand(false);
    if (e.currentTarget.id === "kinds") $("#more").focus({ preventScroll: true });
  } else return;
  render();
}
$("#filters").onclick = $("#kinds").onclick = choose;
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("#kinds").hidden) {
    expand(false);
    render();
    $("#more").focus();
  }
});
document.onclick = (e) => {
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
$(".close").onclick = () => $("#viewer").close();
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
  const picks = ["beacon", "blade", "ember", "relay", "eclipse", "helios", "archivist", "citadel", "zenith"];
  const priority = (g) => {
    const rank = picks.indexOf(g.prototype.split("/")[0]);
    return rank < 0 ? picks.length : rank;
  };
  games.sort((a, b) => priority(a) - priority(b));
  const primary = ["全部", "解谜", "动作", "策略", "射击"];
  const other = [...new Set(games.flatMap((g) => g.arcade.categories))]
    .filter((n) => !primary.includes(n))
    .sort((a, b) => a.localeCompare(b, "zh"));
  for (const name of [...primary, ...other]) {
    const b = document.createElement("button");
    b.textContent = b.dataset.kind = name;
    $(primary.includes(name) ? "#filters" : "#kinds").append(b);
  }
  const more = document.createElement("button");
  more.id = "more";
  more.setAttribute("aria-controls", "kinds");
  more.setAttribute("aria-expanded", "false");
  $("#filters").append(more);
  render();
  if (location.hash === "#games") $("#games").scrollIntoView();
} catch {
  $("#cards").textContent = "游戏目录读取失败，请刷新重试。";
}
