const RESOLUTION_FRAGMENT = "Foundry Virtual Tabletop requires a usable window dimensions of";
export class FoundryResolutionWarningSuppressor {
  constructor({ document = globalThis.document, duration = 5000 } = {}) { this.document = document; this.duration = duration; this.observer = null; this.timer = null; }
  matches(node) { return String(node?.textContent ?? "").includes(RESOLUTION_FRAGMENT); }
  dismiss(node) { if (!this.matches(node)) return false; const close = node.querySelector?.("[data-action='dismiss'], .close, button"); if (typeof close?.click === "function") close.click(); else node.remove?.(); return true; }
  scan() { let count = 0; for (const node of this.document?.querySelectorAll?.(".notifications .notification, .notification") ?? []) if (this.dismiss(node)) count += 1; return count; }
  start() { this.stop(); this.scan(); const container = this.document?.querySelector?.(".notifications") ?? this.document?.body; const Observer = globalThis.MutationObserver; if (!container || typeof Observer !== "function") return; this.observer = new Observer(() => this.scan()); this.observer.observe(container, { childList: true, subtree: true }); this.timer = setTimeout(() => this.stop(), this.duration); }
  stop() { this.observer?.disconnect?.(); this.observer = null; if (this.timer) clearTimeout(this.timer); this.timer = null; }
}
