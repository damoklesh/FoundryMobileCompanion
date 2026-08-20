import { compareNames, localize, signed } from "./adapter-utils.mjs";
import { extractD20RollResult } from "./pf1-roll-result.mjs";

function skillName(skill, id) {
  const translate = (value) => {
    const text = String(value ?? "");
    return globalThis.game?.i18n?.localize?.(text) ?? text;
  };
  if (skill.parentSkill) return `${translate(skill.parentSkill.name)} (${translate(skill.name)})`;
  return translate(skill.fullName ?? skill.name ?? id);
}

export class PF1SkillAdapter {
  constructor(actor) {
    if (!actor) throw new TypeError("PF1SkillAdapter necesita un Actor.");
    this.actor = actor;
  }

  listSkills({ favorites = [] } = {}) {
    const favoriteIds = new Set(favorites);
    const skillIds = Array.isArray(this.actor.allSkills) ? this.actor.allSkills : [];

    return skillIds.map((id) => {
      const skill = this.actor.getSkillInfo(id);
      const parentId = id.includes(".") ? id.split(".")[0] : null;
      return {
        id,
        name: skillName(skill, id),
        total: Number(skill.mod ?? 0),
        totalLabel: signed(skill.mod ?? 0),
        ability: String(skill.ability ?? "").toUpperCase(),
        ranks: Number(skill.rank ?? 0),
        trainedOnly: Boolean(skill.rt),
        armorCheckPenalty: Boolean(skill.acp),
        favorite: favoriteIds.has(id),
        category: parentId ? "subskill" : "skill",
        parentSkill: parentId
      };
    }).sort(compareNames);
  }

  async rollSkill(skillId) {
    if (!this.actor.isOwner) {
      throw new Error(localize("MOBILE_COMPANION.Errors.NotOwner", "No tienes permiso sobre este Actor."));
    }
    if (!this.actor.allSkills?.includes(skillId)) {
      throw new RangeError(`Habilidad PF1 no válida: ${skillId}`);
    }

    const info = this.actor.getSkillInfo(skillId);
    const result = await this.actor.rollSkill(skillId, { skipDialog: true });
    if (!result) return null;
    return extractD20RollResult(result, skillName(info, skillId));
  }
}
