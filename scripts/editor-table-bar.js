// @ts-check
/* ══════════════════════════════════════════════════════════════
   editor-table-bar.js — pasek wierszy i kolumn
   ──────────────────────────────────────────────────────────────
   Widoczny tylko, gdy kursor stoi w tabeli. Stoi POD treścią, nie nad nią:
   pojawienie się nie przesuwa tekstu, na który właśnie patrzysz.
   Przyciski działają na wiersz i kolumnę z kursorem.
   ══════════════════════════════════════════════════════════════ */

import * as undo from './undo.js';
import {
  addColumnAfter,
  addRowAfter,
  cellAt,
  cellOf,
  cellPos,
  cellsOf,
  removeColumn,
  removeRow,
  rowsOf,
  tableOf,
} from './editor-table.js';

/**
 * @param {HTMLElement} editor
 * @param {() => void} changed wołane po zmianie (zapis i krok cofania)
 */
export function initTableBar(editor, changed) {
  const bar = document.getElementById('table-bar');
  const toolbar = document.getElementById('toolbar');
  if (!bar) return;

  /** Ostatnia komórka z kursorem. @type {HTMLTableCellElement|null} */
  let current = null;

  const sync = () => {
    const sel = window.getSelection();
    const node = sel?.rangeCount ? sel.getRangeAt(0).startContainer : null;
    if (node && !editor.contains(node)) {
      // Fokus na pasku z klawiatury nie może go schować
      if (bar.contains(document.activeElement)) return;
    }
    current = node && editor.contains(node) ? cellOf(node) : null;
    bar.hidden = !current;
    // Nagłówek, lista czy blok kodu nie zmieszczą się w komórce
    toolbar?.toggleAttribute('data-in-table', !!current);
  };
  document.addEventListener('selectionchange', sync);
  // Cofnięcie i zmiana notatki podmieniają treść bez zmiany zaznaczenia
  editor.addEventListener('input', sync);
  document.addEventListener('noteSelected', sync);

  // Kursor zostaje w komórce
  bar.addEventListener('mousedown', (e) => e.preventDefault());

  bar.addEventListener('click', (e) => {
    const btn = /** @type {Element} */ (e.target).closest('[data-table-action]');
    if (!btn || !current?.isConnected) return;
    const table = tableOf(current);
    const { x, y } = cellPos(current);
    const row = rowsOf(table)[y];
    undo.checkpoint();

    /** @type {Element|null} */
    let target = null;
    switch (btn.getAttribute('data-table-action')) {
      case 'row-add':
        target = cellsOf(addRowAfter(row))[x];
        break;
      case 'col-add':
        target = addColumnAfter(table, x) ? cellAt(table, y, x + 1) : current;
        break;
      case 'row-remove':
        target = removeRow(row)
          ? cellAt(table, Math.min(y, rowsOf(table).length - 1), x)
          : _removeTable(table);
        break;
      case 'col-remove':
        target = removeColumn(table, x) ? cellAt(table, y, Math.max(0, x - 1)) : _removeTable(table);
        break;
      case 'remove':
        target = _removeTable(table);
        break;
    }
    editor.focus();
    if (target) {
      const r = document.createRange();
      r.setStart(target, 0);
      r.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(r);
    }
    changed();
    sync();
  });
}

/** Zamienia tabelę na pusty akapit. Ctrl+Z ją przywraca. @param {Element} table */
function _removeTable(table) {
  const p = document.createElement('p');
  p.append(document.createElement('br'));
  table.replaceWith(p);
  return p;
}
