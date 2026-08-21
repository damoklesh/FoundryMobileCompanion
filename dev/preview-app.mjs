import { ActionFeedbackOverlay } from "../scripts/action-feedback-overlay.mjs";
import { GenericRollOverlay } from "../scripts/generic-roll-overlay.mjs";
import { RollResultOverlay } from "../scripts/roll-result-overlay.mjs";

const portrait = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 500 500'%3E%3Cdefs%3E%3CradialGradient id='g'%3E%3Cstop stop-color='%23806a4d'/%3E%3Cstop offset='1' stop-color='%2317110d'/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect width='500' height='500' fill='url(%23g)'/%3E%3Ccircle cx='250' cy='185' r='85' fill='%2332261f'/%3E%3Cpath d='M80 500c20-145 92-220 170-220s150 75 170 220' fill='%23251c18'/%3E%3Cpath d='M135 420l115-115 115 115' fill='none' stroke='%23957a4e' stroke-width='18'/%3E%3C/svg%3E";
const invisibleIcon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cpath fill='%23e8d8b3' d='M4 32s10-17 28-17 28 17 28 17-10 17-28 17S4 32 4 32m28-10a10 10 0 1 0 0 20 10 10 0 0 0 0-20'/%3E%3Cpath stroke='%23b33727' stroke-width='7' d='M9 8l46 48'/%3E%3C/svg%3E";
const proneIcon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='15' cy='38' r='8' fill='%23e8d8b3'/%3E%3Cpath fill='none' stroke='%23e8d8b3' stroke-width='8' stroke-linecap='round' d='M24 37h20l11 12M29 39L17 53M40 37l9-15'/%3E%3C/svg%3E";

const tabs = [
  ["main", "Principal", "fa-shield-halved"], ["map", "Mapa", "fa-map-location-dot"], ["attacks", "Ataques", "fa-khanda"],
  ["inventory", "Inventario", "fa-box-open"], ["skills", "Habilidades", "fa-brain"],
  ["spells", "Conjuros", "fa-fire-flame-curved"], ["chat", "Chat", "fa-comments"]
];

const skills = [
  { id: "per", name: "Percepción", ability: "SAB", ranks: 8, total: "+12", trained: true },
  { id: "acr", name: "Acrobacias", ability: "DES", ranks: 5, total: "+9", trained: true, acp: true },
  { id: "apr", name: "Tasación", ability: "INT", ranks: 0, total: "+4" },
  { id: "blf", name: "Engañar", ability: "CAR", ranks: 2, total: "+6", trained: true },
  { id: "crf.crf1", name: "Artesanía (Alquimia)", ability: "INT", ranks: 6, total: "+10", trained: true },
  { id: "dip", name: "Diplomacia", ability: "CAR", ranks: 0, total: "+4" },
  { id: "spl", name: "Conocimiento de conjuros", ability: "INT", ranks: 8, total: "+12", trained: true },
  { id: "ste", name: "Sigilo", ability: "DES", ranks: 7, total: "+11", trained: true, acp: true }
];

const spells = {
  primary: [
    { id: "magic-missile", name: "Proyectil mágico", school: "Evocación", level: 1, state: "ready", stateLabel: "Preparado", uses: "3/3", castable: true },
    { id: "ray-frost", name: "Rayo de escarcha", school: "Evocación", level: 0, state: "ready", stateLabel: "Preparado", uses: "1/1", castable: true },
    { id: "invisibility", name: "Invisibilidad", school: "Ilusión", level: 2, state: "used", stateLabel: "Gastado", uses: "0/1", castable: false },
    { id: "fly", name: "Volar", school: "Transmutación", level: 3, state: "ready", stateLabel: "Preparado", uses: "1/2", castable: true }
  ],
  secondary: [
    { id: "guidance", name: "Orientación divina", school: "Adivinación", level: 0, state: "at-will", stateLabel: "A voluntad", uses: "A voluntad", castable: true },
    { id: "bless", name: "Bendecir", school: "Encantamiento", level: 1, state: "available", stateLabel: "Disponible", uses: "2/2", castable: true },
    { id: "cure", name: "Curar heridas leves", school: "Conjuración", level: 1, state: "ready", stateLabel: "Preparado", uses: "1/2", castable: true }
  ]
};

const attacks = [
  { id: "PzbIFhUmID4pdW7k:0d81rmzzhwlf6sfo", itemId: "PzbIFhUmID4pdW7k", actionId: "0d81rmzzhwlf6sfo", name: "Rapier +1 agil", type: "mwak", typeLabel: "Cuerpo a cuerpo", range: "Cuerpo a cuerpo", damage: "1d6 perforante", icon: "fa-dice-d20" },
  { id: "5arn1Lkc7xcGN1rT:v3teurqmkaib0rai", itemId: "5arn1Lkc7xcGN1rT", actionId: "v3teurqmkaib0rai", name: "Shortbow", type: "rwak", typeLabel: "A distancia", range: "60 ft", damage: "1d6 perforante", icon: "fa-bullseye" },
  { id: "8aXT58BZDijScxTO:3d5k15aepyp5sclw", itemId: "8aXT58BZDijScxTO", actionId: "3d5k15aepyp5sclw", name: "Dagger", type: "mwak", typeLabel: "Cuerpo a cuerpo", range: "Cuerpo a cuerpo", damage: "1d4 perforante", icon: "fa-dice-d20" }
];

