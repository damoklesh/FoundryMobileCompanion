const DEFAULT_DURATION = 1800;
const DEFAULT_EXIT_DURATION = 180;

const DEFAULT_LABELS = Object.freeze({
  critical: "Critical",
  fumble: "Fumble",
  naturalRoll: "D20",
  modifier: "Modifier",
  total: "Total"
});

function signed(value) {
  return value >= 0 ? `+${value}` : String(value);
}

function normalizeResult(result) {
  if (!result || typeof result !== "object") {
    throw new TypeError("RollResultOverlay necesita un resultado de tirada.");
  }

  const label = String(result.label ?? "").trim();
  const naturalRoll = Number(result.naturalRoll);
  const modifier = Number(result.modifier);
  const total = Number(result.total);

  if (!label || ![naturalRoll, modifier, total].every(Number.isFinite)) {
    throw new TypeError("RollResult no contiene label, naturalRoll, modifier y total válidos.");
  }

  const declaredOutcome = result.outcome;
  const outcome = ["critical", "fumble"].includes(declaredOutcome)
    ? declaredOutcome
    : naturalRoll === 20 ? "critical" : naturalRoll === 1 ? "fumble" : null;

  return { label, naturalRoll, modifier, total, outcome };
}

function appendTextElement(documentRef, parent, tagName, className, text) {
  const element = documentRef.createElement(tagName);
  element.className = className;
  element.textContent = text;
  parent.append(element);
  return element;
}

/**
 * Feedback visual temporal para cualquier RollResult.
 * No contiene ninguna dependencia ni conocimiento de PF1.
 */
export class RollResultOverlay {
  #document;
  #duration;
  #exitDuration;
  #labels;
  #element = null;
  #hideTimer = null;
  #removeTimer = null;

  constructor({
    document: documentRef = globalThis.document,
    duration = DEFAULT_DURATION,
    exitDuration = DEFAULT_EXIT_DURATION,
    labels = {}
  } = {}) {
    this.#document = documentRef;
    this.#duration = Math.max(Number(duration) || DEFAULT_DURATION, 0);
    this.#exitDuration = Math.min(
      Math.max(Number(exitDuration) || DEFAULT_EXIT_DURATION, 0),
      this.#duration
    );
    this.#labels = { ...DEFAULT_LABELS, ...labels };
  }

  show(result) {
    const normalized = normalizeResult(result);
    if (!this.#document?.body) {
      throw new Error("RollResultOverlay necesita un documento con body.");
    }

    this.#removeImmediately();

    const layer = this.#document.createElement("div");
    layer.className = `roll-result-overlay${normalized.outcome ? ` is-${normalized.outcome}` : ""}`;
    layer.setAttribute("role", "status");
    layer.setAttribute("aria-live", "polite");
    layer.setAttribute("aria-atomic", "true");
    layer.setAttribute("data-outcome", normalized.outcome ?? "neutral");

    const card = this.#document.createElement("div");
    card.className = "roll-result-overlay__card";

    const topOrnament = this.#document.createElement("div");
    topOrnament.className = "roll-result-overlay__ornament";
    topOrnament.setAttribute("aria-hidden", "true");
    topOrnament.append(
      this.#document.createElement("span"),
      this.#document.createElement("i"),
      this.#document.createElement("span")
    );

    const ornamentIcon = topOrnament.children[1];
    ornamentIcon.className = `fa-solid ${normalized.outcome === "critical" ? "fa-crown" : normalized.outcome === "fumble" ? "fa-skull" : "fa-diamond"}`;

    card.append(topOrnament);
    if (normalized.outcome) {
      appendTextElement(
        this.#document,
        card,
        "p",
        "roll-result-overlay__outcome",
        this.#labels[normalized.outcome]
      );
    }
    appendTextElement(this.#document, card, "h2", "roll-result-overlay__label", normalized.label);

    const natural = this.#document.createElement("div");
    natural.className = "roll-result-overlay__natural";
    appendTextElement(this.#document, natural, "span", "roll-result-overlay__caption", this.#labels.naturalRoll);
    appendTextElement(this.#document, natural, "strong", "roll-result-overlay__natural-value", String(normalized.naturalRoll));

    const modifier = this.#document.createElement("div");
    modifier.className = "roll-result-overlay__modifier";
    appendTextElement(this.#document, modifier, "span", "roll-result-overlay__caption", this.#labels.modifier);
    appendTextElement(this.#document, modifier, "strong", "roll-result-overlay__modifier-value", signed(normalized.modifier));

    const divider = this.#document.createElement("div");
    divider.className = "roll-result-overlay__divider";
    divider.setAttribute("aria-hidden", "true");

    const total = this.#document.createElement("div");
    total.className = "roll-result-overlay__total";
    appendTextElement(this.#document, total, "span", "roll-result-overlay__caption", this.#labels.total);
    appendTextElement(this.#document, total, "strong", "roll-result-overlay__total-value", String(normalized.total));

    card.append(natural, modifier, divider, total);
    layer.append(card);
    this.#document.body.append(layer);
    this.#element = layer;

    const holdDuration = Math.max(this.#duration - this.#exitDuration, 0);
    this.#hideTimer = globalThis.setTimeout(() => this.hide(), holdDuration);
  }

  hide() {
    if (!this.#element || this.#element.classList.contains("is-leaving")) return;

    this.#clearTimer("hide");
    this.#element.classList.add("is-leaving");
    this.#removeTimer = globalThis.setTimeout(
      () => this.#removeImmediately(),
      this.#exitDuration
    );
  }

  destroy() {
    this.#removeImmediately();
  }

  #clearTimer(kind) {
    const timer = kind === "hide" ? this.#hideTimer : this.#removeTimer;
    if (timer !== null) globalThis.clearTimeout(timer);
    if (kind === "hide") this.#hideTimer = null;
    else this.#removeTimer = null;
  }

  #removeImmediately() {
    this.#clearTimer("hide");
    this.#clearTimer("remove");
    this.#element?.remove();
    this.#element = null;
  }
}
