/**
 * browsers.mjs — wspólne dla testów w przeglądarce (fuzz-editor, firefox-smoke):
 * szukanie programu, spokojny profil Firefoksa i zamykanie po sobie.
 */

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const PF = process.env.ProgramFiles ?? 'C:/Program Files';
const PF86 = process.env['ProgramFiles(x86)'] ?? 'C:/Program Files (x86)';

const PATHS = {
  firefox: [process.env.FIREFOX_BIN, `${PF}/Mozilla Firefox/firefox.exe`, '/usr/bin/firefox',
    '/Applications/Firefox.app/Contents/MacOS/firefox'],
  edge: [process.env.EDGE_BIN, `${PF86}/Microsoft/Edge/Application/msedge.exe`,
    `${PF}/Microsoft/Edge/Application/msedge.exe`, '/usr/bin/microsoft-edge'],
  chrome: [process.env.CHROME_BIN, `${PF}/Google/Chrome/Application/chrome.exe`, '/usr/bin/google-chrome',
    '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'],
};

export const BROWSER_NAMES = Object.keys(PATHS);

/** @param {string} name @returns {string|undefined} */
export function findBrowser(name) {
  return PATHS[/** @type {keyof typeof PATHS} */ (name)].find((p) => p && existsSync(p));
}

/** Bez ekranów powitalnych, telemetrii i aktualizacji. */
const QUIET = {
  'browser.aboutwelcome.enabled': false,
  'browser.shell.checkDefaultBrowser': false,
  'datareporting.policy.dataSubmissionEnabled': false,
  'toolkit.telemetry.enabled': false,
  'app.normandy.enabled': false,
  'browser.safebrowsing.malware.enabled': false,
  'browser.safebrowsing.phishing.enabled': false,
  'extensions.update.enabled': false,
  'network.captive-portal-service.enabled': false,
  'network.connectivity-service.enabled': false,
};

/** Treść user.js. @param {Record<string, string|number|boolean>} [extra] */
export function firefoxPrefs(extra = {}) {
  return Object.entries({ ...QUIET, ...extra })
    .map(([k, v]) => `user_pref(${JSON.stringify(k)}, ${JSON.stringify(v)});`)
    .join('\n');
}

/**
 * Zamyka tylko to, co sami uruchomiliśmy. W Windows Firefox startuje drugi raz
 * poza drzewem pierwszego procesu, więc szukamy po ścieżce tymczasowego
 * profilu: jest losowa i nie ma jej żaden inny program.
 * @param {import('node:child_process').ChildProcess} child
 * @param {string} profile
 */
export function closeByProfile(child, profile) {
  if (process.platform !== 'win32') {
    child.kill();
    return;
  }
  const name = profile.split(/[\\/]/).pop();
  spawnSync('powershell', ['-NoProfile', '-Command',
    `Get-CimInstance Win32_Process -Filter "Name='firefox.exe' OR Name='msedge.exe' OR Name='chrome.exe'" |` +
    ` Where-Object { $_.CommandLine -like '*${name}*' } |` +
    ' ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }',
  ], { stdio: 'ignore' });
}
