import { collectionValues, compareNames, itemById, localize } from "./adapter-utils.mjs";

function spellbookLabel(actor, bookId, book) {
  const classItem = collectionValues(actor.itemTypes?.class)
    .find((item) => item.system?.tag === book.class);
  return book.name || classItem?.name || book.class || bookId;
}

function schoolLabel(school) {
  const configured = globalThis.pf1?.config?.spellSchools?.[school];
  if (configured) return globalThis.game?.i18n?.localize?.(configured) ?? configured;
  return String(school || localize("MOBILE_COMPANION.Spells.UnknownSchool", "Sin escuela")).toUpperCase();
}

function usesFor(item, max = false) {
  if (typeof item.getSpellUses === "function") return Number(item.getSpellUses(max));
  if (item.system?.atWill) return Number.POSITIVE_INFINITY;
  return Number(max ? item.system?.preparation?.max : item.system?.preparation?.value) || 0;
}

function spellState(item, uses) {
  if (item.system?.atWill) return "at-will";
  if (!Number.isFinite(uses) || uses > 0) return item.spellbook?.spontaneous ? "available" : "ready";
  return "used";
}

export class PF1SpellAdapter {
  constructor(actor) {
    if (!actor) throw new TypeError("PF1SpellAdapter necesita un Actor.");
    this.actor = actor;
  }

  listSpellbooks() {
    const books = this.actor.system?.attributes?.spells?.spellbooks ?? {};
    const spells = collectionValues(this.actor.itemTypes?.spell)
      .concat(collectionValues(this.actor.items).filter((item) => item.type === "spell"));
    const used = new Set(spells.map((spell) => spell.system?.spellbook));

    return Object.entries(books)
      .filter(([id, book]) => book?.inUse || used.has(id))
      .map(([id, book]) => ({ id, name: spellbookLabel(this.actor, id, book) }));
  }

  listSpells({ spellbookId, favorites = [] } = {}) {
    const favoriteIds = new Set(favorites);
    const seen = new Set();
    const items = collectionValues(this.actor.itemTypes?.spell)
      .concat(collectionValues(this.actor.items).filter((item) => item.type === "spell"))
      .filter((item) => {
        const id = item.id ?? item._id;
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return !spellbookId || item.system?.spellbook === spellbookId;
      });

    return items.map((item) => {
      const current = usesFor(item);
      const maximum = usesFor(item, true);
      const state = spellState(item, current);
      const itemId = item.id ?? item._id;
      return {
        id: itemId,
        itemId,
        tradition: item.system?.spellbook ?? "",
        spellbook: item.system?.spellbook ?? "",
        name: item.name,
        image: item.img,
        level: Number(item.system?.level ?? 0),
        school: schoolLabel(item.system?.school),
        favorite: favoriteIds.has(itemId),
        state,
        stateLabel: localize(`MOBILE_COMPANION.Spells.State.${state}`, state),
        castable: Boolean(item.canUse ?? (item.system?.atWill || current > 0)),
        resources: {
          value: current,
          max: maximum,
          label: item.system?.atWill
            ? localize("MOBILE_COMPANION.Spells.State.at-will", "A voluntad")
            : `${current}/${maximum}`
        }
      };
    }).sort((left, right) => left.level - right.level || compareNames(left, right));
  }

  getSlotSummary(spellbookId) {
    const book = this.actor.system?.attributes?.spells?.spellbooks?.[spellbookId];
    if (!book) return [];
    return Array.from({ length: 10 }, (_, level) => {
      const slots = book.spells?.[`spell${level}`];
      const value = Number(slots?.value);
      const max = Number(slots?.max);
      return {
        level,
        value: Number.isFinite(value) ? value : 0,
        max: Number.isFinite(max) ? max : null,
        label: Number.isFinite(max) ? `${value || 0}/${max}` : String(value || 0)
      };
    }).filter(({ value, max }) => value > 0 || (max ?? 0) > 0);
  }

  async useSpell(itemId) {
    const item = itemById(this.actor, itemId);
    if (!item || item.type !== "spell") throw new RangeError(`Conjuro PF1 no válido: ${itemId}`);
    if (!this.actor.isOwner) throw new Error(localize("MOBILE_COMPANION.Errors.NotOwner", "Sin permiso."));
    const result = await item.use({ chatMessage: true, skipDialog: true });
    return result === undefined ? null : {
      label: item.name,
      detail: localize("MOBILE_COMPANION.Feedback.SpellUsed", "PF1 ha resuelto el conjuro.")
    };
  }
}