const inventory = [
  { id: "rapier", name: "Estoque +1 ágil", type: "Arma", category: "equipped", equipped: true, quantity: 1, icon: "fa-khanda" },
  { id: "buckler", name: "Rodela", type: "Escudo", category: "equipped", equipped: true, quantity: 1, icon: "fa-shield" },
  { id: "haversack", name: "Mochila práctica", type: "Contenedor", category: "container", quantity: 1, icon: "fa-suitcase", container: true },
  { id: "dagger", name: "Daga", type: "Arma", category: "backpack", quantity: 2, icon: "fa-khanda", nested: true, parent: "Mochila práctica" },
  { id: "potion", name: "Poción de curar heridas", type: "Consumible", category: "consumable", quantity: 3, icon: "fa-flask", usable: true },
  { id: "rope", name: "Cuerda de seda", type: "Equipo", category: "backpack", quantity: 1, icon: "fa-link" }
];

const messages = [
  { id: "m1", alias: "Darius", time: "20:41", kind: "message", content: "Vigilaré la puerta norte." },
  { id: "m2", alias: "Rabirus", time: "20:42", kind: "roll", flavor: "Prueba de Percepción", formula: "1d20 + 12", naturalRoll: 15, modifier: 12, total: 27 },
  { id: "m3", alias: "GM", time: "20:43", kind: "ooc", content: "La sesión termina a las 23:00." },
  { id: "m4", alias: "GM → Darius", time: "20:44", kind: "whisper", content: "Oyes pasos detrás del muro." },
  { id: "m5", alias: "GM", time: "20:45", kind: "whisper", hidden: true },
  { id: "m6", alias: "Arquero Zen", time: "20:46", kind: "roll", attack: {
    label: "Ataque Arco Normal (Attack)",
    entries: [{ attackLabel: "Ataque #1", attackTotal: 29, damageLabel: "Daño", damageTotal: 12, hasDamage: true }]
  } }
];

const state = {
  tab: new URLSearchParams(location.search).get("tab") || "main",
  filters: { skills: "all", spells: "all", attacks: "all", inventory: "all", chat: "all" },
  spellbook: "primary",
  favorites: { skills: new Set(["per"]), spells: new Set(["magic-missile"]), attacks: new Set(["PzbIFhUmID4pdW7k:0d81rmzzhwlf6sfo"]) },
  attackDialog: null,
  healthOpen: false,
  health: 34,
  shakeState: "disabled",
  diceOpen: false,
  dice: { 20: 1, 4: 0, 6: 0, 8: 0, 10: 0, 12: 0, 100: 0 },
  modifier: 0,
  mapMove: false,
  mapSelected: null,
  mapPosition: { i: 8, j: 4 }
};

const params = new URLSearchParams(location.search);
const naturalRoll = Number(params.get("naturalRoll")) || 14;
const duration = Number(params.get("duration")) || 1800;
const rollOverlay = new RollResultOverlay({ duration, labels: { critical: "Crítico", fumble: "Pifia", naturalRoll: "D20", modifier: "Modificador", total: "Total" } });
const actionOverlay = new ActionFeedbackOverlay({ duration });
const genericRollOverlay = new GenericRollOverlay({ duration });
const shell = document.querySelector("#preview-shell");

function escape(value) {
  return String(value ?? "").replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]);
}

function header(title) {
  return `<header class="mc-list-header"><img src="${portrait}" alt="Thorgar Ironwolf"><div><strong>Thorgar Ironwolf</strong><span>Humano · Guerrero 8</span></div><h1>${title}</h1></header>`;
}

function search(domain, placeholder) {
  return `<label class="mc-search"><i class="fa-solid fa-magnifying-glass"></i><input type="search" data-mc-search="${domain}" placeholder="${placeholder}"></label>`;
}

function searchEmpty(domain) {
  return `<p class="mc-empty mc-search-empty" data-mc-search-empty="${domain}" hidden>Ningún resultado coincide con la búsqueda.</p>`;
}

function filters(domain, definitions) {
  return `<div class="mc-filter-bar" role="group">${definitions.map(([id, label]) => `<button type="button" class="${state.filters[domain] === id ? "is-active" : ""}" data-preview-filter="${domain}" data-filter="${id}">${label}</button>`).join("")}</div>`;
}

function section(domain, title, rows) {
  if (!rows) return "";
  return `<section class="mc-list-section" data-mc-domain-section="${domain}"><h3>${title}</h3>${rows}</section>`;
}

function favoriteButton(domain, id) {
  const favorite = state.favorites[domain].has(id);
  return `<button class="mc-favorite ${favorite ? "is-active" : ""}" type="button" data-preview-favorite="${domain}" data-favorite-id="${id}" aria-label="${favorite ? "Quitar de favoritos" : "Añadir a favoritos"}"><i class="${favorite ? "fa-solid" : "fa-regular"} fa-star"></i></button>`;
}

