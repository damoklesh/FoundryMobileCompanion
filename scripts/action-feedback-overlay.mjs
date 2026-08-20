const DEFAULT_DURATION = 1800;

export class ActionFeedbackOverlay {
  #document;
  #duration;
  #element = null;
  #timer = null;

  constructor({ document: documentRef = globalThis.document, duration = DEFAULT_DURATION } = {}) {
    this.#document = documentRef;
    this.#duration = Math.max(Number(duration) || DEFAULT_DURATION, 0);
  }

  show({ label, detail = "" }) {
    if (!this.#document?.body) throw new Error("ActionFeedbackOverlay necesita un documento con body.");
    this.destroy();
    const layer = this.#document.createElement("div");
    layer.className = "action-feedback-overlay";
    layer.setAttribute("role", "status");
    layer.setAttribute("aria-live", "polite");
    const card = this.#document.createElement("div");
    card.className = "action-feedback-overlay__card";
    const icon = this.#document.createElement("i");
    icon.className = "fa-solid fa-diamond";
    icon.setAttribute("aria-hidden", "true");
    const title = this.#document.createElement("strong");
    title.textContent = String(label ?? "");
    const text = this.#document.createElement("span");
    text.textContent = String(detail ?? "");
    card.append(icon, title, text);
    layer.append(card);
    this.#document.body.append(layer);
    this.#element = layer;
    this.#timer = globalThis.setTimeout(() => this.hide(), Math.max(0, this.#duration - 180));
  }

  hide() {
    if (!this.#element || this.#element.classList.contains("is-leaving")) return;
    this.#element.classList.add("is-leaving");
    this.#timer = globalThis.setTimeout(() => this.destroy(), 180);
  }

  destroy() {
    if (this.#timer !== null) globalThis.clearTimeout(this.#timer);
    this.#timer = null;
    this.#element?.remove();
    this.#element = null;
  }
}
