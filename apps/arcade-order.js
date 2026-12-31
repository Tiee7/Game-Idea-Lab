// The first pick with a banner gets the homepage spotlight.
const picks = ["reef", "paper-moon", "arc-oath", "furnace-ward", "silentworks", "ringblade", "frostweave", "beatcourt", "inkward", "molten-isles", "forge-ring", "sigil-hunt", "prismwarden", "bipolar", "dualphase", "glowrail", "starcable", "blackrail", "blindshift", "fogpledge", "sky-anvil", "iron-loop", "beacon", "blade", "ember", "relay", "eclipse", "helios", "archivist", "citadel", "zenith"];

function priority(game) {
  const rank = picks.indexOf(game.prototype.split("/")[0]);
  return rank < 0 ? picks.length : rank;
}

export function arcadeOrder(a, b) {
  return priority(a) - priority(b);
}