function mainView() {
  const percent = Math.min(100, Math.max(0, Math.round((state.health / 42) * 100)));
  const shakeEnabled = state.shakeState !== "disabled";
  const shakeStatus = shakeEnabled ? "Listo" : "Desactivado";
  const shakeAction = shakeEnabled ? "Desactivar" : "Activar";
  const healthDialog = state.healthOpen ? '<div class="mc-health-dialog" role="dialog" aria-modal="true" aria-labelledby="preview-health-title"><button class="mc-health-backdrop" type="button" data-preview-health-close aria-label="Cancelar"></button><section class="mc-health-panel"><header><span><i class="fa-solid fa-heart-pulse"></i></span><div><small>Puntos de golpe</small><h2 id="preview-health-title">Actualizar vida</h2></div></header><label><span>Vida actual</span><input type="number" step="1" value="' + state.health + '" data-preview-health-value inputmode="numeric"></label><p>Vida máxima: <strong>42</strong></p><footer><button type="button" data-preview-health-close>Cancelar</button><button type="button" class="is-primary" data-preview-health-save><i class="fa-solid fa-check"></i>Guardar</button></footer></section></div>' : "";
  return `<header class="mc-hero" aria-labelledby="preview-character-name"><img class="mc-hero-backdrop" alt="" src="${portrait}"><div class="mc-portrait-frame"><img class="mc-portrait" alt="Thorgar Ironwolf" src="${portrait}"><span class="mc-portrait-crest"><i class="fa-solid fa-shield-halved"></i></span></div><div class="mc-status-rail is-left" aria-label="Estados activos"><span class="mc-status-chip" title="Invisible"><img src="${invisibleIcon}" alt=""><small>Invisible</small></span></div><div class="mc-status-rail is-right" aria-label="Estados activos"><span class="mc-status-chip" title="Tumbado/a"><img src="${proneIcon}" alt=""><small>Tumbado/a</small></span></div><div class="mc-nameplate"><h1 id="preview-character-name">Thorgar Ironwolf</h1><p><span></span>Humano · Guerrero 8<span></span></p></div></header>
    <section class="mc-vitals" aria-label="Defensa y vida"><article class="mc-stat mc-ac"><h2>CA</h2><strong>21</strong><i class="fa-solid fa-shield-halved"></i></article><article class="mc-stat mc-health"><h2>Vida</h2><button type="button" class="mc-health-trigger" data-preview-health-open aria-haspopup="dialog" aria-label="Editar vida: ${state.health} / 42"><p><strong>${state.health}</strong><span>/ 42</span></p><span class="mc-health-bar" role="progressbar" aria-valuemin="0" aria-valuemax="42" aria-valuenow="${state.health}"><span style="width:${percent}%"></span></span></button></article></section>
    <section class="mc-saves" aria-labelledby="preview-saves-heading"><div class="mc-section-title"><span></span><h2 id="preview-saves-heading">Salvaciones</h2><span></span></div><div class="mc-save-grid">${[["Fortaleza",8,"fa-shield"],["Reflejos",5,"fa-feather-pointed"],["Voluntad",10,"fa-brain"]].map(([label,modifier,icon]) => `<button data-preview-roll data-label="${label}" data-modifier="${modifier}" aria-label="Tirar ${label} +${modifier}"><span class="mc-save-label">${label}</span><strong>+${modifier}</strong><small><i class="fa-solid ${icon}"></i></small></button>`).join("")}</div></section>
    <section class="mc-character-actions" aria-label="Acciones del personaje"><button type="button" data-preview-initiative aria-label="Iniciativa"><i class="fa-solid fa-flag-checkered"></i><span>Iniciativa</span></button><button type="button" data-preview-dice-open aria-label="Dados"><i class="fa-solid fa-dice"></i><span>Dados</span></button><button type="button" class="mc-shake-action" data-preview-shake data-shake-state="${state.shakeState}" aria-label="${shakeAction}: Shake to Roll" title="${shakeAction}"><i class="fa-solid fa-dice-d20"></i><span>Agitar<small>${shakeStatus}</small></span></button><button type="button" data-preview-use="Descanso" data-label="Descansar" aria-label="Descansar"><i class="fa-solid fa-bed"></i><span>Descansar</span></button></section>${healthDialog}`;
}

function mapColumnName(index) {
  let value = index + 1;
  let label = "";
  while (value > 0) {
    value -= 1;
    label = String.fromCharCode(65 + (value % 26)) + label;
    value = Math.floor(value / 26);
  }
  return label;
}

function mapLabel({ i, j }) {
  return `${mapColumnName(j)}${i + 1}`;
}

