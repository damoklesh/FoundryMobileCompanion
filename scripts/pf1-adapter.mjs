import { extractD20RollResult } from "./adapters/pf1-roll-result.mjs";

const SAVE_IDS = new Set(["fort", "ref", "will"]);
const SAVE_LABELS = Object.freeze({
  fort: ["MOBILE_COMPANION.Saves.Fortitude", "Fortitude"],
  ref: ["MOBILE_COMPANION.Saves.Reflex", "Reflex"],
  will: ["MOBILE_COMPANION.Saves.Will", "Will"]
});

function saveLabel(saveId) {
  const [localizationKey, fallback] = SAVE_LABELS[saveId];
  return globalThis.game?.i18n?.localize?.(localizationKey) ?? fallback;
}

function configuredStatuses() {
  const configured = globalThis.CONFIG?.statusEffects;
  if (Array.isArray(configured)) return configured.map((status) => [status.id, status]);
  if (configured && typeof configured === "object") return Object.entries(configured);
  return [];
}

function effectValues(actor) {
  const effects = actor?.appliedEffects ?? actor?.temporaryEffects ?? actor?.effects;
  if (!effects) return [];
  if (Array.isArray(effects)) return effects;
  if (Array.isArray(effects.contents)) return effects.contents;
  if (typeof effects.values === "function") return [...effects.values()];
  return [];
}

function humanizeStatus(id) {
  return String(id).replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function actorStatuses(actor) {
  const definitions = new Map(configuredStatuses());
  const effects = effectValues(actor);
  return [...(actor.statuses ?? [])].map((id) => {
    const definition = definitions.get(id) ?? [...definitions.values()].find((status) => status?.id === id);
    const activeEffect = effects.find((effect) => effect?.statuses?.has?.(id));
    const name = definition?.name ?? definition?.label ?? activeEffect?.name ?? humanizeStatus(id);
    const localized = globalThis.game?.i18n?.localize?.(name);
    return {
      id,
      label: localized && localized !== name ? localized : name,
      img: definition?.img ?? definition?.icon ?? activeEffect?.img ?? activeEffect?.icon ?? "icons/svg/aura.svg"
    };
  }).sort((left, right) => left.label.localeCompare(right.label));
}

/**
 * Frontera entre la UI de Mobile Companion y el modelo de datos de PF1.
 * La UI no debe leer actor.system directamente.
 */
export class PF1Adapter {
  constructor(actor) {
    if (!actor) throw new TypeError("PF1Adapter necesita un Actor.");
    this.actor = actor;
  }

  getSummary() {
    const rollData = this.actor.getRollData();
    const attributes = this.actor.system?.attributes;
    const savingThrows = rollData?.attributes?.savingThrows;

    if (!attributes?.ac?.normal || !attributes?.hp || !savingThrows) {
      throw new Error(
        "El Actor PF1 no contiene las rutas de datos esperadas para PF1 v11.x."
      );
    }

    const classItems = this.actor.itemTypes?.class ?? [];
    const classes = classItems
      .filter((item) => !["mythic", "racial"].includes(item.subType ?? item.system?.subType))
      .map((item) => ({
        name: item.name,
        level: item.system?.level ?? 0
      }))
      .filter(({ name, level }) => name && Number(level) > 0);
    const race = this.actor.race ?? this.actor.itemTypes?.race?.[0] ?? null;

    return {
      id: this.actor.id,
      name: this.actor.name,
      image: this.actor.img,
      identity: {
        race: race?.name ?? "",
        classes,
        level: this.actor.system?.details?.level?.value ?? 0
      },
      ac: attributes.ac.normal.total,
      hp: {
        value: attributes.hp.value,
        max: attributes.hp.max
      },
      statuses: actorStatuses(this.actor),
      saves: {
        fort: savingThrows.fort?.total,
        ref: savingThrows.ref?.total,
        will: savingThrows.will?.total
      }
    };
  }

  getPortraitContext() {
    const statuses = new Set(this.actor.statuses ?? []);
    const tags = [];
    if (["shaken", "frightened", "panicked", "cowering"].some((id) => statuses.has(id))) tags.push("fear");
    if (["fatigued", "exhausted"].some((id) => statuses.has(id))) tags.push("fatigue");
    if (statuses.has("unconscious") || statuses.has("dying")) tags.push("unconscious");
    if (statuses.has("dead")) tags.push("dead");
    return { currentHp: this.actor.system?.attributes?.hp?.value, maxHp: this.actor.system?.attributes?.hp?.max, tags };
  }

  async rollSave(saveId) {
    if (!SAVE_IDS.has(saveId)) {
      throw new RangeError(`Salvación PF1 no válida: ${saveId}`);
    }

    if (!this.actor.isOwner) {
      throw new Error("El usuario actual no tiene permiso para usar este Actor.");
    }

    const result = await this.actor.rollSavingThrow(saveId, { skipDialog: true });
    if (!result) return null;

    return this.extractRollResult(result, saveId);
  }

  async updateHealth(value) {
    if (!this.actor.isOwner) {
      throw new Error("El usuario actual no tiene permiso para modificar este Actor.");
    }
    const health = Number(value);
    if (!Number.isInteger(health)) {
      throw new TypeError("La vida debe ser un número entero.");
    }
    await this.actor.update({ "system.attributes.hp.value": health });
    return health;
  }

  async rest() {
    if (!this.actor.isOwner) {
      throw new Error("El usuario actual no tiene permiso para descansar con este Actor.");
    }
    if (typeof this.actor.performRest !== "function") {
      throw new Error("Este Actor PF1 no expone la API nativa performRest().");
    }

    const result = await this.actor.performRest({ verbose: true });
    if (!result) return null;
    return {
      label: globalThis.game?.i18n?.localize?.("MOBILE_COMPANION.Actions.Rest") ?? "Descansar",
      detail: globalThis.game?.i18n?.localize?.("MOBILE_COMPANION.Feedback.RestCompleted")
        ?? "PF1 ha completado el descanso."
    };
  }

  async rollInitiative() {
    if (!this.actor.isOwner) {
      throw new Error("El usuario actual no tiene permiso para tirar iniciativa con este Actor.");
    }
    if (typeof this.actor.rollInitiative !== "function") {
      throw new Error("Este Actor PF1 no expone la API nativa rollInitiative().");
    }

    const combat = await this.actor.rollInitiative({
      createCombatants: true,
      skipDialog: true
    });
    if (!combat) return null;
    return {
      label: globalThis.game?.i18n?.localize?.("MOBILE_COMPANION.Actions.Initiative") ?? "Initiative",
      detail: globalThis.game?.i18n?.localize?.("MOBILE_COMPANION.Feedback.InitiativeRolled")
        ?? "PF1 rolled initiative and updated the combat tracker."
    };
  }

  /**
   * Convierte el ChatMessage devuelto por PF1 v11.11 en un modelo neutral.
   * PF1 conserva la responsabilidad de evaluar la tirada y publicarla en chat.
   */
  extractRollResult(result, saveId) {
    if (!SAVE_IDS.has(saveId)) {
      throw new RangeError(`Salvación PF1 no válida: ${saveId}`);
    }

    return extractD20RollResult(result, saveLabel(saveId));
  }
}
