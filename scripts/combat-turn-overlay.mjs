export class CombatTurnOverlay {
  constructor({ duration = 2100, labels = {} } = {}) { this.duration = duration; this.labels = { getReady: "Get ready", upNext: "You are next", yourTurn: "Your turn", ...labels }; this.node = null; this.timer = null; }
  show(phase) {
    this.hide();
    if (!globalThis.document?.body) return;
    const active = phase === "activeTurn";
    const node = document.createElement("div");
    node.className = `combat-turn-overlay ${active ? "is-active" : "is-up-next"}`;
    node.setAttribute("role", "status");
    node.innerHTML = `<i class="fa-solid ${active ? "fa-bolt" : "fa-hourglass-half"}" aria-hidden="true"></i><strong>${active ? this.labels.yourTurn : this.labels.getReady}</strong><span>${active ? this.labels.yourTurn : this.labels.upNext}</span>`;
    document.body.append(node); this.node = node;
    this.timer = setTimeout(() => this.hide(), this.duration);
  }
  hide() { if (this.timer) clearTimeout(this.timer); this.timer = null; this.node?.remove(); this.node = null; }
  destroy() { this.hide(); }
}