function mapView() {
  const startI = Math.max(0, state.mapPosition.i - 4);
  const startJ = Math.max(0, state.mapPosition.j - 4);
  const columns = Array.from({ length: 9 }, (_, index) => startJ + index);
  const rows = Array.from({ length: 9 }, (_, index) => startI + index);
  // Los demás tokens conservan su posición de Scene; al moverse el observador
  // cambia su posición relativa dentro del viewport centrado.
  const ally = { i: 9, j: 2 };
  const enemy = { i: 7, j: 5 };
  const cells = rows.map((i) => `<span class="mc-grid-row" aria-hidden="true">${i + 1}</span>${columns.map((j) => {
    const own = i === state.mapPosition.i && j === state.mapPosition.j;
    const isAlly = i === ally.i && j === ally.j;
    const isEnemy = i === enemy.i && j === enemy.j;
    const selected = state.mapSelected?.i === i && state.mapSelected?.j === j;
    const token = own || isAlly || isEnemy;
    const relation = own ? "self" : isAlly ? "ally" : "enemy";
    const tokenName = own ? "Thorgar Ironwolf" : isAlly ? "Lysandra" : "Esqueleto";
    const tokenClass = own ? "is-self is-own" : isAlly ? "is-ally" : "is-enemy";
    const tokenIcon = own ? "fa-shield-halved" : isAlly ? "fa-user-group" : "fa-skull";
    return `<button type="button" class="mc-map-cell ${own ? "is-current" : ""} ${selected ? "is-selected" : ""} ${token ? "has-token" : ""}" role="gridcell" data-preview-map-cell data-map-row="${i}" data-map-column="${j}" aria-label="${mapLabel({ i, j })}${token ? `, ${tokenName}` : ""}" ${state.mapMove && !own ? "" : "disabled"}>${token ? `<span class="mc-map-token ${tokenClass}" data-relation="${relation}" title="${tokenName} · ${mapLabel({ i, j })}"><span class="mc-map-token-portrait"><img src="${portrait}" alt=""></span><i class="fa-solid ${tokenIcon}"></i></span>` : ""}${selected ? '<i class="fa-solid fa-location-crosshairs mc-map-target"></i>' : ""}</button>`;
  }).join("")}`).join("");
  const selectedLabel = state.mapSelected ? mapLabel(state.mapSelected) : "";
  const distance = state.mapSelected ? Math.max(Math.abs(state.mapSelected.i - state.mapPosition.i), Math.abs(state.mapSelected.j - state.mapPosition.j)) * 5 : 0;
  const geometry = '<svg class="mc-map-geometry" viewBox="0 0 9 9" preserveAspectRatio="none" aria-hidden="true"><g class="mc-map-wall is-wall is-solid" data-wall-id="preview-wall"><line x1="0" y1="3" x2="5" y2="3"></line></g><g class="mc-map-wall is-door is-solid is-closed" data-wall-id="preview-door"><line x1="5" y1="3" x2="7" y2="3"></line><circle class="mc-map-door-marker is-closed" cx="6" cy="3" r="0.16"></circle></g><g class="mc-map-wall is-wall is-movement" data-wall-id="preview-railing"><line x1="7" y1="3" x2="7" y2="8"></line></g></svg>';
  return `${header("Mapa")}<section class="mc-map-view" data-view="map"><h2 class="mc-visually-hidden">Mapa</h2><header class="mc-map-scene"><span><i class="fa-solid fa-map-location-dot"></i></span><div><small>Escena activa</small><strong>Cripta de los Susurros</strong></div><b>${mapLabel(state.mapPosition)}</b></header><div class="mc-map-frame"><div class="mc-tactical-grid" role="grid" aria-label="Cuadrícula táctica" style="--mc-map-columns: 9;">${geometry}<span class="mc-grid-corner"><i class="fa-solid fa-compass"></i></span>${columns.map((j) => `<span class="mc-grid-column">${mapColumnName(j)}</span>`).join("")}${cells}</div></div><div class="mc-map-summary"><span><small>Posición</small><strong>${mapLabel(state.mapPosition)}</strong></span><span><small>Movimiento</small><strong>30 ft</strong></span><span><small>Escala por celda</small><strong>5 ft</strong></span></div><div class="mc-map-legend" aria-label="Leyenda del mapa"><span><i class="mc-legend-token is-own"></i>Tú</span><span><i class="mc-legend-token is-ally"></i>Aliados</span><span><i class="mc-legend-token is-enemy"></i>Enemigos</span><span><i class="mc-legend-token is-neutral"></i>Neutrales</span><span><i class="mc-legend-wall"></i>Barreras</span><span><i class="mc-legend-door"></i>Puertas</span><span><i class="fa-solid fa-eye-slash"></i>Vista abstracta segura</span></div>${state.mapMove ? `<aside class="mc-map-move-panel" aria-live="polite"><div><small>Destino</small><strong>${selectedLabel || "Selecciona una celda"}</strong>${state.mapSelected ? `<span>≈ ${distance} ft</span>` : ""}</div><button type="button" data-preview-map-cancel>Cancelar</button><button type="button" class="is-primary" data-preview-map-confirm ${state.mapSelected ? "" : "disabled"}>Confirmar</button></aside>` : '<div class="mc-map-actions"><button type="button" data-preview-map-center><i class="fa-solid fa-crosshairs"></i>Centrar</button><button type="button" class="is-primary" data-preview-map-begin><i class="fa-solid fa-shoe-prints"></i>Mover</button></div>'}</section>`;
}

const diceSides = [20, 4, 6, 8, 10, 12, 100];

