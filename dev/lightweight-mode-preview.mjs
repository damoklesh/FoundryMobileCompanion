import { MobileLightweightModeService } from "../scripts/mobile-lightweight-mode-service.mjs";

const params = new URLSearchParams(location.search);
const prefix = "mc-lightweight-preview";
const noCanvasKey = `${prefix}.noCanvas`;
const enabledKey = `${prefix}.enabled`;
const reloadsKey = `${prefix}.reloads`;
const setsKey = `${prefix}.sets`;

if (localStorage.getItem(noCanvasKey) === null) localStorage.setItem(noCanvasKey, params.get("noCanvas") === "true" ? "true" : "false");
if (localStorage.getItem(enabledKey) === null) localStorage.setItem(enabledKey, "true");

const settings = {
  get: (_namespace, key) => key === "noCanvas" ? localStorage.getItem(noCanvasKey) === "true" : undefined,
  set: async (_namespace, key, value) => {
    if (key === "noCanvas") localStorage.setItem(noCanvasKey, String(value));
    localStorage.setItem(setsKey, String(Number(localStorage.getItem(setsKey) ?? 0) + 1));
    return value;
  }
};

const service = new MobileLightweightModeService({
  settings,
  notifications: { info: () => {}, error: () => {} },
  location: {
    reload: () => {
      sessionStorage.setItem(reloadsKey, String(Number(sessionStorage.getItem(reloadsKey) ?? 0) + 1));
      location.reload();
    }
  },
  sessionStorage,
  localize: (key) => key
});

function render(status) {
  document.querySelector("#state").innerHTML = `
    <dt>Estado</dt><dd data-state="status">${status}</dd>
    <dt>noCanvas</dt><dd data-state="noCanvas">${settings.get("core", "noCanvas")}</dd>
    <dt>Recargas</dt><dd data-state="reloads">${sessionStorage.getItem(reloadsKey) ?? "0"}</dd>
    <dt>Escrituras</dt><dd data-state="sets">${localStorage.getItem(setsKey) ?? "0"}</dd>`;
}

document.querySelector("#restore").addEventListener("click", async () => {
  localStorage.setItem(enabledKey, "false");
  await service.restore();
});

const result = await service.ensure({
  mobileMode: params.get("mobile") !== "false",
  enabled: localStorage.getItem(enabledKey) === "true"
});
if (!result.reloading) render(result.status);
