/**
 * firefox-smoke.mjs — paczka WorkStation w prawdziwym Firefoksie
 *
 *   npm run test:firefox                 buduje paczkę i ją sprawdza
 *   npm run test:firefox -- --shots=DIR  dodatkowo zapisuje zrzuty ekranu
 *
 * `npm test` nie zna przeglądarki, a test:fuzz działa na podglądzie
 * z zaślepką API. Tutaj instalujemy gotowy ZIP i obsługujemy go klawiszami,
 * więc sprawdzają się rzeczy, których tamte nie widzą: CSP, storage,
 * uprawnienia, alarmy, powiadomienia i polskie znaki.
 *
 * Sterowanie idzie przez Marionette, protokół wbudowany w Firefoksa (JSON po
 * lokalnym TCP) — bez geckodrivera i bez zależności. Przeglądarka działa bez
 * okna, na profilu tymczasowym. Inna ścieżka: zmienna FIREFOX_BIN.
 */

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORKSTATION_ADDON_ID } from '../build-dev-manifest.mjs';
import { closeByProfile, findBrowser, firefoxPrefs } from './browsers.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const shotsArg = process.argv.find((a) => a.startsWith('--shots='));
const SHOTS = shotsArg ? resolve(shotsArg.slice(8)) : null;
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

/* ── Marionette ────────────────────────────────── */

class Marionette {
  static async open(port) {
    for (let i = 0; i < 100; i++) {
      try {
        const socket = await new Promise((ok, fail) => {
          const s = connect(port, '127.0.0.1', () => ok(s));
          s.once('error', fail);
        });
        return new Marionette(socket);
      } catch {
        await sleep(200);
      }
    }
    throw new Error('Firefox nie odpowiada na porcie sterowania');
  }

  constructor(socket) {
    this.socket = socket;
    this.id = 0;
    this.waiting = new Map();
    let buffer = Buffer.alloc(0);
    socket.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      for (;;) {
        const colon = buffer.indexOf(58);
        if (colon < 0) return;
        const end = colon + 1 + Number(buffer.subarray(0, colon));
        if (buffer.length < end) return;
        const message = JSON.parse(buffer.subarray(colon + 1, end).toString());
        buffer = buffer.subarray(end);
        if (!Array.isArray(message)) continue; // powitanie
        const [, id, error, result] = message;
        const { ok, fail } = this.waiting.get(id);
        this.waiting.delete(id);
        if (error) fail(new Error(`${error.error}: ${error.message}`));
        else ok(result);
      }
    });
  }

  send(name, params = {}) {
    const id = ++this.id;
    const body = JSON.stringify([0, id, name, params]);
    return new Promise((ok, fail) => {
      this.waiting.set(id, { ok, fail });
      this.socket.write(`${Buffer.byteLength(body)}:${body}`);
    });
  }

  async run(script, ...args) {
    const { value } = await this.send('WebDriver:ExecuteScript', { script, args });
    return value;
  }

  /** Skrypt z await; wynik oddaje się przez `done(...)`. */
  async runAsync(script, ...args) {
    const { value } = await this.send('WebDriver:ExecuteAsyncScript', {
      script: `const done = arguments[arguments.length - 1]; (async () => { ${script} })().catch((e) => done('BŁĄD: ' + e));`,
      args,
    });
    return value;
  }

  async chrome(script, ...args) {
    await this.send('Marionette:SetContext', { value: 'chrome' });
    try {
      return await this.run(script, ...args);
    } finally {
      await this.send('Marionette:SetContext', { value: 'content' });
    }
  }

  /** Prawdziwe klawisze w elemencie. \uE007 = Enter, \uE004 = Tab. */
  async type(selector, text) {
    const { value } = await this.send('WebDriver:FindElement', { using: 'css selector', value: selector });
    await this.send('WebDriver:ElementSendKeys', { id: Object.values(value)[0], text });
  }

  /** @param {string} name @param {boolean} [window] całe okno, razem z panelem bocznym */
  async shot(name, window = false) {
    if (!SHOTS) return;
    if (window) await this.send('Marionette:SetContext', { value: 'chrome' });
    const { value } = await this.send('WebDriver:TakeScreenshot', { full: false });
    if (window) await this.send('Marionette:SetContext', { value: 'content' });
    mkdirSync(SHOTS, { recursive: true });
    writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(value, 'base64'));
  }
}

const ENTER = '\uE007';
const TAB = '\uE004';

/* ── Sprawdzenia ───────────────────────────────── */

let failed = 0;
function check(name, actual, expected = true) {
  const same = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`  ${same ? '✓' : '✗'} ${name}`);
  if (same) return;
  failed++;
  console.log(`      jest:     ${JSON.stringify(actual)}`);
  console.log(`      miało być: ${JSON.stringify(expected)}`);
}