function diceFormula() {
  const terms = diceSides.filter((sides) => state.dice[sides]).map((sides) => `${state.dice[sides]}d${sides}`);
  let formula = terms.join(" + ");
  if (state.modifier > 0) formula += ` + ${state.modifier}`;
  if (state.modifier < 0) formula += ` - ${Math.abs(state.modifier)}`;
  return formula || "Selecciona al menos un dado";
}

function diceDialog() {
  if (!state.diceOpen) return "";
  const dice = diceSides.map((sides) => `<article class="mc-die-stepper"><strong>d${sides}</strong><div><button type="button" data-preview-die="${sides}" data-delta="-1" aria-label="Quitar d${sides}" ${state.dice[sides] ? "" : "disabled"}>−</button><span aria-label="d${sides}: ${state.dice[sides]}">${state.dice[sides]}</span><button type="button" data-preview-die="${sides}" data-delta="1" aria-label="Añadir d${sides}">+</button></div></article>`).join("");
  const canRoll = diceSides.some((sides) => state.dice[sides] > 0);
  return `<div class="mc-dice-dialog" role="dialog" aria-modal="true" aria-labelledby="preview-dice-title"><button class="mc-dice-backdrop" type="button" data-preview-dice-close aria-label="Cancelar"></button><section class="mc-dice-panel"><header><span><i class="fa-solid fa-dice-d20"></i></span><div><small>Tirada libre</small><h2 id="preview-dice-title">Tirada personalizada</h2></div><button type="button" data-preview-dice-close aria-label="Cancelar"><i class="fa-solid fa-xmark"></i></button></header><div class="mc-dice-grid">${dice}</div><label class="mc-dice-modifier"><span>Modificador</span><input type="number" min="-999" max="999" value="${state.modifier}" data-preview-modifier inputmode="numeric"></label><div class="mc-dice-preview"><small>Fórmula</small><strong data-mc-dice-formula>${diceFormula()}</strong></div><footer><button type="button" class="mc-dice-clear" data-preview-dice-clear>Limpiar</button><button type="button" class="mc-dice-roll" data-preview-dice-roll ${canRoll ? "" : "disabled"}><i class="fa-solid fa-dice"></i>Tirar</button></footer></section></div>`;
}

function attackDialog() {
  const attack = attacks.find(({ id }) => id === state.attackDialog);
  if (!attack) return "";
  return `<div class="mc-dice-dialog mc-preview-attack-dialog" role="dialog" aria-modal="true" aria-labelledby="preview-attack-title"><button class="mc-dice-backdrop" type="button" data-preview-attack-close aria-label="Cancelar"></button><section class="mc-dice-panel"><header><span><i class="fa-solid fa-khanda"></i></span><div><small>Pathfinder 1e</small><h2 id="preview-attack-title">Ataque PF1: ${escape(attack.name)}</h2></div><button type="button" data-preview-attack-close aria-label="Cancelar"><i class="fa-solid fa-xmark"></i></button></header><p class="mc-preview-attack-summary">${escape(attack.typeLabel)} · ${escape(attack.damage)}</p><footer><button type="button" class="mc-dice-clear" data-preview-attack-close>Cancelar</button><button type="button" class="mc-dice-roll" data-preview-attack-execute="single">Single Attack</button><button type="button" class="mc-dice-roll" data-preview-attack-execute="full">Full Attack</button></footer></section></div>`;
}

function skillRow(item) {
  return `<article class="mc-list-row mc-skill-row" data-mc-domain-row="skills" data-kinds="${item.trained ? "trained" : ""}" data-search="${escape(item.name)} ${item.ability}">${favoriteButton("skills", item.id)}<button class="mc-row-action" type="button" data-preview-skill="${item.id}" data-label="${escape(item.name)}" data-modifier="${Number(item.total)}"><span class="mc-row-copy"><strong>${escape(item.name)}</strong><small>${item.ability} · rangos ${item.ranks}${item.acp ? " · ACP" : ""}</small></span><b>${item.total}</b></button></article>`;
}

function skillsView() {
  const favorites = skills.filter((item) => state.favorites.skills.has(item.id)).map(skillRow).join("");
  const others = skills.filter((item) => !state.favorites.skills.has(item.id)).map(skillRow).join("");
  return `${header("Habilidades")}<section class="mc-list-view" data-view="skills">${search("skills", "Buscar habilidades...")}${filters("skills", [["all","Todo"],["trained","Entrenadas"],["favorites","Favoritos"]])}${section("skills", '<i class="fa-solid fa-star"></i> Favoritos', favorites)}${section("skills", `Todas las habilidades <span>${skills.length}</span>`, others)}${searchEmpty("skills")}</section>`;
}

function spellRow(item) {
  return `<article class="mc-list-row mc-spell-row is-${item.state}" data-mc-domain-row="spells" data-kinds="${item.castable ? "available" : ""}" data-search="${escape(item.name)} ${escape(item.school)}">${favoriteButton("spells", item.id)}<span class="mc-row-copy"><strong>${escape(item.name)}</strong><small>${escape(item.school)} · ${item.stateLabel} · ${item.uses}</small></span><b class="mc-level-badge">${item.level}</b><button class="mc-cast-button" type="button" data-preview-use="Conjuro" data-label="${escape(item.name)}" aria-label="Lanzar ${escape(item.name)}" ${item.castable ? "" : "disabled"}><i class="fa-solid fa-wand-sparkles"></i><span>Lanzar</span></button></article>`;
}

