const MODULE_ID = "mobile-companion";
const CORE_NAMESPACE = "core";
const NO_CANVAS_KEY = "noCanvas";
const RELOAD_GUARD_KEY = `${MODULE_ID}.noCanvasReloadPending`;

function fallbackLocalize(key) {
  const messages = {
    "MOBILE_COMPANION.Lightweight.Activating": "Mobile Companion: activando modo ligero...",
    "MOBILE_COMPANION.Lightweight.Restoring": "Mobile Companion: restaurando el canvas...",
    "MOBILE_COMPANION.Lightweight.Error": "Mobile Companion no pudo cambiar el modo del canvas."
  };
  return messages[key] ?? key;
}

/**
 * Gestiona únicamente el setting cliente core.noCanvas y sus recargas.
 * No conoce la aplicación, PF1 ni ningún documento de Foundry.
 */
export class MobileLightweightModeService {
  constructor({
    settings = globalThis.game?.settings,
    notifications = globalThis.ui?.notifications,
    location = globalThis.window?.location,
    sessionStorage = globalThis.window?.sessionStorage,
    localize = (key) => globalThis.game?.i18n?.localize?.(key) ?? fallbackLocalize(key)
  } = {}) {
    this.settings = settings;
    this.notifications = notifications;
    this.location = location;
    this.sessionStorage = sessionStorage;
    this.localize = localize;
  }

  async ensure({ mobileMode, enabled = true } = {}) {
    if (!mobileMode) return { status: "desktop", reloading: false };
    if (!enabled) return { status: "disabled", reloading: false };
    if (!this.settings) return { status: "unavailable", reloading: false };

    if (Boolean(this.settings.get(CORE_NAMESPACE, NO_CANVAS_KEY))) {
      this.#removeReloadGuard();
      return { status: "active", reloading: false };
    }

    // Si la recarga anterior no reflejó el setting, no volvemos a recargar en esta sesión.
    if (this.#hasReloadGuard()) return { status: "guarded", reloading: false };

    try {
      await this.settings.set(CORE_NAMESPACE, NO_CANVAS_KEY, true);
      this.#setReloadGuard();
      this.notifications?.info?.(this.localize("MOBILE_COMPANION.Lightweight.Activating"));
      this.location?.reload?.();
      return { status: "activated", reloading: true };
    } catch (error) {
      console.error("Mobile Companion | No se pudo activar core.noCanvas", error);
      this.notifications?.error?.(this.localize("MOBILE_COMPANION.Lightweight.Error"));
      return { status: "error", reloading: false, error };
    }
  }

  async restore() {
    this.#removeReloadGuard();
    if (!this.settings || !Boolean(this.settings.get(CORE_NAMESPACE, NO_CANVAS_KEY))) {
      return { status: "inactive", reloading: false };
    }

    try {
      await this.settings.set(CORE_NAMESPACE, NO_CANVAS_KEY, false);
      this.notifications?.info?.(this.localize("MOBILE_COMPANION.Lightweight.Restoring"));
      this.location?.reload?.();
      return { status: "restored", reloading: true };
    } catch (error) {
      console.error("Mobile Companion | No se pudo restaurar core.noCanvas", error);
      this.notifications?.error?.(this.localize("MOBILE_COMPANION.Lightweight.Error"));
      return { status: "error", reloading: false, error };
    }
  }

  #hasReloadGuard() {
    try {
      return this.sessionStorage?.getItem?.(RELOAD_GUARD_KEY) === "1";
    } catch {
      return false;
    }
  }

  #setReloadGuard() {
    try {
      this.sessionStorage?.setItem?.(RELOAD_GUARD_KEY, "1");
    } catch {
      // El guard es una defensa adicional; core.noCanvas sigue evitando el bucle normal.
    }
  }

  #removeReloadGuard() {
    try {
      this.sessionStorage?.removeItem?.(RELOAD_GUARD_KEY);
    } catch {
      // Un storage bloqueado no impide usar el setting nativo de Foundry.
    }
  }
}
