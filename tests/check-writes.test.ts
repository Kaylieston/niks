import test from "node:test";
import assert from "node:assert/strict";
import { CheckWrites } from "../lib/check-writes";

function deferred() {
  let resolve!: () => void;
  let reject!: () => void;
  const promise = new Promise<void>((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
}

test("rapid writes persist in intent order and only a final failure rolls back", async () => {
  for (const firstSucceeds of [false, true]) {
    const queue = new CheckWrites();
    const first = deferred();
    const second = deferred();
    const calls: boolean[] = [];
    const rollbacks: boolean[] = [];
    const save = (next: boolean, result: Promise<void>) => () => { calls.push(next); return result; };
    const firstWrite = queue.write("a", false, true, save(true, first.promise), (v) => rollbacks.push(v));
    const lastWrite = queue.write("a", true, false, save(false, second.promise), (v) => rollbacks.push(v));
    await Promise.resolve();
    assert.deepEqual(calls, [true]);
    if (firstSucceeds) first.resolve(); else first.reject();
    await firstWrite;
    assert.deepEqual(rollbacks, []);
    assert.deepEqual(calls, [true, false]);
    second.reject();
    await lastWrite;
    assert.deepEqual(rollbacks, [firstSucceeds]);
  }
});

test("one blocked check leaves other checks writable", async () => {
  const queue = new CheckWrites();
  const first = deferred();
  const pending = queue.write("a", false, true, () => first.promise, () => assert.fail());
  await queue.write("b", false, true, async () => true, () => assert.fail());
  first.resolve();
  await pending;
});
