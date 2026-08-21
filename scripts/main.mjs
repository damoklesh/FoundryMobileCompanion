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
import { FoundryCombatStateService } from "./foundry-combat-state-service.mjs";
import { CombatCueService } from "./combat-cue-service.mjs";
import { CombatTurnOverlay } from "./combat-turn-overlay.mjs";
import { PortraitStateService, normalizePortraitThresholds } from "./portrait-state-service.mjs";
import { PortraitVariantResolver } from "./portrait-variant-resolver.mjs";
import { FoundryTokenTargetingService } from "./foundry-token-targeting-service.mjs";
import { FoundryResolutionWarningSuppressor } from "./foundry-resolution-warning-suppressor.mjs";

const MODULE_ID = "mobile-companion";
const MOBILE_QUERY = "(max-width: 900px) and (pointer: coarse)";

let mobileApp = null;
let mediaQuery = null;
const lightweightMode = new MobileLightweightModeService();
const mobileUiIsolation = new MobileUiIsolationService();
const resolutionWarningSuppressor = new FoundryResolutionWarningSuppressor();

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
  game.settings.register(MODULE_ID, "suppressMinimumResolutionWarning", {
    name: "MOBILE_COMPANION.Settings.SuppressResolution.Name",
    hint: "MOBILE_COMPANION.Settings.SuppressResolution.Hint",
    scope: "client", config: true, type: Boolean, default: true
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
  game.settings.register(MODULE_ID, "quickActions", {
    scope: "client", config: false, type: Object, default: {}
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

  game.settings.register(MODULE_ID, "enableCombatMode", {
    name: "MOBILE_COMPANION.Settings.EnableCombatMode.Name",
    hint: "MOBILE_COMPANION.Settings.EnableCombatMode.Hint",
    scope: "client", config: true, type: Boolean, default: true,
    onChange: () => syncMobileMode()
  });
  game.settings.register(MODULE_ID, "enableCombatHaptics", {
    name: "MOBILE_COMPANION.Settings.EnableCombatHaptics.Name",
    hint: "MOBILE_COMPANION.Settings.EnableCombatHaptics.Hint",
    scope: "client", config: true, type: Boolean, default: true
  });
  game.settings.register(MODULE_ID, "enableCombatTurnOverlay", {
    name: "MOBILE_COMPANION.Settings.EnableCombatTurnOverlay.Name",
    hint: "MOBILE_COMPANION.Settings.EnableCombatTurnOverlay.Hint",
    scope: "client", config: true, type: Boolean, default: true
  });
  game.settings.register(MODULE_ID, "enableDynamicPortraitStates", {
    name: "MOBILE_COMPANION.Settings.EnableDynamicPortraitStates.Name",
    hint: "MOBILE_COMPANION.Settings.EnableDynamicPortraitStates.Hint",
    scope: "world", config: true, type: Boolean, default: false,
    onChange: () => syncMobileMode()
  });
  game.settings.register(MODULE_ID, "enableTacticalTargeting", {
    name: "MOBILE_COMPANION.Settings.EnableTacticalTargeting.Name",
    hint: "MOBILE_COMPANION.Settings.EnableTacticalTargeting.Hint",
    scope: "client", config: true, type: Boolean, default: true,
    onChange: () => syncMobileMode()
  });
  game.settings.register(MODULE_ID, "portraitWoundedThreshold", {
    name: "MOBILE_COMPANION.Settings.PortraitWoundedThreshold.Name",
    hint: "MOBILE_COMPANION.Settings.PortraitWoundedThreshold.Hint",
    scope: "world", config: true, type: Number, default: 0.5,
    range: { min: 0.01, max: 0.99, step: 0.01 }, onChange: () => syncMobileMode()
  });
  game.settings.register(MODULE_ID, "portraitCriticalThreshold", {
    name: "MOBILE_COMPANION.Settings.PortraitCriticalThreshold.Name",
    hint: "MOBILE_COMPANION.Settings.PortraitCriticalThreshold.Hint",
    scope: "world", config: true, type: Number, default: 0.2,
    range: { min: 0.01, max: 0.98, step: 0.01 }, onChange: () => syncMobileMode()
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
Hooks.on("createCombat", () => mobileApp?.onCombatChanged());
Hooks.on("updateCombat", () => mobileApp?.onCombatChanged());
Hooks.on("deleteCombat", () => mobileApp?.onCombatChanged());
Hooks.on("createCombatant", () => mobileApp?.onCombatChanged());
Hooks.on("updateCombatant", () => mobileApp?.onCombatChanged());
Hooks.on("deleteCombatant", () => mobileApp?.onCombatChanged());
Hooks.on("combatStart", () => mobileApp?.onCombatChanged());
Hooks.on("combatTurn", () => mobileApp?.onCombatChanged());
Hooks.on("combatRound", () => mobileApp?.onCombatChanged());
Hooks.on("createWall", () => mobileApp?.onTacticalMapChanged());
Hooks.on("updateWall", () => mobileApp?.onTacticalMapChanged());
Hooks.on("deleteWall", () => mobileApp?.onTacticalMapChanged());
Hooks.on("targetToken", () => mobileApp?.onTacticalMapChanged());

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
  if (mobileMode && game.settings.get(MODULE_ID, "suppressMinimumResolutionWarning")) resolutionWarningSuppressor.start();
  else resolutionWarningSuppressor.stop();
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
    const combatService = new FoundryCombatStateService({ actor });
    const combatCueService = new CombatCueService({
      overlay: new CombatTurnOverlay({ labels: {
        getReady: game.i18n.localize("MOBILE_COMPANION.Combat.GetReady"),
        upNext: game.i18n.localize("MOBILE_COMPANION.Combat.UpNext"),
        yourTurn: game.i18n.localize("MOBILE_COMPANION.Combat.YourTurn")
      } }),
      enableHaptics: () => game.settings.get(MODULE_ID, "enableCombatHaptics"),
      enableOverlay: () => game.settings.get(MODULE_ID, "enableCombatTurnOverlay")
    });
    const targetingService = game.settings.get(MODULE_ID, "enableTacticalTargeting")
      ? new FoundryTokenTargetingService({ gameRef: game }) : null;
    appOptions = {
      overlayDuration: game.settings.get(MODULE_ID, "overlayDuration"),
      shakeToRollService,
      combatService: game.settings.get(MODULE_ID, "enableCombatMode") ? combatService : null,
      combatCueService: game.settings.get(MODULE_ID, "enableCombatMode") ? combatCueService : null,
      portraitResolver: game.settings.get(MODULE_ID, "enableDynamicPortraitStates") ? (summary, adapter) => {
        const flags = actor.flags?.[MODULE_ID] ?? {};
        let thresholds;
        try { thresholds = normalizePortraitThresholds({ wounded: game.settings.get(MODULE_ID, "portraitWoundedThreshold"), critical: game.settings.get(MODULE_ID, "portraitCriticalThreshold") }); }
        catch { thresholds = { wounded: 0.5, critical: 0.2 }; }
        const state = PortraitStateService.resolve({ ...adapter.getPortraitContext?.(), thresholds });
        return { state, image: PortraitVariantResolver.resolve({ actorImage: summary.image, state, variants: flags.portraitVariants }) };
      } : null,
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
          geometryEnabled: () => game.settings.get(MODULE_ID, "showMapGeometry"),
          targetingService
        })
      },
      targetingService
    };
  }

  if (mobileApp) await mobileApp.close({ animate: false });
  mobileApp = new MobileCompanionApp(appOptions);
  mobileApp.render({ force: true });
}