const HTML = `document.getElementById('editor').innerHTML
  .replace(/ (?:class|spellcheck|data-placeholder|data-empty-placeholder)="[^"]*"/g, '')`;

async function scenario(ff, zip) {
  await ff.send('WebDriver:NewSession', { capabilities: { alwaysMatch: { timeouts: { script: 20000 } } } });
  await ff.send('WebDriver:SetWindowRect', { width: 1100, height: 800 });
  const { value: id } = await ff.send('Addon:Install', { path: zip, temporary: true });
  check('paczka się instaluje pod ID WorkStation', id, WORKSTATION_ADDON_ID);
  const host = await ff.chrome('return WebExtensionPolicy.getByID(arguments[0]).mozExtensionHostname', id);
  const base = `moz-extension://${host}`;

  // Daty po angielsku: dodatek rozpoznaje słowa w języku przeglądarki, a ta
  // z testu jest angielska niezależnie od systemu
  console.log('\nPanel');
  await ff.send('WebDriver:Navigate', { url: `${base}/sidebar.html` });
  await sleep(700);
  check('uprawnienia', await ff.run('return browser.runtime.getManifest().permissions.sort()'),
    ['alarms', 'notifications', 'storage']);
  check('tytuły w powiadomieniach domyślnie ukryte',
    await ff.run("return document.getElementById('private-notifications-toggle').checked"));
  check('sieć zablokowana przez CSP',
    await ff.runAsync("done(await fetch('https://example.com/').then(() => 'przeszło', () => 'zablokowane'))"),
    'zablokowane');
  check('bez ostrzeżenia o cudzych danych', await ff.run("return document.getElementById('temp-build-banner').hidden"));
  await ff.shot('01-pusty-panel');

  await ff.type('#quick-capture', `!Zażółć gęślą jaźń tomorrow 10:00 #łódź${ENTER}`);
  await sleep(400);
  check('szybkie dodawanie: tytuł z polskimi znakami',
    await ff.runAsync("done((await browser.storage.local.get('notes')).notes[0].title)"), 'Zażółć gęślą jaźń');
  check('szybkie dodawanie: tag', await ff.runAsync("done((await browser.storage.local.get('tags')).tags[0].name)"), 'łódź');
  check('przypomnienie zaplanowane',
    await ff.runAsync("const n = (await browser.storage.local.get('notes')).notes[0]; done(!!(await browser.alarms.get(n.id)))"));

  console.log('\nEdytor, prawdziwe klawisze');
  await ff.type('#quick-capture', `Notatka testowa${ENTER}`);
  await sleep(300);
  await ff.run("[...document.querySelectorAll('.note-item')].find((e) => e.textContent.includes('testowa')).click()");
  await sleep(400);
  const typed = async (keys) => {
    await ff.run(`const e = document.getElementById('editor'); e.innerHTML = '<p><br></p>'; e.focus();
      getSelection().collapse(e.firstChild, 0); e.dispatchEvent(new Event('input', { bubbles: true }));`);
    await ff.type('#editor', keys);
    await sleep(200);
    return ff.run(`return ${HTML}`);
  };
  check('polskie znaki', await typed('ąćęłńóśźż ĄĆĘ €'), '<p>ąćęłńóśźż ĄĆĘ €</p>');
  check('spacja po pogrubieniu', (await typed('**gruby** dalej')).replace(/\u00a0|&nbsp;/g, ' '),
    '<p><strong>gruby</strong> dalej</p>');
  check('- [ ] daje pole do odhaczenia', await typed(`- [ ] raz${ENTER}dwa${ENTER}${ENTER}koniec`),
    '<ul data-list="checklist"><li data-checked="false">raz</li><li data-checked="false">dwa</li></ul><p>koniec</p>');
  check('cytat nie wciąga akapitu wyżej', await typed(`a${ENTER}> b`), '<p>a</p><blockquote><p>b</p></blockquote>');
  check('komentarz w bloku kodu', await typed(`\`\`\`sh${ENTER}ls${ENTER}# x`),
    '<pre><code data-language="sh">ls<br># x</code></pre>');
  check('tabela z klawiatury', await typed(`| Pole | Typ |${ENTER}NIP${TAB}tekst${ENTER}${ENTER}pod`),
    '<table><tbody><tr><th>Pole</th><th>Typ</th></tr><tr><td>NIP</td><td>tekst</td></tr></tbody></table><p>pod</p>');
  await ff.shot('02-tabela');
  await typed('Hasło do VPN: Test1234!');
  await sleep(700);
  check('ostrzeżenie o haśle', await ff.run("return !document.getElementById('secret-bar').hidden"));
  await ff.run("document.getElementById('secret-bar-mask').click()");
  await sleep(900);
  check('„Ukryj” usuwa hasło z zapisanych danych',
    await ff.runAsync("done(!JSON.stringify(await browser.storage.local.get(null)).includes('Test1234!'))"));

  const limit = async (/** @type {number} */ n) => {
    await ff.run(`const e = document.getElementById('editor'); e.innerHTML = '<p>' + 'x'.repeat(arguments[0]) + '</p>';
      e.dispatchEvent(new Event('input', { bubbles: true }));`, n);
    await sleep(900);
    return ff.run("const e = document.getElementById('content-error'); return e.hidden ? 'cisza' : e.classList.contains('validation-error--notice') ? 'uprzedzenie' : 'błąd'");
  };
  check('limit 50 KB: cisza, uprzedzenie, błąd', [await limit(30000), await limit(47000), await limit(52000)],
    ['cisza', 'uprzedzenie', 'błąd']);
  await limit(10);

  console.log('\nPowiadomienia');
  const shown = await ff.runAsync(`
    const { notes } = await browser.storage.local.get('notes');
    const task = notes.find((n) => n.type === 'task');
    await browser.alarms.create(task.id, { when: Date.now() + 300 });
    for (let i = 0; i < 40; i++) {
      const all = Object.values(await browser.notifications.getAll());
      if (all.length) return done(all.map((n) => n.title + ' | ' + n.message).join());
      await new Promise((r) => setTimeout(r, 200));
    }
    done('brak powiadomienia');`);
  check('przypomnienie przychodzi', shown.includes('AsideNotes'));
  check('przypomnienie nie zdradza tytułu', shown.includes('Zażółć'), false);

  await ff.shot('03-okno-z-panelem', true);

  console.log('\nOkienko szybkiego dodawania');
  await ff.send('WebDriver:Navigate', { url: `${base}/popup.html` });
  await sleep(500);
  await ff.type('#popup-input', '!Oddzwonić do klienta tomorrow 9:00');
  await sleep(200);
  check('podgląd wpisu', await ff.run("return document.getElementById('popup-preview').textContent.includes('Oddzwonić do klienta')"));
  await ff.shot('04-okienko');
  await ff.type('#popup-input', ENTER);
  await sleep(300);
  check('wpis zapisany', await ff.runAsync("done((await browser.storage.local.get('notes')).notes[0].title)"),
    'Oddzwonić do klienta');

  const errors = await ff.chrome(`return Services.console.getMessageArray()
    .filter((m) => m instanceof Ci.nsIScriptError && !(m.flags & Ci.nsIScriptError.warningFlag))
    .map((m) => m.sourceName + ': ' + m.errorMessage).filter((t) => t.includes(arguments[0]))`, host);
  // Dwie skargi wywołuje sam test: próbę połączenia i przejście na inną
  // stronę w trakcie odczytu ("context is inactive")
  check('konsola bez błędów dodatku',
    errors.filter((e) => !/example\.com|context is inactive/.test(e)), []);
}

