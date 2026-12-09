/**
 * security-surface.test.mjs — strażnik deklaracji z docs/SECURITY.md
 *
 * Dokument dla działów bezpieczeństwa obiecuje konkretne rzeczy: trzy
 * uprawnienia, zero dostępu do stron, zero połączeń sieciowych, zero
 * zdalnego i dynamicznie budowanego kodu. Te testy sprawiają, że obietnica
 * nie rozjedzie się z kodem po cichu: dodanie uprawnienia, fetch() albo
 * poluzowanie CSP robi suite czerwonym, zanim zmiana trafi do wydania.
 * Zmieniasz świadomie powierzchnię ataku? Popraw najpierw SECURITY.md,
 * potem ten plik.
 */

import { readFileSync, readdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { test, expect, results } from './_runner.mjs';

const read = (rel) =>
  readFileSync(fileURLToPath(new URL('../' + rel, import.meta.url)), 'utf8');

const MANIFEST = JSON.parse(read('manifest.json'));

/** Cały kod uruchamiany w rozszerzeniu: scripts/*.js + background.js */
const SOURCES = [
  ...readdirSync(fileURLToPath(new URL('../scripts', import.meta.url)))
    .filter((f) => f.endsWith('.js'))
    .map((f) => ({ name: `scripts/${f}`, src: read(`scripts/${f}`) })),
  { name: 'background.js', src: read('background.js') },
];

/** Komentarze nie są kodem — usuń je, żeby nie łapać przykładów z opisów. */
const stripComments = (s) =>
  s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');

/** @param {RegExp} rx */
function offenders(rx) {
  return SOURCES.filter(({ src }) => rx.test(stripComments(src))).map((s) => s.name);
}

const csp = Object.fromEntries(
  MANIFEST.content_security_policy
    .split(';')
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => {
      const [name, ...vals] = d.split(/\s+/);
      return [name, vals.join(' ')];
    }),
);

test('uprawnienia: dokładnie storage, alarms, notifications', () => {
  expect([...MANIFEST.permissions].sort()).toEqual(['alarms', 'notifications', 'storage']);
});

