export class TacticalVisibilityPolicy {
  constructor({
    user = globalThis.game?.user,
    users = globalThis.game?.users,
    canvasRef = () => globalThis.canvas,
    friendlyDisposition = globalThis.CONST?.TOKEN_DISPOSITIONS?.FRIENDLY ?? 1,
    hostileDisposition = globalThis.CONST?.TOKEN_DISPOSITIONS?.HOSTILE ?? -1
  } = {}) {
    this.user = user;
    this.users = users;
    this.canvasRef = canvasRef;
    this.friendlyDisposition = friendlyDisposition;
    this.hostileDisposition = hostileDisposition;
  }

  playerActorIds() {
    const users = Array.isArray(this.users)
      ? this.users
      : Array.isArray(this.users?.contents)
        ? this.users.contents
        : typeof this.users?.values === "function"
          ? [...this.users.values()]
          : [];
    return new Set(users
      .filter((user) => !user?.isGM && user?.character?.id)
      .map((user) => user.character.id));
  }

  relation(observerToken, targetToken) {
    if (observerToken?.id && observerToken.id === targetToken?.id) return "self";
    if (targetToken?.actorId && this.playerActorIds().has(targetToken.actorId)) return "ally";
    if (targetToken?.disposition === this.friendlyDisposition) return "ally";
    if (targetToken?.disposition === this.hostileDisposition) return "enemy";
    return "neutral";
  }

  isInvisible(token) {
    return Boolean(token?.actor?.statuses?.has?.("invisible"));
  }

  canvasVisibility(token) {
    const canvas = this.canvasRef?.();
    if (canvas?.ready !== true) return null;
    const visible = token?.object?.visible;
    return typeof visible === "boolean" ? visible : null;
  }

  canDetect(observerToken, targetToken) {
    const canvasVisible = this.canvasVisibility(targetToken);
    if (canvasVisible !== null) return canvasVisible;

    // Without Canvas there is no trustworthy LOS/detection-mode result. Keep
    // hostiles and neutrals fail-closed, while allowing safe allied awareness.
    if (this.relation(observerToken, targetToken) !== "ally") return false;
    if (this.isInvisible(targetToken)) return false;
    return true;
  }

  canDisplay(observerToken, targetToken) {
    if (!observerToken || !targetToken) return false;

    // Hidden is a GM visibility decision and must be enforced before classification.
    if (targetToken.hidden && !this.user?.isGM) return false;
    if (observerToken.id === targetToken.id) return true;

    // Canvas visibility is used when available. With noCanvas, canDetect keeps
    // hostiles and neutrals fail-closed and exposes only safe allies.
    return this.canDetect(observerToken, targetToken);
  }
}
