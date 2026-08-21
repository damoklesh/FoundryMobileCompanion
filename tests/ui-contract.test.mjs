import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const template = await readFile("templates/mobile-companion.hbs", "utf8");
const main = await readFile("scripts/main.mjs", "utf8");
const overlay = await readFile("scripts/roll-result-overlay.mjs", "utf8");
const lightweight = await readFile("scripts/mobile-lightweight-mode-service.mjs", "utf8");
const isolation = await readFile("scripts/mobile-ui-isolation-service.mjs", "utf8");
const css = await readFile("styles/mobile-companion.css", "utf8");

test("la plantilla expone las tres salvaciones como acciones PF1", () => {
  assert.match(template, /data-action="rollSave"/);
  assert.match(template, /data-save-id="\{\{id\}\}"/);
});

test("la navegación expone las siete vistas funcionales", () => {
  assert.match(template, /class="mc-tabs"/);
  assert.match(template, /\{\{#each tabs\}\}/);
  for (const view of ["map", "skills", "spells", "attacks", "inventory", "chat"]) {
    assert.match(template, new RegExp(`data-view="${view}"`));
  }
});

test("el mapa táctico es documental, seguro y no depende del canvas", () => {
  assert.match(main, /FoundryTacticalMapAdapter/);
  assert.match(main, /Hooks\.on\("updateToken"/);
  assert.match(main, /Hooks\.on\("stopToken"/);
  assert.match(main, /Hooks\.on\("updateScene"/);
  assert.match(main, /Hooks\.on\("createActiveEffect"/);
  assert.match(main, /Hooks\.on\("updateActiveEffect"/);
  assert.match(main, /Hooks\.on\("deleteActiveEffect"/);
  assert.match(main, /Hooks\.on\("createWall"/);
  assert.match(main, /Hooks\.on\("updateWall"/);
  assert.match(main, /Hooks\.on\("deleteWall"/);
  assert.match(template, /class="mc-tactical-grid"/);
  assert.match(template, /class="mc-map-geometry"/);
  assert.match(template, /map\.geometry\.segments/);
  assert.match(template, /data-relation="\{\{token\.relation\}\}"/);
  assert.match(template, /class="mc-map-token-portrait"/);
  assert.match(template, /data-action="selectMapCell"/);
  assert.match(template, /data-action="confirmMapMove"/);
  assert.match(css, /\.mc-map-frame[\s\S]*position:\s*relative/);
  assert.match(css, /\.mc-map-geometry[\s\S]*pointer-events:\s*none/);
  assert.match(css, /\.mc-map-token-portrait[\s\S]*overflow:\s*hidden/);
  assert.match(css, /\.mc-map-token-portrait img[\s\S]*object-fit:\s*cover/);
});

test("la sincronización observa Actor y cambios de asignación de usuario", () => {
  assert.match(main, /Hooks\.on\("updateActor"/);
  assert.match(main, /Hooks\.on\("updateUser"/);
});

test("el modo ligero se resuelve antes de crear la aplicación y sin canvasReady", () => {
  assert.match(main, /MobileLightweightModeService/);
  assert.match(main, /lightweightMode\.ensure/);
  assert.ok(main.indexOf("lightweightMode.ensure") < main.indexOf("game.system.id"));
  assert.match(main, /register\(MODULE_ID, "lightweightMode"/);
  assert.match(lightweight, /settings\.set\(CORE_NAMESPACE, NO_CANVAS_KEY, true\)/);
  assert.match(lightweight, /RELOAD_GUARD_KEY/);
  assert.doesNotMatch(`${main}\n${lightweight}`, /canvasReady|Hooks\.on\(["']canvas/);
});

test("Mobile Companion Mode aísla el chrome de Foundry sin ocultar diálogos", () => {
  assert.match(main, /MobileUiIsolationService/);
  assert.ok(main.indexOf("mobileUiIsolation.sync") < main.indexOf("lightweightMode.ensure"));
  assert.match(isolation, /mobile-companion-mode/);
  for (const selector of ["#sidebar", "#ui-left", "#ui-right", "#hotbar", "#chat-form", "#players", "#pause"]) {
    assert.match(css, new RegExp(selector));
  }
  assert.match(css, /body\.mobile-companion-mode[\s\S]*pointer-events:\s*none\s*!important/);
  assert.doesNotMatch(css, /body\.mobile-companion-mode[\s\S]*?\.application[\s\S]*?display:\s*none/);
});

test("las acciones se delegan en adaptadores especializados", () => {
  for (const adapter of ["PF1SkillAdapter", "PF1SpellAdapter", "PF1AttackAdapter", "PF1InventoryAdapter", "FoundryChatAdapter"]) {
    assert.match(main, new RegExp(adapter));
  }
  assert.match(template, /data-action="rollSkill"/);
  assert.match(template, /data-action="useSpell"/);
  assert.match(template, /data-action="useAttack"/);
  assert.match(template, /data-action="useItem"/);
  assert.match(template, /data-action="restActor"/);
  assert.match(template, /data-action="rollInitiative"/);
  assert.match(template, /data-action="openDiceBuilder"/);
  assert.match(template, /data-action="rollCustomDice"/);
  assert.match(template, /class="mc-cast-button"/);
  assert.match(template, /MOBILE_COMPANION\.Actions\.Cast/);
});

test("el constructor de dados es modal, accesible y no declara persistencia", () => {
  assert.match(template, /class="mc-dice-dialog" role="dialog" aria-modal="true"/);
  assert.match(template, /data-mc-dice-formula/);
  assert.match(css, /\.mc-dice-dialog\s*\{[\s\S]*position:\s*fixed/);
  assert.doesNotMatch(template, /preset/i);
});

test("Shake to Roll se activa por gesto y Dice So Nice permanece opcional", () => {
  assert.match(main, /register\(MODULE_ID, "enable3dDice"/);
  assert.match(main, /register\(MODULE_ID, "enableShakeToRoll"/);
  assert.match(main, /new Dice3DService/);
  assert.match(main, /new ShakeToRollService/);
  assert.match(template, /data-action="toggleShake"/);
  assert.match(template, /data-shake-state="\{\{shake\.state\}\}"/);
  assert.match(css, /\.mc-shake-action\[data-shake-state="ready"\]/);
});

test("la UI incluye estados busy, vacíos y duración configurable", () => {
  assert.match(main, /overlayDuration/);
  assert.match(main, /createChatMessage[\s\S]*isNew: true/);
  assert.match(main, /updateChatMessage[\s\S]*isNew: false/);
  assert.match(template, /data-mc-search-empty="skills"/);
  assert.match(template, /MOBILE_COMPANION\.Empty\.Spells/);
  assert.match(css, /button\.is-busy/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test("el chat nunca usa interpolación HTML sin escapar", () => {
  assert.doesNotMatch(template, /\{\{\{\s*content\s*\}\}\}/);
  assert.match(template, /\{\{content\}\}/);
  assert.match(template, /roll\.breakdown/);
  assert.match(css, /\.mc-skill-row \.mc-row-action[\s\S]*height:\s*auto\s*!important/);
});

test("el resultado se muestra en una capa fija sin ocupar espacio del layout", () => {
  assert.match(overlay, /layer\.className = `roll-result-overlay/);
  assert.match(css, /\.roll-result-overlay\s*\{[\s\S]*?position:\s*fixed/);
  assert.match(css, /z-index:\s*100100/);
  assert.match(css, /mc-roll-result-in/);
  assert.match(css, /mc-roll-result-out/);
  assert.match(css, /\.roll-result-overlay\.is-critical/);
  assert.match(css, /\.roll-result-overlay\.is-fumble/);
});

test("la ficha permite editar vida y presenta los estados activos alrededor del retrato", () => {
  assert.match(template, /data-action="openHealthEditor"/);
  assert.match(template, /data-action="saveHealth"/);
  assert.match(template, /class="mc-health-dialog" role="dialog"/);
  assert.match(template, /actor\.statusesLeft/);
  assert.match(template, /actor\.statusesRight/);
  assert.match(css, /\.mc-status-rail/);
  assert.match(css, /\.mc-health-panel/);
});
