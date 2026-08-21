import assert from "node:assert/strict";
import test from "node:test";

import { ShakeToRollService } from "../scripts/services/shake-to-roll-service.mjs";

function eventTarget(extra = {}) {
  const listeners = new Map();
  return {
    ...extra,
    listeners,
    addEventListener(type, listener) { listeners.set(type, listener); },
    removeEventListener(type, listener) {
      if (listeners.get(type) === listener) listeners.delete(type);
    }
  };
}

function fixture({ permission = "granted", secure = true } = {}) {
  let now = 2000;
  const timers = [];
  const notifications = [];
  const states = [];
  const triggers = [];
  let permissionRequests = 0;
  class MotionEvent {}
  MotionEvent.requestPermission = async () => {
    permissionRequests += 1;
    return permission;
  };
  const windowRef = eventTarget({ DeviceMotionEvent: MotionEvent, isSecureContext: secure });
  const documentRef = eventTarget({ visibilityState: "visible" });
  const vibrations = [];
  const service = new ShakeToRollService({
    windowRef,
    documentRef,
    navigatorRef: { vibrate: (duration) => vibrations.push(duration) },
    now: () => now,
    setTimeoutFn: (callback, delay) => {
      timers.push({ callback, delay });
      return timers.length;
    },
    clearTimeoutFn: () => {},
    trigger: async () => triggers.push("roll"),
    onStateChange: (state) => states.push(state),
    notifications: {
      warn: (message) => notifications.push(["warn", message]),
      error: (message) => notifications.push(["error", message])
    },
    logger: { debug: () => {}, warn: () => {}, error: () => {} }
  });
  return {
    service, windowRef, documentRef, timers, notifications, states, triggers, vibrations,
    permissionRequests: () => permissionRequests,
    advance: (milliseconds) => { now += milliseconds; }
  };
}

test("solicita permiso desde enable y registra un único listener", async () => {
  const { service, windowRef, documentRef, permissionRequests } = fixture();
  assert.equal(await service.enable(), true);
  assert.equal(permissionRequests(), 1);
  assert.equal(service.state, "ready");
  assert.equal(windowRef.listeners.has("devicemotion"), true);
  assert.equal(documentRef.listeners.has("visibilitychange"), true);
  assert.equal(await service.enable(), true);
  assert.equal(permissionRequests(), 1);
});

test("un shake claro produce una tirada, vibración y cooldown sin repeticiones", async () => {
  const { service, timers, triggers, vibrations } = fixture();
  await service.enable();
  assert.equal(await service.onMotion({ accelerationIncludingGravity: { x: 0, y: 0, z: 9.8 } }), false);
  assert.equal(await service.onMotion({ accelerationIncludingGravity: { x: 25, y: 0, z: 0 } }), true);
  assert.deepEqual(triggers, ["roll"]);
  assert.deepEqual(vibrations, [40]);
  assert.equal(service.state, "cooldown");
  assert.equal(timers[0].delay, 1800);
  assert.equal(await service.onMotion({ accelerationIncludingGravity: { x: 0, y: 0, z: 9.8 } }), false);
  assert.deepEqual(triggers, ["roll"]);
  timers[0].callback();
  assert.equal(service.state, "ready");
});

test("suspende sensores al ocultar la página y los elimina al desactivar", async () => {
  const { service, windowRef, documentRef, triggers } = fixture();
  await service.enable();
  documentRef.visibilityState = "hidden";
  service.onVisibilityChange();
  assert.equal(service.state, "suspended");
  await service.onMotion({ accelerationIncludingGravity: { x: 25, y: 0, z: 0 } });
  assert.deepEqual(triggers, []);
  documentRef.visibilityState = "visible";
  service.onVisibilityChange();
  assert.equal(service.state, "ready");
  service.disable();
  assert.equal(service.state, "disabled");
  assert.equal(windowRef.listeners.has("devicemotion"), false);
  assert.equal(documentRef.listeners.has("visibilitychange"), false);
});

test("deniega activación sin permiso, soporte o HTTPS", async () => {
  const denied = fixture({ permission: "denied" });
  assert.equal(await denied.service.enable(), false);
  assert.equal(denied.service.state, "denied");

  const insecure = fixture({ secure: false });
  assert.equal(await insecure.service.enable(), false);
  assert.equal(insecure.service.state, "insecure");

  const unsupportedWindow = eventTarget({ isSecureContext: true });
  const unsupported = new ShakeToRollService({
    windowRef: unsupportedWindow,
    notifications: { warn: () => {} },
    logger: { warn: () => {} }
  });
  assert.equal(await unsupported.enable(), false);
  assert.equal(unsupported.state, "unsupported");
});
