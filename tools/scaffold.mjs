// Scaffold a minimal, testable, mobile-safe Game Idea Lab prototype.
// Usage: node tools/scaffold.mjs <slug> --title "游戏名" [--parent idea.reef] [--category 消除] [--dry-run]
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

function parseArgs(argv) {
  const opts = { slug: "", title: "", parent: "", category: "动作", dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--title") opts.title = argv[++i] ?? "";
    else if (a === "--parent") opts.parent = argv[++i] ?? "";
    else if (a === "--category") opts.category = argv[++i] ?? "动作";
    else if (a === "--dry-run") opts.dryRun = true;
    else if (!a.startsWith("-") && !opts.slug) opts.slug = a;
    else throw new Error(`未知参数: ${a}`);
  }
  if (!/^[a-z][a-z0-9-]*$/.test(opts.slug)) {
    throw new Error("请提供合法 slug（小写字母开头，仅含小写字母、数字和连字符），例如 my-game");
  }
  if (!opts.title.trim()) {
    throw new Error('请通过 --title "游戏名" 指定标题');
  }
  if (opts.parent && !/^idea\.[a-z][a-z0-9-]*$/.test(opts.parent)) {
    throw new Error("parent 必须是合法 idea.<slug> ID，例如 idea.reef");
  }
  return opts;
}

