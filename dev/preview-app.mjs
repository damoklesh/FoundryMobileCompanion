import { ActionFeedbackOverlay } from "../scripts/action-feedback-overlay.mjs";
import { GenericRollOverlay } from "../scripts/generic-roll-overlay.mjs";
import { RollResultOverlay } from "../scripts/roll-result-overlay.mjs";

const portrait = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 500 500'%3E%3Cdefs%3E%3CradialGradient id='g'%3E%3Cstop stop-color='%23806a4d'/%3E%3Cstop offset='1' stop-color='%2317110d'/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect width='500' height='500' fill='url(%23g)'/%3E%3Ccircle cx='250' cy='185' r='85' fill='%2332261f'/%3E%3Cpath d='M80 500c20-145 92-220 170-220s150 75 170 220' fill='%23251c18'/%3E%3Cpath d='M135 420l115-115 115 115' fill='none' stroke='%23957a4e' stroke-width='18'/%3E%3C/svg%3E";

const tabs = [
  ["main", "Principal", "fa-shield-halved"], ["attacks", "Ataques", "fa-khanda"],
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
  { id: "rapier:attack", name: "Estoque +1 ágil", type: "weapon", typeLabel: "Arma", range: "Cuerpo a cuerpo", damage: "1d6 perforante", icon: "fa-dice-d20" },
  { id: "shortbow:attack", name: "Arco corto", type: "weapon", typeLabel: "Arma", range: "60 ft", damage: "1d6 perforante", icon: "fa-dice-d20" },
  { id: "sneak:attack", name: "Ataque furtivo", type: "special", typeLabel: "Especial", range: "Alcance", damage: "+4d6", icon: "fa-bolt" }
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
  { id: "m5", alias: "GM", time: "20:45", kind: "whisper", hidden: true }
];

const state = {
  tab: new URLSearchParams(location.search).get("tab") || "main",
  filters: { skills: "all", spells: "all", attacks: "all", inventory: "all", chat: "all" },
  spellbook: "primary",
  favorites: { skills: new Set(["per"]), spells: new Set(["magic-missile"]), attacks: new Set(["rapier:attack"]) },
  diceOpen: false,
  dice: { 20: 1, 4: 0, 6: 0, 8: 0, 10: 0, 12: 0, 100: 0 },
  modifier: 0
};

const params = new URLSearchParams(location.search);
const naturalRoll = Number(params.get("naturalRoll")) || 14;
const duration = Number(params.get("duration")) || 1800;
const rollOverlay = new RollResultOverlay({ duration, labels: { naturalRoll: "D20", modifier: "Modificador", total: "Total" } });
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
  return `<header class="mc-hero" aria-labelledby="preview-character-name"><img class="mc-hero-backdrop" alt="" src="${portrait}"><div class="mc-portrait-frame"><img class="mc-portrait" alt="Thorgar Ironwolf" src="${portrait}"><span class="mc-portrait-crest"><i class="fa-solid fa-shield-halved"></i></span></div><div class="mc-nameplate"><h1 id="preview-character-name">Thorgar Ironwolf</h1><p><span></span>Humano · Guerrero 8<span></span></p></div></header>
    <section class="mc-vitals" aria-label="Defensa y vida"><article class="mc-stat mc-ac"><h2>CA</h2><strong>21</strong><i class="fa-solid fa-shield-halved"></i></article><article class="mc-stat mc-health"><h2>Vida</h2><p><strong>34</strong><span>/ 42</span></p><div class="mc-health-bar" role="progressbar" aria-valuemin="0" aria-valuemax="42" aria-valuenow="34"><span style="width:81%"></span></div></article></section>
    <section class="mc-saves" aria-labelledby="preview-saves-heading"><div class="mc-section-title"><span></span><h2 id="preview-saves-heading">Salvaciones</h2><span></span></div><div class="mc-save-grid">${[["Fortaleza",8,"fa-shield"],["Reflejos",5,"fa-feather-pointed"],["Voluntad",10,"fa-brain"]].map(([label,modifier,icon]) => `<button data-preview-roll data-label="${label}" data-modifier="${modifier}" aria-label="Tirar ${label} +${modifier}"><span class="mc-save-label">${label}</span><strong>+${modifier}</strong><small><i class="fa-solid ${icon}"></i></small></button>`).join("")}</div></section>
    <section class="mc-character-actions" aria-label="Acciones del personaje"><button type="button" data-preview-initiative aria-label="Iniciativa"><i class="fa-solid fa-flag-checkered"></i><span>Iniciativa</span></button><button type="button" data-preview-dice-open aria-label="Dados"><i class="fa-solid fa-dice"></i><span>Dados</span></button><button type="button" data-preview-use="Descanso" data-label="Descansar" aria-label="Descansar"><i class="fa-solid fa-bed"></i><span>Descansar</span></button></section>`;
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
  return `<article class="mc-list-row mc-attack-row" data-mc-domain-row="attacks" data-kinds="${item.type}" data-search="${escape(item.name)} ${item.typeLabel}">${favoriteButton("attacks", item.id)}<button class="mc-row-action" type="button" data-preview-use="Ataque" data-label="${escape(item.name)}"><span class="mc-row-copy"><strong>${escape(item.name)}</strong><small>${item.typeLabel} · ${item.range} · ${item.damage}</small></span><b><i class="fa-solid ${item.icon}"></i></b></button></article>`;
}

