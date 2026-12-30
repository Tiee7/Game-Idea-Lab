// Curated collection. Perspective is independent of the production genre.
export const perspectives = {
  fps: [
    "emberflak",
    "ridgeline",
    "glassfin",
    "breachline",
    "hivefire",
    "skyrail",
    "moonsling",
    "stormcoil",
    "bastion-red",
    "sawgarden",
    "cryptvolt",
    "brinevault",
    "ironrush",
    "starfrost",
    "hollowcrown",
  ],
  tps: [
    "dustjack",
    "cirruswing",
    "reefskiff",
    "copperline",
    "driftbyte",
    "voidkite",
    "frostfang",
    "marshbell",
    "drakewake",
    "magnecho",
    "redshroud",
    "sporefall",
    "sunsplit",
    "whaleguard",
    "nightpack",
  ],
};

export const salvo = new Map(
  Object.entries(perspectives).flatMap(([view, slugs]) => slugs.map((slug) => ["gdd." + slug, view])),
);
