import assert from "node:assert/strict";
import test from "node:test";

import { MobileLightweightModeService } from "../scripts/mobile-lightweight-mode-service.mjs";

function fixture({ noCanvas = false, persist = true, setError = null } = {}) {
  let value = noCanvas;
  const sets = [];
  const reloads = [];
  const messages = [];
  const storage = new Map();
  const service = new MobileLightweightModeService({
    settings: {
      get: (namespace, key) => namespace === "core" && key === "noCanvas" ? value : undefined,
      set: async (namespace, key, next) => {
        sets.push([namespace, key, next]);
        if (setError) throw setError;
        if (persist) value = next;
        return next;
      }
    },
    notifications: {
      info: (message) => messages.push(["info", message]),
      error: (message) => messages.push(["error", message])
    },
    location: { reload: () => reloads.push("reload") },
    sessionStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, item) => storage.set(key, item),
      removeItem: (key) => storage.delete(key)
    },
    localize: (key) => key
  });
  return { service, sets, reloads, messages, value: () => value };
}

test("activa core.noCanvas y recarga una vez en la primera conexión móvil", async () => {
  const state = fixture();
  const result = await state.service.ensure({ mobileMode: true, enabled: true });
  assert.deepEqual(state.sets, [["core", "noCanvas", true]]);
  assert.equal(state.value(), true);
  assert.deepEqual(state.reloads, ["reload"]);
  assert.equal(result.reloading, true);

  const nextLoad = await state.service.ensure({ mobileMode: true, enabled: true });
  assert.equal(nextLoad.status, "active");
  assert.equal(state.reloads.length, 1);
  assert.equal(state.sets.length, 1);
});

test("no modifica core.noCanvas en escritorio", async () => {
  const state = fixture();
  const result = await state.service.ensure({ mobileMode: false, enabled: true });
  assert.equal(result.status, "desktop");
  assert.deepEqual(state.sets, []);
  assert.deepEqual(state.reloads, []);
});

test("el guard de sesión impide un bucle si el setting no se refleja tras recargar", async () => {
  const state = fixture({ persist: false });
  await state.service.ensure({ mobileMode: true, enabled: true });
  const second = await state.service.ensure({ mobileMode: true, enabled: true });
  assert.equal(second.status, "guarded");
  assert.equal(state.sets.length, 1);
  assert.equal(state.reloads.length, 1);
});

test("el opt-out cliente permite restaurar y mantener el canvas", async () => {
  const state = fixture({ noCanvas: true });
  const restored = await state.service.restore();
  assert.equal(restored.status, "restored");
  assert.equal(state.value(), false);
  assert.deepEqual(state.reloads, ["reload"]);

  const optedOut = await state.service.ensure({ mobileMode: true, enabled: false });
  assert.equal(optedOut.status, "disabled");
  assert.equal(state.sets.length, 1);
  assert.equal(state.reloads.length, 1);
});

test("un error del setting no recarga ni bloquea el arranque", async () => {
  const previousError = console.error;
  console.error = () => {};
  try {
    const state = fixture({ setError: new Error("storage denied") });
    const result = await state.service.ensure({ mobileMode: true, enabled: true });
    assert.equal(result.status, "error");
    assert.equal(result.reloading, false);
    assert.deepEqual(state.reloads, []);
    assert.equal(state.messages.at(-1)[0], "error");
  } finally {
    console.error = previousError;
  }
});