function spellsView() {
  const items = spells[state.spellbook];
  const favorites = items.filter((item) => state.favorites.spells.has(item.id)).map(spellRow).join("");
  const levels = [...new Set(items.filter((item) => !state.favorites.spells.has(item.id)).map((item) => item.level))].sort().map((level) => section("spells", `Nivel ${level}`, items.filter((item) => item.level === level && !state.favorites.spells.has(item.id)).map(spellRow).join(""))).join("");
  return `${header("Conjuros")}<section class="mc-list-view" data-view="spells"><div class="mc-book-tabs" role="tablist"><button role="tab" aria-selected="${state.spellbook === "primary"}" class="${state.spellbook === "primary" ? "is-active" : ""}" data-preview-book="primary">Mago</button><button role="tab" aria-selected="${state.spellbook === "secondary"}" class="${state.spellbook === "secondary" ? "is-active" : ""}" data-preview-book="secondary">Clérigo</button></div>${search("spells", "Buscar conjuros...")}${filters("spells", [["all","Todo"],["available","Disponibles"],["favorites","Favoritos"]])}<div class="mc-slots" aria-label="Espacios de conjuro">${[0,1,2,3].map((level) => `<span><small>${level}</small><strong>${level ? `${4-level}/${5-level}` : "4/4"}</strong></span>`).join("")}</div>${section("spells", '<i class="fa-solid fa-star"></i> Favoritos', favorites)}${levels}${searchEmpty("spells")}</section>`;
}

function attackRow(item) {
  return `<article class="mc-list-row mc-attack-row" data-mc-domain-row="attacks" data-kinds="${item.type}" data-search="${escape(item.name)} ${item.typeLabel}">${favoriteButton("attacks", item.id)}<button class="mc-row-action" type="button" data-preview-attack="${item.id}" data-item-id="${item.itemId}" data-action-id="${item.actionId}"><span class="mc-row-copy"><strong>${escape(item.name)}</strong><small>${item.typeLabel} · ${item.range} · ${item.damage}</small></span><b><i class="fa-solid ${item.icon}"></i></b></button></article>`;
}

function attacksView() {
  const favorites = attacks.filter((item) => state.favorites.attacks.has(item.id)).map(attackRow).join("");
  return `${header("Ataques")}<section class="mc-list-view" data-view="attacks">${search("attacks", "Buscar ataques...")}${filters("attacks", [["all","Todo"],["mwak","Cuerpo a cuerpo"],["rwak","A distancia"],["favorites","Favoritos"]])}${section("attacks", '<i class="fa-solid fa-star"></i> Favoritos', favorites)}${section("attacks", "Ataques cuerpo a cuerpo", attacks.filter((item) => item.type === "mwak" && !state.favorites.attacks.has(item.id)).map(attackRow).join(""))}${section("attacks", "Ataques a distancia", attacks.filter((item) => item.type === "rwak" && !state.favorites.attacks.has(item.id)).map(attackRow).join(""))}${searchEmpty("attacks")}</section>`;
}

function inventoryRow(item) {
  return `<article class="mc-list-row mc-inventory-row ${item.nested ? "is-nested" : ""}" data-mc-domain-row="inventory" data-kinds="${item.category}${item.equipped ? " equipped" : ""}" data-search="${escape(item.name)} ${item.type}"><span class="mc-item-icon"><i class="fa-solid ${item.icon}"></i></span><span class="mc-row-copy"><strong>${escape(item.name)}</strong><small>${item.type}${item.parent ? ` · ${item.parent}` : ""}</small></span><span class="mc-item-quantity">×${item.quantity}</span>${item.usable ? `<button class="mc-use-button" data-preview-use="Objeto" data-label="${escape(item.name)}">Usar</button>` : ""}</article>`;
}

function inventoryView() {
  return `${header("Inventario")}<section class="mc-list-view" data-view="inventory">${search("inventory", "Buscar en el inventario...")}${filters("inventory", [["all","Todo"],["equipped","Equipado"],["consumable","Consumibles"],["container","Contenedores"]])}<div class="mc-inventory-summary"><span><i class="fa-solid fa-weight-hanging"></i><small>Carga</small><strong>38 / 100</strong></span><span><i class="fa-solid fa-coins"></i><small>Monedas</small><strong>125 po · 8 pp</strong></span></div>${section("inventory", "Equipado", inventory.filter((item) => item.equipped).map(inventoryRow).join(""))}${section("inventory", "Mochila y contenedores", inventory.filter((item) => !item.equipped).map(inventoryRow).join(""))}${searchEmpty("inventory")}</section>`;
}

