import { test } from "node:test";
import assert from "node:assert/strict";
import { STUDY_KEY, newStudyPlan, studyEvaluate, studyLog, loadStudy } from "./logic.js";

test("key", () => assert.equal(STUDY_KEY, "study.v1"));
test("start plan", () => assert.deepEqual(newStudyPlan(), { block: 15, blocks: 2, easy: 0 }));
test("one easy: no change yet", () =>
  assert.deepEqual(studyEvaluate({ block: 15, blocks: 2, easy: 0 }, "easy"), { block: 15, blocks: 2, easy: 1 }));
test("two easy: +5 min", () =>
  assert.deepEqual(studyEvaluate({ block: 15, blocks: 2, easy: 1 }, "easy"), { block: 20, blocks: 2, easy: 0 }));
test("easy at 25: extra block", () =>
  assert.deepEqual(studyEvaluate({ block: 25, blocks: 2, easy: 1 }, "easy"), { block: 25, blocks: 3, easy: 0 }));
test("blocks capped at 4", () =>
  assert.deepEqual(studyEvaluate({ block: 25, blocks: 4, easy: 1 }, "easy"), { block: 25, blocks: 4, easy: 0 }));
test("good resets easy", () =>
  assert.deepEqual(studyEvaluate({ block: 20, blocks: 2, easy: 1 }, "good"), { block: 20, blocks: 2, easy: 0 }));
test("hard: -5", () =>
  assert.deepEqual(studyEvaluate({ block: 20, blocks: 2, easy: 0 }, "hard"), { block: 15, blocks: 2, easy: 0 }));
test("hard at 10 drops a block", () =>
  assert.deepEqual(studyEvaluate({ block: 10, blocks: 3, easy: 0 }, "hard"), { block: 10, blocks: 2, easy: 0 }));
test("hard floor", () =>
  assert.deepEqual(studyEvaluate({ block: 10, blocks: 2, easy: 0 }, "hard"), { block: 10, blocks: 2, easy: 0 }));
test("log a session", () => {
  const s = studyLog({ plan: newStudyPlan(), log: [] }, { minutes: 30, items: 5, rating: "good" }, new Date("2026-12-02T18:00:00Z"));
  assert.deepEqual(s.log, [{ t: "2026-12-02T18:00:00.000Z", minutes: 30, items: 5, rating: "good" }]);
  assert.deepEqual(s.plan, { block: 15, blocks: 2, easy: 0 });
});
test("load: empty storage gives fresh state, push data untouched", () => {
  const store = { "push.v1": "{}", getItem(k) { return this[k] ?? null; } };
  assert.deepEqual(loadStudy(store), { plan: { block: 15, blocks: 2, easy: 0 }, log: [] });
});
