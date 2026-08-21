import { CombatTurnOverlay } from "./combat-turn-overlay.mjs";
import { HapticFeedbackService } from "./haptic-feedback-service.mjs";

export class CombatCueService {
  constructor({ overlay = new CombatTurnOverlay(), haptics = new HapticFeedbackService(), enableHaptics = () => true, enableOverlay = () => true } = {}) {
    this.overlay = overlay; this.haptics = haptics; this.enableHaptics = enableHaptics; this.enableOverlay = enableOverlay; this.lastCueKey = null; this.initialized = false;
  }
  handleTransition(previous, current) {
    const phase = current?.phase;
    const cueKey = current?.cueKey;
    if (!this.initialized) { this.initialized = true; this.lastCueKey = cueKey; return; }
    if (!cueKey || !["upNext", "activeTurn"].includes(phase) || cueKey === this.lastCueKey) return;
    this.lastCueKey = cueKey;
    if (this.enableOverlay()) this.overlay.show(phase);
    if (this.enableHaptics()) this.haptics.vibrate(phase === "activeTurn" ? [80, 50, 120] : [45, 45, 45]);
  }
  destroy() { this.overlay.destroy?.(); }
}
