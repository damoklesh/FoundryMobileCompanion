export class PortraitVariantResolver {
  static resolve({ actorImage, state, variants = {} } = {}) {
    const fallback = (value) => typeof value === "string" && value.trim() ? value.trim() : null;
    return fallback(variants?.[state]) ?? fallback(variants?.normal) ?? fallback(actorImage) ?? "icons/svg/mystery-man.svg";
  }
}
