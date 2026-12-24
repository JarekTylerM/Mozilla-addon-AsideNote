// @ts-check
/* ══════════════════════════════════════════════════════════════
   policy.js — zasady narzucone przez dział IT + domyślne wersji WorkStation
   ──────────────────────────────────────────────────────────────
   Firefox udostępnia dodatkowi konfigurację z polityk przedsiębiorstwa
   (policies.json / GPO, klucz 3rdparty) przez browser.storage.managed.
   Dodatek może ją tylko czytać. Bez polityki odczyt się nie udaje i nic
   nie jest wymuszone.

   background.js nie jest modułem ES i trzyma kopię reguły powiadomień
   (_hideTitles) — przy zmianie popraw oba miejsca.
   ══════════════════════════════════════════════════════════════ */

/**
 * @typedef {object} Policy
 * @property {boolean} disableExport blokuje eksport notatek do pliku
 * @property {boolean} forcePrivateNotifications powiadomienia zawsze bez tytułów
 */

/** @param {unknown} addonId */
export function isWorkstationBuild(addonId) {
  return /-workstation@/.test(String(addonId ?? ''));
}

/**
 * Tylko dosłowne `true` włącza zasadę: literówka albo inny typ jej nie zmienia.
 * @param {any} raw
 * @returns {Policy}
 */
export function normalizePolicy(raw) {
  return {
    disableExport: raw?.disableExport === true,
    forcePrivateNotifications: raw?.forcePrivateNotifications === true,
  };
}

/** @returns {Promise<Policy>} */
export async function loadPolicy() {
  try {
    return normalizePolicy(await browser.storage.managed.get());
  } catch {
    return normalizePolicy(null); // brak polityki dla tego dodatku
  }
}

/**
 * Czy powiadomienia mają nie pokazywać tytułów zadań.
 * @param {{ privateNotifications?: unknown }} settings
 * @param {Policy} policy
 * @param {boolean} workstation
 * @returns {boolean}
 */
export function hidesNotificationTitles(settings, policy, workstation) {
  if (policy.forcePrivateNotifications) return true;
  return typeof settings.privateNotifications === 'boolean'
    ? settings.privateNotifications
    : workstation;
}
