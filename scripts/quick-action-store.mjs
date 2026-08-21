const VALID_KINDS = new Set(["save", "skill", "attack", "spell", "inventoryItem"]);

export class QuickActionStore {
  constructor({ settings = globalThis.game?.settings, moduleId = "mobile-companion", key = "quickActions" } = {}) {
    this.settings = settings;
    this.moduleId = moduleId;
    this.key = key;
  }

  list(actorId) {
    const values = this.settings?.get?.(this.moduleId, this.key)?.[actorId];
    return Array.from({ length: 3 }, (_, index) => this.#normalize(values?.[index]));
  }

  async set(actorId, slot, action) {
    this.#assertSlot(slot);
    const all = this.settings?.get?.(this.moduleId, this.key) ?? {};
    const next = globalThis.structuredClone?.(all) ?? JSON.parse(JSON.stringify(all));
    next[actorId] ??= [null, null, null];
    next[actorId][slot] = this.#normalize(action);
    await this.settings.set(this.moduleId, this.key, next);
    return next[actorId][slot];
  }

  async remove(actorId, slot) {
    return this.set(actorId, slot, null);
  }

  #assertSlot(slot) {
    if (!Number.isInteger(slot) || slot < 0 || slot > 2) throw new RangeError("Quick Action slot must be 0, 1 or 2.");
  }

  #normalize(action) {
    if (!action || !VALID_KINDS.has(action.kind)) return null;
    const copy = { kind: action.kind };
    for (const key of ["saveId", "skillId", "itemId", "actionId"]) if (action[key]) copy[key] = String(action[key]);
    return copy;
  }
}
