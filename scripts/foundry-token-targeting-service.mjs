function values(collection) {
  if (!collection) return [];
  if (Array.isArray(collection)) return collection;
  if (typeof collection.values === "function") return [...collection.values()];
  return Array.isArray(collection.contents) ? collection.contents : Object.values(collection);
}

export class FoundryTokenTargetingService {
  constructor({ gameRef = globalThis.game, canvasRef = null, sceneProvider = null, hooksRef = globalThis.Hooks } = {}) {
    this.game = gameRef; this.canvasRef = canvasRef ?? (() => globalThis.canvas); this.sceneProvider = sceneProvider ?? (() => this.game?.scenes?.current ?? this.game?.scenes?.active); this.hooks = hooksRef; this.listeners = new Set();
  }
  scene() { return this.sceneProvider?.() ?? null; }
  canvas() { return this.canvasRef?.() ?? null; }
  supported() { return Boolean(this.canvas()?.ready && this.game?.user?.targets); }
  tokenDocument(tokenId) { return values(this.scene()?.tokens).find((token) => token.id === tokenId) ?? null; }
  tokenPlaceable(tokenId) { return this.tokenDocument(tokenId)?.object ?? null; }
  getTargetTokenIds() { return values(this.game?.user?.targets).map((token) => token?.id).filter(Boolean).filter((id) => this.tokenDocument(id)); }
  getState() { const ids = this.getTargetTokenIds(); return { supported: this.supported(), native: this.supported(), targetTokenIds: ids, primaryTokenId: ids[0] ?? null, unavailableReason: this.supported() ? null : "canvas-unavailable" }; }
  isTargeted(tokenId) { return this.getTargetTokenIds().includes(tokenId); }
  acquire(tokenId, { releaseOthers = false } = {}) {
    if (!this.supported()) return false;
    const token = this.tokenPlaceable(tokenId);
    const layer = this.canvas()?.tokens;
    if (typeof layer?.setTargets === "function") layer.setTargets([tokenId], { mode: releaseOthers ? "replace" : "acquire" });
    else if (token?.setTarget) token.setTarget(true, { releaseOthers });
    else return false;
    this.#notify(); return true;
  }
  release(tokenId) {
    if (!this.supported()) return false;
    const layer = this.canvas()?.tokens;
    if (typeof layer?.setTargets === "function") layer.setTargets([tokenId], { mode: "release" });
    else { const token = this.tokenPlaceable(tokenId); if (!token?.setTarget) return false; token.setTarget(false); }
    this.#notify(); return true;
  }
  toggle(tokenId) { return this.isTargeted(tokenId) ? this.release(tokenId) : this.acquire(tokenId); }
  replaceWith(tokenId) { return this.acquire(tokenId, { releaseOthers: true }); }
  clear() { for (const id of this.getTargetTokenIds()) this.release(id); }
  subscribe(callback) { this.listeners.add(callback); return () => this.listeners.delete(callback); }
  #notify() { const state = this.getState(); for (const callback of this.listeners) callback(state); }
  destroy() { this.listeners.clear(); }
}
