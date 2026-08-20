export const MOBILE_COMPANION_MODE_CLASS = "mobile-companion-mode";
const LEGACY_MODE_CLASS = "mobile-companion-active";

/**
 * Mantiene aislada la interfaz móvil del chrome de Foundry.
 * No conoce PF1, el canvas ni la aplicación MobileCompanionApp.
 */
export class MobileUiIsolationService {
  constructor({ document = globalThis.document } = {}) {
    this.document = document;
  }

  applyMobileMode() {
    const classList = this.document?.body?.classList;
    if (!classList) return false;
    classList.remove(LEGACY_MODE_CLASS);
    classList.add(MOBILE_COMPANION_MODE_CLASS);
    return true;
  }

  removeMobileMode() {
    const classList = this.document?.body?.classList;
    if (!classList) return false;
    classList.remove(MOBILE_COMPANION_MODE_CLASS, LEGACY_MODE_CLASS);
    return true;
  }

  isMobileMode() {
    return Boolean(this.document?.body?.classList?.contains(MOBILE_COMPANION_MODE_CLASS));
  }

  sync(mobileMode) {
    return mobileMode ? this.applyMobileMode() : this.removeMobileMode();
  }
}
