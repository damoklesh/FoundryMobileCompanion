export const CUSTOM_DICE_SIDES = Object.freeze([20, 4, 6, 8, 10, 12, 100]);

const MAX_DICE_PER_TYPE = 20;
const MAX_MODIFIER = 999;

function integerInRange(value, minimum, maximum, label) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < minimum || number > maximum) {
    throw new RangeError(`${label} debe ser un entero entre ${minimum} y ${maximum}.`);
  }
  return number;
}

export function normalizeCustomRoll(selection = {}) {
  const source = selection.dice ?? {};
  const allowedKeys = new Set(CUSTOM_DICE_SIDES.flatMap((sides) => [String(sides), `d${sides}`]));
  if (Object.keys(source).some((key) => !allowedKeys.has(key))) {
    throw new RangeError("La selección contiene un tipo de dado no permitido.");
  }
  const dice = Object.fromEntries(CUSTOM_DICE_SIDES.map((sides) => [
    sides,
    integerInRange(source[sides] ?? source[`d${sides}`] ?? 0, 0, MAX_DICE_PER_TYPE, `d${sides}`)
  ]));
  const modifier = integerInRange(selection.modifier ?? 0, -MAX_MODIFIER, MAX_MODIFIER, "El modificador");
  if (!Object.values(dice).some((count) => count > 0)) {
    throw new RangeError("Selecciona al menos un dado.");
  }
  return { dice, modifier };
}

export function buildCustomRollFormula(selection) {
  const { dice, modifier } = normalizeCustomRoll(selection);
  const terms = CUSTOM_DICE_SIDES
    .filter((sides) => dice[sides] > 0)
    .map((sides) => `${dice[sides]}d${sides}`);
  let formula = terms.join(" + ");
  if (modifier > 0) formula += ` + ${modifier}`;
  if (modifier < 0) formula += ` - ${Math.abs(modifier)}`;
  return formula;
}

/** Frontera con la API de dados de Foundry; la UI solo entrega una selección validada. */
export class FoundryRollAdapter {
  constructor(actor, {
    RollClass = globalThis.Roll,
    ChatMessageClass = globalThis.ChatMessage
  } = {}) {
    if (!actor) throw new TypeError("FoundryRollAdapter necesita un Actor.");
    this.actor = actor;
    this.RollClass = RollClass;
    this.ChatMessageClass = ChatMessageClass;
  }

  formula(selection) {
    return buildCustomRollFormula(selection);
  }

  async roll(selection) {
    if (!this.actor.isOwner) {
      throw new Error("El usuario actual no tiene permiso para tirar con este Actor.");
    }
    if (typeof this.RollClass !== "function") {
      throw new Error("Foundry no expone la API nativa Roll.");
    }

    const formula = this.formula(selection);
    const roll = new this.RollClass(formula, this.actor.getRollData?.() ?? {});
    await roll.evaluate();
    if (!Number.isFinite(Number(roll.total))) {
      throw new Error("Foundry no devolvió un total válido para la tirada.");
    }

    const label = globalThis.game?.i18n?.localize?.("MOBILE_COMPANION.Dice.Title") ?? "Custom roll";
    const getSpeaker = this.ChatMessageClass?.implementation?.getSpeaker
      ?? this.ChatMessageClass?.getSpeaker;
    const speaker = typeof getSpeaker === "function"
      ? getSpeaker.call(this.ChatMessageClass?.implementation ?? this.ChatMessageClass, { actor: this.actor })
      : { actor: this.actor.id, alias: this.actor.name };
    await roll.toMessage({ speaker, flavor: label });

    return {
      label,
      formula,
      breakdown: String(roll.result ?? formula),
      total: Number(roll.total)
    };
  }
}
