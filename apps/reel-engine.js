import { random } from "./engine.js";

// Keep a row per viable genre/action pair. Goals and twists each depend on
// the action, so even downstream locks can prune whole genres before a spin.
function plans(reels, previous, locks) {
  const pools = reels.map(({ id, items }) =>
    locks.includes(id) ? items.filter((item) => item.id === previous[id]) : items,
  );
  if (pools.some((pool) => !pool.length)) return [];
  const [genres, actions, goals, twists, world, feel] = pools;
  const rows = [];
  for (const genre of genres) {
    for (const action of actions) {
      if (!genre.actions.includes(action.id)) continue;
      const goal = goals.filter((g) => action.goals.includes(g.id));
      const twist = twists.filter((t) => action.twists.includes(t.id));
      if (goal.length && twist.length)
        rows.push({ genre: [genre], action: [action], goal, twist, world, feel });
    }
  }
  return rows;
}

export function options(reels, previous, locks, key) {
  const rows = plans(reels, previous, locks.filter((k) => k !== key));
  const available = new Set(rows.flatMap((row) => row[key]));
  return reels.find((r) => r.id === key).items.filter((item) => available.has(item));
}

export function spin(reels, previous, locks, seed) {
  let rows = plans(reels, previous, locks);
  if (!rows.length) throw Error("锁定项无法同时满足，请先解锁一项。");
  // A fixed suffix keeps adjacent numeric seeds from clustering in one genre.
  const rng = random(String(seed) + "/reel-spin");
  const result = {};
  // Sample the genre first, so genres with more actions aren't overrepresented.
  for (const { id } of reels) {
    const candidates = [...new Set(rows.flatMap((row) => row[id]))];
    const pool = candidates.length === 1
      ? candidates
      : candidates.filter((item) => item.id !== previous[id]);
    const pick = pool[Math.floor(rng() * pool.length)];
    result[id] = pick.id;
    rows = rows.filter((row) => row[id].includes(pick));
  }
  return result;
}

// Hand picking should keep the rest of a draft intact wherever possible.
export function select(reels, previous, locks, key, id) {
  const rows = plans(reels, { ...previous, [key]: id }, [...locks, key]);
  let best, fewest = Infinity;
  for (const row of rows) {
    let changes = 0;
    const result = {};
    for (const { id: k } of reels) {
      const current = row[k].find((item) => item.id === previous[k]);
      if (!current) changes++;
      result[k] = (current || row[k][0]).id;
    }
    if (changes < fewest) {
      best = result;
      fewest = changes;
    }
  }
  if (!best) throw Error("此选项和其他锁定项不兼容。");
  return best;
}

export function pitch(reels, state) {
  const [genre, action, goal, twist, world, feel] = reels.map(({ id, items }) =>
    items.find((item) => item.id === state[id]),
  );
  if (!world || !feel || !genre?.actions.includes(action?.id) ||
      !action.goals.includes(goal?.id) || !action.twists.includes(twist?.id))
    throw Error("组合不完整或不兼容。");
  return {
    title: world.stem + action.stem,
    summary: `在${world.title}，你是${action.role}。${action.description}。${twist.description}。${goal.description}。`,
    growth: twist.growth,
    loss: twist.loss,
    scenery: world.description,
    mood: feel.description,
    choice: twist.choice,
    recovery: twist.recovery,
    values: {
      genre: genre.gene,
      mechanism: "+" + action.description,
      action: "+" + action.title,
      interaction: "gene.solo",
      constraint: "+" + twist.description,
      goal: "+" + goal.description,
      growth: "+" + twist.growth,
      failure: "+" + twist.loss + "。" + twist.recovery.replace(/。$/, ""),
      world: "+" + world.title,
      role: "+" + action.role,
      scene: "+" + world.description,
      theme: "+" + goal.title,
      mood: "+" + feel.description,
      art: "+" + feel.title,
      pace: action.pace,
      duration: "gene.short",
    },
  };
}

// Only restore a reel combination when it round-trips losslessly. Old or
// manually edited drafts should keep all their original fields in the editor.
export function fromValues(reels, values) {
  const match = {
    genre: (x) => x.gene === values.genre,
    action: (x) => "+" + x.title === values.action,
    goal: (x) => "+" + x.description === values.goal,
    twist: (x) => "+" + x.description === values.constraint,
    world: (x) => "+" + x.title === values.world,
    feel: (x) => "+" + x.title === values.art,
  };
  const state = {};
  for (const { id, items } of reels) {
    const item = items.find(match[id]);
    if (!item) return null;
    state[id] = item.id;
  }
  if (!plans(reels, state, Object.keys(state)).length) return null;
  const original = pitch(reels, state).values;
  return Object.keys(values).length === Object.keys(original).length &&
    Object.keys(original).every((key) => original[key] === values[key]) ? state : null;
}
