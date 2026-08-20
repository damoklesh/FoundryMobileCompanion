import {
  actionValues,
  collectionValues,
  compareNames,
  itemById,
  localize,
  safeActionLabels
} from "./adapter-utils.mjs";

function actionId(action) {
  return action?.id ?? action?._id ?? "";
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

export class PF1AttackAdapter {
  constructor(actor) {
    if (!actor) throw new TypeError("PF1AttackAdapter necesita un Actor.");
    this.actor = actor;
  }

  listAttacks({ favorites = [] } = {}) {
    const favoriteIds = new Set(favorites);
    const source = this.actor.allItems ?? collectionValues(this.actor.items);
    const rows = [];

    for (const item of source) {
      if (item.type === "spell" || ["equipment", "consumable", "loot", "container"].includes(item.type)) continue;
      const actions = actionValues(item);
      if (!item.hasAttack && actions.length === 0) continue;

      for (const action of actions) {
        const id = `${item.id ?? item._id}:${actionId(action)}`;
        const labels = safeActionLabels(item, action);
        const isWeapon = item.type === "weapon" || item.system?.subType === "weapon";
        rows.push({
          id,
          itemId: item.id ?? item._id,
          actionId: actionId(action),
          name: actions.length > 1 ? `${item.name}: ${action.name}` : item.name,
          image: action.img ?? item.img,
          type: isWeapon ? "weapon" : "special",
          typeLabel: isWeapon
            ? localize("MOBILE_COMPANION.Attacks.Weapon", "Arma")
            : localize("MOBILE_COMPANION.Attacks.Special", "Especial"),
          range: translatedLabel(labels.range) || rangeFallback(action),
          properties: translatedLabel(labels.activation) || action.activation?.type || "",
          bonus: translatedLabel(labels.attack),
          damage: translatedLabel(labels.damage) || damageFallback(action),
          favorite: favoriteIds.has(id),
          usable: Boolean(action.canUse ?? item.canUse ?? true)
        });
      }
    }
    return rows.sort(compareNames);
  }

  async useAttack(itemId, selectedActionId) {
    const item = itemById(this.actor, itemId);
    if (!item) throw new RangeError(`Ataque PF1 no válido: ${itemId}`);
    if (!this.actor.isOwner) throw new Error(localize("MOBILE_COMPANION.Errors.NotOwner", "Sin permiso."));
    const result = await item.use({
      actionId: selectedActionId,
      chatMessage: true,
      skipDialog: true,
      token: this.actor.token ?? this.actor.getActiveTokens?.(true, true)?.[0]
    });
    return result === undefined ? null : {
      label: item.name,
      detail: localize("MOBILE_COMPANION.Feedback.AttackUsed", "PF1 ha resuelto el ataque.")
    };
  }
}
