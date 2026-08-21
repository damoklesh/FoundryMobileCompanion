import { MobileCompanionApp } from "./mobile-companion-app.mjs";
import { MobileLightweightModeService } from "./mobile-lightweight-mode-service.mjs";
import { MobileUiIsolationService } from "./mobile-ui-isolation-service.mjs";
import { FoundryChatAdapter } from "./adapters/foundry-chat-adapter.mjs";
import { FoundryRollAdapter } from "./adapters/foundry-roll-adapter.mjs";
import { FoundryTacticalMapAdapter } from "./adapters/foundry-tactical-map-adapter.mjs";
import { PF1AttackAdapter } from "./adapters/pf1-attack-adapter.mjs";
import { PF1InventoryAdapter } from "./adapters/pf1-inventory-adapter.mjs";
import { PF1SkillAdapter } from "./adapters/pf1-skill-adapter.mjs";
import { PF1SpellAdapter } from "./adapters/pf1-spell-adapter.mjs";
import { PF1Adapter } from "./pf1-adapter.mjs";
import { ShakeRoll } from "./rolls/shake-roll.mjs";
import { Dice3DService } from "./services/dice-3d-service.mjs";
import { ShakeToRollService } from "./services/shake-to-roll-service.mjs";

const MODULE_ID = "mobile-companion";
const MOBILE_QUERY = "(max-width: 900px) and (pointer: coarse)";

let mobileApp = null;
let mediaQuery = null;
const lightweightMode = new MobileLightweightModeService();
const mobileUiIsolation = new MobileUiIsolationService();

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "forceMobile", {
    name: "MOBILE_COMPANION.Settings.ForceMobile.Name",
    hint: "MOBILE_COMPANION.Settings.ForceMobile.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: false,
    onChange: () => syncMobileMode()
  });

  game.settings.register(MODULE_ID, "lightweightMode", {
    name: "MOBILE_COMPANION.Settings.LightweightMode.Name",
    hint: "MOBILE_COMPANION.Settings.LightweightMode.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
    onChange: async (enabled) => {
      if (!enabled) await lightweightMode.restore();
      else await syncMobileMode();
    }
  });

  game.settings.register(MODULE_ID, "favorites", {
    scope: "client",
    config: false,
    type: Object,
    default: {}
  });

  game.settings.register(MODULE_ID, "overlayDuration", {
    name: "MOBILE_COMPANION.Settings.OverlayDuration.Name",
    hint: "MOBILE_COMPANION.Settings.OverlayDuration.Hint",
    scope: "client",
    config: true,
    type: Number,
    default: 1800,
    range: { min: 1000, max: 5000, step: 100 },
    onChange: () => syncMobileMode()
  });

  game.settings.register(MODULE_ID, "enable3dDice", {
    name: "MOBILE_COMPANION.Settings.Enable3DDice.Name",
    hint: "MOBILE_COMPANION.Settings.Enable3DDice.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "enableShakeToRoll", {
    name: "MOBILE_COMPANION.Settings.EnableShakeToRoll.Name",
    hint: "MOBILE_COMPANION.Settings.EnableShakeToRoll.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: false,
    onChange: (enabled) => mobileApp?.onShakePreferenceChanged(enabled)
  });

  game.settings.register(MODULE_ID, "showMapBackground", {
    name: "MOBILE_COMPANION.Settings.MapBackground.Name",
    hint: "MOBILE_COMPANION.Settings.MapBackground.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    onChange: () => mobileApp?.onTacticalMapChanged()
  });

  game.settings.register(MODULE_ID, "showMapGeometry", {
    name: "MOBILE_COMPANION.Settings.MapGeometry.Name",
    hint: "MOBILE_COMPANION.Settings.MapGeometry.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    onChange: () => mobileApp?.onTacticalMapChanged()
  });
});

Hooks.once("ready", async () => {
  mediaQuery = window.matchMedia(MOBILE_QUERY);
  mediaQuery.addEventListener("change", onMediaChange);
  await syncMobileMode({ notify: true });
});

Hooks.on("updateActor", (actor) => {
  if (!mobileApp || actor.id !== mobileApp.actorId) return;
  mobileApp.render({ force: true });
});

Hooks.on("updateUser", (user, changes) => {
  if (user.id !== game.user.id || !("character" in changes)) return;
  syncMobileMode({ notify: true });
});

