import { test } from "node:test";
import assert from "node:assert/strict";
import { KEY, load, save, endSet, dropLast, stats } from "./logic.js";

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };

test("load on empty storage gives no sets", () => assert.deepEqual(load(mem()), { sets: [] }));
test("load on corrupt json gives no sets", () => { const s = mem(); s.setItem(KEY, "{oops"); assert.deepEqual(load(s), { sets: [] }); });
test("save then load round-trips", () => {
  const s = mem(); const st = { sets: [{ reps: 5, at: "2026-12-01T10:00:00.000Z" }] };
  save(s, st); assert.deepEqual(load(s), st);
});
test("endSet ignores 0 reps", () => assert.deepEqual(endSet({ sets: [] }, 0), { sets: [] }));
test("endSet appends reps + ISO time, does not mutate", () => {
  const a = { sets: [] }; const now = new Date(2026, 11, 1, 18, 0);
  const b = endSet(a, 12, now);
  assert.deepEqual(b, { sets: [{ reps: 12, at: now.toISOString() }] }); assert.equal(a.sets.length, 0);
});
test("dropLast removes the last set", () => {
  assert.deepEqual(dropLast({ sets: [{ reps: 1, at: "x" }, { reps: 2, at: "y" }] }), { sets: [{ reps: 1, at: "x" }] });
  assert.deepEqual(dropLast({ sets: [] }), { sets: [] });
});
test("stats splits today from older days (local time)", () => {
  const now = new Date(2026, 11, 1, 20, 0);
  const st = { sets: [
    { reps: 30, at: new Date(2026, 10, 30, 9, 0).toISOString() },
    { reps: 10, at: new Date(2026, 11, 1, 8, 0).toISOString() },
    { reps: 15, at: new Date(2026, 11, 1, 19, 0).toISOString() },
  ] };
  const s = stats(st, now);
  assert.equal(s.todaySets, 2); assert.equal(s.todayReps, 25);
  assert.equal(s.best, 30); assert.equal(s.allReps, 55); assert.equal(s.today.length, 2);
});
