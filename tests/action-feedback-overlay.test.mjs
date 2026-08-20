import assert from "node:assert/strict";
import test from "node:test";

import { ActionFeedbackOverlay } from "../scripts/action-feedback-overlay.mjs";

class Element {
  constructor() {
    this.children = [];
    this.parent = null;
    this.className = "";
    this.attributes = new Map();
    this.textContent = "";
    this.classList = {
      contains: (token) => this.className.split(/\s+/).includes(token),
      add: (token) => { this.className = `${this.className} ${token}`.trim(); }
    };
  }
  append(...children) { for (const child of children) { child.parent = this; this.children.push(child); } }
  setAttribute(name, value) { this.attributes.set(name, value); }
  remove() {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter((child) => child !== this);
    this.parent = null;
  }
}

function documentFixture() {
  return { body: new Element(), createElement: () => new Element() };
}

test("ActionFeedbackOverlay muestra feedback neutral y temporal", async () => {
  const document = documentFixture();
  const overlay = new ActionFeedbackOverlay({ document, duration: 30 });
  overlay.show({ label: "Magic Missile", detail: "Resolved by PF1" });

  assert.equal(document.body.children.length, 1);
  assert.equal(document.body.children[0].attributes.get("role"), "status");
  assert.equal(document.body.children[0].children[0].children[1].textContent, "Magic Missile");
  assert.equal(document.body.children[0].children[0].children[2].textContent, "Resolved by PF1");
  await new Promise((resolve) => setTimeout(resolve, 225));
  assert.equal(document.body.children.length, 0);
});

test("ActionFeedbackOverlay sustituye el feedback anterior", () => {
  const document = documentFixture();
  const overlay = new ActionFeedbackOverlay({ document, duration: 1000 });
  overlay.show({ label: "Potion" });
  overlay.show({ label: "Longbow" });
  assert.equal(document.body.children.length, 1);
  assert.equal(document.body.children[0].children[0].children[1].textContent, "Longbow");
  overlay.destroy();
});
