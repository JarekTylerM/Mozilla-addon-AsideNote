// @ts-check
/* ══════════════════════════════════════════════════════════════
   secret-bar.js — pasek „Wygląda na hasło lub klucz” pod edytorem
   ──────────────────────────────────────────────────────────────
   Nie blokuje wklejania i nie zabiera fokusu. „Ukryj” zamienia sekret na
   kropki (Ctrl+Z cofa), „Zostaw” chowa pasek dla tych samych wartości do
   zamknięcia panelu. Zostawione wartości żyją tylko w pamięci panelu —
   zapisanie ich gdziekolwiek byłoby drugą kopią sekretu.
   ══════════════════════════════════════════════════════════════ */

import { saveActiveNote } from './notes.js';
import { findSecrets, maskSecrets, SECRET_MASK } from './secret-scan.js';
import * as undo from './undo.js';

const SCAN_DELAY_MS = 400;
const BLOCKS = 'P,DIV,LI,H1,H2,H3,PRE,BLOCKQUOTE,DETAILS,SUMMARY,UL,OL,HR,BR,TABLE,TR';
const BLOCK_TAGS = new Set(BLOCKS.split(','));

/** @type {Set<string>} */
const _kept = new Set();

/**
 * Tekst edytora i mapa: który węzeł zajmuje który zakres. Granice bloków dają
 * nową linię, żeby „hasło:” z jednego akapitu nie łączyło się z następnym.
 * @param {Element} root
 */
export function collectText(root) {
  let text = '';
  /** @type {{ node: Text, start: number }[]} */
  const parts = [];
  /** @param {Node} parent */
  const visit = (parent) => {
    for (const child of parent.childNodes) {
      if (child.nodeType === 3) {
        const node = /** @type {Text} */ (child);
        parts.push({ node, start: text.length });
        text += node.data;
      } else if (child.nodeType === 1) {
        const block = BLOCK_TAGS.has(/** @type {Element} */ (child).tagName);
        if (block && text && !text.endsWith('\n')) text += '\n';
        visit(child);
        if (block && !text.endsWith('\n')) text += '\n';
        // W tabeli "Hasło | Zima2026!" etykieta stoi w sąsiedniej komórce
        const tag = /** @type {Element} */ (child).tagName;
        if ((tag === 'TD' || tag === 'TH') && !/[:\s]$/.test(text)) text += ': ';
      }
    }
  };
  visit(root);
  return { text, parts };
}

/**
 * Zamienia sekrety w drzewie na kropki, także te w adresach linków.
 * @param {Element} root
 */
export function maskElement(root) {
  // Link z tokenem w adresie: sam tekst nie wystarczy, adres też go niesie
  for (const a of root.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href') ?? '';
    if (maskSecrets(href) !== href) a.replaceWith(...a.childNodes);
  }
  const { text, parts } = collectText(root);
  // Od końca, żeby wcześniejsze pozycje pozostały aktualne
  for (const { start, end } of findSecrets(text).reverse()) {
    let first = true;
    for (const { node, start: at } of parts) {
      const from = Math.max(start, at);
      const to = Math.min(end, at + node.data.length);
      if (from >= to) continue;
      node.replaceData(from - at, to - from, first ? SECRET_MASK : '');
      first = false;
    }
  }
}

/**
 * Wartości, o których trzeba powiedzieć (tytuł, treść, adresy linków).
 * @param {string} title @param {Element} root
 * @returns {string[]}
 */
export function secretValues(title, root) {
  const sources = [
    title,
    collectText(root).text,
    ...[...root.querySelectorAll('a[href]')].map((a) => a.getAttribute('href') ?? ''),
  ];
  return sources.flatMap((s) => findSecrets(s).map((r) => s.slice(r.start, r.end)));
}

export function initSecretBar() {
  const bar = /** @type {HTMLElement} */ (document.getElementById('secret-bar'));
  const editor = /** @type {HTMLElement} */ (document.getElementById('editor'));
  const title = /** @type {HTMLInputElement} */ (document.getElementById('title'));
  const hideBtn = /** @type {HTMLElement} */ (document.getElementById('secret-bar-mask'));
  const keepBtn = /** @type {HTMLElement} */ (document.getElementById('secret-bar-keep'));

  const scan = () => {
    const show = secretValues(title.value, editor).some((v) => !_kept.has(v));
    // Tylko przy zmianie stanu: role="status" odczytuje każde pokazanie
    if (bar.hidden === show) bar.hidden = !show;
  };

  /** @type {ReturnType<typeof setTimeout>|undefined} */
  let timer;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(scan, SCAN_DELAY_MS);
  };

  // Obserwator zamiast zdarzenia input: wklejanie, przeciąganie i cofanie
  // zmieniają drzewo programowo i zdarzenia input nie wysyłają
  new MutationObserver(schedule).observe(editor, {
    childList: true,
    characterData: true,
    subtree: true,
  });
  title.addEventListener('input', schedule);
  document.addEventListener('noteSelected', scan);

  hideBtn.addEventListener('click', () => {
    undo.checkpoint();
    maskElement(editor);
    title.value = maskSecrets(title.value);
    undo.checkpoint();
    saveActiveNote();
    scan();
    editor.focus();
  });
  keepBtn.addEventListener('click', () => {
    for (const v of secretValues(title.value, editor)) _kept.add(v);
    scan();
    editor.focus();
  });
}
