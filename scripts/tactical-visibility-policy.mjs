export class TacticalVisibilityPolicy {
  constructor({
    user = globalThis.game?.user,
    friendlyDisposition = globalThis.CONST?.TOKEN_DISPOSITIONS?.FRIENDLY ?? 1,
    hostileDisposition = globalThis.CONST?.TOKEN_DISPOSITIONS?.HOSTILE ?? -1
  } = {}) {
    this.user = user;
    this.friendlyDisposition = friendlyDisposition;
    this.hostileDisposition = hostileDisposition;
  }

  relation(observerToken, targetToken) {
    if (observerToken?.id && observerToken.id === targetToken?.id) return "self";
    if (targetToken?.disposition === this.friendlyDisposition) return "ally";
    if (targetToken?.disposition === this.hostileDisposition) return "enemy";
    return "neutral";
  }

  isInvisible(token) {
    return Boolean(token?.actor?.statuses?.has?.("invisible"));
  }

  canObserveActor(token) {
    const actor = token?.actor;
    if (!actor) return false;
    if (typeof actor.testUserPermission === "function") {
      return Boolean(actor.testUserPermission(this.user, "OBSERVER"));
    }
    return Boolean(actor.isOwner);
  }

  canDetect(observerToken, targetToken) {
    if (this.relation(observerToken, targetToken) !== "ally") return false;
    if (this.isInvisible(targetToken)) return false;
    return this.canObserveActor(targetToken);
  }

  canDisplay(observerToken, targetToken) {
    if (!observerToken || !targetToken) return false;

    // Hidden is a GM visibility decision and must be enforced before classification.
    if (targetToken.hidden && !this.user?.isGM) return false;
    if (observerToken.id === targetToken.id) return true;

    // VIS-1 deliberately fails closed. Hostiles and neutrals need Foundry's real
    // LOS/range/detection-mode result, which is not available with noCanvas.
    return this.canDetect(observerToken, targetToken);
  }
}
