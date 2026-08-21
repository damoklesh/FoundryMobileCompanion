function values(collection) {
  if (!collection) return [];
  if (Array.isArray(collection)) return collection;
  if (Array.isArray(collection.contents)) return collection.contents;
  if (typeof collection.values === "function") return [...collection.values()];
  return Object.values(collection);
}

export function deriveCombatPhase({ started, ownCombatantIds = [], currentCombatantId = null, nextCombatantId = null }) {
  if (!started || !ownCombatantIds.length) return "normal";
  if (ownCombatantIds.includes(currentCombatantId)) return "activeTurn";
  if (ownCombatantIds.includes(nextCombatantId)) return "upNext";
  return "waiting";
}

export class FoundryCombatStateService {
  constructor({ actor, gameRef = globalThis.game, userRef = gameRef?.user } = {}) {
    this.actor = actor;
    this.game = gameRef;
    this.user = userRef;
  }

  combat() {
    return this.game?.combat ?? this.game?.combats?.active ?? values(this.game?.combats).find((combat) => combat.active) ?? null;
  }

  ownCombatants(combat = this.combat()) {
    if (!combat || !this.actor) return [];
    try {
      const found = combat.getCombatantsByActor?.(this.actor) ?? combat.getCombatantsByActor?.(this.actor.id);
      if (found) return values(found);
    } catch (error) { console.debug("Mobile Companion | Combatant lookup fallback", error); }
    return values(combat.combatants).filter((combatant) => combatant.actorId === this.actor.id || combatant.actor?.id === this.actor.id);
  }

  getState() {
    const combat = this.combat();
    const own = this.ownCombatants(combat);
    const started = Boolean(combat?.started ?? (combat?.round != null && combat.round > 0));
    const phase = deriveCombatPhase({
      started,
      ownCombatantIds: own.map((entry) => entry.id),
      currentCombatantId: combat?.combatant?.id ?? null,
      nextCombatantId: combat?.nextCombatant?.id ?? null
    });
    const active = Boolean(combat);
    const participant = own.length > 0;
    const relevant = started && participant;
    const combatId = combat?.id ?? null;
    const round = Number.isFinite(Number(combat?.round)) ? Number(combat.round) : null;
    const turnIndex = Number.isFinite(Number(combat?.turn)) ? Number(combat.turn) : null;
    const cueKey = [combatId, round, turnIndex, phase].join(":");
    const currentOwn = own.some((entry) => entry.id === combat?.combatant?.id);
    const canEndTurn = Boolean(relevant && currentOwn && typeof combat?.nextTurn === "function" && (
      combat.isOwner === true || combat.canUserModify?.("update", this.user) !== false
    ));
    return {
      active,
      started,
      participant,
      appMode: relevant ? "combat" : "normal",
      phase: relevant ? phase : "normal",
      combatId: relevant ? combatId : null,
      sceneId: combat?.scene?.id ?? combat?.sceneId ?? null,
      round: relevant ? round : null,
      turnIndex: relevant ? turnIndex : null,
      ownCombatantIds: own.map((entry) => entry.id),
      ownInitiative: own.find((entry) => Number.isFinite(Number(entry.initiative)))?.initiative ?? null,
      canEndTurn,
      cueKey: relevant && ["upNext", "activeTurn"].includes(phase) ? cueKey : null
    };
  }

  async endOwnTurn() {
    const combat = this.combat();
    const state = this.getState();
    const own = this.ownCombatants(combat);
    if (!state.canEndTurn || !own.some((entry) => entry.id === combat?.combatant?.id)) {
      throw new Error("Mobile Companion | El turno ya no pertenece a tu personaje.");
    }
    return combat.nextTurn();
  }
}