test('brak opcjonalnych uprawnień i uprawnień do stron', () => {
  expect(MANIFEST.optional_permissions ?? []).toEqual([]);
  expect(MANIFEST.host_permissions ?? []).toEqual([]);
  for (const p of MANIFEST.permissions) {
    if (/[:/*<]/.test(p)) throw new Error(`uprawnienie do adresów: ${p}`);
  }
});

test('brak skryptów wstrzykiwanych w strony i zasobów dostępnych dla stron', () => {
  for (const key of ['content_scripts', 'web_accessible_resources', 'externally_connectable', 'user_scripts']) {
    if (key in MANIFEST) throw new Error(`manifest zawiera ${key}`);
  }
});

test('deklaracja: rozszerzenie nie zbiera danych', () => {
  expect(MANIFEST.browser_specific_settings.gecko.data_collection_permissions.required)
    .toEqual(['none']);
});

test('CSP: domyślnie nic, style i krój pisma tylko z paczki', () => {
  // default-src 'none' zamyka wszystko, czego lista niżej nie wymienia
  // (manifest-src, prefetch…). Style bez 'unsafe-inline': w HTML nie ma
  // atrybutów style=""; dynamiczne el.style.x (CSSOM) CSP nie blokuje.
  expect(csp['default-src']).toBe("'none'");
  expect(csp['style-src']).toBe("'self'");
  expect(csp['font-src']).toBe("'self'");
  // Jedyny wyjątek od zakazu 'unsafe-inline': atrybuty style="" (wklejki
  // z Outlooka, HTML eksportu do schowka). Bez tego Chromium zgłaszał
  // naruszenie CSP przy każdym takim atrybucie — także w dokumentach
  // DOMParsera. Atrybut nie pobierze niczego: img-src/font-src są zamknięte.
  expect(csp['style-src-attr']).toBe("'unsafe-inline'");
});

test('HTML stron rozszerzenia bez stylów inline (zablokowałby je style-src)', () => {
  for (const file of ['sidebar.html', 'popup.html']) {
    const html = readFileSync(fileURLToPath(new URL(`../${file}`, import.meta.url)), 'utf8');
    if (/\sstyle\s*=/.test(html) || /<style[\s>]/.test(html)) {
      throw new Error(`${file} zawiera styl inline`);
    }
  }
});

test('CSP: tylko własne skrypty, bez sieci, ramek, workerów i formularzy', () => {
  expect(csp['script-src']).toBe("'self'");
  expect(csp['object-src']).toBe("'none'");
  expect(csp['base-uri']).toBe("'none'");
  expect(csp['img-src']).toBe("'self' data:");
  for (const d of ['connect-src', 'frame-src', 'worker-src', 'media-src', 'form-action']) {
    expect(csp[d]).toBe("'none'");
  }
  for (const [d, v] of Object.entries(csp)) {
    if (d === 'style-src-attr' && v === "'unsafe-inline'") continue; // patrz test wyżej
    if (/unsafe-eval|unsafe-inline|https?:|\*/.test(v)) {
      throw new Error(`CSP ${d} poluzowane: ${v}`);
    }
  }
});

test('kod nie nawiązuje połączeń sieciowych', () => {
  expect(offenders(/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|RTCPeerConnection/)).toEqual([]);
});

test('kod nie wykonuje dynamicznie budowanych skryptów', () => {
  expect(offenders(/\beval\s*\(|new\s+Function\s*\(|set(?:Timeout|Interval)\s*\(\s*['"`]/)).toEqual([]);
});

test('kod nie czyta kart, historii, ciasteczek ani schowka', () => {
  expect(offenders(/browser\.(?:tabs|history|cookies|bookmarks|webRequest|downloads)\b|navigator\.clipboard\.read/)).toEqual([]);
});

test('importy tylko lokalne (bez zdalnych modułów)', () => {
  expect(offenders(/(?:import|from)\s*\(?\s*['"`](?!\.{1,2}\/)/)).toEqual([]);
});

/* Notatki to HTML od użytkownika, więc każde przypisanie do innerHTML jest
   miejscem, w którym wstrzyknięcie mogłoby się udać. Stałe napisy
   (innerHTML = '<br>') są bezpieczne z definicji. Każde inne przypisanie
   musi być na liście niżej — z powodem, dla którego jest bezpieczne. Nowe
   miejsce robi suite czerwonym, dopóki ktoś go nie przejrzy i nie dopisze.
   Dane użytkownika wstawiamy przez textContent i API DOM. */
const REVIEWED_HTML_SINKS = [
  // treść notatki przepuszczona przez sanitizeHTML
  'scripts/notes.js: editor.innerHTML = sanitizeHTML(note.content || "")',
  // migawka cofania: wcześniejsza zawartość tego samego edytora
  'scripts/undo.js: editor.innerHTML = snapshot.html',
  // bezwładny <template>: nic się nie wykonuje, a węzły przechodzą dalej
  // przez sanityzację wklejki (editor-paste-insert.js: _takeNodes)
  'scripts/editor-paste-insert.js: tpl.innerHTML = content',
  // przenoszenie zawartości między blokami tego samego edytora
  "scripts/editor-toolbar.js: li.innerHTML = block.innerHTML || '<br>'",
  String.raw`scripts/editor.js: code2.innerHTML = code2.innerHTML.replace(/(<br\s*\/?>){2,}\s*$/, '')`,
];

test('innerHTML dostaje tylko stałe napisy albo przejrzane źródła', () => {
  const found = [];
  for (const { name, src } of SOURCES) {
    const code = stripComments(src);
    // Lewa strona bywa dowolnym wyrażeniem (el.querySelector(…).innerHTML),
    // więc łapiemy samo ".innerHTML =" / "+=", a nazwę bierzemy tylko do opisu
    for (const m of code.matchAll(/([\w.$\]\[]*)\.innerHTML\s*\+?=(?!=)\s*([^;\n]*)/g)) {
      const rhs = m[2].trim();
      if (/^(['"])[^'"`$]*\1$/.test(rhs)) continue; // stały napis
      found.push(`${name}: ${m[1]}.innerHTML = ${rhs}`);
    }
  }
  expect(found.sort()).toEqual([...REVIEWED_HTML_SINKS].sort());
});

test('kod nie wstawia HTML innymi drogami', () => {
  // ['innerHTML'] to ta sama właściwość zapisana tak, żeby ominąć test wyżej
  expect(offenders(/insertAdjacentHTML|\.outerHTML\s*\+?=|\[\s*['"`](?:inner|outer)HTML['"`]\s*\]|document\.write(?:ln)?\s*\(|createContextualFragment|setHTMLUnsafe/)).toEqual([]);
});

await results();
