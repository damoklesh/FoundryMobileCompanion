const DEFAULT_DURATION = 1800;
const EXIT_DURATION = 180;

function append(documentRef, parent, tag, className, value) {
  const element = documentRef.createElement(tag);
  element.className = className;
  element.textContent = String(value ?? "");
  parent.append(element);
  return element;
}

function normalize(result) {
  const label = String(result?.label ?? "").trim();
  const formula = String(result?.formula ?? "").trim();
  const breakdown = String(result?.breakdown ?? "").trim();
  const total = Number(result?.total);
  if (!label || !formula || !Number.isFinite(total)) {
    throw new TypeError("GenericRollResult necesita label, formula y total válidos.");
  }
  return { label, formula, breakdown, total };
}

/** Feedback temporal neutral para tiradas que no se reducen a un único d20. */
export class GenericRollOverlay {
  #document;
  #duration;
  #element = null;
  #timer = null;

  constructor({ document: documentRef = globalThis.document, duration = DEFAULT_DURATION } = {}) {
    this.#document = documentRef;
    this.#duration = Math.max(Number(duration) || DEFAULT_DURATION, EXIT_DURATION);
  }

  show(result) {
    const value = normalize(result);
    if (!this.#document?.body) throw new Error("GenericRollOverlay necesita un documento con body.");
    this.destroy();

    const layer = this.#document.createElement("div");
    layer.className = "generic-roll-overlay";
    layer.setAttribute("role", "status");
    layer.setAttribute("aria-live", "polite");
    layer.setAttribute("aria-atomic", "true");
    const card = this.#document.createElement("div");
    card.className = "generic-roll-overlay__card";
    append(this.#document, card, "span", "generic-roll-overlay__icon", "◆");
    append(this.#document, card, "h2", "generic-roll-overlay__label", value.label);
    append(this.#document, card, "strong", "generic-roll-overlay__formula", value.formula);
    if (value.breakdown) append(this.#document, card, "span", "generic-roll-overlay__breakdown", value.breakdown);
    append(this.#document, card, "span", "generic-roll-overlay__caption", "TOTAL");
    append(this.#document, card, "b", "generic-roll-overlay__total", value.total);
    layer.append(card);
    this.#document.body.append(layer);
    this.#element = layer;
    this.#timer = globalThis.setTimeout(() => this.hide(), this.#duration - EXIT_DURATION);
  }

  hide() {
    if (!this.#element || this.#element.classList.contains("is-leaving")) return;
    this.#element.classList.add("is-leaving");
    this.#timer = globalThis.setTimeout(() => this.destroy(), EXIT_DURATION);
  }

  destroy() {
    if (this.#timer !== null) globalThis.clearTimeout(this.#timer);
    this.#timer = null;
    this.#element?.remove();
    this.#element = null;
  }
}
