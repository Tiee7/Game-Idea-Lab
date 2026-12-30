export const names = ["三号闸", "盘轴厂", "远东货场", "铜塔", "白沙洲", "隐线", "东峡口", "南方总枢"];
export const suits = ["工兵", "机动", "通讯"];
export function start(i = 0) {
  const waves = i < 3 ? 2 : 3,
    lanes = Array.from({ length: 3 }, (_, k) => ({ k, teams: [], queue: [], timer: 0 }));
  const deck = [];
  for (let w = 0; w < waves; w++) {
    const next = [];
    for (let k = 0; k < 3; k++) {
      const a = (k + i + w) % 3,
        b = (a + 1 + ((i + w) % 2)) % 3;
      const x = 1 + ((k + 2 * i + w) % 4),
        y = 1 + ((2 * k + i + 3 * w) % 4);
      const duration = 30 + k * 6 - 1.6 * i + 2 * w;
      lanes[k].queue.push({ key: a, total: x + y, duration });
      if (!w) lanes[k].timer = duration;
      next.push({ suit: a, value: x }, { suit: b, value: y });
    }
    // Interleave independent supply lines so the hand can cover several fronts.
    const order = [0, 2, 4, 1, 3, 5];
    if (i + w) {
      let seed = i * 17 + w * 41;
      for (let n = 5; n > 0; n--) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const j = (seed >>> 7) % (n + 1);
        [order[n], order[j]] = [order[j], order[n]];
      }
    }
    for (const j of order) deck.push(next[j]);
  }
  return {
    i,
    lanes,
    state: "plan",
    hand: deck.splice(0, 4),
    deck,
    spent: 0,
    total: waves * 3,
    done: 0,
    pick: 0,
    seconds: 0,
    log: "先选一张手牌，再点选调度区。第一张牌落下后开始倒计时。",
  };
}
export function accepts(lane, c) {
  if (!c || !lane?.queue?.length || lane.teams.length >= 2) return false;
  const e = lane.queue[0];
  if (!lane.teams.length) return true;
  const a = lane.teams[0];
  return c.suit !== a.suit && (a.suit === e.key || c.suit === e.key) && c.value + a.value >= e.total;
}
export function deploy(s, j) {
  if (!["plan", "run"].includes(s.state) || !Number.isInteger(j)) return false;
  const r = s.lanes[j],
    c = s.hand[s.pick];
  if (!accepts(r, c)) return false;
  s.state = "run";
  s.spent++;
  s.hand.splice(s.pick, 1);
  s.pick = 0;
  if (s.deck.length) s.hand.push(s.deck.shift());
  r.teams.push(c);
  s.log = suits[c.suit] + " 已就位 · 补上另一支不同的小队";
  if (r.teams.length === 2) {
    s.done++;
    r.teams = [];
    r.queue.shift();
    r.timer = r.queue[0]?.duration || 0;
    s.log = r.queue.length ? "路障已建 · 前线向外推进一站" : "已打通 " + ["北", "中", "南"][j] + " 线";
  }
  if (s.done === s.total) s.state = "won";
  else if (!s.hand.some((card) => s.lanes.some((l) => accepts(l, card)))) s.state = "lost";
  return true;
}
export function tick(s, dt) {
  if (s.state !== "run" || !(dt > 0 && Number.isFinite(dt))) return;
  s.seconds += dt;
  for (const l of s.lanes)
    if (l.queue.length) {
      l.timer = Math.max(0, l.timer - dt);
      if (l.timer <= 0) {
        s.state = "lost";
        s.log = "车站失守";
      }
    }
}
