// Produce or link the canonical idea/design pair from apps/<slug>/spec.json.
// Supports three modes:
//   1. Existing idea: spec.idea_id (or existing idea.<slug>) reuses the archived/evolved idea entry.
//   2. Custom/evolved: spec.parent_ids (+ optional spec.genes / spec.gene_refs / spec.custom) creates idea.<slug>.
//   3. Legacy draw: spec.draw uses ideas/draws.json (backwards-compatible with the 44 drawn games).
// Usage: node tools/register.mjs [--dry-run] <slug> ...
import { readFileSync as read, writeFileSync, existsSync } from "node:fs";
import { toIdea, inspect } from "../apps/engine.js";
import assert from "node:assert/strict";

const file = (path) => new URL("../" + path, import.meta.url);
const json = (path) => JSON.parse(read(file(path + ".json"), "utf8"));
const genes = Object.fromEntries(json("genes/catalog").map((g) => [g.id, g]));
const designSchema = json("taxonomy/design.schema");
const allowedCategories = designSchema.properties.arcade.properties.categories.items.enum;
const dimensionOrder = json("taxonomy/dimensions").map((d) => d.id);
const { draws } = json("ideas/draws");
const ideas = json("ideas/catalog");
const games = json("ideas/designs");
const dims = new Set(json("taxonomy/dimensions").map((d) => d.id));

const argv = process.argv.slice(2);
const dryRun = argv.includes("--dry-run");
const names = argv.filter((x) => x !== "--dry-run");
assert(names.length, "Use node tools/register.mjs [--dry-run] <slug> ...");

function hasCycle(ideaMap, startId, parents) {
  const seen = new Set();
  function visit(id) {
    if (id === startId) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    const node = ideaMap.get(id);
    return (node?.parent_ids ?? []).some(visit);
  }
  return parents.some(visit);
}

function buildValuesFromParents(parentIds, ideaMap, explicitGenes, explicitCustom) {
  const values = {};
  if (Array.isArray(explicitGenes) && explicitGenes.length) {
    for (const gid of explicitGenes) {
      const g = genes[gid];
      assert(g, `Unknown gene: ${gid}`);
      assert(!values[g.dimension], `Duplicate dimension from genes: ${g.dimension}`);
      values[g.dimension] = gid;
    }
  } else if (parentIds.length === 1) {
    const parent = ideaMap.get(parentIds[0]);
    assert(parent, `Unknown parent idea: ${parentIds[0]}`);
    for (const gid of parent.gene_refs) values[genes[gid].dimension] = gid;
    for (const [k, v] of Object.entries(parent.custom ?? {})) values[k] = "+" + v;
  }
  if (explicitCustom && typeof explicitCustom === "object") {
    for (const [k, v] of Object.entries(explicitCustom)) {
      assert(dims.has(k), `Unknown custom dimension: ${k}`);
      assert(typeof v === "string" && v.trim(), `Invalid custom value for ${k}`);
      values[k] = "+" + v;
    }
  }
  return values;
}

const ideaMap = new Map(ideas.map((i) => [i.id, i]));
const stagedIdeas = [];
const stagedGames = [];