function attacksView() {
  const favorites = attacks.filter((item) => state.favorites.attacks.has(item.id)).map(attackRow).join("");
  return `${header("Ataques")}<section class="mc-list-view" data-view="attacks">${search("attacks", "Buscar ataques...")}${filters("attacks", [["all","Todo"],["weapon","Armas"],["special","Especiales"],["favorites","Favoritos"]])}${section("attacks", '<i class="fa-solid fa-star"></i> Favoritos', favorites)}${section("attacks", "Ataques con armas", attacks.filter((item) => item.type === "weapon" && !state.favorites.attacks.has(item.id)).map(attackRow).join(""))}${section("attacks", "Acciones especiales", attacks.filter((item) => item.type === "special").map(attackRow).join(""))}${searchEmpty("attacks")}</section>`;
}

function inventoryRow(item) {
  return `<article class="mc-list-row mc-inventory-row ${item.nested ? "is-nested" : ""}" data-mc-domain-row="inventory" data-kinds="${item.category}${item.equipped ? " equipped" : ""}" data-search="${escape(item.name)} ${item.type}"><span class="mc-item-icon"><i class="fa-solid ${item.icon}"></i></span><span class="mc-row-copy"><strong>${escape(item.name)}</strong><small>${item.type}${item.parent ? ` · ${item.parent}` : ""}</small></span><span class="mc-item-quantity">×${item.quantity}</span>${item.usable ? `<button class="mc-use-button" data-preview-use="Objeto" data-label="${escape(item.name)}">Usar</button>` : ""}</article>`;
}

function inventoryView() {
  return `${header("Inventario")}<section class="mc-list-view" data-view="inventory">${search("inventory", "Buscar en el inventario...")}${filters("inventory", [["all","Todo"],["equipped","Equipado"],["consumable","Consumibles"],["container","Contenedores"]])}<div class="mc-inventory-summary"><span><i class="fa-solid fa-weight-hanging"></i><small>Carga</small><strong>38 / 100</strong></span><span><i class="fa-solid fa-coins"></i><small>Monedas</small><strong>125 po · 8 pp</strong></span></div>${section("inventory", "Equipado", inventory.filter((item) => item.equipped).map(inventoryRow).join(""))}${section("inventory", "Mochila y contenedores", inventory.filter((item) => !item.equipped).map(inventoryRow).join(""))}${searchEmpty("inventory")}</section>`;
}

function chatView() {
  const rows = messages.map((message) => `<article class="mc-chat-message is-${message.kind}" data-chat-kind="${message.kind}" data-message-id="${message.id}"><header><span>${escape(message.alias)}</span><time>${message.time}</time></header>${message.flavor ? `<small>${escape(message.flavor)}</small>` : ""}${message.hidden ? '<p class="mc-hidden-content"><i class="fa-solid fa-eye-slash"></i>Contenido oculto por Foundry</p>' : message.content ? `<p>${escape(message.content)}</p>` : ""}${message.total ? `<div class="mc-chat-roll"><i class="fa-solid fa-dice-d20"></i><span>${message.formula}</span>${Number.isFinite(message.naturalRoll) ? `<small>${message.naturalRoll} ${message.modifier >= 0 ? "+" : ""}${message.modifier} →</small>` : ""}<strong>${message.total}</strong></div>` : ""}</article>`).join("");
  return `${header("Chat")}<section class="mc-list-view mc-chat-view" data-view="chat">${filters("chat", [["all","Todo"],["roll","Tiradas"],["ooc","Fuera de personaje"],["whisper","Susurros"]])}<div class="mc-chat-stream" aria-live="polite">${rows}</div><p class="mc-chat-readonly"><i class="fa-solid fa-lock"></i>Chat en modo lectura; envía mensajes desde Foundry.</p></section>`;
}

function render() {
  const view = ({ main: mainView, skills: skillsView, spells: spellsView, attacks: attacksView, inventory: inventoryView, chat: chatView })[state.tab] ?? mainView;
  shell.innerHTML = `<div class="mc-ornament mc-ornament-top"><span></span><i class="fa-solid fa-diamond"></i><span></span></div><main class="mc-content ${state.tab === "main" ? "" : "mc-content-list"}">${view()}</main>${diceDialog()}<nav class="mc-tabs" aria-label="Navegación">${tabs.map(([id,label,icon]) => `<button type="button" class="${state.tab === id ? "is-active" : ""}" data-preview-tab="${id}" ${state.tab === id ? 'aria-current="page"' : ""}><i class="fa-solid ${icon}"></i><span>${label}</span></button>`).join("")}</nav><div class="mc-ornament mc-ornament-bottom"><span></span><i class="fa-solid fa-diamond"></i><span></span></div>`;
  applyFilter(state.tab);
  if (state.tab === "chat") shell.querySelector(".mc-chat-stream").scrollTop = 0;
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
  }, 140);
}

shell.addEventListener("click", (event) => {
  const target = event.target.closest("button");
  if (!target) return;
  if (target.dataset.previewTab) { state.tab = target.dataset.previewTab; render(); return; }
  if (target.dataset.previewFilter) { state.filters[target.dataset.previewFilter] = target.dataset.filter; render(); return; }
  if (target.dataset.previewBook) { state.spellbook = target.dataset.previewBook; render(); return; }
  if (target.dataset.previewFavorite) {
    const set = state.favorites[target.dataset.previewFavorite];
    set.has(target.dataset.favoriteId) ? set.delete(target.dataset.favoriteId) : set.add(target.dataset.favoriteId);
    render(); return;
  }
  if ("previewInitiative" in target.dataset) {
    runPreviewAction(target, () => actionOverlay.show({ label: "Iniciativa", detail: "PF1 ha tirado iniciativa y actualizado el tracker de combate." }));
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
