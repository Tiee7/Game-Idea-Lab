import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CHAPTERS,
  SIZES,
  activeCrew,
  accuse,
  braceSegment,
  createRun,
  inferCandidates,
  interrogate,
  nextChapter,
  repairSegment,
  startRun,
  togglePause,
  validBatch,
  weldBatch,
} from "./furnacewhisper/game.js";

const workers = ["qin", "lan", "zhou", "yan"];

function revealAll(state) {
  for (const claim of state.chapter.claims) state = interrogate(state, claim.speaker);
  return state;
}

function weldFirstFreePair(state, crew = activeCrew(state).slice(0, 2)) {
  const free = state.chapter.edges.filter((edge) => !edge.built).map((edge) => edge.index);
  if (free.length < 2) return state;
  return weldBatch(state, free.slice(0, 2), crew);
}

function completeChapter(state) {
  for (let count = 0; count < SIZES[state.chapter.chapter] / 2; count++) {
    state = weldFirstFreePair(state);
    if (state.phase === "lost") return state;
  }
  const fault = state.chapter.edges.find((edge) => edge.faulty);
  if (fault) state = repairSegment(state, fault.index, activeCrew(state).slice(0, 2));
  return state;
}

test("furnacewhisper: the seed fixes a culprit and a uniquely solvable one-liar ledger", () => {
  for (let seed = 108; seed < 160; seed++) {
    const run = createRun(seed);
    assert.equal(run.culprit, createRun(seed).culprit);
    assert.equal(run.chapter.claims.length, 4);
    const all = run.chapter.claims.map((claim) => ({ ...claim, revealed: true }));
    const candidates = activeCrew(run).filter((candidate) => all.filter((claim) => !claim.possibleIds.includes(candidate)).length === 1);
    assert.deepEqual(candidates, [run.culprit], `seed ${seed}`);
  }
});

test("furnacewhisper: three remaining operators still produce one identifiable mole", () => {
  let run = startRun(createRun(108));
  const innocent = activeCrew(run).find((id) => id !== run.culprit);
  run = accuse(run, innocent);
  run = completeChapter(run);
  run = nextChapter(run);
  const all = run.chapter.claims.map((claim) => ({ ...claim, revealed: true }));
  const candidates = activeCrew(run).filter((candidate) => all.filter((claim) => !claim.possibleIds.includes(candidate)).length === 1);
  assert.deepEqual(candidates, [run.culprit]);
});

test("furnacewhisper: a paired operation needs two empty ring segments and two distinct active operators", () => {
  const run = startRun(createRun(108));
  assert.equal(validBatch(run, [0, 1], [workers[0], workers[1]]), true);
  assert.equal(validBatch(run, [0, 0], [workers[0], workers[1]]), false);
  assert.equal(validBatch(run, [0, 1], [workers[0], workers[0]]), false);
  assert.equal(weldBatch(run, [0, 1], [workers[0], workers[0]]), run);
  const next = weldBatch(run, [0, 1], [workers[0], workers[1]]);
  assert.equal(next.chapter.edges.filter((edge) => edge.built).length, 2);
  assert.equal(next.chapter.pressure, 1);
});

test("furnacewhisper: the second batch can reverse one segment without exposing the worker", () => {
  let run = startRun(createRun(108));
  run = weldBatch(run, [0, 1], [workers[0], workers[1]]);
  run = weldBatch(run, [2, 3], [workers[2], workers[3]]);
  const faulty = run.chapter.edges.filter((edge) => edge.faulty);
  assert.equal(faulty.length, 1);
  assert.equal(run.chapter.sabotageUsed, true);
  assert.equal(faulty[0].crew.length, 2);
  assert.ok(faulty[0].crew.includes(faulty[0].hiddenOperator));
  assert.equal(run.chapter.claims.filter((claim) => claim.revealed).length, 4);
  assert.equal(inferCandidates(run).includes(run.culprit), true);
});

