import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { explore } from "../apps/engine.js";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const read = (path) => JSON.parse(readFileSync(resolve(root, path), "utf8"));
const dimensions = read("taxonomy/dimensions.json").map((x) => x.id);
const genes = read("genes/catalog.json").filter((x) => x.status === "active");
const index = Object.fromEntries(genes.map((x) => [x.id, x]));
const genreList = genes.filter((x) => x.dimension === "genre");
const genreIndex = new Map(genreList.map((g, i) => [g.id, i]));
const pools = Object.fromEntries(
  dimensions.map((dim) => [dim, genes.filter((g) => g.dimension === dim).map((g) => g.id)]),
);

function specs() {
  const ideaById = new Map(read("ideas/catalog.json").map((x) => [x.id, x]));
  return new Map(
    read("ideas/designs.json").map((d) => {
      const folder = d.prototype.split("/")[0];
      const path = resolve(root, `apps/${folder}/spec.json`);
      const spec = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
      return [d.id, { design: d, spec, idea: ideaById.get(d.idea_id) }];
    }),
  );
}

function refsFor({ spec, idea }) {
  if (spec?.gene_refs) return spec.gene_refs;
  if (spec?.draw) {
    const draw = read("ideas/draws.json").draws.find((x) => x.n === spec.draw);
    if (!draw) throw Error(`Missing recorded draw #${spec.draw}`);
    return draw.genes;
  }
  if (idea?.gene_refs?.length) return idea.gene_refs;
  throw Error("Missing game gene references");
}

function genreFor(gameId, registry) {
  const row = registry.get(gameId);
  if (!row) throw Error(`Unknown game ${gameId}`);
  const refs = refsFor(row);
  if (!refs?.length || index[refs[0]]?.dimension !== "genre")
    throw Error(`Invalid genre reference for ${gameId}`);
  return refs[0];
}

function validateGame(gameId, registry, accepted) {
  const row = registry.get(gameId);
  if (!row) throw Error(`Game ${gameId} is not registered`);
  const { design, spec } = row;
  if (!existsSync(resolve(root, `apps/${design.prototype}`)))
    throw Error(`Missing playable entrance for ${gameId}`);
  if (design.arcade.screens.length < 2)
    throw Error(`${gameId} needs two recorded gameplay screenshots`);
  for (const screen of design.arcade.screens) {
    if (!existsSync(resolve(root, `apps/${screen.file}`)))
      throw Error(`Missing screenshot ${screen.file}`);
  }
  if (!accepted) return;
  const slug = design.prototype.split("/")[0];
  const base = new Set(plan.quota_basis_ids);
  if (!base.has(gameId) && !existsSync(resolve(root, `apps/${slug}/acceptance.md`)))
    throw Error(`${gameId} has no app-specific acceptance record`);
  if (!design.rules || !design.input || !design.outcome || !design.acceptance?.length)
    throw Error(`${gameId} is missing rules, input, outcome or acceptance criteria`);
}

const plan = read("ideas/production-300.json");

