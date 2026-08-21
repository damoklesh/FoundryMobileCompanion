import assert from "node:assert/strict";
import test from "node:test";
import { QuickActionStore } from "../scripts/quick-action-store.mjs";

function settings(initial = {}) {
  let value = initial;
  return { get: () => value, set: async (_module, _key, next) => { value = next; } };
}

test("QuickActionStore mantiene exactamente tres slots por actor y persiste intención estable", async () => {
  const store = new QuickActionStore({ settings: settings() });
  assert.equal(store.list("a").length, 3);
  await store.set("a", 1, { kind: "attack", itemId: "item", actionId: "action", name: "snapshot ignorado" });
  assert.deepEqual(store.list("a")[1], { kind: "attack", itemId: "item", actionId: "action" });
  await store.remove("a", 1);
  assert.equal(store.list("a")[1], null);
});
