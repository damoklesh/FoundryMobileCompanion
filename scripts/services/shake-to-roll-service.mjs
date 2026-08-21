export const SHAKE_THRESHOLD = 12;
export const SHAKE_COOLDOWN = 1800;

function localize(key, fallback) {
  const value = globalThis.game?.i18n?.localize?.(key);
  return value && value !== key ? value : fallback;
}

/** Detector efímero de movimiento. No conoce Foundry Roll, PF1 ni Dice So Nice. */
export class ShakeToRollService {
  constructor({
    windowRef = globalThis.window,
    documentRef = globalThis.document,
    navigatorRef = globalThis.navigator,
    threshold = SHAKE_THRESHOLD,
    cooldown = SHAKE_COOLDOWN,
    now = () => Date.now(),
    setTimeoutFn = globalThis.setTimeout,
    clearTimeoutFn = globalThis.clearTimeout,
    trigger = null,
    onStateChange = null,
    notifications = globalThis.ui?.notifications,
    logger = globalThis.console
  } = {}) {
    this.window = windowRef;
    this.document = documentRef;
    this.navigator = navigatorRef;
    this.threshold = threshold;
    this.cooldown = cooldown;
    this.now = now;
    this.setTimeoutFn = setTimeoutFn;
    this.clearTimeoutFn = clearTimeoutFn;
    this.trigger = trigger;
    this.onStateChange = onStateChange;
    this.notifications = notifications;
    this.logger = logger;
    this.enabled = false;
    this.state = "disabled";
    this.previousMagnitude = null;
    this.lastShake = -Infinity;
    this.cooldownTimer = null;
    this.onMotion = this.onMotion.bind(this);
    this.onVisibilityChange = this.onVisibilityChange.bind(this);
  }

  setTrigger(trigger) {
    this.trigger = trigger;
  }

  setStateChange(onStateChange) {
    this.onStateChange = onStateChange;
  }

  async enable() {
    if (this.enabled) return true;
    if (!this.window || !("DeviceMotionEvent" in this.window)) {
      this.notifications?.warn?.(localize(
        "MOBILE_COMPANION.Shake.Unsupported",
        "Este dispositivo no soporta sensores de movimiento."
      ));
      this.#setState("unsupported");
      return false;
    }
    if (this.window.isSecureContext === false) {
      this.notifications?.warn?.(localize(
        "MOBILE_COMPANION.Shake.RequiresHttps",
        "Shake to Roll necesita una conexión HTTPS segura."
      ));
      this.#setState("insecure");
      return false;
    }

    const MotionEvent = this.window.DeviceMotionEvent;
    try {
      if (typeof MotionEvent?.requestPermission === "function") {
        const permission = await MotionEvent.requestPermission();
        if (permission !== "granted") {
          this.notifications?.warn?.(localize(
            "MOBILE_COMPANION.Shake.PermissionDenied",
            "Permiso de movimiento denegado."
          ));
          this.#setState("denied");
          return false;
        }
      }
    } catch (error) {
      this.logger?.warn?.("[Mobile Companion] Motion permission failed", error);
      this.notifications?.warn?.(localize(
        "MOBILE_COMPANION.Shake.PermissionDenied",
        "Permiso de movimiento denegado."
      ));
      this.#setState("denied");
      return false;
    }

    this.window.addEventListener("devicemotion", this.onMotion);
    this.document?.addEventListener?.("visibilitychange", this.onVisibilityChange);
    this.enabled = true;
    this.previousMagnitude = null;
    this.#setState(this.#pageVisible() ? "ready" : "suspended");
    return true;
  }

  disable() {
    this.window?.removeEventListener?.("devicemotion", this.onMotion);
    this.document?.removeEventListener?.("visibilitychange", this.onVisibilityChange);
    if (this.cooldownTimer !== null) this.clearTimeoutFn?.(this.cooldownTimer);
    this.cooldownTimer = null;
    this.enabled = false;
    this.previousMagnitude = null;
    this.#setState("disabled");
  }

  async onMotion(event) {
    if (!this.enabled || this.state !== "ready" || !this.#pageVisible()) return false;
    const { x, y, z } = event?.accelerationIncludingGravity ?? {};
    if ([x, y, z].some((value) => value == null || !Number.isFinite(Number(value)))) return false;

    const magnitude = Math.sqrt((Number(x) ** 2) + (Number(y) ** 2) + (Number(z) ** 2));
    const delta = this.previousMagnitude == null
      ? 0
      : Math.abs(magnitude - this.previousMagnitude);
    this.previousMagnitude = magnitude;
    this.logger?.debug?.("[Mobile Companion] motion:", { magnitude, delta });

    const detectedAt = this.now();
    if (delta <= this.threshold || detectedAt - this.lastShake <= this.cooldown) return false;
    this.lastShake = detectedAt;
    this.logger?.debug?.("[Mobile Companion] SHAKE DETECTED");
    try {
      this.navigator?.vibrate?.(40);
    } catch (error) {
      this.logger?.debug?.("[Mobile Companion] Haptic feedback unavailable", error);
    }
    this.#setState("rolling");

    try {
      await this.trigger?.();
    } catch (error) {
      this.logger?.error?.("[Mobile Companion] Shake roll failed", error);
      this.notifications?.error?.(error?.message ?? localize(
        "MOBILE_COMPANION.Shake.RollFailed",
        "No se pudo completar la tirada por movimiento."
      ));
    } finally {
      if (this.enabled && this.#pageVisible()) {
        this.#setState("cooldown");
        this.cooldownTimer = this.setTimeoutFn?.(() => {
          this.cooldownTimer = null;
          if (this.enabled && this.#pageVisible()) this.#setState("ready");
        }, this.cooldown) ?? null;
      } else if (this.enabled) {
        this.#setState("suspended");
      }
    }
    return true;
  }

  onVisibilityChange() {
    if (!this.enabled) return;
    this.previousMagnitude = null;
    if (!this.#pageVisible()) {
      if (this.cooldownTimer !== null) this.clearTimeoutFn?.(this.cooldownTimer);
      this.cooldownTimer = null;
      this.#setState("suspended");
    } else {
      this.#setState("ready");
    }
  }

  #pageVisible() {
    return !this.document?.visibilityState || this.document.visibilityState === "visible";
  }

  #setState(state) {
    if (this.state === state) return;
    this.state = state;
    try {
      const changed = this.onStateChange?.(state);
      changed?.catch?.((error) => this.logger?.warn?.("[Mobile Companion] Shake UI update failed", error));
    } catch (error) {
      this.logger?.warn?.("[Mobile Companion] Shake UI update failed", error);
    }
  }
}
