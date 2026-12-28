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
