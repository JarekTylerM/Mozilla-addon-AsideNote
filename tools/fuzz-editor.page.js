/**
 * fuzz-editor.page.js — część testu losowego działająca w przeglądarce
 *
 * Ładowana przez tools/fuzz-editor.mjs do podglądu panelu. Pisze, wkleja,
 * zaznacza i cofa w losowej kolejności, a po KAŻDYM kroku sprawdza, czy
 * dokument ma poprawny kształt. Losowość pochodzi z ziarna, więc każdy błąd
 * da się powtórzyć: ziarno + numer kroku.
 *
 * Klawisze są udawane: zdarzenie keydown trafia do kodu edytora, a gdy ten go
 * nie przejmie, domyślne działanie wykonuje przeglądarka przez execCommand.
 */

import { sanitizeHTML } from '/scripts/sanitize.js';
import * as undo from '/scripts/undo.js';
import { htmlToMarkdown, markdownToHtml } from '/scripts/editor-markdown.js';

const cfg = /** @type {any} */ (window).__fuzz;
const wait = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

/** @type {HTMLElement} */
let E;

/* ── Losowość z ziarna ─────────────────────────── */

let state = 1;
/** @param {number} n */
const rnd = (n) => {
  state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
  return (state >>> 8) % n;
};

/* ── Udawane wejście ───────────────────────────── */

function press(key, opts = {}) {
  const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...opts });
  if (!E.dispatchEvent(ev) || opts.ctrlKey || opts.altKey) return;
  if (key === 'Enter') document.execCommand(opts.shiftKey ? 'insertLineBreak' : 'insertParagraph');
  else if (key === 'Backspace') document.execCommand('delete');
  else if (key === 'Delete') document.execCommand('forwardDelete');
  else if (key.length === 1) {
    // execCommand nie wysyła beforeinput, a na nim stoi wyjście z formatowania
    const before = new InputEvent('beforeinput', {
      inputType: 'insertText', data: key, bubbles: true, cancelable: true,
    });
    if (E.dispatchEvent(before)) document.execCommand('insertText', false, key);
  }
}

function type(text) {
  for (const c of text) c === '\n' ? press('Enter') : press(c);
}

function paste(plain, html) {
  const data = new DataTransfer();
  data.setData('text/plain', plain);
  if (html) data.setData('text/html', html);
  E.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
}

/** Kursor albo zaznaczenie w losowym miejscu tekstu. @param {boolean} select */
function place(select) {
  const walker = document.createTreeWalker(E, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walker.nextNode()) if (walker.currentNode.data.trim()) texts.push(walker.currentNode);
  if (!texts.length) return;
  const at = rnd(texts.length);
  const from = rnd(texts[at].length + 1);
  if (!select) {
    getSelection().collapse(texts[at], from);
    return;
  }
  const end = texts[Math.min(texts.length - 1, at + rnd(4))];
  getSelection().setBaseAndExtent(texts[at], from, end, rnd(end.length + 1));
}

/* ── Operacje ──────────────────────────────────── */

const SNIPPETS = [
  '- [ ] zad\nb\n', '- a\nb\n', '1. raz\ndwa\n\n', '## tytul\n', '> cytat\n\n',
  '> [!TIP] rada\n', '```js\nx=1\n', '# komentarz\n', '| a | b |\n1', 'a\n---\nb',
  '**gruby** dalej ', '`kod` i *kos* ', '>- sekcja\n',
];
const markdown = () => type(SNIPPETS[rnd(SNIPPETS.length)]);

