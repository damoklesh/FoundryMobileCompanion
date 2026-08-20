const DOMAINS = new Set(["skills", "spells", "attacks"]);

export class FavoriteStore {
  constructor({ settings = globalThis.game?.settings, moduleId = "mobile-companion" } = {}) {
    this.settings = settings;
    this.moduleId = moduleId;
  }

  list(actorId, domain) {
    if (!actorId || !DOMAINS.has(domain)) return [];
    const stored = this.settings?.get?.(this.moduleId, "favorites") ?? {};
    const values = stored?.[actorId]?.[domain];
    return Array.isArray(values) ? [...values] : [];
  }

  async toggle(actorId, domain, id) {
    if (!actorId || !id || !DOMAINS.has(domain)) throw new TypeError("Favorito no válido.");
    const current = this.settings?.get?.(this.moduleId, "favorites") ?? {};
    const next = JSON.parse(JSON.stringify(current));
    next[actorId] ??= {};
    const values = new Set(Array.isArray(next[actorId][domain]) ? next[actorId][domain] : []);
    if (values.has(id)) values.delete(id);
    else values.add(id);
    next[actorId][domain] = [...values];
    await this.settings.set(this.moduleId, "favorites", next);
    return values.has(id);
  }
}