function chatView() {
  const rows = messages.map((message) => {
    const attack = message.attack
      ? `<div class="mc-chat-attack"><small class="mc-chat-attack-name">${escape(message.attack.label)}</small>${message.attack.entries.map((entry) => `<div class="mc-chat-attack-row"><span><small>${escape(entry.attackLabel)}</small><strong>${entry.attackTotal}</strong></span>${entry.hasDamage ? `<span><small>${escape(entry.damageLabel)}</small><strong>${entry.damageTotal}</strong></span>` : ""}</div>`).join("")}</div>`
      : "";
    return `<article class="mc-chat-message is-${message.kind}" data-chat-kind="${message.kind}" data-message-id="${message.id}"><header><span>${escape(message.alias)}</span><time>${message.time}</time></header>${message.flavor ? `<small>${escape(message.flavor)}</small>` : ""}${message.hidden ? '<p class="mc-hidden-content"><i class="fa-solid fa-eye-slash"></i>Contenido oculto por Foundry</p>' : message.content ? `<p>${escape(message.content)}</p>` : ""}${attack}${message.total ? `<div class="mc-chat-roll"><i class="fa-solid fa-dice-d20"></i><span>${message.formula}</span>${Number.isFinite(message.naturalRoll) ? `<small>${message.naturalRoll} ${message.modifier >= 0 ? "+" : ""}${message.modifier} →</small>` : ""}<strong>${message.total}</strong></div>` : ""}</article>`;
  }).join("");
  return `${header("Chat")}<section class="mc-list-view mc-chat-view" data-view="chat">${filters("chat", [["all","Todo"],["roll","Tiradas"],["ooc","Fuera de personaje"],["whisper","Susurros"]])}<div class="mc-chat-stream" aria-live="polite">${rows}</div><p class="mc-chat-readonly"><i class="fa-solid fa-lock"></i>Chat en modo lectura; envía mensajes desde Foundry.</p></section>`;
}

function render() {
  const view = ({ main: mainView, map: mapView, skills: skillsView, spells: spellsView, attacks: attacksView, inventory: inventoryView, chat: chatView })[state.tab] ?? mainView;
  shell.innerHTML = `<div class="mc-ornament mc-ornament-top"><span></span><i class="fa-solid fa-diamond"></i><span></span></div><main class="mc-content ${state.tab === "main" ? "" : "mc-content-list"}">${view()}</main>${diceDialog()}${attackDialog()}<nav class="mc-tabs" aria-label="Navegación">${tabs.map(([id,label,icon]) => `<button type="button" class="${state.tab === id ? "is-active" : ""}" data-preview-tab="${id}" ${state.tab === id ? 'aria-current="page"' : ""}><i class="fa-solid ${icon}"></i><span>${label}</span></button>`).join("")}</nav><div class="mc-ornament mc-ornament-bottom"><span></span><i class="fa-solid fa-diamond"></i><span></span></div>`;
  applyFilter(state.tab);
  if (state.tab === "chat") shell.querySelector(".mc-chat-stream").scrollTop = 0;
  const healthInput = shell.querySelector("[data-preview-health-value]");
  healthInput?.focus();
  healthInput?.select();
}

function applyFilter(domain) {
  const selected = state.filters[domain] ?? "all";
  shell.querySelectorAll(`[data-mc-domain-row="${domain}"]`).forEach((row) => {
    const favoriteId = row.querySelector("[data-favorite-id]")?.dataset.favoriteId;
    const isFavorite = favoriteId ? state.favorites[domain]?.has(favoriteId) : false;
    row.hidden = selected !== "all" && (selected === "favorites" ? !isFavorite : !row.dataset.kinds?.split(" ").includes(selected));
  });
  shell.querySelectorAll(`[data-mc-domain-section="${domain}"]`).forEach((sectionElement) => {
    sectionElement.hidden = !sectionElement.querySelector(`[data-mc-domain-row="${domain}"]:not([hidden])`);
  });
  if (domain === "chat") shell.querySelectorAll("[data-chat-kind]").forEach((message) => { message.hidden = selected !== "all" && message.dataset.chatKind !== selected; });
}

function runPreviewAction(target, operation) {
  if (target.disabled || target.getAttribute("aria-busy") === "true") return;
  target.disabled = true;
  target.classList.add("is-busy");
  target.setAttribute("aria-busy", "true");
  setTimeout(() => {
    target.disabled = false;
    target.classList.remove("is-busy");
    target.removeAttribute("aria-busy");
    operation();
  }, 300);
}

