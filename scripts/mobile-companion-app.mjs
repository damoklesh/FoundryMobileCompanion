import { ActionFeedbackOverlay } from "./action-feedback-overlay.mjs";
import { FavoriteStore } from "./favorite-store.mjs";
import { normalizedText, signed } from "./adapters/adapter-utils.mjs";
import { CUSTOM_DICE_SIDES } from "./adapters/foundry-roll-adapter.mjs";
import { GenericRollOverlay } from "./generic-roll-overlay.mjs";
import { RollResultOverlay } from "./roll-result-overlay.mjs";
import { QuickActionStore } from "./quick-action-store.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const TAB_DEFINITIONS = Object.freeze([
  ["main", "MOBILE_COMPANION.Tabs.Main", "fa-shield-halved"],
  ["map", "MOBILE_COMPANION.Tabs.Map", "fa-map-location-dot"],
  ["attacks", "MOBILE_COMPANION.Tabs.Attacks", "fa-khanda"],
  ["inventory", "MOBILE_COMPANION.Tabs.Inventory", "fa-box-open"],
  ["skills", "MOBILE_COMPANION.Tabs.Skills", "fa-brain"],
  ["spells", "MOBILE_COMPANION.Tabs.Spells", "fa-fire-flame-curved"],
  ["chat", "MOBILE_COMPANION.Tabs.Chat", "fa-comments"]
]);

const FILTERS = Object.freeze({
  skills: ["all", "trained", "favorites"],
  spells: ["all", "available", "favorites"],
  attacks: ["all", "mwak", "rwak", "favorites"],
  inventory: ["all", "equipped", "consumable", "container"],
  chat: ["all", "roll", "ooc", "whisper"]
});

function identityLabel(identity) {
  const classes = identity.classes.map(({ name, level }) => `${name} ${level}`).join(" / ");
  const fallbackLevel = identity.level
    ? game.i18n.format("MOBILE_COMPANION.Identity.Level", { level: identity.level })
    : "";
  return [identity.race, classes || fallbackLevel].filter(Boolean).join(" · ");
}

function healthPercent(value, max) {
  const current = Number(value);
  const maximum = Number(max);
  if (!Number.isFinite(current) || !Number.isFinite(maximum) || maximum <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((current / maximum) * 100)));
}

function splitStatuses(statuses = []) {
  return {
    left: statuses.filter((_status, index) => index % 2 === 0),
    right: statuses.filter((_status, index) => index % 2 === 1)
  };
}

function withFilterButtons(domain, activeFilter) {
  return FILTERS[domain].map((id) => ({
    id,
    active: id === activeFilter,
    label: game.i18n.localize(`MOBILE_COMPANION.Filters.${id}`)
  }));
}

function groupByLevel(spells) {
  const groups = new Map();
  for (const spell of spells) {
    if (!groups.has(spell.level)) groups.set(spell.level, []);
    groups.get(spell.level).push(spell);
  }
  return [...groups.entries()].map(([level, items]) => ({
    level,
    label: game.i18n.format("MOBILE_COMPANION.Spells.Level", { level }),
    items
  }));
}

function filterRows(domain, rows, selected) {
  if (selected === "all") return rows;
  if (selected === "favorites") return rows.filter((row) => row.favorite);
  if (domain === "skills" && selected === "trained") return rows.filter((row) => row.ranks > 0);
  if (domain === "spells" && selected === "available") return rows.filter((row) => row.castable);
  if (domain === "attacks") return rows.filter((row) => row.type === selected);
  if (domain === "inventory" && selected === "equipped") return rows.filter((row) => row.equipped);
  if (domain === "inventory") return rows.filter((row) => row.category === selected);
  if (domain === "chat") return rows.filter((row) => row.kind === selected);
  return rows;
}

function setBusy(target, busy) {
  target.disabled = busy;
  target.classList?.toggle?.("is-busy", busy);
  if (busy) target.setAttribute?.("aria-busy", "true");
  else target.removeAttribute?.("aria-busy");
}

function nextUiFrame() {
  return new Promise((resolve) => {
    if (typeof globalThis.requestAnimationFrame === "function") {
      globalThis.requestAnimationFrame(() => resolve());
    } else if (typeof globalThis.queueMicrotask === "function") {
      globalThis.queueMicrotask(resolve);
    } else {
      resolve();
    }
  });
}

function shakeContext(service) {
  const state = service?.state ?? "disabled";
  const stateKey = `${state[0].toUpperCase()}${state.slice(1)}`;
  return {
    state,
    enabled: Boolean(service?.enabled),
    busy: ["rolling", "cooldown"].includes(state),
    statusLabel: game.i18n.localize(`MOBILE_COMPANION.Shake.State.${stateKey}`),
    actionLabel: game.i18n.localize(
      service?.enabled ? "MOBILE_COMPANION.Shake.Disable" : "MOBILE_COMPANION.Shake.Enable"
    )
  };
}

