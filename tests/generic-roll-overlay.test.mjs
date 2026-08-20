import assert from "node:assert/strict";
import test from "node:test";

class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.attributes = {}; this.className = ""; this.textContent = ""; this.removed = false; }
  append(...children) { this.children.push(...children); }
  setAttribute(name, value) { this.attributes[name] = value; }
  remove() { this.removed = true; }
  classList = { contains: (name) => this.className.split(" ").includes(name), add: (name) => { this.className += ` ${name}`; } };
}

function fakeDocument() {
  const body = new Element("body");
  return { body, createElement: (tag) => new Element(tag) };
}

const { GenericRollOverlay } = await import("../scripts/generic-roll-overlay.mjs");

test("muestra fórmula, breakdown y total en una capa temporal", () => {
  const document = fakeDocument();
  const overlay = new GenericRollOverlay({ document, duration: 1000 });
  overlay.show({ label: "Tirada personalizada", formula: "1d20 2d4", breakdown: "14 + 3 + 2", total: 19 });
  const layer = document.body.children[0];
  assert.equal(layer.className, "generic-roll-overlay");
  assert.equal(layer.attributes.role, "status");
  assert.deepEqual(layer.children[0].children.map(({ textContent }) => textContent), ["◆", "Tirada personalizada", "1d20 2d4", "14 + 3 + 2", "TOTAL", "19"]);
  overlay.destroy();
  assert.equal(layer.removed, true);
});

test("rechaza modelos incompletos", () => {
  const overlay = new GenericRollOverlay({ document: fakeDocument() });
  assert.throws(() => overlay.show({ formula: "1d20", total: 10 }), /label/);
});
