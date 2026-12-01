import { test } from "node:test";
import assert from "node:assert/strict";
import { REST_S, restLabel, nextSession } from "./logic.js";

test("rest is 90 s", () => assert.equal(REST_S, 90));
test("restLabel formats m:ss", () => {
  assert.equal(restLabel(90), "1:30"); assert.equal(restLabel(9), "0:09"); assert.equal(restLabel(0), "0:00");
});
// training days Mon/Wed/Fri. Dec 2026: Mon 30 Nov, Tue 1, Wed 2, Fri 4, Sat 5, Mon 7
const D = (d) => new Date(2026, 11, d, 19, 0);
test("Tue -> Wed", () => assert.equal(nextSession(D(1)).getDate(), 2));
test("Wed (just trained) -> Fri", () => assert.equal(nextSession(D(2)).getDate(), 4));
test("Fri -> next Mon", () => assert.equal(nextSession(D(4)).getDate(), 7));
test("Sat -> Mon", () => assert.equal(nextSession(D(5)).getDate(), 7));
