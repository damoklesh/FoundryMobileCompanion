import assert from "node:assert/strict";
import test from "node:test";
import { PortraitStateService, normalizePortraitThresholds } from "../scripts/portrait-state-service.mjs";
import { PortraitVariantResolver } from "../scripts/portrait-variant-resolver.mjs";

test("PortraitStateService aplica prioridad de estados y HP", () => {
  assert.equal(PortraitStateService.resolve({ currentHp: 50, maxHp: 100 }), "normal");
  assert.equal(PortraitStateService.resolve({ currentHp: 49, maxHp: 100 }), "wounded");
  assert.equal(PortraitStateService.resolve({ currentHp: 20, maxHp: 100 }), "wounded");
  assert.equal(PortraitStateService.resolve({ currentHp: 19, maxHp: 100 }), "critical");
  assert.equal(PortraitStateService.resolve({ currentHp: 1, maxHp: 100, tags: ["fear", "fatigue"] }), "fear");
  assert.equal(PortraitStateService.resolve({ currentHp: 1, maxHp: 100, tags: ["unconscious", "fear"] }), "unconscious");
  assert.equal(PortraitStateService.resolve({ currentHp: 1, maxHp: 100, tags: ["dead", "unconscious"] }), "dead");
  assert.equal(PortraitStateService.resolve({ currentHp: null, maxHp: 0, tags: ["fatigue"] }), "fatigue");
});

test("PortraitStateService valida thresholds y no divide con maxHp cero", () => {
  assert.deepEqual(normalizePortraitThresholds({ wounded: 0.6, critical: 0.1 }), { wounded: 0.6, critical: 0.1 });
  assert.throws(() => normalizePortraitThresholds({ wounded: 0.2, critical: 0.3 }));
  assert.equal(PortraitStateService.resolve({ currentHp: 0, maxHp: 0 }), "normal");
});

test("PortraitVariantResolver hace fallback específico, normal y actor", () => {
  assert.equal(PortraitVariantResolver.resolve({ state: "critical", actorImage: "actor.webp", variants: { critical: "crit.webp" } }), "crit.webp");
  assert.equal(PortraitVariantResolver.resolve({ state: "fear", actorImage: "actor.webp", variants: { normal: "normal.webp" } }), "normal.webp");
  assert.equal(PortraitVariantResolver.resolve({ state: "fear", actorImage: "actor.webp", variants: {} }), "actor.webp");
});
