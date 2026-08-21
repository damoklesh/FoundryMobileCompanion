function speakerFor(actor, ChatMessageClass) {
  const implementation = ChatMessageClass?.implementation ?? ChatMessageClass;
  const getSpeaker = implementation?.getSpeaker;
  return typeof getSpeaker === "function"
    ? getSpeaker.call(implementation, { actor })
    : { actor: actor.id, alias: actor.name };
}

/** Ejecuta exactamente una Roll genérica y publica esa misma instancia. */
export class ShakeRoll {
  constructor(actor, {
    RollClass = globalThis.Roll,
    ChatMessageClass = globalThis.ChatMessage,
    dice3dService = null,
    enable3dDice = () => true,
    logger = globalThis.console
  } = {}) {
    if (!actor) throw new TypeError("ShakeRoll necesita el Actor asignado.");
    this.actor = actor;
    this.RollClass = RollClass;
    this.ChatMessageClass = ChatMessageClass;
    this.dice3d = dice3dService;
    this.enable3dDice = enable3dDice;
    this.logger = logger;
  }

  async execute() {
    if (!this.actor.isOwner) throw new Error("No tienes permiso para tirar con este personaje.");
    if (typeof this.RollClass !== "function") throw new Error("Foundry no expone la API Roll.");

    const roll = new this.RollClass("1d20");
    await roll.evaluate();
    const total = Number(roll.total);
    if (!Number.isFinite(total)) throw new Error("Foundry no devolvió un d20 válido.");

    const flavor = globalThis.game?.i18n?.localize?.("MOBILE_COMPANION.Shake.Flavor")
      ?? "Shake Roll — d20";
    const messageData = {
      speaker: speakerFor(this.actor, this.ChatMessageClass),
      flavor
    };
    if (this.dice3d?.publishRoll) {
      await this.dice3d.publishRoll(roll, messageData, {
        animate: Boolean(this.enable3dDice())
      });
    } else {
      await roll.toMessage(messageData);
    }

    return {
      label: "D20",
      naturalRoll: total,
      modifier: 0,
      total
    };
  }
}
