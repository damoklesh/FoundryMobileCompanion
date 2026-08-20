import { RollResultOverlay } from "./roll-result-overlay.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

function signed(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "-";
  return number >= 0 ? `+${number}` : String(number);
}

function identityLabel(identity) {
  const classes = identity.classes
    .map(({ name, level }) => `${name} ${level}`)
    .join(" / ");
  const fallbackLevel = identity.level
    ? game.i18n.format("MOBILE_COMPANION.Identity.Level", { level: identity.level })
    : "";
  return [identity.race, classes || fallbackLevel].filter(Boolean).join(" · ");
}

function healthPercent(value, max) {
  const current = Number(value);
  const maximum = Number(max);
  if (!Number.isFinite(current) || !Number.isFinite(maximum) || maximum <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round((current / maximum) * 100)));
}

export class MobileCompanionApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "mobile-companion",
    tag: "section",
    classes: ["mobile-companion"],
    window: {
      frame: false
    },
    actions: {
      exitMobile: MobileCompanionApp.#onExitMobile,
      rollSave: MobileCompanionApp.#onRollSave
    }
  };

  static PARTS = {
    main: {
      template: "modules/mobile-companion/templates/mobile-companion.hbs"
    }
  };

  #adapter;
  #error;
  #rollResultOverlay;

  constructor({ adapter = null, error = null, rollResultOverlay = null } = {}, options = {}) {
    super(options);
    this.#adapter = adapter;
    this.#error = error;
    this.#rollResultOverlay = rollResultOverlay ?? new RollResultOverlay({
      labels: {
        naturalRoll: game.i18n.localize("MOBILE_COMPANION.RollResult.NaturalRoll"),
        modifier: game.i18n.localize("MOBILE_COMPANION.RollResult.Modifier"),
        total: game.i18n.localize("MOBILE_COMPANION.RollResult.Total")
      }
    });
  }

  get actorId() {
    return this.#adapter?.actor?.id ?? null;
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const tabs = [
      ["main", "MOBILE_COMPANION.Tabs.Main", "fa-shield-halved", true],
      ["attacks", "MOBILE_COMPANION.Tabs.Attacks", "fa-khanda", false],
      ["inventory", "MOBILE_COMPANION.Tabs.Inventory", "fa-box-open", false],
      ["skills", "MOBILE_COMPANION.Tabs.Skills", "fa-brain", false],
      ["spells", "MOBILE_COMPANION.Tabs.Spells", "fa-fire-flame-curved", false]
    ].map(([id, label, icon, implemented]) => ({
      id,
      label: game.i18n.localize(label),
      icon,
      implemented,
      active: id === "main"
    }));

    if (!this.#adapter) {
      return { ...context, error: this.#error, tabs };
    }

    try {
      const summary = this.#adapter.getSummary();
      return {
        ...context,
        actor: {
          ...summary,
          identityLabel: identityLabel(summary.identity),
          hp: {
            ...summary.hp,
            percent: healthPercent(summary.hp.value, summary.hp.max)
          },
          saves: [
            { id: "fort", icon: "fa-shield", label: game.i18n.localize("MOBILE_COMPANION.Saves.Fortitude"), value: signed(summary.saves.fort) },
            { id: "ref", icon: "fa-feather-pointed", label: game.i18n.localize("MOBILE_COMPANION.Saves.Reflex"), value: signed(summary.saves.ref) },
            { id: "will", icon: "fa-brain", label: game.i18n.localize("MOBILE_COMPANION.Saves.Will"), value: signed(summary.saves.will) }
          ]
        },
        canRoll: Boolean(this.#adapter.actor.isOwner),
        tabs
      };
    } catch (error) {
      console.error("Mobile Companion | No se pudo preparar la vista", error);
      return {
        ...context,
        error: game.i18n.localize("MOBILE_COMPANION.Errors.UnsupportedActor"),
        tabs
      };
    }
  }

  static async #onRollSave(_event, target) {
    const saveId = target.dataset.saveId;
    if (!this.#adapter || !saveId) return;

    target.disabled = true;
    try {
      const result = await this.#adapter.rollSave(saveId);
      if (result) this.#rollResultOverlay.show(result);
    } catch (error) {
      console.error(`Mobile Companion | Error al tirar ${saveId}`, error);
      ui.notifications.error(error.message);
    } finally {
      target.disabled = false;
    }
  }

  _onClose(options) {
    this.#rollResultOverlay.destroy();
    return super._onClose(options);
  }

  static async #onExitMobile() {
    await game.settings.set("mobile-companion", "forceMobile", false);
  }
}
