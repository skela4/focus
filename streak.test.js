import { test } from "node:test";
import assert from "node:assert/strict";
import { streak } from "./logic.js";

const at = (y, m, d, h = 12) => ({ reps: 10, at: new Date(y, m, d, h).toISOString() });
const NOW = new Date(2026, 11, 1, 20, 0); // Dec 1 2026, local time

test("no sets -> streak 0", () => assert.equal(streak({ sets: [] }, NOW), 0));
test("only today -> 1", () => assert.equal(streak({ sets: [at(2026, 11, 1)] }, NOW), 1));
test("today + yesterday + day before -> 3", () =>
  assert.equal(streak({ sets: [at(2026, 10, 29), at(2026, 10, 30), at(2026, 11, 1)] }, NOW), 3));
test("several sets on one day count once", () =>
  assert.equal(streak({ sets: [at(2026, 11, 1, 8), at(2026, 11, 1, 19), at(2026, 10, 30)] }, NOW), 2));
test("gap breaks the streak", () =>
  assert.equal(streak({ sets: [at(2026, 10, 28), at(2026, 10, 30), at(2026, 11, 1)] }, NOW), 2));
test("nothing yet today but yesterday done -> streak still alive", () =>
  assert.equal(streak({ sets: [at(2026, 10, 29), at(2026, 10, 30)] }, NOW), 2));
test("last set 2 days ago -> 0", () => assert.equal(streak({ sets: [at(2026, 10, 29)] }, NOW), 0));
test("crosses month boundary (Nov 30 -> Dec 1)", () =>
  assert.equal(streak({ sets: [at(2026, 10, 30, 23), at(2026, 11, 1, 0)] }, NOW), 2));
