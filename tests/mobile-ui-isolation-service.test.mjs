import assert from "node:assert/strict";
import test from "node:test";

import {
  MOBILE_COMPANION_MODE_CLASS,
  MobileUiIsolationService
} from "../scripts/mobile-ui-isolation-service.mjs";

function fixture(initial = []) {
  const classes = new Set(initial);
  const service = new MobileUiIsolationService({
    document: {
      body: {
        classList: {
          add: (...names) => names.forEach((name) => classes.add(name)),
          remove: (...names) => names.forEach((name) => classes.delete(name)),
          contains: (name) => classes.has(name)
        }
      }
    }
  });
  return { classes, service };
}

test("activa una clase global estable y elimina el nombre legado", () => {
  const { classes, service } = fixture(["mobile-companion-active", "foundry-ready"]);

  assert.equal(service.applyMobileMode(), true);
  assert.equal(service.isMobileMode(), true);
  assert.equal(classes.has(MOBILE_COMPANION_MODE_CLASS), true);
  assert.equal(classes.has("mobile-companion-active"), false);
  assert.equal(classes.has("foundry-ready"), true, "no altera clases propiedad de Foundry");
});

test("restaura desktop y sync es idempotente tras recargas o rerenders", () => {
  const { classes, service } = fixture();

  service.sync(true);
  service.sync(true);
  assert.deepEqual([...classes], [MOBILE_COMPANION_MODE_CLASS]);

  service.sync(false);
  service.sync(false);
  assert.equal(service.isMobileMode(), false);
  assert.deepEqual([...classes], []);
});

test("un documento no disponible no bloquea el arranque", () => {
  const service = new MobileUiIsolationService({ document: null });
  assert.equal(service.applyMobileMode(), false);
  assert.equal(service.removeMobileMode(), false);
  assert.equal(service.isMobileMode(), false);
});
