// One transient picker for static controls and the re-rendered dimension grid.
const fold = (value) =>
  value
    .normalize("NFKC")
    .toLowerCase()
    .replace("第三人人称", "第三人称")
    .replace(/[\s.\-:’'™]/gu, "");
const node = (tag, content, style) => {
  const el = document.createElement(tag);
  el.textContent = content;
  if (style) el.className = style;
  return el;
};
export function picker(index, cases) {
  const box = document.createElement("dialog");
  box.id = "picker";
  box.setAttribute("aria-labelledby", "pickTitle");
  box.innerHTML = `<div class="pickHead"><strong id="pickTitle"></strong><span role="status" aria-atomic="true"></span><button aria-label="关闭选择器"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 5L19 19M19 5L5 19"/></svg></button></div>
  <label class="queryWrap"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input id="pickQuery" type="search" role="combobox" autocomplete="off" aria-autocomplete="list" aria-expanded="true" aria-controls="pickList" aria-label="搜索选项"></label>
  <div class="pickBody"><div id="families" role="group" aria-label="按分类筛选"></div>
  <div id="pickList" role="listbox" tabindex="-1" aria-labelledby="pickTitle"></div></div>
  <div class="pickFoot"><span>↑ ↓ 移动　Enter 选定　Esc 取消</span><button id="customPick">＋ 自定义</button></div>`;
  document.body.append(box);
  const query = box.querySelector("input"),
    list = box.querySelector("#pickList"),
    groups = box.querySelector("#families"),
    custom = box.querySelector("#customPick");
  let select, trigger, items, shown, active, genre, family;
  const examples = new Map();
  for (const c of cases)
    for (const id of c.gene_refs) {
      if (!examples.has(id)) examples.set(id, []);
      examples.get(id).push(c.title);
    }
  function highlight(i) {
    list.children[active]?.classList.remove("cursor");
    active = i;
    const row = list.children[i];
    if (!row) return query.removeAttribute("aria-activedescendant");
    row.classList.add("cursor");
    query.setAttribute("aria-activedescendant", row.id);
    row.scrollIntoView({ block: "nearest" });
  }
  function filter(initial = false) {
    const q = fold(query.value);
    const ranked = items
      .filter((x) => !family || x.family === family)
      .map((x) => ({
        x,
        rank: !q
          ? 0
          : x.keys.includes(q)
            ? 0
            : x.keys.some((k) => k.startsWith(q))
              ? 1
              : x.keys.some((k) => k.includes(q))
                ? 2
                : 3,
      }));
    shown = ranked
      .filter((x) => x.rank < 3)
      .sort((a, b) => a.rank - b.rank)
      .map((x) => x.x);
    for (const b of groups.children)
      b.setAttribute("aria-pressed", b.dataset.family === family);
    box.querySelector("[role=status]").textContent = `共 ${shown.length} 项`;
    const fragment = document.createDocumentFragment();
    for (const [i, x] of shown.entries()) {
      const selected = select.value === x.value;
      const row = node("div", "", "pickRow");
      row.id = "option-" + i;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", selected);
      row.dataset.value = x.value;
      const details = node("div", "");
      const title = node("strong", x.title);
      if (x.alias) title.append(node("span", x.alias));
      details.append(title);
      if (x.g) details.append(node("p", x.g.description));
      if (genre) {
        const names = examples.get(x.value) || [];
        const match = names.find((n) => fold(n).includes(q)) || names[0];
        details.append(
          node("em", [x.family, match].filter(Boolean).join("　/　")),
        );
      }
      row.append(details);
      if (selected) {
        const mark = node("span", "已选", "chosen");
        mark.setAttribute("aria-hidden", "true");
        row.append(mark);
      }
      fragment.append(row);
    }
    if (!shown.length) {
      const empty = node("div", "", "noMatch");
      const reset = node("button", "清除筛选");
      reset.onclick = () => {
        query.value = "";
        query.oninput();
        query.focus();
      };
      empty.append(
        node(
          "p",
          genre
            ? "未找到类型，试试 FPS、塔防或游戏名。"
            : "未找到选项，请换个关键词。",
        ),
        reset,
      );
      fragment.append(empty);
    }
    list.replaceChildren(fragment);
    list.scrollTop = 0;
    highlight(
      shown.length
        ? initial
          ? Math.max(
              0,
              shown.findIndex((x) => x.value === select.value),
            )
          : 0
        : -1,
    );
  }
  function choose(value) {
    box.close();
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    if (value !== "+")
      document.querySelector("#" + trigger.id)?.focus({ preventScroll: true });
  }
  list.onclick = (e) => {
    const row = e.target.closest("[role=option]");
    if (row) choose(row.dataset.value);
  };
  custom.onclick = () => choose("+");
  box.querySelector(".pickHead button").onclick = () => box.close();
  box.onclick = (e) => {
    const r = box.getBoundingClientRect();
    if (
      e.target === box &&
      (e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom)
    )
      box.close();
  };
  box.onclose = () => trigger.setAttribute("aria-expanded", "false");
  window.addEventListener("hashchange", () => box.close());
  const resize = () => {
    if (!box.open) return;
    box.style.maxHeight =
      Math.floor((window.visualViewport?.height || innerHeight) * 0.94) + "px";
    if (innerWidth <= 700) {
      box.style.top = "auto";
      box.style.left = "0";
      box.style.margin = "auto auto 0";
      box.style.bottom =
        Math.max(
          0,
          innerHeight -
            (window.visualViewport?.height || innerHeight) -
            (window.visualViewport?.offsetTop || 0),
        ) + "px";
    }
    highlight(active);
  };
  window.visualViewport?.addEventListener("resize", resize);
  query.oninput = () => {
    family = "";
    groups.scrollLeft = 0;
    filter();
  };
  groups.onclick = (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    family = btn.dataset.family;
    query.value = "";
    filter();
    if (innerWidth > 700) query.focus({ preventScroll: true });
  };
  box.onkeydown = (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === "Escape") {
      e.preventDefault();
      box.close();
      return;
    }
    if (!shown.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      query.focus({ preventScroll: true });
      highlight(
        (active + (e.key === "ArrowDown" ? 1 : -1) + shown.length) %
          shown.length,
      );
    } else if (e.key === "Enter" && (e.target === query || e.target === list)) {
      e.preventDefault();
      choose(shown[active].value);
    }
  };
  function open(button, term = "") {
    trigger = button;
    select = button.previousElementSibling;
    genre = button.id === "pick-genre";
    const label = select.getAttribute("aria-label");
    box.className = genre ? "large" : "compact";
    box.querySelector("strong").textContent = "选择" + label;
    query.placeholder = genre
      ? "搜索类型、缩写或游戏名，如 FPS"
      : "搜索" + label;
    family = "";
    query.value = term;
    items = Array.from(select.options)
      .filter((o) => !o.disabled && o.value !== "+")
      .map((o) => {
        const g = index[o.value],
          names = examples.get(o.value) || [];
        const alias = genre
          ? g?.tags.slice(2).find((t) => /^[a-z0-9-]+$/i.test(t))
          : "";
        return {
          title: o.text,
          value: o.value,
          g,
          alias,
          family: genre ? g.tags[1] : "",
          keys: [o.text, ...(g?.tags || []), ...names].map(fold),
        };
      });
    let families;
    if (genre) {
      // Keep the current value in view and group the remaining choices by family.
      families = [
        ...new Set(
          [
            items.find((x) => x.value === "gene.fps")?.family,
            ...items.map((x) => x.family),
          ].filter(Boolean),
        ),
      ];
      const order = (x) =>
        x.value === select.value ? -1 : families.indexOf(x.family);
      items.sort((a, b) => order(a) - order(b));
    }
    groups.replaceChildren();
    groups.hidden = !genre;
    if (genre)
      for (const name of ["", ...families]) {
        const btn = node("button", name || "全部类型");
        btn.dataset.family = name;
        groups.append(btn);
      }
    custom.hidden = !select.querySelector('[value="+"]');
    trigger.setAttribute("aria-expanded", "true");
    box.style.cssText = "";
    box.showModal();
    groups.scrollLeft = 0;
    groups.scrollTop = 0;
    if (!genre && innerWidth > 700) {
      const rect = trigger.getBoundingClientRect(),
        w = box.offsetWidth,
        h = box.offsetHeight;
      box.style.left =
        Math.max(12, Math.min(innerWidth - w - 12, rect.left)) + "px";
      box.style.top =
        Math.max(12, Math.min(innerHeight - h - 12, rect.bottom + 6)) + "px";
      box.style.margin = "0";
    }
    filter(!term);
    if (innerWidth > 700) query.focus({ preventScroll: true });
    else list.focus({ preventScroll: true });
  }
  function sync() {
    for (const s of document.querySelectorAll("#mix select")) {
      const key = s.id || s.closest("[data-id]").dataset.id;
      let btn = s.nextElementSibling;
      if (!btn?.classList.contains("pickerBtn")) {
        btn = node("button", "", "pickerBtn");
        btn.id = "pick-" + key;
        btn.setAttribute("aria-haspopup", "dialog");
        btn.setAttribute("aria-expanded", "false");
        btn.onclick = () => open(btn);
        btn.onkeydown = (e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            open(btn);
          }
        };
        s.hidden = true;
        s.after(btn);
      }
      btn.hidden =
        key === "partner" && document.querySelector("#mode").value !== "hybrid";
      btn.disabled = s.disabled;
      btn.textContent = s.selectedOptions[0]?.text || s.options[0].text;
      btn.setAttribute(
        "aria-label",
        s.getAttribute("aria-label") + " · " + btn.textContent,
      );
    }
  }
  return {
    sync,
    search: (q) => open(document.querySelector("#pick-genre"), q),
  };
}