Hooks.on("deleteActor", (actor) => {
  if (!mobileApp || actor.id !== mobileApp.actorId) return;
  syncMobileMode({ notify: true });
});

Hooks.on("createChatMessage", (message) => mobileApp?.onChatChanged({ isNew: true, message }));
Hooks.on("updateChatMessage", () => mobileApp?.onChatChanged({ isNew: false }));
Hooks.on("deleteChatMessage", () => mobileApp?.onChatChanged({ isNew: false }));
Hooks.on("createToken", () => mobileApp?.onTacticalMapChanged());
Hooks.on("updateToken", (token, changes) => mobileApp?.onTacticalMapChanged({
  observerMoved: token?.actorId === mobileApp.actorId
    && Boolean(changes && ("x" in changes || "y" in changes))
}));
Hooks.on("stopToken", (token) => mobileApp?.onTacticalMapChanged({
  observerMoved: token?.actorId === mobileApp.actorId
}));
Hooks.on("deleteToken", () => mobileApp?.onTacticalMapChanged());
Hooks.on("updateScene", () => mobileApp?.onTacticalMapChanged());
Hooks.on("createActiveEffect", () => mobileApp?.onTacticalMapChanged());
Hooks.on("updateActiveEffect", () => mobileApp?.onTacticalMapChanged());
Hooks.on("deleteActiveEffect", () => mobileApp?.onTacticalMapChanged());
Hooks.on("createWall", () => mobileApp?.onTacticalMapChanged());
Hooks.on("updateWall", () => mobileApp?.onTacticalMapChanged());
Hooks.on("deleteWall", () => mobileApp?.onTacticalMapChanged());

function onMediaChange() {
  if (game.settings.get(MODULE_ID, "forceMobile")) return;
  syncMobileMode();
}

function shouldUseMobileMode() {
  return game.settings.get(MODULE_ID, "forceMobile") || Boolean(mediaQuery?.matches);
}

async function syncMobileMode({ notify = false } = {}) {
  const mobileMode = shouldUseMobileMode();
  mobileUiIsolation.sync(mobileMode);
  if (!mobileMode) {
    if (mobileApp) await mobileApp.close({ animate: false });
    mobileApp = null;
    return;
  }

  const lightweight = await lightweightMode.ensure({
    mobileMode,
    enabled: game.settings.get(MODULE_ID, "lightweightMode")
  });
  if (lightweight.reloading) return;

  if (game.system.id !== "pf1") {
    mobileUiIsolation.removeMobileMode();
    if (notify) ui.notifications.error(game.i18n.localize("MOBILE_COMPANION.Errors.PF1Only"));
    return;
  }

  const actor = game.user.character;
  let appOptions;

  if (!actor) {
    const error = game.i18n.localize("MOBILE_COMPANION.Errors.NoCharacter");
    if (notify) ui.notifications.warn(error);
    appOptions = { error };
  } else if (!actor.isOwner) {
    const error = game.i18n.localize("MOBILE_COMPANION.Errors.NotOwner");
    if (notify) ui.notifications.warn(error);
    appOptions = { error };
  } else {
    const dice3d = new Dice3DService();
    const shakeToRollService = new ShakeToRollService();
    appOptions = {
      overlayDuration: game.settings.get(MODULE_ID, "overlayDuration"),
      shakeToRollService,
      adapters: {
        summary: new PF1Adapter(actor),
        attacks: new PF1AttackAdapter(actor),
        inventory: new PF1InventoryAdapter(actor),
        skills: new PF1SkillAdapter(actor),
        spells: new PF1SpellAdapter(actor),
        chat: new FoundryChatAdapter(),
        rolls: new FoundryRollAdapter(actor),
        shakeRoll: new ShakeRoll(actor, {
          dice3dService: dice3d,
          enable3dDice: () => game.settings.get(MODULE_ID, "enable3dDice")
        }),
        map: new FoundryTacticalMapAdapter(actor, {
          backgroundEnabled: () => game.settings.get(MODULE_ID, "showMapBackground"),
          geometryEnabled: () => game.settings.get(MODULE_ID, "showMapGeometry")
        })
      }
    };
  }

  if (mobileApp) await mobileApp.close({ animate: false });
  mobileApp = new MobileCompanionApp(appOptions);
  mobileApp.render({ force: true });
}
