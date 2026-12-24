/**
 * workstation.test.mjs — wersja do firmy, polityka IT i powiadomienia
 *
 * background.js uruchamiamy naprawdę (vm + zaślepka browser), bo to on
 * decyduje, co trafi na ekran blokady.
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import vm from 'vm';
import { test, expect, results } from './_runner.mjs';
import { toWorkstationManifest, DEV_ADDON_ID, WORKSTATION_ADDON_ID } from '../build-dev-manifest.mjs';
import { hidesNotificationTitles, isWorkstationBuild, normalizePolicy, loadPolicy } from './policy.mjs';

const read = (rel) => readFileSync(fileURLToPath(new URL('../' + rel, import.meta.url)), 'utf8');
const prod = JSON.parse(read('manifest.json'));
const ws = toWorkstationManifest(prod);

console.log('\n1. Manifest');

test('osobne ID, a więc osobne dane', () => {
  expect(ws.browser_specific_settings.gecko.id).toBe(WORKSTATION_ADDON_ID);
  expect(new Set([WORKSTATION_ADDON_ID, DEV_ADDON_ID, prod.browser_specific_settings.gecko.id]).size).toBe(3);
  expect(isWorkstationBuild(WORKSTATION_ADDON_ID)).toBe(true);
  expect(isWorkstationBuild(prod.browser_specific_settings.gecko.id)).toBe(false);
});
test('uprawnienia i CSP takie same jak w wersji głównej', () => {
  expect(ws.permissions).toEqual(prod.permissions);
  expect(ws.content_security_policy).toBe(prod.content_security_policy);
});
test('bez własnego adresu aktualizacji i bez okien prywatnych', () => {
  expect('update_url' in ws.browser_specific_settings.gecko).toBe(false);
  expect(ws.incognito).toBe('not_allowed');
});

console.log('\n2. Polityka');

test('tylko dosłowne true włącza zasadę', () => {
  expect(normalizePolicy({ disableExport: 'true', forcePrivateNotifications: 1 }))
    .toEqual({ disableExport: false, forcePrivateNotifications: false });
  expect(normalizePolicy({ disableExport: true }).disableExport).toBe(true);
});
globalThis.browser = { storage: { managed: { get: async () => { throw new Error('brak'); } } } };
const none = await loadPolicy();
test('brak polityki niczego nie wymusza', () => {
  expect(none).toEqual({ disableExport: false, forcePrivateNotifications: false });
});
test('polityka IT wygrywa z wyborem użytkownika, a wybór z domyślną', () => {
  const forced = normalizePolicy({ forcePrivateNotifications: true });
  expect(hidesNotificationTitles({ privateNotifications: false }, forced, false)).toBe(true);
  expect(hidesNotificationTitles({ privateNotifications: false }, none, true)).toBe(false);
  expect(hidesNotificationTitles({}, none, true)).toBe(true);
  expect(hidesNotificationTitles({}, none, false)).toBe(false);
});

console.log('\n3. Powiadomienia z background.js');

const TITLE = 'Klient ACME: awaria';
/** Odpala alarm w prawdziwym background.js i zwraca treść powiadomienia. */
async function notify({ id, ui = {}, policy = null, alarm }) {
  const today = new Date().setHours(0, 0, 0, 0);
  const store = {
    notes: [{ id: 'n1', type: 'task', title: TITLE, due: today, time: alarm === 'n1' ? '10:00' : null }],
    uiSettings: ui,
  };
  let onAlarm;
  const shown = [];
  const on = { addListener() {} };
  const browser = {
    runtime: { id, onStartup: on, onInstalled: on, onMessage: on, getURL: (p) => p },
    storage: {
      local: { get: async () => store, set: async () => {} },
      session: { set() {} },
      managed: { get: async () => { if (!policy) throw new Error('brak'); return policy; } },
    },
    alarms: { get: async () => ({}), create() {}, clearAll: async () => {}, onAlarm: { addListener: (f) => (onAlarm = f) } },
    notifications: { create: (_id, o) => shown.push(o), onClicked: on },
    commands: { onCommand: on },
    i18n: { getMessage: (k) => k },
  };
  vm.runInNewContext(read('background.js'), { browser, console, Date });
  await onAlarm({ name: alarm });
  return JSON.stringify(shown);
}

for (const [label, alarm] of [['przypomnienie', 'n1'], ['poranne podsumowanie', '__digest']]) {
  const main = prod.browser_specific_settings.gecko.id;
  const wsOut = await notify({ id: WORKSTATION_ADDON_ID, alarm });
  const mainOut = await notify({ id: main, alarm });
  const optOut = await notify({ id: main, alarm, ui: { privateNotifications: true } });
  const forcedOut = await notify({
    id: main, alarm, ui: { privateNotifications: false }, policy: { forcePrivateNotifications: true },
  });
  test(`${label}: WorkStation nie pokazuje tytułu`, () => {
    expect(wsOut.includes('iconUrl')).toBe(true);
    expect(wsOut.includes(TITLE)).toBe(false);
  });
  test(`${label}: wersja główna pokazuje, dopóki tego nie wyłączysz`, () => {
    expect(mainOut.includes(TITLE)).toBe(true);
    expect(optOut.includes(TITLE)).toBe(false);
  });
  test(`${label}: polityka IT ukrywa mimo wyboru użytkownika`, () => {
    expect(forcedOut.includes('iconUrl')).toBe(true);
    expect(forcedOut.includes(TITLE)).toBe(false);
  });
}

await results();