export function buildPlan() {
  if (genreList.length !== 76) throw Error(`Expected 76 active main categories, got ${genreList.length}`);
  if (dimensions.length !== 16) throw Error(`Expected 16 game dimensions, got ${dimensions.length}`);
  if (new Set(plan.quota_basis_ids).size !== plan.quota_basis_ids.length)
    throw Error("Quota basis contains duplicate games");
  if (plan.quota_basis_ids.length !== 50) throw Error("The frozen quota basis must remain at the published 50-game baseline");

  const registry = specs();
  const basisCounts = new Map(genreList.map((g) => [g.id, 0]));
  for (const id of plan.quota_basis_ids) {
    validateGame(id, registry, true);
    const genre = genreFor(id, registry);
    basisCounts.set(genre, basisCounts.get(genre) + 1);
  }

  const quota = new Map(genreList.map((g) => [g.id, Math.max(3, basisCounts.get(g.id))]));
  const baseTotal = [...quota.values()].reduce((a, b) => a + b, 0);
  const extras = plan.target - baseTotal;
  if (extras < 0 || extras > genreList.length) throw Error("Target cannot be distributed as one extra quota per category");
  const priority = [...genreList].sort(
    (a, b) => basisCounts.get(a.id) - basisCounts.get(b.id) || genreIndex.get(a.id) - genreIndex.get(b.id),
  );
  for (let i = 0; i < extras; i++) quota.set(priority[i].id, quota.get(priority[i].id) + 1);
  if ([...quota.values()].reduce((a, b) => a + b, 0) !== plan.target)
    throw Error("Category quotas do not sum to the 300-game target");

  const counts = new Map(genreList.map((g) => [g.id, 0]));
  const completed = new Set(plan.completed_ids);
  if (completed.size !== plan.completed_ids.length) throw Error("Completed IDs contain duplicates");
  for (const id of completed) {
    validateGame(id, registry, true);
    counts.set(genreFor(id, registry), counts.get(genreFor(id, registry)) + 1);
  }

  const inProgress = new Set(plan.in_progress_ids);
  if ([...inProgress].some((id) => completed.has(id))) throw Error("A game cannot be completed and in progress");
  for (const id of inProgress) validateGame(id, registry, false);

  const reservedBySlot = new Map();
  const reservedIds = new Set();
  for (const item of plan.reserved_slots) {
    if (reservedBySlot.has(item.slot) || reservedIds.has(item.game_id))
      throw Error("Reserved slots must be unique");
    if (item.slot < 1 || item.slot > plan.target) throw Error(`Invalid reserved slot ${item.slot}`);
    validateGame(item.game_id, registry, false);
    reservedBySlot.set(item.slot, genreFor(item.game_id, registry));
    reservedIds.add(item.game_id);
  }
  if ([...reservedIds].some((id) => !completed.has(id) && !inProgress.has(id)))
    throw Error("Every reserved game must be completed or marked in progress");

  const schedule = new Map();
  for (let i = 0; i < plan.quota_basis_ids.length; i++)
    schedule.set(i + 1, genreFor(plan.quota_basis_ids[i], registry));
  const scheduled = new Map(basisCounts);
  for (let slot = plan.quota_basis_ids.length + 1; slot <= plan.target; slot++) {
    const reserved = reservedBySlot.get(slot);
    const genre = reserved ?? genreList
      .filter((g) => scheduled.get(g.id) < quota.get(g.id))
      .sort((a, b) => scheduled.get(a.id) - scheduled.get(b.id) || genreIndex.get(a.id) - genreIndex.get(b.id))[0]?.id;
    if (!genre) throw Error(`No category remains for slot ${slot}`);
    if (scheduled.get(genre) >= quota.get(genre)) throw Error(`Reserved game exceeds ${index[genre].title} quota`);
    schedule.set(slot, genre);
    scheduled.set(genre, scheduled.get(genre) + 1);
  }
  for (const g of genreList) {
    if (scheduled.get(g.id) !== quota.get(g.id))
      throw Error(`${g.title} schedule has ${scheduled.get(g.id)} slots, quota is ${quota.get(g.id)}`);
  }

  return { registry, quota, counts, schedule, basisCounts, completed, inProgress };
}

export function drawSlot(slot, built = buildPlan()) {
  if (!Number.isInteger(slot) || slot < 1 || slot > plan.target)
    throw Error(`Slot must be between 1 and ${plan.target}`);
  const reserved = plan.reserved_slots.find((x) => x.slot === slot);
  if (slot <= plan.quota_basis_ids.length || reserved) {
    const gameId = slot <= plan.quota_basis_ids.length ? plan.quota_basis_ids[slot - 1] : reserved.game_id;
    const row = built.registry.get(gameId);
    const genes = refsFor(row);
    return { slot, game_id: gameId, genre_id: genes[0], genre: index[genes[0]].title, genes };
  }
  const genreId = built.schedule.get(slot);
  const values = Object.fromEntries(dimensions.map((dim) => [dim, null]));
  values.genre = genreId;
  const existing = new Set(
    [...built.registry.values()].map((row) => JSON.stringify(refsFor(row))),
  );
  for (let attempt = 0; attempt < 500; attempt++) {
    const generated = explore({
      mode: "random",
      locks: ["genre"],
      seed: `${plan.seed}/${slot}/${attempt}`,
      strict: true,
      values,
      pools,
      index,
    })[0];
    if (generated && !existing.has(JSON.stringify(dimensions.map((dim) => generated[dim])))) {
      const genes = dimensions.map((dim) => generated[dim]);
      return { slot, genre_id: genreId, genre: index[genreId].title, genes };
    }
  }
  throw Error(`Could not make a unique compatible combination for slot ${slot}`);
}

