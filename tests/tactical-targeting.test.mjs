import assert from "node:assert/strict";
import test from "node:test";
import { FoundryTokenTargetingService } from "../scripts/foundry-token-targeting-service.mjs";

function fixture() {
  const calls = [];
  const enemy = { id: "enemy", setTarget: (value, options) => calls.push([value, options]) };
  const scene = { tokens: [{ id: "enemy", object: enemy }] };
  const gameRef = { user: { targets: new Set([enemy]) }, scenes: { current: scene } };
  const canvasRef = () => ({ ready: true, tokens: {} });
  return { calls, service: new FoundryTokenTargetingService({ gameRef, canvasRef, hooksRef: null }) };
}

test("FoundryTokenTargetingService gestiona targets nativos sin flags", () => {
  const { calls, service } = fixture();
  assert.deepEqual(service.getTargetTokenIds(), ["enemy"]);
  service.release("enemy");
  service.acquire("enemy");
  service.replaceWith("enemy");
  assert.equal(calls.length, 3);
  assert.deepEqual(calls[2], [true, { releaseOthers: true }]);
  assert.equal(service.getState().native, true);
});

test("targeting no se declara soportado sin Canvas y no inventa estado nativo", () => {
  const gameRef = { user: { targets: new Set() }, scenes: { current: { tokens: [] } } };
  const service = new FoundryTokenTargetingService({ gameRef, canvasRef: () => ({ ready: false }), hooksRef: null });
  assert.equal(service.getState().supported, false);
  assert.equal(service.acquire("missing"), false);
});
