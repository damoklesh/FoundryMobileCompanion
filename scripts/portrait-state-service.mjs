const STATES = ["normal", "wounded", "critical", "fear", "fatigue", "unconscious", "dead"];
const DEFAULTS = Object.freeze({ wounded: 0.5, critical: 0.2 });

function validThreshold(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && number <= 1 ? number : fallback;
}

export class PortraitStateService {
  static states() { return STATES; }

  static resolve({ currentHp, maxHp, tags = [], thresholds = DEFAULTS } = {}) {
    const normalized = new Set((Array.isArray(tags) ? tags : [...(tags ?? [])]).map(String).filter(Boolean));
    if (normalized.has("dead")) return "dead";
    if (normalized.has("unconscious")) return "unconscious";
    if (normalized.has("fear")) return "fear";
    if (normalized.has("fatigue")) return "fatigue";
    const wounded = validThreshold(thresholds?.wounded, DEFAULTS.wounded);
    const critical = validThreshold(thresholds?.critical, DEFAULTS.critical);
    const hp = Number(currentHp);
    const max = Number(maxHp);
    if (Number.isFinite(hp) && Number.isFinite(max) && max > 0) {
      const ratio = hp / max;
      if (ratio < critical) return "critical";
      if (ratio < wounded) return "wounded";
    }
    return "normal";
  }
}

export function normalizePortraitThresholds(config = {}) {
  const wounded = validThreshold(config.wounded, DEFAULTS.wounded);
  const critical = validThreshold(config.critical, DEFAULTS.critical);
  if (critical >= wounded) throw new RangeError("critical must be lower than wounded");
  return { wounded, critical };
}