export function renderReport(built = buildPlan()) {
  const accepted = plan.completed_ids.length;
  const covered = [...built.counts.values()].filter((count) => count > 0).length;
  const orderedNext = genreList
    .filter((g) => built.counts.get(g.id) < built.quota.get(g.id))
    .sort((a, b) => built.counts.get(a.id) - built.counts.get(b.id) || genreIndex.get(a.id) - genreIndex.get(b.id));
  const nextDraw = drawSlot(Math.min(plan.target, accepted + plan.in_progress_ids.length + 1), built);
  const lines = [
    "# 300 款游戏制作配额与进度",
    "",
    `目标：300 款不同玩法，覆盖 ${genreList.length} 个主要分类。当前已验收 ${accepted}/300，分类覆盖 ${covered}/${genreList.length}；另有 ${plan.in_progress_ids.length} 款制作中。`,
    "",
    "## 可复现规则",
    "",
    `- 固定基线：${plan.quota_basis_ids.length} 款已发布作品。配额只按这份基线计算一次，之后新增验收不会改写分类目标。`,
    `- 每个分类至少 3 款；目标余量按基线作品数从少到多分配，同数按 genes/catalog.json 的分类顺序，直到总配额恰好为 ${plan.target}。`,
    `- 新组合种子为 \`${plan.seed}/编号/尝试次数\`。固定编号可复现完整 16 维；登记后的策划和 spec.json 保存实际采用的组合。`,
    "- 只有有独立玩法、规则、可玩入口、两张实机截图和验收记录的作品才进入已验收统计。制作中作品不会计入。",
    "- 复算并更新本文：`node tools/production300.mjs --write`；复现任一组合：`node tools/production300.mjs --draw 编号`。",
    "",
    "## 分类账",
    "",
    "| 分类 ID | 主要分类 | 配额 | 已验收 | 尚缺 |",
    "|---|---|---:|---:|---:|",
  ];
  for (const g of genreList) {
    const count = built.counts.get(g.id);
    lines.push(`| \`${g.id}\` | ${g.title} | ${built.quota.get(g.id)} | ${count} | ${Math.max(0, built.quota.get(g.id) - count)} |`);
  }
  lines.push("", "## 制作队列", "");
  if (plan.in_progress_ids.length) {
    for (const id of plan.in_progress_ids) {
      const row = built.registry.get(id);
      lines.push(`- 制作中：${row.design.title}（${id}，${index[genreFor(id, built.registry)].title}）。`);
    }
  } else lines.push("- 当前没有制作中的作品。");
  lines.push(
    `- 下一空位：#${nextDraw.slot} ${nextDraw.genre}（\`${nextDraw.genre_id}\`）。`,
    `- 尚未达配额的分类按当前完成数优先为：${orderedNext.slice(0, 12).map((g) => g.title).join("、")}。`,
    "",
    "## 验收底线",
    "",
    "1. 玩法循环与既有作品实质不同，策划写清选择、代价、胜负和重玩理由。",
    "2. 16 维来源可复现，页面从游戏厅进入后可操作并返回；移动端触控和布局可用。",
    "3. 单测覆盖适用规则，浏览器烟测覆盖胜负、暂停、重试和关键输入；多人标签须核对双端状态。",
    "4. 两张真实游玩画面、应用级验收记录、组合台往返与离线包检查齐备。",
    "5. 验收记录只写实际执行的检查；未测真人体验、异设备直连或实体机帧率不作通过声明。",
    "",
  );
  return lines.join("\n");
}

function cli() {
  const built = buildPlan();
  const drawArg = process.argv.indexOf("--draw");
  if (drawArg >= 0) {
    const result = drawSlot(Number(process.argv[drawArg + 1]), built);
    console.log(JSON.stringify({ ...result, gene_titles: result.genes.map((id) => index[id].title) }, null, 2));
    return;
  }
  if (process.argv.includes("--write")) {
    writeFileSync(resolve(root, "docs/PLAN-300.md"), renderReport(built) + "\n");
  }
  console.log(`PASS ${plan.completed_ids.length}/${plan.target} accepted · ${[...built.counts.values()].filter((x) => x > 0).length}/${genreList.length} categories · quotas sum to ${[...built.quota.values()].reduce((a, b) => a + b, 0)}`);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) cli();