for (const slug of names) {
  assert(/^[a-z][a-z0-9-]+$/.test(slug), `Invalid slug: ${slug}`);
  const dir = "apps/" + slug + "/";
  assert(existsSync(file(dir + "index.html")) && existsSync(file("apps/" + slug + ".test.mjs")), slug);
  const raw = json(dir + "spec");
  const {
    draw,
    description,
    idea_id,
    parent_ids,
    genes: specGenes,
    gene_refs: specGeneRefs,
    custom: specCustom,
    production_slot: productionSlot,
    ...spec
  } = raw;
  assert(!(specGenes && specGeneRefs), `${slug}: use either genes or gene_refs, not both`);
  if (productionSlot !== undefined)
    assert(Number.isInteger(productionSlot) && productionSlot >= 1 && productionSlot <= 300, `${slug}: invalid production_slot`);

  assert(spec.arcade?.screens?.length >= 2, `${slug}: need at least 2 screenshots`);
  for (const shot of spec.arcade.screens) {
    assert(shot.file.startsWith("shots/" + slug + "-"), `${slug}: bad screenshot path ${shot.file}`);
  }
  if (Array.isArray(allowedCategories)) {
    for (const cat of spec.arcade.categories ?? []) {
      assert(allowedCategories.includes(cat), `${slug}: category "${cat}" not in canonical list (${allowedCategories.join(" / ")})`);
    }
  }
  assert(!games.some((g) => g.id === "gdd." + slug || g.prototype === slug + "/index.html"), `Already registered game: ${slug}`);

  let idea;
  let tag;

  if (draw !== undefined) {
    const drawn = draws.find((d) => d.n === draw);
    assert(drawn, "No draw " + draw);
    const refs = drawn.genes;
    const values = Object.fromEntries(refs.map((id) => [genes[id].dimension, id]));
    assert.equal(Object.keys(values).length, 16);
    assert.equal(inspect(values, genes).filter((x) => x.type === "conflicts").length, 0);
    idea = toIdea(values, spec.title, "idea." + slug);
    idea.description = description;
    assert(
      !ideas.some((i) => i.id === idea.id || i.title === idea.title || i.gene_refs.join() === refs.join()),
      "Already registered " + slug,
    );
    stagedIdeas.push(idea);
    ideaMap.set(idea.id, idea);
    tag = "draw #" + draw;
  } else if (idea_id || (ideaMap.has("idea." + slug) && !parent_ids)) {
    const targetId = idea_id || "idea." + slug;
    idea = ideaMap.get(targetId);
    assert(idea, `Unknown idea_id: ${targetId}`);
    assert(!games.some((g) => g.idea_id === idea.id), `Idea already has a registered game: ${idea.id}`);
    tag = "existing " + idea.id;
  } else {
    const parents = Array.isArray(parent_ids) ? parent_ids : [];
    assert(parents.length <= 2, `${slug}: parent_ids supports at most 2 parents`);
    for (const pid of parents) assert(ideaMap.has(pid), `${slug}: unknown parent ${pid}`);
    assert(!hasCycle(ideaMap, "idea." + slug, parents), `${slug}: parent_ids cycle detected`);
    let values;
    if (specGeneRefs !== undefined) {
      assert(Array.isArray(specGeneRefs) && specGeneRefs.length === dimensionOrder.length, `${slug}: gene_refs must contain 16 genes`);
      values = Object.fromEntries(
        dimensionOrder.map((dimension, index) => {
          const id = specGeneRefs[index];
          const gene = genes[id];
          assert(gene?.status === "active", `${slug}: invalid gene for ${dimension}: ${id}`);
          assert.equal(gene.dimension, dimension, `${slug}: expected ${dimension} at position ${index + 1}`);
          return [dimension, id];
        }),
      );
      if (specCustom && typeof specCustom === "object") {
        for (const [dimension, value] of Object.entries(specCustom)) {
          assert(dims.has(dimension), `Unknown custom dimension: ${dimension}`);
          assert(typeof value === "string" && value.trim(), `Invalid custom value for ${dimension}`);
          values[dimension] = "+" + value;
        }
      }
    } else {
      values = buildValuesFromParents(parents, ideaMap, specGenes, specCustom);
    }
    assert(Object.keys(values).length > 0, `${slug}: provide genes, custom, or a single parent_ids to inherit dimensions`);
    const conflicts = inspect(values, genes).filter((x) => x.type === "conflicts");
    assert.equal(conflicts.length, 0, `${slug}: gene conflicts: ${JSON.stringify(conflicts)}`);
    idea = toIdea(values, spec.title, "idea." + slug);
    idea.description = description || `由 ${parents.join(" × ") || "社区"} 提交的新原型提案`;
    idea.parent_ids = parents;
    if (parents.length) {
      const parentSources = [...new Set(parents.flatMap((pid) => ideaMap.get(pid).sources ?? []))];
      idea.sources = parentSources;
    }
    assert(!ideas.some((i) => i.id === idea.id || i.title === idea.title), "Already registered " + slug);
    stagedIdeas.push(idea);
    ideaMap.set(idea.id, idea);
    tag = parents.length ? `evolved (${parents.join(" × ")})` : "custom";
  }

  const design = {
    id: "gdd." + slug,
    schema_version: 1,
    version: 1,
    idea_id: idea.id,
    idea_version: idea.version,
    ...spec,
    prototype: slug + "/index.html",
  };
  stagedGames.push(design);
  console.log(`[${dryRun ? "dry-run" : "ok"}] ${tag} -> ${design.id} (${idea.title})`);
}

if (!dryRun) {
  ideas.push(...stagedIdeas);
  games.push(...stagedGames);
  for (const [name, rows] of [
    ["catalog", ideas],
    ["designs", games],
  ]) {
    writeFileSync(file("ideas/" + name + ".json"), JSON.stringify(rows, null, 2) + "\n");
  }
}
