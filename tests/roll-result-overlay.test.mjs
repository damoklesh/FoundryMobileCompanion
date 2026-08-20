import assert from "node:assert/strict";
import test from "node:test";

import { RollResultOverlay } from "../scripts/roll-result-overlay.mjs";

class FakeElement {
  #ownText = "";

  constructor(tagName) {
    this.tagName = tagName;
    this.className = "";
    this.children = [];
    this.parent = null;
    this.attributes = new Map();
    this.classList = {
      add: (...tokens) => {
        const classes = new Set(this.className.split(/\s+/).filter(Boolean));
        tokens.forEach((token) => classes.add(token));
        this.className = [...classes].join(" ");
      },
      contains: (token) => this.className.split(/\s+/).includes(token)
    };
  }

  set textContent(value) {
    this.#ownText = String(value);
  }

  get textContent() {
    return this.#ownText + this.children.map((child) => child.textContent).join("");
  }

  append(...elements) {
    for (const element of elements) {
      element.remove();
      element.parent = this;
      this.children.push(element);
    }
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  remove() {
    if (!this.parent) return;
    const index = this.parent.children.indexOf(this);
    if (index >= 0) this.parent.children.splice(index, 1);
    this.parent = null;
  }
}

function fakeDocument() {
  return {
    body: new FakeElement("body"),
    createElement: (tagName) => new FakeElement(tagName)
  };
}

function findByClass(root, className) {
  if (root.classList.contains(className)) return root;
  for (const child of root.children) {
    const match = findByClass(child, className);
    if (match) return match;
  }
  return null;
}

test("renderiza un RollResult sin depender de PF1", () => {
  const document = fakeDocument();
  const overlay = new RollResultOverlay({ document, duration: 1000, exitDuration: 50 });

  overlay.show({ label: "Perception", naturalRoll: 17, modifier: 12, total: 29 });

  assert.equal(document.body.children.length, 1);
  assert.equal(document.body.children[0].attributes.get("role"), "status");
  assert.equal(findByClass(document.body, "roll-result-overlay__label").textContent, "Perception");
  assert.equal(findByClass(document.body, "roll-result-overlay__natural-value").textContent, "17");
  assert.equal(findByClass(document.body, "roll-result-overlay__modifier-value").textContent, "+12");
  assert.equal(findByClass(document.body, "roll-result-overlay__total-value").textContent, "29");

  overlay.destroy();
  assert.equal(document.body.children.length, 0);
});

test("una nueva tirada sustituye a la anterior y el overlay se elimina solo", async () => {
  const document = fakeDocument();
  const overlay = new RollResultOverlay({ document, duration: 30, exitDuration: 5 });

  overlay.show({ label: "Fortitude", naturalRoll: 14, modifier: 11, total: 25 });
  overlay.show({ label: "Reflex", naturalRoll: 9, modifier: 5, total: 14 });

  assert.equal(document.body.children.length, 1);
  assert.equal(findByClass(document.body, "roll-result-overlay__label").textContent, "Reflex");

  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(document.body.children.length, 0);
});

test("valida el contrato neutral de RollResult", () => {
  const overlay = new RollResultOverlay({ document: fakeDocument() });

  assert.throws(
    () => overlay.show({ label: "Fortitude", naturalRoll: "?", modifier: 11, total: 25 }),
    /RollResult/
  );
});

test("formatea modificadores negativos y cero sin lógica específica de salvaciones", () => {
  const document = fakeDocument();
  const overlay = new RollResultOverlay({ document });

  overlay.show({ label: "Longsword Attack", naturalRoll: 15, modifier: -2, total: 13 });
  assert.equal(findByClass(document.body, "roll-result-overlay__modifier-value").textContent, "-2");

  overlay.show({ label: "Generic Roll", naturalRoll: 10, modifier: 0, total: 10 });
  assert.equal(findByClass(document.body, "roll-result-overlay__modifier-value").textContent, "+0");
  overlay.destroy();
});

test("distingue visual y semánticamente crítico, pifia y resultado neutral", () => {
  const document = fakeDocument();
  const overlay = new RollResultOverlay({ document, labels: { critical: "Crítico", fumble: "Pifia" } });

  overlay.show({ label: "Attack", naturalRoll: 20, modifier: 9, total: 29 });
  assert.equal(document.body.children[0].classList.contains("is-critical"), true);
  assert.equal(document.body.children[0].attributes.get("data-outcome"), "critical");
  assert.equal(findByClass(document.body, "roll-result-overlay__outcome").textContent, "Crítico");

  overlay.show({ label: "Attack", naturalRoll: 1, modifier: 9, total: 10 });
  assert.equal(document.body.children[0].classList.contains("is-fumble"), true);
  assert.equal(document.body.children[0].attributes.get("data-outcome"), "fumble");
  assert.equal(findByClass(document.body, "roll-result-overlay__outcome").textContent, "Pifia");

  overlay.show({ label: "Attack", naturalRoll: 12, modifier: 9, total: 21 });
  assert.equal(document.body.children[0].attributes.get("data-outcome"), "neutral");
  assert.equal(findByClass(document.body, "roll-result-overlay__outcome"), null);
  overlay.destroy();
});

test("expone un anuncio accesible y permite personalizar las etiquetas", () => {
  const document = fakeDocument();
  const overlay = new RollResultOverlay({
    document,
    labels: { naturalRoll: "Natural", modifier: "Bonus", total: "Result" }
  });

  overlay.show({ label: "Perception", naturalRoll: 17, modifier: 12, total: 29 });
  const layer = document.body.children[0];

  assert.equal(layer.attributes.get("aria-live"), "polite");
  assert.equal(layer.attributes.get("aria-atomic"), "true");
  assert.equal(findByClass(document.body, "roll-result-overlay__natural").textContent, "Natural17");
  assert.equal(findByClass(document.body, "roll-result-overlay__modifier").textContent, "Bonus+12");
  assert.equal(findByClass(document.body, "roll-result-overlay__total").textContent, "Result29");
  overlay.destroy();
});

test("hide inicia la salida y elimina el overlay", async () => {
  const document = fakeDocument();
  const overlay = new RollResultOverlay({ document, duration: 1000, exitDuration: 5 });

  overlay.show({ label: "Initiative", naturalRoll: 12, modifier: 4, total: 16 });
  overlay.hide();

  assert.equal(document.body.children[0].classList.contains("is-leaving"), true);
  await new Promise((resolve) => setTimeout(resolve, 15));
  assert.equal(document.body.children.length, 0);
});

test("falla de forma explícita si no existe un documento donde renderizar", () => {
  const overlay = new RollResultOverlay({ document: null });

  assert.throws(
    () => overlay.show({ label: "Fortitude", naturalRoll: 14, modifier: 11, total: 25 }),
    /documento/
  );
});