function buildFiles({ slug, title, parent, category }) {
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#081426">
  <title>${title} · Game Idea Lab</title>
  <link rel="icon" href="../assets/mark.svg">
  <link rel="stylesheet" href="../game.css">
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header>
    <div class="top">
      <a class="brand" href="../../#games">← 游戏厅</a>
      <nav class="nav" aria-label="游戏导航">
        <a href="../?preset=${slug}#mix">组合方案</a>
      </nav>
    </div>
  </header>
  <main>
    <section class="cabinet">
      <aside>
        <p class="eyebrow">${category}</p>
        <h1>${title}</h1>
        <p class="how">先用 10 秒看懂风险与回报，每次行动都要权衡收益和代价。玩法说明正文允许选中复制。</p>
      </aside>
      <div class="deck">
        <div class="hud">
          <span>得分 <strong id="score">0</strong></span>
          <span>状态 <strong id="status">待开局</strong></span>
          <button id="pause" class="chip" type="button" aria-pressed="false">暂停</button>
          <button id="reset" class="chip" type="button">重开</button>
        </div>
        <div class="stage" aria-label="${title} 游戏区">
          <div class="playfield">
            <p id="prompt">准备就绪，点击开始。</p>
            <div class="actions">
              <button id="start" type="button" disabled>加载中…</button>
              <button id="safe" type="button" hidden>稳妥推进</button>
              <button id="risk" type="button" hidden>冒险搏分</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  </main>
  <script type="module" src="play.js"></script>
</body>
</html>
`;

  const style = `/* Mobile-safe touch defaults: prevent accidental text selection on controls while keeping rules selectable. */
.stage, .stage button, .hud button, header button, header a {
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
  touch-action: manipulation;
}
.how {
  -webkit-user-select: text;
  user-select: text;
}
.stage {
  display: grid;
  align-content: center;
  justify-items: center;
  padding: 20px;
  background: #0d1f3a;
  min-height: 240px;
}
.hud { flex-wrap: wrap; }
.hud button, .actions button {
  min-height: 44px;
  padding: 0 16px;
  border-radius: 8px;
  border: 1px solid #5da6d2;
  background: #14365e;
  color: #f4fbff;
  font: inherit;
  cursor: pointer;
}
.hud button:disabled, .actions button:disabled { opacity: .6; cursor: default; }
.playfield {
  display: grid;
  justify-items: center;
  gap: 16px;
  text-align: center;
}
.actions { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; }
@media (prefers-reduced-motion: reduce) {
  .stage * { animation: none !important; transition: none !important; }
}
`;

  const game = `// Pure deterministic rules module — no DOM, timers, or global randomness.
export const MAX_STEPS = 5;

export function create() {
  return { score: 0, energy: 2, steps: 0, over: false, won: false, message: "选择稳妥推进或冒险搏分。" };
}

export function step(state, action) {
  if (state.over || state.won) return state;
  if (action !== "safe" && action !== "risk") {
    throw new Error(\`Invalid action: \${action}\`);
  }
  const next = { ...state, steps: state.steps + 1 };
  if (action === "safe") {
    next.score += 10;
    next.energy = Math.min(3, next.energy + 1);
    next.message = "稳妥拿下 +10 分，恢复 1 点余量。";
  } else if (next.energy > 0) {
    next.score += 30;
    next.energy -= 1;
    next.message = "冒险成功 +30 分，消耗 1 点余量。";
  } else {
    next.over = true;
    next.message = "余量耗尽，冒险失败。可重开换一条策略。";
    return next;
  }
  if (next.steps >= MAX_STEPS) {
    next.won = true;
    next.message = \`完成 \${MAX_STEPS} 回合，最终得分 \${next.score}。\`;
  }
  return next;
}
`;

  const play = `import "../game-guide.js";
import { create, step } from "./game.js";

const $ = (id) => document.getElementById(id);
let state = create();
let mode = "ready";

function render() {
  $("score").textContent = String(state.score);
  $("status").textContent =
    mode === "paused" ? "已暂停" : state.won ? "完成" : state.over ? "失败" : mode === "running" ? "进行中" : "待开局";
  $("prompt").textContent = state.message;
  $("start").hidden = mode !== "ready";
  $("safe").hidden = $("risk").hidden = mode !== "running" || state.over || state.won;
  $("pause").disabled = mode === "ready" || state.over || state.won;
  $("pause").setAttribute("aria-pressed", String(mode === "paused"));
}

function act(action) {
  if (mode !== "running") return;
  state = step(state, action);
  render();
}

$("start").onclick = () => {
  mode = "running";
  render();
};
$("reset").onclick = () => {
  state = create();
  mode = "running";
  render();
};
$("pause").onclick = () => {
  if (mode === "running") mode = "paused";
  else if (mode === "paused") mode = "running";
  render();
};
$("safe").onclick = () => act("safe");
$("risk").onclick = () => act("risk");

render();
$("start").disabled = false;
$("start").textContent = "开始游戏";
`;

  const test = `import { test } from "node:test";
import assert from "node:assert/strict";
import { create, step, MAX_STEPS } from "./${slug}/game.js";

test("${slug}: starts clean and completes after MAX_STEPS safe actions", () => {
  let s = create();
  assert.equal(s.score, 0);
  for (let i = 0; i < MAX_STEPS; i++) s = step(s, "safe");
  assert.equal(s.won, true);
  assert.equal(s.over, false);
  assert.equal(s.score, 50);
});

test("${slug}: exhausting energy on risk ends the run and freezes input", () => {
  let s = create();
  s = step(s, "risk");
  s = step(s, "risk");
  s = step(s, "risk");
  assert.equal(s.over, true);
  assert.equal(step(s, "safe"), s);
});

test("${slug}: rejects unknown action", () => {
  assert.throws(() => step(create(), "invalid"));
});
`;

  const smoke = `"""Minimal Playwright smoke test for apps/${slug}/ (desktop + 375px touch)."""
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            ctx = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True)
            page = ctx.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
            page.goto(f"http://127.0.0.1:{port}/apps/${slug}/")
            page.wait_for_selector("#start:enabled")
            page.tap("#start")
            page.tap("#risk")
            assert int(page.inner_text("#score")) > 0
            page.tap("#reset")
            assert int(page.inner_text("#score")) == 0
            assert not errors, errors
            browser.close()
            print("PASS ${slug} smoke (375px touch)")
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
`;

  const spec = JSON.stringify(
    {
      title,
      parent_ids: parent ? [parent] : [],
      description: `待填写：说明核心权衡、策略变化点与为何值得重玩（参考 docs/LESSONS.md 开工门禁）。`,
      core: "待填写：一句话描述核心玩法。",
      loop: "待填写：观察 → 权衡 → 行动 → 反馈。",
      rules: "待填写：确定性规则说明。",
      resources: "待填写：资源与上限。",
      outcome: "待填写：胜负与重开条件。",
      input: "键盘/鼠标与 375px 触屏操作说明。",
      scope: "最小可玩垂直切片。",
      risks: "待填写：容易枯燥或失衡的边界。",
      acceptance: [
        "前 10 秒能看懂并完成首次有效操作",
        "存在至少一种值得改变策略的局面",
        "375px 手机触控无误选、无报错并能返回游戏厅",
      ],
      arcade: {
        categories: [category],
        mode: "原型",
        pitch: "待填写：一句话吸引玩家。",
        screens: [
          { file: `shots/${slug}-1.png`, caption: "开局局面", steps: ["#start"] },
          { file: `shots/${slug}-2.png`, caption: "首次选择后", steps: ["#risk"] },
        ],
      },
    },
    null,
    2,
  ) + "\n";

  return [
    [`apps/${slug}/index.html`, html],
    [`apps/${slug}/style.css`, style],
    [`apps/${slug}/game.js`, game],
    [`apps/${slug}/play.js`, play],
    [`apps/${slug}/smoke.py`, smoke],
    [`apps/${slug}/spec.json`, spec],
    [`apps/${slug}.test.mjs`, test],
  ];
}

const opts = parseArgs(process.argv.slice(2));
const targetDir = join(ROOT, "apps", opts.slug);
const testFile = join(ROOT, "apps", `${opts.slug}.test.mjs`);

if (!opts.dryRun && (existsSync(targetDir) || existsSync(testFile))) {
  throw new Error(`目标已存在，拒绝覆盖: apps/${opts.slug}/ 或 apps/${opts.slug}.test.mjs`);
}

const files = buildFiles(opts);
if (opts.dryRun) {
  console.log(`[dry-run] 将生成 ${files.length} 个文件:`);
  for (const [rel] of files) console.log("  " + rel);
  process.exit(0);
}

mkdirSync(targetDir, { recursive: true });
for (const [rel, content] of files) {
  writeFileSync(join(ROOT, rel), content, "utf8");
  console.log("created " + rel);
}
console.log(`\n下一步：`);
console.log(`  1. 用你自己的核心玩法替换 apps/${opts.slug}/game.js 与 play.js`);
console.log(`  2. 运行 node --test apps/${opts.slug}.test.mjs 与 python apps/${opts.slug}/smoke.py`);
console.log(`  3. 过 docs/LESSONS.md 乐趣门禁后，再登记至 ideas/catalog.json、ideas/designs.json 并运行 python apps/capture.py ${opts.slug}`);