/* ── Uruchomienie ──────────────────────────────── */

const bin = findBrowser('firefox');
if (!bin) {
  console.error('Nie znaleziono Firefoksa. Podaj ścieżkę w zmiennej FIREFOX_BIN.');
  process.exit(1);
}
const built = spawnSync(process.execPath, ['build.mjs', '--workstation'], { cwd: ROOT, encoding: 'utf8' });
const { version } = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8'));
const zip = join(ROOT, `asidenotes-workstation-${version}.zip`);
if (built.status !== 0 || !existsSync(zip)) {
  console.error('Build WorkStation się nie udał:\n' + built.stdout + built.stderr);
  process.exit(1);
}

const port = await new Promise((ok) => {
  const s = createServer().listen(0, '127.0.0.1', () => {
    const { port: free } = s.address();
    s.close(() => ok(free));
  });
});
const profile = mkdtempSync(join(tmpdir(), 'asidenotes-smoke-'));
writeFileSync(join(profile, 'user.js'), firefoxPrefs({ 'marionette.port': port, 'intl.locale.requested': 'pl' }));
// Dostęp systemowy: adres dodatku i błędy konsoli czyta się spoza strony.
// Dotyczy wyłącznie tej przeglądarki i znika razem z jej profilem.
const child = spawn(bin, ['-headless', '-no-remote', '-marionette', '-profile', profile, 'about:blank'],
  { stdio: 'ignore', env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' } });
let ff;
try {
  ff = await Marionette.open(port);
  await Promise.race([
    scenario(ff, zip),
    sleep(90000).then(() => { throw new Error('przekroczono 90 s'); }),
  ]);
} catch (err) {
  failed++;
  console.log(`  ✗ przerwane: ${err.message}`);
} finally {
  ff?.socket.destroy();
  closeByProfile(child, profile);
  rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
console.log(failed ? `\n✗ Nieudane: ${failed}` : '\n✓ Wszystko działa w Firefoksie');
process.exit(failed ? 1 : 0);
