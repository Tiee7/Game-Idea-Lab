// Dimension values are either a gene ID or a user-authored string prefixed by "+".
export function random(seed) {
  let x = 17;
  for (const c of seed) x = (Math.imul(x, 31) + c.codePointAt(0)) | 0;
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

export function signature(values) {
  return JSON.stringify(
    Object.entries(values).sort(([a], [b]) => a.localeCompare(b)),
  );
}

export function generate({
  values,
  locks,
  pools,
  seed,
  count = 1,
  only,
  accept = () => true,
}) {
  const rng = random(seed),
    results = new Map();
  const keys = Object.keys(values).filter(
    (k) => !locks.includes(k) && (!only || only === k),
  );
  if (!Object.keys(values).length) return [];
  for (let i = 0; i < count * 80; i++) {
    const next = { ...values };
    for (const k of keys) {
      const pool = pools[k].filter((id) => !only || id !== values[k]);
      if (!pool.length) return [];
      next[k] = pool[Math.floor(rng() * pool.length)];
    }
    if (accept(next)) results.set(signature(next), next);
    if (results.size === count || !keys.length) break;
  }
  return [...results.values()];
}

export function toIdea(values, title, id) {
  const custom = Object.fromEntries(
    Object.entries(values)
      .filter(([, v]) => v.startsWith("+"))
      .map(([k, v]) => [k, v.slice(1)]),
  );
  return {
    id,
    kind: "idea",
    title,
    description: "本地组合草案",
    schema_version: 1,
    version: 1,
    status: "active",
    license: "reserved",
    sources: [],
    relations: [],
    custom,
    gene_refs: Object.values(values).filter((v) => !v.startsWith("+")),
    parent_ids: [],
    evaluation: null,
  };
}

export function inspect(values, index) {
  const ids = new Set(Object.values(values));
  return [...ids].flatMap((id) =>
    (index[id]?.relations ?? [])
      .filter((r) => ids.has(r.target_id))
      .map((r) => ({ ...r, from: id })),
  );
}

export function explore({
  mode,
  values,
  pools,
  locks,
  seed,
  count = 1,
  index,
  max = 3,
  strict = false,
  partner,
  only,
}) {
  const eligible = Object.keys(values).filter((k) => !locks.includes(k));
  const pick = (list) => list[Math.floor(random(seed)() * list.length)];
  const accept = (v) =>
    Object.values(v).every((id) => (index[id]?.difficulty ?? 0) <= max) &&
    (!strict || !inspect(v, index).some((r) => r.type === "conflicts"));
  const options = { ...pools };
  const force = (k, id) => {
    if (!eligible.includes(k)) throw Error("需要启用并解锁 " + k);
    options[k] = [id];
  };
  if (!only) {
    switch (mode) {
      case "direct":
        if (!locks.length) throw Error("请锁定至少一个定向维度");
        break;
      case "mutate":
        only = pick(
          eligible.filter((k) =>
            options[k].some(
              (x) => x !== values[k] && index[x].difficulty <= max,
            ),
          ),
        );
        if (!only) throw Error("没有可变异维度");
        break;
      case "hybrid": {
        if (!partner) throw Error("恢复父级后请选择另一份档案");
        const keys = eligible.filter(
          (k) => partner[k] && partner[k] !== values[k],
        );
        if (keys.length < 2) throw Error("杂交至少需要两个不同的可用维度");
        const offset = Math.floor(random(seed)() * keys.length);
        const v = { ...values };
        keys.forEach((k, i) => {
          if ((i + offset) % 2 === 0) v[k] = partner[k];
        });
        return accept(v) ? [v] : [];
      }
      case "limit":
        force("constraint", "gene.budget");
        force("duration", "gene.short");
        force("failure", "gene.exhausted");
        break;
      case "reverse":
        if (!values.goal || values.goal.startsWith("+"))
          throw Error("请选择一个库内目标");
        force("goal", "+阻止对手达成「" + index[values.goal].title + "」");
        for (const k of eligible) if (k !== "goal") options[k] = [values[k]];
        break;
      case "mix": {
        const origins = Object.values(index).filter((x) => x.kind === "case");
        const casesFor = (g) => origins.filter((c) => c.gene_refs.includes(g));
        const genre = locks.includes("genre")
          ? values.genre
          : pick(pools.genre.filter((g) => index[g].difficulty <= max));
        const role = pick(
          pools.role.filter(
            (g) =>
              index[g].difficulty <= max &&
              casesFor(g).every((c) => !c.gene_refs.includes(genre)),
          ),
        );
        if (!genre || !role) throw Error("没有满足难度的异源组合");
        if (!locks.includes("genre")) force("genre", genre);
        force("role", role);
      }
    }
  }
  for (const k of eligible)
    options[k] = options[k].filter((id) => (index[id]?.difficulty ?? 0) <= max);
  return generate({ values, pools: options, locks, seed, count, only, accept });
}

export function average(scores, weights) {
  if (
    ![scores, weights].every(
      (a) =>
        Array.isArray(a) &&
        a.length === 6 &&
        a.every((n) => Number.isFinite(n) && n >= 0 && n <= 100),
    ) ||
    !weights.some(Boolean)
  )
    throw Error("需要六项 0–100 分值及非全零权重");
  return (
    Math.round(
      (10 * scores.reduce((s, x, i) => s + x * weights[i], 0)) /
        weights.reduce((s, x) => s + x, 0),
    ) / 10
  );
}
export function review(raw, weights, index, values) {
  const { scores, reasons, evidence, author } = raw;
  const total = average(scores, weights);
  if (
    !["ai", "human"].includes(author) ||
    !Array.isArray(reasons) ||
    reasons.length !== 6 ||
    reasons.some((t) => typeof t !== "string" || !t.trim()) ||
    !Array.isArray(evidence) ||
    !evidence.length ||
    evidence.some(
      (id) =>
        !["case", "gene"].includes(index[id]?.kind) ||
        !Object.values(values).some(
          (g) => g === id || index[id].gene_refs?.includes(g),
        ),
    )
  )
    throw Error("请提供评估者、六条理由和与组合相关的案例或基因 ID");
  return {
    scores,
    reasons,
    evidence: [...new Set(evidence)],
    author,
    weights,
    total,
  };
}
