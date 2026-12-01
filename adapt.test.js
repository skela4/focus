import { test } from "node:test";
import assert from "node:assert/strict";
import { LEVELS, planFromTest, evaluate, logSet, saveTest } from "./logic.js";

const S = 2; // index of "Standard" in LEVELS
const plan = (o = {}) => ({ level: S, target: 10, hits: 0, done: 0, day: null, ...o });
const sets = (reps, rating = "good") => reps.map((r) => ({ reps: r, rating }));

test("levels ladder, standard at index 2", () => {
  assert.equal(LEVELS[S], "Standard"); assert.equal(LEVELS.length, 6);
});

// 1. test day
test("max 20 -> standard, target 15 (75%)", () => assert.deepEqual(planFromTest(20), plan({ target: 15 })));
test("max 8 -> standard, target 6", () => assert.equal(planFromTest(8).target, 6));
test("max 6 -> standard, target floored at 5", () => assert.equal(planFromTest(6).target, 5));
test("max 4 -> knee push-ups, target 5", () => assert.deepEqual(planFromTest(4), plan({ level: 1, target: 5 })));
test("max 1 -> incline, target 5", () => assert.deepEqual(planFromTest(1), plan({ level: 0, target: 5 })));
test("max 40 -> target capped at 15", () => assert.equal(planFromTest(40).target, 15));

// 2 + 4. progression after a 3-set session
test("all hit, good -> 1 hit, target unchanged", () => assert.deepEqual(evaluate(plan(), sets([10, 10, 11])), plan({ hits: 1 })));
test("second hit session in a row -> target +1, hits reset", () => assert.deepEqual(evaluate(plan({ hits: 1 }), sets([10, 10, 10])), plan({ target: 11 })));
test("all hit + easy -> +1 right away", () => assert.deepEqual(evaluate(plan(), sets([10, 10, 10], "easy")), plan({ target: 11 })));
test("missed a set -> hits reset, target same", () => assert.deepEqual(evaluate(plan({ hits: 1 }), sets([10, 9, 8])), plan()));
test("missed + hard -> target -1", () => assert.deepEqual(evaluate(plan(), sets([10, 8, 7], "hard")), plan({ target: 9 })));
test("hit + hard still counts as a hit", () => assert.deepEqual(evaluate(plan(), sets([10, 10, 10], "hard")), plan({ hits: 1 })));

// 3. variation ladder
test("past 15 -> next harder level at 8", () => assert.deepEqual(evaluate(plan({ target: 15 }), sets([15, 15, 15], "easy")), plan({ level: 3, target: 8 })));
test("top level stays capped at 15", () => assert.deepEqual(evaluate(plan({ level: 5, target: 15 }), sets([15, 15, 15], "easy")), plan({ level: 5, target: 15 })));
test("below 5 -> easier level at 12", () => assert.deepEqual(evaluate(plan({ target: 5 }), sets([4, 3, 3], "hard")), plan({ level: 1, target: 12 })));
test("lowest level floors at 5", () => assert.deepEqual(evaluate(plan({ level: 0, target: 5 }), sets([2, 2, 2], "hard")), plan({ level: 0, target: 5 })));

// wiring into state
const NOW = new Date(2026, 11, 1, 18, 0);
test("saveTest stores the test set and a plan", () => {
  const st = saveTest({ sets: [] }, 12, NOW);
  assert.deepEqual(st.sets, [{ reps: 12, at: NOW.toISOString(), test: true }]);
  assert.deepEqual(st.plan, plan({ target: 9 }));
});
test("logSet counts sets in the session, evaluates on the 3rd", () => {
  let st = { sets: [], plan: plan({ hits: 1 }) };
  st = logSet(st, 10, "good", NOW);
  assert.deepEqual(st.sets[0], { reps: 10, at: NOW.toISOString(), rating: "good", level: S });
  assert.equal(st.plan.done, 1);
  st = logSet(logSet(st, 10, "good", NOW), 10, "good", NOW);
  assert.equal(st.plan.done, 0); assert.equal(st.plan.target, 11); assert.equal(st.sets.length, 3);
});
test("logSet: unfinished session from another day is dropped", () => {
  let st = { sets: [], plan: plan({ done: 2, day: "old-day" }) };
  st = logSet(st, 10, "good", NOW);
  assert.equal(st.plan.done, 1);
});
test("logSet ignores 0 reps", () => {
  const st = { sets: [], plan: plan() };
  assert.equal(logSet(st, 0, "good", NOW), st);
});
test("logSet without a plan just logs", () => {
  const st = logSet({ sets: [] }, 7, "easy", NOW);
  assert.equal(st.sets.length, 1); assert.equal(st.plan, undefined);
});
import { dropLast } from "./logic.js";
test("dropLast keeps the plan", () => assert.deepEqual(dropLast({ sets: [{ reps: 1 }], plan: plan() }).plan, plan()));
