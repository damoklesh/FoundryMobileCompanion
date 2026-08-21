const MODULE_ID = "dice-so-nice";

/** Frontera opcional con Dice So Nice. Nunca crea ni evalúa tiradas. */
export class Dice3DService {
  constructor({ gameRef = globalThis.game, logger = globalThis.console } = {}) {
    this.game = gameRef;
    this.logger = logger;
    this.logger?.debug?.("[Mobile Companion] Dice So Nice available:", this.isAvailable());
  }

  isAvailable() {
    return Boolean(
      this.game?.modules?.get?.(MODULE_ID)?.active
      && typeof this.game?.dice3d?.showForRoll === "function"
    );
  }

  async showRoll(roll) {
    if (!roll || !this.isAvailable()) return false;
    return Boolean(await this.game.dice3d.showForRoll(
      roll,
      this.game.user,
      true
    ));
  }

  /**
   * Publica una Roll una sola vez. Dice So Nice detecta el ChatMessage y anima
   * su misma Roll; no llamamos también a showForRoll para no duplicar el dado.
   */
  async publishRoll(roll, messageData, { animate = true } = {}) {
    if (!roll || typeof roll.toMessage !== "function") {
      throw new TypeError("Dice3DService necesita una Roll publicable.");
    }

    const available = this.isAvailable();
    const dice3d = this.game?.dice3d;
    const previousHookState = dice3d?.messageHookDisabled;
    if (available && !animate) dice3d.messageHookDisabled = true;

    let message;
    try {
      message = await roll.toMessage(messageData);
    } finally {
      if (available && !animate) dice3d.messageHookDisabled = previousHookState ?? false;
    }

    if (available && animate && message?.id && typeof dice3d.waitFor3DAnimationByMessageID === "function") {
      try {
        await dice3d.waitFor3DAnimationByMessageID(message.id);
      } catch (error) {
        this.logger?.warn?.("[Mobile Companion] Dice So Nice animation wait failed", error);
      }
    }
    return message;
  }
}