shell.addEventListener("click", (event) => {
  const target = event.target.closest("button");
  if (!target) return;
  if (target.dataset.previewTab) { state.tab = target.dataset.previewTab; render(); return; }
  if ("previewHealthOpen" in target.dataset) { state.healthOpen = true; render(); return; }
  if ("previewHealthClose" in target.dataset) { state.healthOpen = false; render(); return; }
  if ("previewHealthSave" in target.dataset) {
    const value = Number(shell.querySelector("[data-preview-health-value]")?.value);
    if (Number.isInteger(value)) state.health = value;
    state.healthOpen = false;
    render();
    return;
  }
  if ("previewMapCenter" in target.dataset) { state.mapSelected = null; render(); return; }
  if ("previewMapBegin" in target.dataset) { state.mapMove = true; state.mapSelected = null; render(); return; }
  if ("previewMapCancel" in target.dataset) { state.mapMove = false; state.mapSelected = null; render(); return; }
  if ("previewMapCell" in target.dataset) {
    state.mapSelected = { i: Number(target.dataset.mapRow), j: Number(target.dataset.mapColumn) };
    render(); return;
  }
  if ("previewMapConfirm" in target.dataset) {
    const destination = { ...state.mapSelected };
    runPreviewAction(target, () => {
      state.mapPosition = destination;
      state.mapMove = false;
      state.mapSelected = null;
      render();
      actionOverlay.show({ label: "Movimiento completado", detail: `Posición actual: ${mapLabel(destination)}` });
    });
    return;
  }
  if (target.dataset.previewFilter) { state.filters[target.dataset.previewFilter] = target.dataset.filter; render(); return; }
  if (target.dataset.previewBook) { state.spellbook = target.dataset.previewBook; render(); return; }
  if (target.dataset.previewAttack) { state.attackDialog = target.dataset.previewAttack; render(); return; }
  if ("previewAttackClose" in target.dataset) {
    state.attackDialog = null;
    render();
    return;
  }
  if (target.dataset.previewAttackExecute) {
    const attack = attacks.find(({ id }) => id === state.attackDialog);
    state.attackDialog = null;
    render();
    if (attack) rollOverlay.show({ label: attack.name, naturalRoll: 19, modifier: 10, total: 29 });
    return;
  }
  if (target.dataset.previewFavorite) {
    const set = state.favorites[target.dataset.previewFavorite];
    set.has(target.dataset.favoriteId) ? set.delete(target.dataset.favoriteId) : set.add(target.dataset.favoriteId);
    render(); return;
  }
  if ("previewInitiative" in target.dataset) {
    runPreviewAction(target, () => actionOverlay.show({ label: "Iniciativa", detail: "PF1 ha tirado iniciativa y actualizado el tracker de combate." }));
    return;
  }
  if ("previewShake" in target.dataset) {
    state.shakeState = state.shakeState === "disabled" ? "ready" : "disabled";
    render();
    return;
  }
  if ("previewDiceOpen" in target.dataset) {
    state.diceOpen = true;
    state.dice = { 20: 1, 4: 0, 6: 0, 8: 0, 10: 0, 12: 0, 100: 0 };
    state.modifier = 0;
    render();
    return;
  }
  if ("previewDiceClose" in target.dataset) { state.diceOpen = false; render(); return; }
  if (target.dataset.previewDie) {
    const sides = Number(target.dataset.previewDie);
    state.dice[sides] = Math.min(20, Math.max(0, state.dice[sides] + Number(target.dataset.delta)));
    render();
    return;
  }
  if ("previewDiceClear" in target.dataset) {
    state.dice = { 20: 0, 4: 0, 6: 0, 8: 0, 10: 0, 12: 0, 100: 0 };
    state.modifier = 0;
    render();
    return;
  }
  if ("previewDiceRoll" in target.dataset) {
    const formula = diceFormula();
    const results = diceSides.flatMap((sides) => Array.from(
      { length: state.dice[sides] },
      () => sides === 20 ? naturalRoll : Math.ceil(sides / 2)
    ));
    const modifier = state.modifier;
    const total = results.reduce((sum, value) => sum + value, modifier);
    runPreviewAction(target, () => {
      state.diceOpen = false;
      render();
      genericRollOverlay.show({
        label: "Tirada personalizada",
        formula,
        breakdown: `${results.join(" + ")}${modifier ? ` ${modifier > 0 ? "+" : "-"} ${Math.abs(modifier)}` : ""}`,
        total
      });
    });
    return;
  }
  if ("previewRoll" in target.dataset || target.dataset.previewSkill) {
    const modifier = Number(target.dataset.modifier);
    runPreviewAction(target, () => rollOverlay.show({ label: target.dataset.label, naturalRoll, modifier, total: naturalRoll + modifier }));
    return;
  }
  if (target.dataset.previewUse) {
    runPreviewAction(target, () => actionOverlay.show({ label: target.dataset.label, detail: `${target.dataset.previewUse} resuelto por PF1.` }));
  }
});

shell.addEventListener("input", (event) => {
  const modifier = event.target.closest("[data-preview-modifier]");
  if (modifier) {
    state.modifier = Math.min(999, Math.max(-999, Number.parseInt(modifier.value, 10) || 0));
    const preview = shell.querySelector("[data-mc-dice-formula]");
    if (preview) preview.textContent = diceFormula();
    return;
  }
  const input = event.target.closest("[data-mc-search]");
  if (!input) return;
  const query = input.value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const domain = input.dataset.mcSearch;
  shell.querySelectorAll(`[data-mc-domain-row="${domain}"]`).forEach((row) => {
    const text = row.dataset.search.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    row.hidden = !text.includes(query);
  });
  shell.querySelectorAll(`[data-mc-domain-section="${domain}"]`).forEach((sectionElement) => {
    sectionElement.hidden = !sectionElement.querySelector(`[data-mc-domain-row="${domain}"]:not([hidden])`);
  });
  const empty = shell.querySelector(`[data-mc-search-empty="${domain}"]`);
  if (empty) {
    const hasVisibleRows = [...shell.querySelectorAll(`[data-mc-domain-row="${domain}"]`)].some((row) => !row.hidden);
    empty.hidden = !query || hasVisibleRows;
  }
});

render();
