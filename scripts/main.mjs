import { MobileCompanionApp } from "./mobile-companion-app.mjs";
import { FoundryChatAdapter } from "./adapters/foundry-chat-adapter.mjs";
import { FoundryRollAdapter } from "./adapters/foundry-roll-adapter.mjs";
import { PF1AttackAdapter } from "./adapters/pf1-attack-adapter.mjs";
import { PF1InventoryAdapter } from "./adapters/pf1-inventory-adapter.mjs";
import { PF1SkillAdapter } from "./adapters/pf1-skill-adapter.mjs";
import { PF1SpellAdapter } from "./adapters/pf1-spell-adapter.mjs";
import { PF1Adapter } from "./pf1-adapter.mjs";

const MODULE_ID = "mobile-companion";
const MOBILE_QUERY = "(max-width: 900px) and (pointer: coarse)";

let mobileApp = null;
let mediaQuery = null;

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

Hooks.on("createChatMessage", () => mobileApp?.onChatChanged({ isNew: true }));
Hooks.on("updateChatMessage", () => mobileApp?.onChatChanged({ isNew: false }));
Hooks.on("deleteChatMessage", () => mobileApp?.onChatChanged({ isNew: false }));

function onMediaChange() {
  if (game.settings.get(MODULE_ID, "forceMobile")) return;
  syncMobileMode();
}

function shouldUseMobileMode() {
  return game.settings.get(MODULE_ID, "forceMobile") || Boolean(mediaQuery?.matches);
}

async function syncMobileMode({ notify = false } = {}) {
  if (!shouldUseMobileMode()) {
    document.body.classList.remove("mobile-companion-active");
    if (mobileApp) await mobileApp.close({ animate: false });
    mobileApp = null;
    return;
  }

  if (game.system.id !== "pf1") {
    document.body.classList.remove("mobile-companion-active");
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
    appOptions = {
      overlayDuration: game.settings.get(MODULE_ID, "overlayDuration"),
      adapters: {
        summary: new PF1Adapter(actor),
        attacks: new PF1AttackAdapter(actor),
        inventory: new PF1InventoryAdapter(actor),
        skills: new PF1SkillAdapter(actor),
        spells: new PF1SpellAdapter(actor),
        chat: new FoundryChatAdapter(),
        rolls: new FoundryRollAdapter(actor)
      }
    };
  }

  if (mobileApp) await mobileApp.close({ animate: false });
  mobileApp = new MobileCompanionApp(appOptions);
  document.body.classList.add("mobile-companion-active");
  mobileApp.render({ force: true });
}