test("furnacewhisper: inspection narrows statements and the inspector gets one free query", () => {
  let run = startRun(createRun(119));
  const first = run.chapter.claims.find((claim) => claim.speaker !== "lan").speaker;
  run = interrogate(run, first);
  assert.equal(run.chapter.pressure, 0);
  assert.equal(run.chapter.inspectorUsed, true);
  assert.ok(inferCandidates(run).length >= 1);
  assert.ok(inferCandidates(run).includes(run.culprit));
  run = interrogate(run, "lan");
  assert.equal(run.chapter.pressure, 1);
});

test("furnacewhisper: a braced segment absorbs the one scheduled tamper attempt", () => {
  let run = startRun(createRun(108));
  run = weldBatch(run, [0, 1], [workers[0], workers[1]]);
  run = braceSegment(run, 2);
  const pair = [run.culprit, activeCrew(run).find((id) => id !== run.culprit)];
  run = weldBatch(run, [2, 3], pair);
  assert.equal(run.chapter.edges.some((edge) => edge.faulty), false);
  assert.equal(run.chapter.sabotageUsed, false);
  assert.equal(run.chapter.protectedEdge, null);
});

test("furnacewhisper: repair clears a reversed conduit and an intact ring advances the floor", () => {
  let run = startRun(createRun(108));
  run = completeChapter(run);
  assert.equal(run.phase, "chapter-complete");
  assert.equal(run.chapter.size, 6);
  assert.equal(run.chapter.edges.every((edge) => edge.built && !edge.faulty), true);
  run = nextChapter(run);
  assert.equal(run.chapter.chapter, 1);
  assert.equal(run.chapter.size, 8);
  assert.equal(run.chapter.pressure, 0);
});

test("furnacewhisper: correct accusation removes the mole and stops later tampering", () => {
  let run = startRun(createRun(121));
  const mole = run.culprit;
  run = accuse(run, mole);
  assert.equal(run.caught, true);
  assert.equal(run.crew.find((member) => member.id === mole).active, false);
  run = weldBatch(run, [0, 1], activeCrew(run).slice(0, 2));
  run = weldBatch(run, [2, 3], activeCrew(run).slice(0, 2));
  assert.equal(run.chapter.edges.some((edge) => edge.faulty), false);
});

test("furnacewhisper: a wrong accusation costs an operator and a pressure step", () => {
  const run = startRun(createRun(108));
  const innocent = activeCrew(run).find((id) => id !== run.culprit);
  const next = accuse(run, innocent);
  assert.equal(next.mistakes, 1);
  assert.equal(next.crew.find((member) => member.id === innocent).active, false);
  assert.equal(activeCrew(next).length, 3);
  assert.equal(next.chapter.pressure, 1);
});

test("furnacewhisper: an extra action beyond the pressure limit stops the shift", () => {
  let run = startRun(createRun(133));
  run = { ...run, chapter: { ...run.chapter, pressure: run.chapter.pressureLimit, inspectorUsed: true } };
  run = interrogate(run, run.chapter.claims.find((claim) => !claim.revealed).speaker);
  assert.equal(run.phase, "lost");
  assert.match(run.message, /熔压/);
});

test("furnacewhisper: pause blocks paired operations until resumed", () => {
  let run = startRun(createRun(108));
  run = togglePause(run);
  assert.equal(run.paused, true);
  assert.equal(weldBatch(run, [0, 1], [workers[0], workers[1]]), run);
  run = togglePause(run);
  assert.equal(run.paused, false);
  assert.equal(weldBatch(run, [0, 1], [workers[0], workers[1]]).chapter.edges[0].built, true);
});

test("furnacewhisper: three expanding loops and a correct final accusation win", () => {
  let run = startRun(createRun(140));
  run = accuse(run, run.culprit);
  const observed = [];
  for (let chapter = 0; chapter < CHAPTERS; chapter++) {
    observed.push(run.chapter.size);
    run = completeChapter(run);
    if (chapter < CHAPTERS - 1) run = nextChapter(run);
  }
  assert.deepEqual(observed, SIZES);
  assert.equal(run.phase, "won");
});

test("furnacewhisper: invalid testimony and unbuilt repairs leave state untouched", () => {
  const run = startRun(createRun(108));
  assert.equal(interrogate(run, "missing"), run);
  assert.equal(repairSegment(run, 2, ["qin", "lan"]), run);
  assert.equal(accuse(run, "missing"), run);
});
