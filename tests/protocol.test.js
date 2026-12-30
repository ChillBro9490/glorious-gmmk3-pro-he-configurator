import assert from "node:assert/strict";
import test from "node:test";
import { frameChecksumIsValid, pollingFrame } from "../src/protocol.js";

test("8000 Hz polling frame az 1. profilra", () => {
  const frame = pollingFrame(0, 8000);
  assert.equal(frame.length, 64);
  assert.deepEqual([...frame.slice(0, 8)], [0x04, 0x00, 0x00, 0, 0, 0, 0, 0xfb]);
  assert.equal(frameChecksumIsValid(frame), true);
  assert.equal(frame.slice(8).every((byte) => byte === 0), true);
});

test("polling kódok és profilok ellenőrzése", () => {
  assert.equal(pollingFrame(2, 1000)[1], 2);
  assert.equal(pollingFrame(2, 1000)[2], 3);
  assert.throws(() => pollingFrame(3, 8000), RangeError);
  assert.throws(() => pollingFrame(0, 3000), RangeError);
});

test("sérült checksum nem érvényes", () => {
  const frame = pollingFrame(0, 8000);
  frame[7] ^= 1;
  assert.equal(frameChecksumIsValid(frame), false);
});
