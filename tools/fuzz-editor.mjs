/**
 * fuzz-editor.mjs — test losowy edytora w prawdziwych przeglądarkach
 *
 * jsdom nie umie edycji tekstu, więc `npm test` nie widzi błędów na styku
 * klawiszy, przeglądarki, historii i tabel. Tak przez wiele wersji ukrywał się
 * błąd, w którym "# " w bloku kodu kasowało całą notatkę.
 *
 *   npm run test:fuzz                          każda znaleziona przeglądarka
 *   npm run test:fuzz -- --browser=firefox     tylko jedna (firefox|edge|chrome)
 *   npm run test:fuzz -- --seed=123 --runs=1   powtórzenie znalezionego błędu
 *   npm run test:fuzz -- --seconds=300         dłuższe szukanie
 *
 * Przeglądarka działa bez okna, na świeżym profilu w katalogu tymczasowym,
 * który znika po teście. Twoje karty i profil pozostają nietknięte.
 * Inna ścieżka: zmienne FIREFOX_BIN, EDGE_BIN, CHROME_BIN.
 *
 * Kod wyjścia: 0 bez błędów, 1 po znalezieniu błędu albo gdy test nie zadziałał.
 */

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BROWSER_NAMES, closeByProfile, findBrowser, firefoxPrefs } from './browsers.mjs';
import { handlePreview, harness } from './preview-server.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

function arg(name, fallback) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (!hit) return fallback;
  const value = hit.slice(name.length + 3);
  if (typeof fallback !== 'number') return value;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) {
    console.error(`--${name} musi być dodatnią liczbą całkowitą`);
    process.exit(1);
  }
  return n;
}

const cfg = {
  // Domyślnie inne ziarno co dzień: te same przebiegi znajdują te same błędy
  seed: arg('seed', Math.floor(Date.now() / 86400000) * 1000),
  runs: arg('runs', 400),
  steps: arg('steps', 25),
  seconds: arg('seconds', 40),
};
const only = arg('browser', '');

/* ── Przeglądarki ──────────────────────────────── */

if (only && !BROWSER_NAMES.includes(only)) {
  console.error(`Nieznana przeglądarka "${only}" (dostępne: ${BROWSER_NAMES.join(', ')})`);
  process.exit(1);
}
const browsers = BROWSER_NAMES
  .filter((name) => !only || name === only)
  .map((name) => ({ name, bin: findBrowser(name) }))
  .filter((b) => b.bin);

function launch({ name, bin }, profile, url) {
  if (name === 'firefox') {
    writeFileSync(join(profile, 'user.js'), firefoxPrefs());
    return spawn(bin, ['-headless', '-no-remote', '-profile', profile, url], { stdio: 'ignore' });
  }
  return spawn(bin, ['--headless=new', `--user-data-dir=${profile}`, '--no-first-run',
    '--no-default-browser-check', '--disable-background-networking', '--disable-sync', url],
    { stdio: 'ignore' });
}

/* ── Jeden test ────────────────────────────────── */

const NOTE = { id: 'fuzz', type: 'note', title: 'Fuzz', content: '<p>start</p>', created: 1, tags: [] };
const STORE = { schemaVersion: 3, notes: [NOTE], tags: [], uiSettings: {} };

async function page() {
  const html = await harness(ROOT);
  const seed = `<script>
    localStorage.setItem('asidenote-preview-store', ${JSON.stringify(JSON.stringify(STORE))});
    window.__fuzz = ${JSON.stringify(cfg)};
  </script>`;
  return html
    .replace('<head>', () => `<head>${seed}`)
    .replace('</body>', () => '<script type="module" src="/tools/fuzz-editor.page.js"></script></body>');
}

async function test(browser) {
  let finish;
  const done = new Promise((resolve) => { finish = resolve; });
  const server = createServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/__fuzz') {
      let body = '';
      for await (const chunk of req) body += chunk;
      res.end();
      finish(JSON.parse(body));
      return;
    }
    if (req.url === '/fuzz') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      res.end(await page());
      return;
    }
    await handlePreview(req, res, ROOT);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));

  const profile = mkdtempSync(join(tmpdir(), 'asidenotes-fuzz-'));
  const child = launch(browser, profile, `http://127.0.0.1:${server.address().port}/fuzz`);
  child.on('error', (err) => finish({ error: err.message }));
  const timer = setTimeout(
    () => finish({ error: `brak wyniku po ${cfg.seconds + 30} s (panel się zawiesił?)` }),
    (cfg.seconds + 30) * 1000,
  );
  try {
    return await done;
  } finally {
    clearTimeout(timer);
    closeByProfile(child, profile);
    server.closeAllConnections();
    server.close();
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch {
      console.log(`  (nie udało się usunąć profilu tymczasowego: ${profile})`);
    }
  }
}

function report(name, r) {
  console.log(`\n▶ ${name}`);
  if (r.error) {
    console.log(`  ✗ test nie zadziałał: ${r.error}`);
    return false;
  }
  console.log(`  ${r.runs} przebiegów, ${r.steps} kroków, ${Math.round(r.ms / 1000)} s, ziarno ${cfg.seed}`);
  let ok = true;
  for (const [rule, f] of Object.entries(r.failures)) {
    ok = false;
    console.log(`\n  ✗ ${rule} (${f.count}×)`);
    console.log(`    kroki: … ${f.trace.join(' > ')}`);
    console.log(`    przed: ${f.before}`);
    console.log(`    po:    ${f.after}`);
    console.log(`    powtórz: npm run test:fuzz -- --browser=${name} --seed=${f.seed} --runs=1 --steps=${cfg.steps}`);
  }
  for (const e of r.errors) {
    ok = false;
    console.log(`  ✗ błąd w konsoli: ${e}`);
  }
  // Zielony wynik ma sens tylko, gdy operacje naprawdę zmieniały treść
  if (r.runs >= 100 && (r.effective / r.steps < 0.4 || r.idle.length)) {
    ok = false;
    console.log(`  ✗ test za słaby: zmianę dało ${Math.round((r.effective / r.steps) * 100)}% kroków` +
      (r.idle.length ? `, bez efektu: ${r.idle.join(', ')}` : ''));
  }
  if (ok) console.log('  ✓ bez uszkodzeń');
  return ok;
}

if (!browsers.length) {
  console.error('Nie znaleziono przeglądarki. Podaj ścieżkę w FIREFOX_BIN, EDGE_BIN albo CHROME_BIN.');
  process.exit(1);
}
const results = await Promise.all(browsers.map(async (b) => [b.name, await test(b)]));
const passed = results.map(([name, r]) => report(name, r));
console.log('');
process.exit(passed.every(Boolean) ? 0 : 1);
