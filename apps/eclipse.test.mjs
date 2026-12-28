import test from "node:test";
import assert from "node:assert/strict";
import { levels, beams, begin, project, resolve, radius, ports } from "./eclipse/game.js";

const routes = [
  [[35], [-10]],
  [[35, true], [-10]],
  [[-10], [-10], [10, true]],
  [[-10], [15], [47, true]],
  [[-18], [52], [15, true], [10], [55]],
];
test("eclipse: both pilots contribute and every chart can be solved within the limit", () => {
  assert.equal(routes.length, levels.length);
  for (const [level, route] of routes.entries()) {
    let run = begin(level);
    for (const [i, [angle, dodge]] of route.entries()) {
      const path = project(run, angle, dodge);
      assert.deepEqual([path.points[0].x, path.points[0].y], ports[i % 2]);
      assert.ok(path.hits.length, "turn should save at least one star");
      const next = resolve(run, path);
      assert.equal(new Set(next.stars).size, next.stars.length);
      assert.ok(next.stars.length > run.stars.length);
      assert.ok(next.charge >= 0);
      run = next;
    }
    assert.equal(run.state, "won");
    assert.equal(run.stars.length, levels[level].stars.length);
    assert.ok(run.round <= levels[level].turns);
    assert.equal(project(run, 10), null);
  }
});

test("eclipse: sightlines end on the moon and only a real crossing spends the shared dodge", () => {
  const [ray] = beams(levels[1]);
  const [mx, my, r] = levels[1].moons[0];
  assert.ok(
    Math.abs(Math.hypot(ray.x + ray.nx * ray.distance - mx, ray.y + ray.ny * ray.distance - my) - r) <
      1e-8,
  );
  const run = begin(1);
  const blocked = project(run, 35);
  assert.equal(blocked.end, "caught");
  assert.equal(blocked.spent, null);
  const safe = project(run, -10, true);
  assert.equal(safe.spent, null);
  assert.equal(resolve(run, safe).charge, 1);
  const dodged = project(run, 35, true);
  assert.ok(dodged.spent > 0);
  assert.ok(dodged.hits.length > blocked.hits.length);
  const next = resolve(run, dodged);
  assert.equal(next.charge, 0);
  assert.equal(project(next, 40, true).end, "caught");
});

test("eclipse: gravity bends a trajectory, expanding protection changes reach, and flight previews are pure", () => {
  const run = begin();
  const first = project(run, 35);
  const { x, y } = first.points[140];
  const ballisticY = ports[0][1] - (x - ports[0][0]) * Math.tan((35 * Math.PI) / 180);
  assert.ok(y > ballisticY + 15);
  assert.deepEqual(run, begin());
  assert.deepEqual(first, project(run, 35));
  const expanded = resolve(run, first);
  assert.ok(radius(expanded.stars.length) > radius(0));
  assert.ok(radius(50) <= 46);
  const last = begin(4);
  const crash = project(last, -18);
  assert.equal(crash.end, "moon");
  assert.ok(resolve(last, crash).stars.length >= 1);
});

test("eclipse: an exhausted run stays over and a retry restores all stars", () => {
  const initial = begin();
  let run = initial;
  for (let n = 0; n < levels[0].turns; n++) run = resolve(run, project(run, 0));
  assert.equal(run.state, "lost");
  assert.equal(project(run, 35), null);
  assert.equal(resolve(run, null), run);
  assert.deepEqual(begin(), initial);
});
