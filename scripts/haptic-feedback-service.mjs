export class HapticFeedbackService {
  isSupported() { return typeof globalThis.navigator?.vibrate === "function"; }
  vibrate(pattern) {
    try { return this.isSupported() ? globalThis.navigator.vibrate(pattern) : false; }
    catch (error) { console.debug("Mobile Companion | Haptic feedback unavailable", error); return false; }
  }
}