/** @type {[string, () => void][]} */
const OPS = [
  ['tekst', () => type('ab c ')],
  ['markdown', markdown],
  ['markdown w nowej linii', () => {
    const last = E.lastElementChild ?? E;
    getSelection().collapse(last, last.childNodes.length);
    press('Enter');
    markdown();
  }],
  ['Enter', () => press('Enter')],
  ['Shift+Enter', () => press('Enter', { shiftKey: true })],
  ['Backspace', () => press('Backspace')],
  ['Delete', () => press('Delete')],
  ['Tab', () => press('Tab')],
  ['Shift+Tab', () => press('Tab', { shiftKey: true })],
  ['kursor', () => place(false)],
  ['zaznacz + Backspace', () => { place(true); press('Backspace'); }],
  ['zaznacz + litera', () => { place(true); press('q'); }],
  ['zaznacz + `', () => { place(true); press('`'); }],
  ['zaznacz + *', () => { place(true); press('*'); }],
  ['zaznacz + Ctrl+B', () => { place(true); press('b', { ctrlKey: true }); }],
  ['Alt+↑', () => press('ArrowUp', { altKey: true })],
  ['Alt+↓', () => press('ArrowDown', { altKey: true })],
  ['wklej wynik SQL', () => paste('k\tv\n1\t2')],
  ['wklej HTML', () => paste('x', '<ul><li>p1</li><li>p2</li></ul><p>ak</p>')],
  ['wklej Markdown', () => paste('# T\n\n- a\n- b\n\n| q | w |\n|---|---|\n| 1 | 2 |')],
  ['Ctrl+Z', () => press('z', { ctrlKey: true })],
  ['Ctrl+Y', () => press('y', { ctrlKey: true })],
];
const EDITS_ONLY = OPS.filter(([name]) => !/^Ctrl\+[ZY]$/.test(name));

/* ── Zasady ────────────────────────────────────── */

const TOP = /^(P|H[1-3]|UL|OL|BLOCKQUOTE|PRE|HR|DETAILS|TABLE|BR)$/;
const BLOCKS = 'p, h1, h2, h3, ul, ol, table, pre, blockquote, details, hr';

/**
 * Zasady kształtu dokumentu. Zwraca nazwę złamanej albo null.
 * @param {Element} root
 */
function brokenRule(root) {
  for (const n of root.childNodes) {
    if (n.nodeType === 3 && n.data.trim()) return 'tekst poza akapitem';
    // Samo formatowanie pustej linii (<b><br></b>) niczego nie psuje
    if (n.nodeType === 1 && !TOP.test(n.tagName) && n.textContent.trim()) {
      return `<${n.tagName.toLowerCase()}> poza akapitem`;
    }
  }
  for (const table of root.querySelectorAll('table')) {
    const rows = [...table.rows];
    if (!rows.length) return 'pusta tabela';
    if (new Set(rows.map((r) => r.cells.length)).size > 1) return 'nierówne wiersze tabeli';
    if ([...rows[0].cells].some((c) => c.tagName !== 'TH')) return 'tabela bez nagłówka';
    if (table.querySelector(`:is(td, th) :is(${BLOCKS})`)) return 'blok w komórce';
  }
  if (root.querySelector(':is(p, h1, h2, h3, pre) :is(p, h1, h2, h3, ul, ol, table, pre, blockquote)')) {
    return 'blok w akapicie';
  }
  if ([...root.querySelectorAll('li')].some((li) => !/^[UO]L$/.test(li.parentNode.tagName))) {
    return 'punkt poza listą';
  }
  return null;
}

function brokenEditor() {
  if (!E.isConnected) return 'edytor zniknął z panelu';
  const sel = getSelection();
  if (!sel.rangeCount || !E.contains(sel.anchorNode)) return 'kursor poza edytorem';
  return brokenRule(E);
}

/** Treść bez podpowiedzi i atrybutów pomocniczych edytora. */
function content() {
  const copy = E.cloneNode(true);
  for (const el of copy.querySelectorAll('*')) {
    for (const a of ['class', 'spellcheck', 'data-placeholder', 'data-empty-placeholder']) {
      el.removeAttribute(a);
    }
  }
  return copy.innerHTML;
}

const letters = (/** @type {string} */ html) => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return doc.body.textContent.replace(/\s+/g, '');
};

/** Po całym przebiegu: zapis, eksport i historia. @param {boolean} history */
function brokenAtEnd(history) {
  const html = content();
  // Zapis przechodzi przez sanityzację i ponowne parsowanie przy otwarciu
  if (letters(sanitizeHTML(html)) !== letters(html)) return 'zapis gubi tekst';
  markdownToHtml(htmlToMarkdown(E));

  if (!history) return null;
  const drain = (/** @type {string} */ key) => {
    for (let i = 0, prev = ''; i < 100 && prev !== content(); i++) {
      prev = content();
      press(key, { ctrlKey: true });
    }
  };
  drain('z');
  drain('y');
  return content() === html ? null : 'Ctrl+Z do końca i Ctrl+Y do końca daje inną treść';
}

