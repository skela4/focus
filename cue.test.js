import { test } from "node:test";
import assert from "node:assert/strict";
import { repCue } from "./logic.js";

test("below target -> no sound", () => assert.equal(repCue(10, 11), null));
test("exactly target -> target ding", () => assert.equal(repCue(11, 11), "target"));
test("past target -> bonus beep", () => assert.equal(repCue(12, 11), "bonus"));
test("no plan (test day) -> no sound", () => assert.equal(repCue(30, null), null));
