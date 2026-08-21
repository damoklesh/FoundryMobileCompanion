export class TacticalTokenActionService {
  constructor({ targeting, combatActions, spellcasting } = {}) { this.targeting = targeting; this.combatActions = combatActions; this.spellcasting = spellcasting; this.busy = false; }
  listContextActions() { return { attacks: this.combatActions?.listAttacks?.() ?? [], spells: this.spellcasting?.listSpells?.({}) ?? [] }; }
  async executeCombatAction(targetId, action) {
    if (this.busy || !this.targeting?.tokenPlaceable(targetId) || !this.targeting.replaceWith(targetId)) return false;
    this.busy = true; try { return await this.combatActions.useAttack(action); } finally { this.busy = false; }
  }
  async executeSpell(targetId, spell) {
    if (this.busy || !this.targeting?.replaceWith(targetId)) return false;
    this.busy = true; try { return await this.spellcasting.useSpell(spell.itemId ?? spell.id); } finally { this.busy = false; }
  }
}