export class MobileCompanionApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "mobile-companion",
    tag: "section",
    classes: ["mobile-companion"],
    window: { frame: false },
    actions: {
      changeTab: MobileCompanionApp.#onChangeTab,
      exitMobile: MobileCompanionApp.#onExitMobile,
      openDiceBuilder: MobileCompanionApp.#onOpenDiceBuilder,
      closeDiceBuilder: MobileCompanionApp.#onCloseDiceBuilder,
      adjustDie: MobileCompanionApp.#onAdjustDie,
      clearDice: MobileCompanionApp.#onClearDice,
      toggleShake: MobileCompanionApp.#onToggleShake,
      openHealthEditor: MobileCompanionApp.#onOpenHealthEditor,
      closeHealthEditor: MobileCompanionApp.#onCloseHealthEditor,
      saveHealth: MobileCompanionApp.#onSaveHealth,
      rollCustomDice: MobileCompanionApp.#onRollCustomDice,
      rollInitiative: MobileCompanionApp.#onRollInitiative,
      rollSave: MobileCompanionApp.#onRollSave,
      rollSkill: MobileCompanionApp.#onRollSkill,
      beginMapMove: MobileCompanionApp.#onBeginMapMove,
      cancelMapMove: MobileCompanionApp.#onCancelMapMove,
      centerMap: MobileCompanionApp.#onCenterMap,
      selectMapCell: MobileCompanionApp.#onSelectMapCell,
      confirmMapMove: MobileCompanionApp.#onConfirmMapMove,
      setFilter: MobileCompanionApp.#onSetFilter,
      setSpellbook: MobileCompanionApp.#onSetSpellbook,
      toggleFavorite: MobileCompanionApp.#onToggleFavorite,
      restActor: MobileCompanionApp.#onRestActor,
      useAttack: MobileCompanionApp.#onUseAttack,
      useItem: MobileCompanionApp.#onUseItem,
      useSpell: MobileCompanionApp.#onUseSpell,
      endCombatTurn: MobileCompanionApp.#onEndCombatTurn,
      toggleTarget: MobileCompanionApp.#onToggleTarget,
      openTargetMenu: MobileCompanionApp.#onOpenTargetMenu,
      closeTargetMenu: MobileCompanionApp.#onCloseTargetMenu,
      removeTarget: MobileCompanionApp.#onRemoveTarget,
      openPortraitConfig: MobileCompanionApp.#onOpenPortraitConfig,
      closePortraitConfig: MobileCompanionApp.#onClosePortraitConfig,
      savePortraitConfig: MobileCompanionApp.#onSavePortraitConfig,
      browsePortrait: MobileCompanionApp.#onBrowsePortrait
      ,clearPortrait: MobileCompanionApp.#onClearPortrait
      ,openQuickActionPicker: MobileCompanionApp.#onOpenQuickActionPicker
      ,closeQuickActionPicker: MobileCompanionApp.#onCloseQuickActionPicker
      ,chooseQuickAction: MobileCompanionApp.#onChooseQuickAction
      ,removeQuickAction: MobileCompanionApp.#onRemoveQuickAction
      ,executeQuickAction: MobileCompanionApp.#onExecuteQuickAction
    }
  };

  static PARTS = {
    main: { template: "modules/mobile-companion/templates/mobile-companion.hbs" }
  };

  #adapters;
  #error;
  #activeTab = "main";
  #filters = { skills: "all", spells: "all", attacks: "all", inventory: "all", chat: "all" };
  #spellbookId = null;
  #unreadChat = 0;
  #chatStickToBottom = true;
  #chatScrollTop = 0;
  #favoriteStore;
  #quickActionStore;
  #rollResultOverlay;
  #actionFeedbackOverlay;
  #genericRollOverlay;
  #shakeToRollService;
  #diceBuilderOpen = false;
  #healthEditorOpen = false;
  #diceSelection = MobileCompanionApp.#defaultDiceSelection();
  #mapMovementMode = false;
  #mapSelectedOffset = null;
  #mapRefreshRequested = false;
  #mapRefreshPromise = null;
  #combatService;
  #combatCueService;
  #combatState = null;
  #portraitResolver;
  #targetMenuToken = null;
  #portraitConfigOpen = false;
  #quickActionPickerSlot = null;

  constructor({
    adapter = null,
    adapters = null,
    error = null,
    favoriteStore = null,
    quickActionStore = null,
    rollResultOverlay = null,
    actionFeedbackOverlay = null,
    genericRollOverlay = null,
    shakeToRollService = null,
    combatService = null,
    combatCueService = null,
    portraitResolver = null,
    overlayDuration = 1800
  } = {}, options = {}) {
    super(options);
    this.#adapters = adapters ?? (adapter ? { summary: adapter } : {});
    this.#error = error;
    this.#favoriteStore = favoriteStore ?? new FavoriteStore();
    this.#quickActionStore = quickActionStore ?? new QuickActionStore();
    this.#rollResultOverlay = rollResultOverlay ?? new RollResultOverlay({
      duration: overlayDuration,
      labels: {
        critical: game.i18n.localize("MOBILE_COMPANION.RollResult.Critical"),
        fumble: game.i18n.localize("MOBILE_COMPANION.RollResult.Fumble"),
        naturalRoll: game.i18n.localize("MOBILE_COMPANION.RollResult.NaturalRoll"),
        modifier: game.i18n.localize("MOBILE_COMPANION.RollResult.Modifier"),
        total: game.i18n.localize("MOBILE_COMPANION.RollResult.Total")
      }
    });
    this.#actionFeedbackOverlay = actionFeedbackOverlay ?? new ActionFeedbackOverlay({
      duration: overlayDuration
    });
    this.#genericRollOverlay = genericRollOverlay ?? new GenericRollOverlay({
      duration: overlayDuration
    });
    this.#shakeToRollService = shakeToRollService;
    this.#combatService = combatService;
    this.#combatCueService = combatCueService;
    this.#combatState = this.#combatService?.getState?.() ?? null;
    this.#portraitResolver = portraitResolver;
    this.#shakeToRollService?.setTrigger?.(() => this.#executeShakeRoll());
    this.#shakeToRollService?.setStateChange?.(() => this.render({ force: true }));
  }

  get actorId() {
    return this.#adapters.summary?.actor?.id ?? null;
  }

  get activeTab() {
    return this.#activeTab;
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const tabs = TAB_DEFINITIONS.map(([id, label, icon]) => ({
      id,
      label: game.i18n.localize(label),
      icon,
      active: id === this.#activeTab,
      badge: id === "chat" && this.#unreadChat ? this.#unreadChat : null
    }));
    const view = Object.fromEntries(TAB_DEFINITIONS.map(([id]) => [id, id === this.#activeTab]));

    if (!this.#adapters.summary) return { ...context, error: this.#error, tabs, view };

    try {
      const nextCombatState = this.#combatService?.getState?.() ?? null;
      this.#combatCueService?.handleTransition(this.#combatState, nextCombatState);
      this.#combatState = nextCombatState;
      const summary = this.#adapters.summary.getSummary();
      const statuses = summary.statuses ?? [];
      const statusColumns = splitStatuses(statuses);
      const actor = {
        ...summary,
        identityLabel: identityLabel(summary.identity),
        hp: { ...summary.hp, percent: healthPercent(summary.hp.value, summary.hp.max) },
        statuses,
        hasStatuses: statuses.length > 0,
        statusesLeft: statusColumns.left,
        statusesRight: statusColumns.right,
        saves: [
          { id: "fort", icon: "fa-shield", label: game.i18n.localize("MOBILE_COMPANION.Saves.Fortitude"), value: signed(summary.saves.fort) },
          { id: "ref", icon: "fa-feather-pointed", label: game.i18n.localize("MOBILE_COMPANION.Saves.Reflex"), value: signed(summary.saves.ref) },
          { id: "will", icon: "fa-brain", label: game.i18n.localize("MOBILE_COMPANION.Saves.Will"), value: signed(summary.saves.will) }
        ]
      };
      if (this.#portraitResolver) {
        const portrait = this.#portraitResolver(summary, this.#adapters.summary);
        actor.image = portrait?.image ?? actor.image;
        actor.portraitState = portrait?.state ?? "normal";
      }
      const result = {
        ...context,
        actor,
        canRoll: Boolean(this.#adapters.summary.actor.isOwner),
        canEditActor: Boolean(this.#adapters.summary.actor.isOwner),
        canConfigurePortrait: Boolean(this.#portraitResolver && this.#adapters.summary.actor.isOwner),
        tabs,
        view,
        sectionTitle: game.i18n.localize(`MOBILE_COMPANION.Tabs.${this.#activeTab[0].toUpperCase()}${this.#activeTab.slice(1)}`)
      };
      if (nextCombatState?.appMode === "combat") {
        result.combat = {
          ...nextCombatState,
          activeMode: true,
          cssClass: nextCombatState.appMode === "combat" ? `is-combat is-combat-${nextCombatState.phase}` : "",
          phaseLabel: game.i18n.localize(nextCombatState.phase === "activeTurn" ? "MOBILE_COMPANION.Combat.YourTurn" : nextCombatState.phase === "upNext" ? "MOBILE_COMPANION.Combat.UpNext" : "MOBILE_COMPANION.Combat.InCombat")
        };
      }
      if (this.#portraitConfigOpen) result.portraitConfig = this.#portraitConfigContext();
      if (view.main && this.#shakeToRollService) result.shake = shakeContext(this.#shakeToRollService);
      if (view.main) result.quickActions = this.#quickActionsContext();
      if (this.#quickActionPickerSlot !== null) result.quickActionPicker = this.#quickActionPickerContext();
      if (this.#diceBuilderOpen) result.diceBuilder = this.#diceContext();
      if (this.#healthEditorOpen) result.healthEditor = { value: summary.hp.value, max: summary.hp.max };
      if (view.skills) result.skills = this.#skillsContext();
      if (view.spells) result.spells = this.#spellsContext();
      if (view.attacks) result.attacks = this.#attacksContext();
      if (view.inventory) result.inventory = this.#inventoryContext();
      if (view.chat) result.chat = this.#chatContext();
      if (view.map) result.map = this.#mapContext();
      return result;
    } catch (error) {
      console.error("Mobile Companion | No se pudo preparar la vista", error);
      return {
        ...context,
        error: game.i18n.localize("MOBILE_COMPANION.Errors.PrepareView"),
        tabs,
        view
      };
    }
  }

  #favorites(domain) {
    return this.#favoriteStore.list(this.actorId, domain);
  }

  #quickActionsContext() {
    const actions = this.#quickActionStore.list(this.actorId);
    return { slots: actions.map((action, slot) => ({ ...this.#resolveQuickAction(action), slot, action })) };
  }

  #resolveQuickAction(action) {
    if (!action) return { empty: true, label: "+", detail: game.i18n.localize("MOBILE_COMPANION.QuickActions.Empty") };
    const candidates = this.#quickActionCandidates();
    const match = candidates.find((candidate) => candidate.kind === action.kind
      && ["saveId", "skillId", "itemId", "actionId"].every((key) => !action[key] || candidate[key] === action[key]));
    return { ...(match ?? { label: game.i18n.localize("MOBILE_COMPANION.QuickActions.Unavailable"), unavailable: true }), empty: false, action };
  }

  #quickActionCandidates() {
    const saves = ["fort", "ref", "will"].map((saveId) => ({ kind: "save", saveId, label: game.i18n.localize(`MOBILE_COMPANION.Saves.${saveId === "fort" ? "Fortitude" : saveId === "ref" ? "Reflex" : "Will"}`), detail: game.i18n.localize("MOBILE_COMPANION.QuickActions.Save") }));
    const skills = this.#adapters.skills?.listSkills?.().map((row) => ({ kind: "skill", skillId: row.id, label: row.name, detail: game.i18n.localize("MOBILE_COMPANION.QuickActions.Skill") })) ?? [];
    const attacks = this.#adapters.attacks?.listAttacks?.().filter((row) => row.usable !== false).map((row) => ({ kind: "attack", itemId: row.itemId, actionId: row.actionId, label: row.displayName, detail: game.i18n.localize("MOBILE_COMPANION.QuickActions.Attack") })) ?? [];
    const spells = this.#adapters.spells?.listSpells?.({}).filter((row) => row.castable !== false).map((row) => ({ kind: "spell", itemId: row.itemId, label: row.name, detail: game.i18n.localize("MOBILE_COMPANION.QuickActions.Spell") })) ?? [];
    const items = this.#adapters.inventory?.listItems?.().filter((row) => row.usable !== false).map((row) => ({ kind: "inventoryItem", itemId: row.itemId ?? row.id, label: row.name, detail: game.i18n.localize("MOBILE_COMPANION.QuickActions.Item") })) ?? [];
    return [...saves, ...skills, ...attacks, ...spells, ...items].map((candidate) => ({ ...candidate, serialized: JSON.stringify(candidate) }));
  }

  #quickActionPickerContext() {
    return { slot: this.#quickActionPickerSlot, candidates: this.#quickActionCandidates() };
  }

  #skillsContext() {
    const all = this.#adapters.skills?.listSkills({ favorites: this.#favorites("skills") }) ?? [];
    const items = filterRows("skills", all, this.#filters.skills);
    return {
      filters: withFilterButtons("skills", this.#filters.skills),
      favorites: items.filter((item) => item.favorite),
      items: items.filter((item) => !item.favorite),
      count: items.length
    };
  }

  #spellsContext() {
    const spellbooks = this.#adapters.spells?.listSpellbooks() ?? [];
    if (!spellbooks.some(({ id }) => id === this.#spellbookId)) this.#spellbookId = spellbooks[0]?.id ?? null;
    const books = spellbooks.map((book) => ({ ...book, active: book.id === this.#spellbookId }));
    const all = this.#adapters.spells?.listSpells({
      spellbookId: this.#spellbookId,
      favorites: this.#favorites("spells")
    }) ?? [];
    const items = filterRows("spells", all, this.#filters.spells);
    return {
      spellbooks: books,
      slots: this.#adapters.spells?.getSlotSummary(this.#spellbookId) ?? [],
      filters: withFilterButtons("spells", this.#filters.spells),
      favorites: items.filter((item) => item.favorite),
      levels: groupByLevel(items.filter((item) => !item.favorite)),
      count: items.length
    };
  }

  #attacksContext() {
    const all = this.#adapters.attacks?.listAttacks({ favorites: this.#favorites("attacks") }) ?? [];
    const items = filterRows("attacks", all, this.#filters.attacks);
    return {
      filters: withFilterButtons("attacks", this.#filters.attacks),
      favorites: items.filter((item) => item.favorite),
      melee: items.filter((item) => !item.favorite && item.type === "mwak"),
      ranged: items.filter((item) => !item.favorite && item.type === "rwak"),
      count: items.length
    };
  }

  #inventoryContext() {
    const all = this.#adapters.inventory?.listItems() ?? [];
    const items = filterRows("inventory", all, this.#filters.inventory);
    return {
      ...this.#adapters.inventory?.getSummary(),
      filters: withFilterButtons("inventory", this.#filters.inventory),
      equipped: items.filter((item) => item.equipped && !item.nested),
      backpack: items.filter((item) => !item.equipped || item.nested),
      count: items.length
    };
  }

  #chatContext() {
    const all = this.#adapters.chat?.listMessages() ?? [];
    return {
      filters: withFilterButtons("chat", this.#filters.chat),
      messages: filterRows("chat", all, this.#filters.chat),
      count: all.length
    };
  }

  #mapContext() {
    const map = this.#adapters.map?.getMap({
      movementMode: this.#mapMovementMode,
      selectedOffset: this.#mapSelectedOffset
    });
    if (map && this.#targetMenuToken) {
      const target = map.visibleTokens?.find((token) => token.id === this.#targetMenuToken);
      if (target) {
        map.targetMenu = {
          ...target,
          attacks: (this.#adapters.attacks?.listAttacks?.() ?? []).filter((action) => action.usable !== false),
          spells: (this.#adapters.spells?.listSpells?.() ?? []).filter((spell) => spell.castable !== false)
        };
      }
      else this.#targetMenuToken = null;
    }
    return map ?? {
      available: false,
      code: "NoScene",
      message: game.i18n.localize("MOBILE_COMPANION.Map.State.NoScene")
    };
  }

  #portraitConfigContext() {
    const actor = this.#adapters.summary?.actor;
    const variants = actor?.flags?.["mobile-companion"]?.portraitVariants ?? {};
    return { actorName: actor?.name ?? "", editable: Boolean(actor?.isOwner), states: ["normal", "wounded", "critical", "fear", "fatigue", "unconscious", "dead"].map((state) => ({ state, label: game.i18n.localize(`MOBILE_COMPANION.Portrait.${state[0].toUpperCase()}${state.slice(1)}`), value: variants[state] ?? "" })) };
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const root = this.element;
    root?.querySelectorAll?.(".mc-map-token-portrait[data-token-id]").forEach((token) => {
      if (token.closest?.(".mc-map-token.is-self")) return;
      token.addEventListener("click", (event) => {
        event.preventDefault(); event.stopPropagation();
        const targeting = this.#adapters.map?.targeting;
        if (!targeting?.supported?.()) { ui.notifications.warn(game.i18n.localize("MOBILE_COMPANION.TacticalTargeting.TargetingUnsupported")); return; }
        targeting.replaceWith(token.dataset.tokenId);
        this.#targetMenuToken = token.dataset.tokenId;
        this.onTacticalMapChanged();
      });
    });
    root?.querySelectorAll?.("[data-mc-search]").forEach((input) => {
      input.addEventListener("input", () => this.#applySearch(input.dataset.mcSearch, input.value));
    });
    const modifier = root?.querySelector?.("[data-mc-dice-modifier]");
    modifier?.addEventListener?.("input", () => {
      const value = Number.parseInt(modifier.value, 10);
      this.#diceSelection.modifier = Number.isFinite(value) ? Math.min(999, Math.max(-999, value)) : 0;
      const preview = root.querySelector?.("[data-mc-dice-formula]");
      if (preview) preview.textContent = this.#safeDiceFormula();
    });
    const healthInput = root?.querySelector?.("[data-mc-health-value]");
    if (healthInput) {
      healthInput.focus?.();
      healthInput.select?.();
      healthInput.addEventListener?.("keydown", (event) => {
        if (event.key === "Enter") root.querySelector?.('[data-action="saveHealth"]')?.click?.();
        if (event.key === "Escape") root.querySelector?.('[data-action="closeHealthEditor"]')?.click?.();
      });
    }
    if (this.#activeTab === "chat") {
      const stream = root?.querySelector?.(".mc-chat-stream");
      if (stream) stream.scrollTop = this.#chatStickToBottom ? stream.scrollHeight : this.#chatScrollTop;
    }
  }

  #applySearch(domain, query) {
    const normalized = normalizedText(query);
    const root = this.element;
    const rows = [...(root?.querySelectorAll?.(`[data-mc-domain-row="${domain}"]`) ?? [])];
    rows.forEach((row) => {
      row.hidden = !normalizedText(row.dataset.search).includes(normalized);
    });
    root?.querySelectorAll?.(`[data-mc-domain-section="${domain}"]`).forEach((section) => {
      section.hidden = !section.querySelector(`[data-mc-domain-row="${domain}"]:not([hidden])`);
    });
    const empty = root?.querySelector?.(`[data-mc-search-empty="${domain}"]`);
    if (empty) empty.hidden = !normalized || rows.some((row) => !row.hidden);
  }

  async onChatChanged({ isNew = false, message = null } = {}) {
    if (isNew && message && message.speaker?.actor === this.actorId) {
      const messageUserId = message.user?.id ?? message.user ?? null;
      const currentUserId = globalThis.game?.user?.id ?? null;
      const belongsToCurrentUser = !messageUserId || !currentUserId || messageUserId === currentUserId;
      const attackResult = belongsToCurrentUser
        ? this.#adapters.chat?.attackRollResult?.(message)
        : null;
      if (attackResult) this.#rollResultOverlay.show(attackResult);
    }
    if (this.#activeTab === "chat") {
      const stream = this.element?.querySelector?.(".mc-chat-stream");
      if (stream) {
        this.#chatScrollTop = stream.scrollTop;
        this.#chatStickToBottom = stream.scrollHeight - stream.scrollTop - stream.clientHeight <= 80;
      }
      if (isNew && !this.#chatStickToBottom) this.#unreadChat += 1;
      await this.render({ force: true });
    } else {
      if (isNew) this.#unreadChat += 1;
      await this.render({ force: true });
    }
  }

  async onTacticalMapChanged({ observerMoved = false } = {}) {
    if (observerMoved) {
      this.#mapMovementMode = false;
      this.#mapSelectedOffset = null;
    }
    if (this.#activeTab !== "map") return;
    this.#mapRefreshRequested = true;
    if (this.#mapRefreshPromise) return this.#mapRefreshPromise;

    this.#mapRefreshPromise = (async () => {
      do {
        // Agrupa updateToken/stopToken y deja concluir la animación documental.
        await nextUiFrame();
        this.#mapRefreshRequested = false;
        await this.render({ force: true });
      } while (this.#mapRefreshRequested);
    })().finally(() => {
      this.#mapRefreshPromise = null;
    });
    return this.#mapRefreshPromise;
  }

  async onCombatChanged() {
    const next = this.#combatService?.getState?.() ?? null;
    this.#combatCueService?.handleTransition(this.#combatState, next);
    this.#combatState = next;
    await this.render({ force: true });
  }

  async onShakePreferenceChanged(enabled) {
    if (!enabled) this.#shakeToRollService?.disable?.();
    await this.render({ force: true });
  }

  static async #onChangeTab(_event, target) {
    const tabId = target.dataset.tabId;
    if (!TAB_DEFINITIONS.some(([id]) => id === tabId)) return;
    this.#activeTab = tabId;
    this.#closeTransientUi();
    if (tabId !== "map") {
      this.#mapMovementMode = false;
      this.#mapSelectedOffset = null;
    }
    if (tabId === "chat") {
      this.#unreadChat = 0;
      this.#chatStickToBottom = true;
    }
    await this.render({ force: true });
  }

  static async #onCenterMap() {
    this.#mapSelectedOffset = null;
    await this.render({ force: true });
  }

  static async #onBeginMapMove() {
    this.#mapMovementMode = true;
    this.#mapSelectedOffset = null;
    await this.render({ force: true });
  }

  static async #onCancelMapMove() {
    this.#mapMovementMode = false;
    this.#mapSelectedOffset = null;
    await this.render({ force: true });
  }

  static async #onSelectMapCell(_event, target) {
    if (!this.#mapMovementMode) return;
    const i = Number(target.dataset.mapRow);
    const j = Number(target.dataset.mapColumn);
    if (!Number.isInteger(i) || !Number.isInteger(j)) return;
    this.#mapSelectedOffset = { i, j };
    await this.render({ force: true });
  }

  static async #onConfirmMapMove(_event, target) {
    if (!this.#mapMovementMode || !this.#mapSelectedOffset || !this.#adapters.map) return;
    setBusy(target, true);
    try {
      const feedback = await this.#adapters.map.moveOwnToken(this.#mapSelectedOffset);
      this.#mapMovementMode = false;
      this.#mapSelectedOffset = null;
      if (feedback) this.#actionFeedbackOverlay.show(feedback);
      await this.onTacticalMapChanged({ observerMoved: true });
    } catch (error) {
      console.error("Mobile Companion | Error al mover el token", error);
      ui.notifications.error(error.message);
    } finally {
      setBusy(target, false);
    }
  }

  static async #onSetFilter(_event, target) {
    const { domain, filter } = target.dataset;
    if (!FILTERS[domain]?.includes(filter)) return;
    this.#filters[domain] = filter;
    await this.render({ force: true });
  }

  static async #onSetSpellbook(_event, target) {
    this.#spellbookId = target.dataset.spellbookId ?? null;
    await this.render({ force: true });
  }

  static async #onToggleFavorite(event, target) {
    event?.stopPropagation?.();
    await this.#favoriteStore.toggle(this.actorId, target.dataset.domain, target.dataset.favoriteId);
    await this.render({ force: true });
  }

  static async #onRollSave(_event, target) {
    await this.#runRoll(target, () => this.#adapters.summary?.rollSave(target.dataset.saveId));
  }

  static async #onRollSkill(_event, target) {
    await this.#runRoll(target, () => this.#adapters.skills?.rollSkill(target.dataset.skillId));
  }

  static async #onToggleShake() {
    const service = this.#shakeToRollService;
    if (!service) return;
    try {
      if (service.enabled) {
        service.disable();
        await game.settings.set("mobile-companion", "enableShakeToRoll", false);
      } else {
        // enable() stays the first awaited operation so requestPermission retains
        // the transient user activation from this button click.
        const enabled = await service.enable();
        if (!enabled) return;
        await game.settings.set("mobile-companion", "enableShakeToRoll", true);
      }
      await this.render({ force: true });
    } catch (error) {
      service.disable();
      console.error("Mobile Companion | No se pudo cambiar Shake to Roll", error);
      ui.notifications.error(error.message);
    }
  }

  async #executeShakeRoll() {
    const result = await this.#adapters.shakeRoll?.execute?.();
    if (result) this.#rollResultOverlay.show(result);
    return result;
  }

  static async #onOpenHealthEditor() {
    if (!this.#adapters.summary?.updateHealth || !this.#adapters.summary.actor?.isOwner) return;
    this.#closeTransientUi();
    this.#healthEditorOpen = true;
    await this.render({ force: true });
  }

  static async #onCloseHealthEditor() {
    this.#healthEditorOpen = false;
    await this.render({ force: true });
  }

  static async #onSaveHealth(_event, target) {
    const input = this.element?.querySelector?.("[data-mc-health-value]");
    const value = Number(input?.value);
    if (!Number.isInteger(value)) {
      ui.notifications.error(game.i18n.localize("MOBILE_COMPANION.Health.Invalid"));
      return;
    }
    setBusy(target, true);
    this.#healthEditorOpen = false;
    try {
      await this.#adapters.summary.updateHealth(value);
      await this.render({ force: true });
    } catch (error) {
      this.#healthEditorOpen = true;
      console.error("Mobile Companion | Error al actualizar la vida", error);
      ui.notifications.error(error.message);
      await this.render({ force: true });
    } finally {
      setBusy(target, false);
    }
  }

  static #defaultDiceSelection() {
    return { dice: Object.fromEntries(CUSTOM_DICE_SIDES.map((sides) => [sides, sides === 20 ? 1 : 0])), modifier: 0 };
  }

  #safeDiceFormula() {
    try {
      return this.#adapters.rolls?.formula(this.#diceSelection)
        ?? game.i18n.localize("MOBILE_COMPANION.Dice.Empty");
    } catch {
      return game.i18n.localize("MOBILE_COMPANION.Dice.Empty");
    }
  }

  #diceContext() {
    const dice = CUSTOM_DICE_SIDES.map((sides) => ({
      sides,
      label: `d${sides}`,
      count: this.#diceSelection.dice[sides]
    }));
    return {
      dice,
      modifier: this.#diceSelection.modifier,
      formula: this.#safeDiceFormula(),
      canRoll: Boolean(this.#adapters.rolls && dice.some(({ count }) => count > 0))
    };
  }

  static async #onOpenDiceBuilder() {
    this.#closeTransientUi();
    this.#diceSelection = MobileCompanionApp.#defaultDiceSelection();
    this.#diceBuilderOpen = true;
    await this.render({ force: true });
  }

  static async #onCloseDiceBuilder() {
    this.#diceBuilderOpen = false;
    this.#diceSelection = MobileCompanionApp.#defaultDiceSelection();
    await this.render({ force: true });
  }

  static async #onAdjustDie(_event, target) {
    const sides = Number(target.dataset.dieSides);
    const delta = Number(target.dataset.delta);
    if (!CUSTOM_DICE_SIDES.includes(sides) || ![-1, 1].includes(delta)) return;
    this.#diceSelection.dice[sides] = Math.min(20, Math.max(0, this.#diceSelection.dice[sides] + delta));
    await this.render({ force: true });
  }

  static async #onClearDice() {
    this.#diceSelection = {
      dice: Object.fromEntries(CUSTOM_DICE_SIDES.map((sides) => [sides, 0])),
      modifier: 0
    };
    await this.render({ force: true });
  }

  static async #onRollCustomDice(_event, target) {
    setBusy(target, true);
    try {
      const result = await this.#adapters.rolls?.roll(this.#diceSelection);
      if (!result) return;
      this.#genericRollOverlay.show(result);
      this.#diceBuilderOpen = false;
      this.#diceSelection = MobileCompanionApp.#defaultDiceSelection();
      await this.render({ force: true });
    } catch (error) {
      console.error("Mobile Companion | Error al realizar una tirada personalizada", error);
      ui.notifications.error(error.message);
    } finally {
      setBusy(target, false);
    }
  }

  static async #onRollInitiative(_event, target) {
    await this.#runAction(target, () => this.#adapters.summary?.rollInitiative());
  }

  async #runRoll(target, operation) {
    if (!operation) return;
    setBusy(target, true);
    try {
      const result = await operation();
      if (result) this.#rollResultOverlay.show(result);
    } catch (error) {
      console.error("Mobile Companion | Error al realizar una tirada", error);
      ui.notifications.error(error.message);
    } finally {
      setBusy(target, false);
    }
  }

  static async #onRestActor(_event, target) {
    const confirmed = await this.#confirmRest();
    if (!confirmed) return;
    await this.#runAction(target, () => this.#adapters.summary?.rest());
  }

  async #confirmRest() {
    const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
    if (typeof DialogV2?.confirm !== "function") return true;
    return Boolean(await DialogV2.confirm({
      window: { title: game.i18n.localize("MOBILE_COMPANION.Rest.Title") },
      content: `<p>${game.i18n.localize("MOBILE_COMPANION.Rest.Confirm")}</p>`,
      modal: true,
      rejectClose: false
    }));
  }

  static async #onUseSpell(_event, target) {
    if (this.#targetMenuToken) {
      const targeting = this.#adapters.map?.targeting;
      if (!targeting?.replaceWith?.(this.#targetMenuToken)) { ui.notifications.error(game.i18n.localize("MOBILE_COMPANION.TacticalTargeting.TargetUnavailable")); return; }
      this.#targetMenuToken = null;
    }
    await this.#runAction(target, () => this.#adapters.spells?.useSpell(target.dataset.itemId));
  }

  static async #onUseAttack(_event, target) {
    const operation = this.#adapters.attacks?.useAttack;
    if (!operation) return;
    setBusy(target, true);
    try {
      if (this.#targetMenuToken) {
        const targeting = this.#adapters.map?.targeting;
        if (!targeting?.replaceWith?.(this.#targetMenuToken)) throw new Error(game.i18n.localize("MOBILE_COMPANION.TacticalTargeting.TargetUnavailable"));
        this.#targetMenuToken = null;
      }
      await operation.call(this.#adapters.attacks, {
        itemId: target.dataset.itemId,
        actionId: target.dataset.actionId
      });
    } catch (error) {
      console.error("Mobile Companion | Error al ejecutar un ataque PF1", error);
      ui.notifications.error(error.message);
    } finally {
      setBusy(target, false);
    }
  }

  static async #onUseItem(_event, target) {
    await this.#runAction(target, () => this.#adapters.inventory?.useItem(target.dataset.itemId));
  }

  static async #onEndCombatTurn(_event, target) {
    if (!this.#combatService || target.disabled) return;
    setBusy(target, true);
    try { await this.#combatService.endOwnTurn(); }
    catch (error) {
      console.error("Mobile Companion | No se pudo finalizar el turno", error);
      ui.notifications.error(game.i18n.localize("MOBILE_COMPANION.Combat.EndTurnError"));
    } finally { setBusy(target, false); }
  }

  static async #onToggleTarget(event, target) {
    event?.stopPropagation?.();
    const service = this.#adapters.map?.targeting;
    if (!service) return;
    if (!service.supported?.()) {
      ui.notifications.warn(game.i18n.localize("MOBILE_COMPANION.TacticalTargeting.TargetingUnsupported"));
      return;
    }
    service.toggle(target.dataset.tokenId);
    await this.onTacticalMapChanged();
  }

  static async #onOpenTargetMenu(_event, target) {
    this.#targetMenuToken = target.dataset.tokenId ?? null;
    await this.render({ force: true });
  }

  static async #onCloseTargetMenu() {
    this.#targetMenuToken = null;
    await this.render({ force: true });
  }
  static async #onRemoveTarget() {
    const tokenId = this.#targetMenuToken;
    this.#targetMenuToken = null;
    if (tokenId) this.#adapters.map?.targeting?.release?.(tokenId);
    await this.render({ force: true });
  }

  static async #onOpenPortraitConfig() { if (this.#adapters.summary?.actor?.isOwner) { this.#closeTransientUi(); this.#portraitConfigOpen = true; await this.render({ force: true }); } }
  static async #onClosePortraitConfig() { this.#portraitConfigOpen = false; await this.render({ force: true }); }
  static async #onSavePortraitConfig() {
    const actor = this.#adapters.summary?.actor;
    if (!actor?.isOwner || !actor.update) return;
    const variants = {};
    this.element?.querySelectorAll?.("[data-portrait-state]")?.forEach((input) => { if (input.value.trim()) variants[input.dataset.portraitState] = input.value.trim(); });
    await actor.update({ "flags.mobile-companion.portraitVariants": variants });
    this.#portraitConfigOpen = false;
    await this.render({ force: true });
  }
  static async #onBrowsePortrait(_event, target) {
    const FilePicker = globalThis.FilePicker;
    if (typeof FilePicker !== "function") return;
    const input = this.element?.querySelector?.(`[data-portrait-state="${target.dataset.state}"]`);
    new FilePicker({ type: "image", current: input?.value ?? "", callback: (path) => { if (input) input.value = path; } }).render(true);
  }
  static async #onClearPortrait(_event, target) {
    const input = this.element?.querySelector?.(`[data-portrait-state="${target.dataset.state}"]`);
    if (input) input.value = "";
  }

  static async #onOpenQuickActionPicker(_event, target) {
    this.#quickActionPickerSlot = Number(target.dataset.slot);
    if (!Number.isInteger(this.#quickActionPickerSlot) || this.#quickActionPickerSlot < 0 || this.#quickActionPickerSlot > 2) return;
    this.#closeTransientUi({ keepQuickPicker: true });
    await this.render({ force: true });
  }

  static async #onCloseQuickActionPicker() {
    this.#quickActionPickerSlot = null;
    await this.render({ force: true });
  }

  static async #onChooseQuickAction(_event, target) {
    const slot = this.#quickActionPickerSlot;
    if (slot === null) return;
    const action = JSON.parse(target.dataset.quickAction);
    await this.#quickActionStore.set(this.actorId, slot, action);
    this.#quickActionPickerSlot = null;
    await this.render({ force: true });
  }

  static async #onRemoveQuickAction(_event, target) {
    await this.#quickActionStore.remove(this.actorId, Number(target.dataset.slot));
    await this.render({ force: true });
  }

  static async #onExecuteQuickAction(_event, target) {
    const action = this.#quickActionStore.list(this.actorId)[Number(target.dataset.slot)];
    const resolved = this.#resolveQuickAction(action);
    if (!action || resolved.unavailable) {
      ui.notifications.warn(game.i18n.localize("MOBILE_COMPANION.QuickActions.Unavailable"));
      return;
    }
    if (action.kind === "save") return this.#runRoll(target, () => this.#adapters.summary?.rollSave(action.saveId));
    if (action.kind === "skill") return this.#runRoll(target, () => this.#adapters.skills?.rollSkill(action.skillId));
    if (action.kind === "attack") { target.dataset.itemId = action.itemId; target.dataset.actionId = action.actionId; return this.#onUseAttack(null, target); }
    if (action.kind === "spell") { target.dataset.itemId = action.itemId; return this.#onUseSpell(null, target); }
    return this.#runAction(target, () => this.#adapters.inventory?.useItem(action.itemId));
  }

  #closeTransientUi({ keepQuickPicker = false } = {}) {
    this.#diceBuilderOpen = false;
    this.#healthEditorOpen = false;
    this.#portraitConfigOpen = false;
    this.#targetMenuToken = null;
    if (!keepQuickPicker) this.#quickActionPickerSlot = null;
  }

  async #runAction(target, operation) {
    setBusy(target, true);
    try {
      const feedback = await operation();
      if (feedback) this.#actionFeedbackOverlay.show(feedback);
    } catch (error) {
      console.error("Mobile Companion | Error al ejecutar una acción", error);
      ui.notifications.error(error.message);
    } finally {
      setBusy(target, false);
    }
  }

  _onClose(options) {
    this.#closeTransientUi();
    this.#shakeToRollService?.setStateChange?.(null);
    this.#shakeToRollService?.disable?.();
    this.#rollResultOverlay.destroy();
    this.#actionFeedbackOverlay.destroy();
    this.#genericRollOverlay.destroy();
    this.#combatCueService?.destroy?.();
    this.#adapters.map?.targeting?.destroy?.();
    return super._onClose(options);
  }

  static async #onExitMobile() {
    await game.settings.set("mobile-companion", "forceMobile", false);
  }
}
