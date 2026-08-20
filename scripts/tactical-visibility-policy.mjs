export class TacticalVisibilityPolicy {
  constructor({ user = globalThis.game?.user, friendlyDisposition = globalThis.CONST?.TOKEN_DISPOSITIONS?.FRIENDLY ?? 1 } = {}) {
    this.user = user;
    this.friendlyDisposition = friendlyDisposition;
  }

  isOwnToken(token, actorId) {
    return Boolean(actorId && token?.actorId === actorId);
  }

  canShow(token, actorId) {
    if (this.isOwnToken(token, actorId)) return true;
    if (!token || token.hidden || token.disposition !== this.friendlyDisposition) return false;
    const actor = token.actor;
    if (!actor) return false;
    if (typeof actor.testUserPermission === "function") {
      return Boolean(actor.testUserPermission(this.user, "OBSERVER"));
    }
    return Boolean(actor.isOwner);
  }
}
