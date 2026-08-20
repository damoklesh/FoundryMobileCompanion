import {
  collectionValues,
  compareNames,
  localize,
  safeActionLabels
} from "./adapter-utils.mjs";

const ATTACK_ACTION_TYPES = new Set(["mwak", "rwak"]);

function actionId(action) {
  return action?.id ?? action?._id ?? "";
}

function systemActions(item) {
  const source = item?.system?.actions;
  const values = collectionValues(source);
  if (values.length > 0) return values;
  if (source && typeof source === "object") return Object.values(source);
  return [];
}

function attackActionType(action) {
  return String(action?.actionType ?? "").toLowerCase();
}

function rangeFallback(action) {
  const value = action?.range?.value;
  const units = action?.range?.units;
  return [value && value !== "0" ? value : "", units].filter(Boolean).join(" ");
}

function damageFallback(action) {
  const parts = action?.damage?.parts ?? [];
  return parts.map((part) => part.formula).filter(Boolean).join(" + ");
}

function translatedLabel(value) {
  if (!value) return "";
  return globalThis.game?.i18n?.localize?.(value) ?? value;
}

function actorItem(actor, itemId) {
  return actor.items?.get?.(itemId)
    ?? collectionValues(actor.items).find((item) => (item.id ?? item._id) === itemId)
    ?? null;
}

export class PF1AttackAdapter {
  constructor(actor) {
    if (!actor) throw new TypeError("PF1AttackAdapter necesita un Actor.");
    this.actor = actor;
  }

  listAttacks({ favorites = [] } = {}) {
    const favoriteIds = new Set(favorites);
    const rows = [];

    for (const item of collectionValues(this.actor.items)) {
      const actions = systemActions(item).filter((action) => ATTACK_ACTION_TYPES.has(attackActionType(action)));

      for (const action of actions) {
        const itemId = item.id ?? item._id ?? "";
        const selectedActionId = actionId(action);
        if (!itemId || !selectedActionId) continue;

        const id = `${itemId}:${selectedActionId}`;
        const labels = safeActionLabels(item, action);
        const type = attackActionType(action);
        rows.push({
          id,
          itemId,
          actionId: selectedActionId,
          name: item.name,
          actionName: action.name ?? "",
          displayName: actions.length > 1 && action.name ? `${item.name}: ${action.name}` : item.name,
          image: action.img ?? item.img,
          type,
          typeLabel: type === "mwak"
            ? localize("MOBILE_COMPANION.Attacks.Melee", "Cuerpo a cuerpo")
            : localize("MOBILE_COMPANION.Attacks.Ranged", "A distancia"),
          range: translatedLabel(labels.range) || rangeFallback(action),
          properties: translatedLabel(labels.activation) || action.activation?.type || "",
          bonus: translatedLabel(labels.attack),
          damage: translatedLabel(labels.damage) || damageFallback(action),
          favorite: favoriteIds.has(id),
          usable: Boolean(action.canUse ?? item.canUse ?? true)
        });
      }
    }
    return rows.sort((left, right) => compareNames(
      { ...left, name: left.displayName },
      { ...right, name: right.displayName }
    ));
  }

  async useAttack({ itemId, actionId: selectedActionId } = {}) {
    const item = actorItem(this.actor, itemId);
    if (!item) throw new Error(`Attack item not found: ${itemId}`);
    if (!this.actor.isOwner) throw new Error(localize("MOBILE_COMPANION.Errors.NotOwner", "Sin permiso."));

    const actionExists = systemActions(item).some((action) => (
      actionId(action) === selectedActionId && ATTACK_ACTION_TYPES.has(attackActionType(action))
    ));
    if (!selectedActionId || !actionExists) {
      throw new Error(localize(
        "MOBILE_COMPANION.Errors.AttackActionNotFound",
        "No se pudo ejecutar el ataque: acción PF1 no encontrada."
      ));
    }
    if (typeof item.use !== "function") {
      throw new Error(`Attack item cannot be used: ${itemId}`);
    }

    console.debug("[Mobile Companion] Attack:", { itemId, actionId: selectedActionId, item });
    const result = await item.use({
      actionId: selectedActionId,
      chatMessage: true,
      skipDialog: false
    });
    console.debug("[Mobile Companion] PF1 attack result:", result);
    return result;
  }
}
