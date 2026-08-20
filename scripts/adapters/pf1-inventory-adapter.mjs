import { actionValues, collectionValues, compareNames, itemById, localize } from "./adapter-utils.mjs";

const PHYSICAL_TYPES = new Set(["weapon", "equipment", "consumable", "loot", "container"]);

function physicalItems(actor) {
  const source = actor.allItems ?? collectionValues(actor.items);
  return source.filter((item) => item.isPhysical ?? PHYSICAL_TYPES.has(item.type));
}

function resourceLabel(item) {
  const charges = Number(item.charges ?? item.system?.uses?.value);
  const maxCharges = Number(item.maxCharges ?? item.system?.uses?.max);
  if (Number.isFinite(charges) && Number.isFinite(maxCharges) && maxCharges > 0) {
    return `${charges}/${maxCharges}`;
  }
  return "";
}

export class PF1InventoryAdapter {
  constructor(actor) {
    if (!actor) throw new TypeError("PF1InventoryAdapter necesita un Actor.");
    this.actor = actor;
  }

  getSummary() {
    const encumbrance = this.actor.system?.attributes?.encumbrance;
    const currency = this.actor.system?.currency ?? {};
    return {
      weight: Number.isFinite(Number(encumbrance?.carriedWeight))
        ? Number(encumbrance.carriedWeight)
        : null,
      capacity: Number.isFinite(Number(encumbrance?.levels?.heavy))
        ? Number(encumbrance.levels.heavy)
        : null,
      currency: ["pp", "gp", "sp", "cp"]
        .map((id) => ({ id, value: Number(currency[id] ?? 0) }))
        .filter(({ value }) => value > 0)
    };
  }

  listItems() {
    return physicalItems(this.actor).map((item) => {
      const system = item.system ?? {};
      const isContainer = item.type === "container";
      const parent = item.parentItem ?? null;
      const actions = actionValues(item);
      const category = isContainer
        ? "container"
        : item.type === "consumable" ? "consumable" : system.equipped ? "equipped" : "backpack";
      return {
        id: item.id ?? item._id,
        itemId: item.id ?? item._id,
        name: item.name,
        image: item.img,
        type: item.type,
        typeLabel: system.subType || item.type,
        slot: system.slot ?? "",
        container: parent?.name ?? "",
        containerId: parent?.id ?? null,
        nested: Boolean(item.inContainer ?? parent),
        active: Boolean(item.isActive ?? system.equipped),
        equipped: Boolean(system.equipped),
        category,
        isContainer,
        quantity: Number(system.quantity ?? 1),
        charges: resourceLabel(item),
        usable: !isContainer && actions.length > 0 && Boolean(item.canUse ?? true)
      };
    }).sort((left, right) => Number(left.nested) - Number(right.nested) || compareNames(left, right));
  }

  async useItem(itemId) {
    const item = itemById(this.actor, itemId);
    if (!item || !(item.isPhysical ?? PHYSICAL_TYPES.has(item.type))) {
      throw new RangeError(`Objeto físico PF1 no válido: ${itemId}`);
    }
    if (!this.actor.isOwner) throw new Error(localize("MOBILE_COMPANION.Errors.NotOwner", "Sin permiso."));
    const result = await item.use({ chatMessage: true, skipDialog: true });
    return result === undefined ? null : {
      label: item.name,
      detail: localize("MOBILE_COMPANION.Feedback.ItemUsed", "PF1 ha resuelto el uso del objeto.")
    };
  }
}