/* ── Test samego testu ─────────────────────────── */

/**
 * Zielony wynik nic nie znaczy, jeśli kontrola nie widzi uszkodzeń albo
 * operacje nic nie robią (tak było w pierwszej wersji: kursor przepadał).
 */
function selfCheck() {
  const planted = {
    'tekst poza akapitem': 'abc<p>x</p>',
    '<b> poza akapitem': '<b>x</b><p>y</p>',
    'tabela bez nagłówka': '<table><tbody><tr><td>a</td></tr></tbody></table>',
    'nierówne wiersze tabeli':
      '<table><tbody><tr><th>a</th><th>b</th></tr><tr><td>a</td></tr></tbody></table>',
    'blok w komórce': '<table><tbody><tr><th><p>a</p></th></tr></tbody></table>',
  };
  for (const [rule, html] of Object.entries(planted)) {
    const box = document.createElement('div');
    box.innerHTML = html;
    if (brokenRule(box) !== rule) return `kontrola nie wykrywa: ${rule}`;
  }
  const nested = document.createElement('div');
  nested.append(document.createElement('p'));
  nested.firstChild.append(document.createElement('ul'));
  if (brokenRule(nested) !== 'blok w akapicie') return 'kontrola nie wykrywa: blok w akapicie';
  return null;
}

/* ── Przebiegi ─────────────────────────────────── */

function start(seed) {
  state = Math.imul(seed, 7919) & 0x7fffffff;
  E.innerHTML = '<p>start</p>';
  E.focus();
  getSelection().collapse(E.firstChild.firstChild, 5);
  // Własna historia w każdym przebiegu: inaczej Ctrl+Z wchodził w poprzedni,
  // błąd ciągnął się dalej, a samo ziarno nie wystarczało do powtórzenia
  undo.reset();
}

async function run() {
  await wait(800);
  document.querySelector('.note-item')?.click();
  await wait(400);
  E = document.getElementById('editor');
  if (!E) return { error: 'panel się nie uruchomił' };
  const blind = selfCheck();
  if (blind) return { error: blind };

  /** @type {string[]} */
  const errors = [];
  addEventListener('error', (e) => errors.push(e.message));

  /** @type {Record<string, any>} */
  const failures = {};
  const changed = Object.fromEntries(OPS.map(([name]) => [name, 0]));
  let steps = 0;
  let effective = 0;
  let runs = 0;
  const t0 = performance.now();

  for (; runs < cfg.runs && performance.now() - t0 < cfg.seconds * 1000; runs++) {
    const seed = cfg.seed + runs;
    // Co trzeci przebieg sprawdza historię, więc sam jej nie używa
    const history = seed % 3 === 0;
    const ops = history ? EDITS_ONLY : OPS;
    const trace = [];
    let rule = null;
    let before = '';
    start(seed);
    for (let i = 0; i < (history ? 8 : cfg.steps) && !rule; i++) {
      const [name, op] = ops[rnd(ops.length)];
      before = E.innerHTML;
      trace.push(name);
      steps++;
      try {
        op();
      } catch (err) {
        rule = `wyjątek: ${err.message}`;
      }
      if (E.innerHTML !== before) {
        effective++;
        changed[name]++;
      }
      rule ??= brokenEditor();
    }
    if (!rule) {
      before = E.innerHTML;
      try {
        rule = brokenAtEnd(history);
      } catch (err) {
        rule = `wyjątek: ${err.message}`;
      }
    }
    if (rule) {
      const f = (failures[rule] ??= {
        count: 0, seed, step: trace.length, trace: trace.slice(-6),
        before: before.slice(-400), after: E.innerHTML.slice(-400),
      });
      f.count++;
    }
    if (!E.isConnected) break;
    if (runs % 10 === 9) await wait(0);
  }

  const idle = Object.keys(changed).filter((n) => !changed[n] && !/kursor|Tab/.test(n));
  return {
    runs, steps, effective, failures, errors: [...new Set(errors)], idle,
    ms: Math.round(performance.now() - t0), agent: navigator.userAgent,
  };
}

run()
  .catch((err) => ({ error: String(err?.stack ?? err) }))
  .then((result) => fetch('/__fuzz', { method: 'POST', body: JSON.stringify(result) }));
