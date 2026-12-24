// @ts-check
/* ══════════════════════════════════════════════════════════════
   editor-table.js — tabele w notatce (logika bez zależności od UI)
   ──────────────────────────────────────────────────────────────
   Kształt w notatce jest zawsze jeden:
     <table><tbody><tr><th>…</tr><tr><td>…</tr></tbody></table>
   - pierwszy wiersz to nagłówek (tak samo wymaga Markdown, więc obieg
     notatka → Markdown → notatka niczego nie gubi),
   - każdy wiersz ma tyle samo komórek, bez scalania,
   - w komórce jest tylko tekst z formatowaniem i <br>, żadnych bloków.

   Dzięki temu klawisze, eksport i wklejanie nie muszą znać wyjątków.
   Funkcje przyjmują dokument z węzła, więc działają też w odłączonym
   dokumencie DOMParsera i w jsdom.
   ══════════════════════════════════════════════════════════════ */

/** Więcej kolumn nie da się czytać w panelu, a import nie może ich mnożyć. */
export const MAX_TABLE_COLS = 20;

/** Komórka dłuższa niż to oznacza tabelę układu (mail), a nie dane. */
const MAX_DATA_CELL_CHARS = 500;

const CELL = 'td, th';
/** Bloki, które wewnątrz komórki zamieniamy na linie. */
const FLAT_BLOCKS =
  /^(P|DIV|UL|OL|LI|H[1-6]|SECTION|ARTICLE|SPAN|PRE|BLOCKQUOTE|DETAILS|SUMMARY|TABLE|TBODY|THEAD|TR|TD|TH)$/;
/** Blok, którego w komórce być nie może. */
const CELL_BLOCKS = 'p, div, ul, ol, h1, h2, h3, pre, blockquote, details, table, hr';

/** @param {Node|null|undefined} node @returns {HTMLTableCellElement|null} */
export function cellOf(node) {
  if (!node) return null;
  const el = node.nodeType === 1 ? /** @type {Element} */ (node) : node.parentElement;
  return /** @type {HTMLTableCellElement|null} */ (el?.closest(CELL) ?? null);
}

/** @param {Element} cell @returns {HTMLTableElement} */
export function tableOf(cell) {
  return /** @type {HTMLTableElement} */ (cell.closest('table'));
}

/** Własne wiersze tabeli (bez zagnieżdżonych). @param {Element} table */
export function rowsOf(table) {
  return /** @type {HTMLTableRowElement[]} */ (
    Array.from(table.querySelectorAll('tr')).filter((tr) => tr.closest('table') === table)
  );
}

/** @param {Element} row */
export function cellsOf(row) {
  return /** @type {HTMLTableCellElement[]} */ (
    Array.from(row.children).filter((c) => c.tagName === 'TD' || c.tagName === 'TH')
  );
}

/** @param {Element} el */
export function isCellEmpty(el) {
  return !(el.textContent ?? '').trim();
}

/**
 * Buduje tabelę z wierszy. Komórka to tekst albo gotowe węzły inline.
 * @param {Document} doc
 * @param {(string|Node[])[][]} rows pierwszy wiersz to nagłówek
 * @returns {HTMLTableElement}
 */
export function buildTable(doc, rows) {
  const cols = Math.min(MAX_TABLE_COLS, Math.max(1, ...rows.map((r) => r.length)));
  const table = doc.createElement('table');
  const body = doc.createElement('tbody');
  table.appendChild(body);
  rows.forEach((row, y) => {
    const tr = doc.createElement('tr');
    for (let x = 0; x < cols; x++) {
      const cell = doc.createElement(y === 0 ? 'th' : 'td');
      const value = row[x] ?? '';
      if (typeof value === 'string') cell.textContent = value;
      else cell.append(...value);
      fixCell(cell);
      tr.appendChild(cell);
    }
    body.appendChild(tr);
  });
  return table;
}

/** Pusta komórka potrzebuje <br>, żeby dało się w niej stanąć. @param {Element} cell */
export function fixCell(cell) {
  if (!cell.firstChild || (isCellEmpty(cell) && !cell.querySelector('br'))) {
    cell.replaceChildren(/** @type {Document} */ (cell.ownerDocument).createElement('br'));
  }
}

/* ── Nawigacja i zmiany kształtu ──────────────────────────────── */

/**
 * Sąsiednia komórka w kolejności czytania.
 * @param {Element} cell @param {1|-1} step
 */
export function siblingCell(cell, step) {
  const all = rowsOf(tableOf(cell)).flatMap(cellsOf);
  return all[all.indexOf(/** @type {HTMLTableCellElement} */ (cell)) + step] ?? null;
}

/** @param {Element} cell @returns {{ x: number, y: number }} */
export function cellPos(cell) {
  const row = /** @type {HTMLTableRowElement} */ (cell.parentElement);
  return {
    x: cellsOf(row).indexOf(/** @type {HTMLTableCellElement} */ (cell)),
    y: rowsOf(tableOf(cell)).indexOf(row),
  };
}

/** @param {Element} table @param {number} y @param {number} x */
export function cellAt(table, y, x) {
  const row = rowsOf(table)[y];
  return row ? (cellsOf(row)[x] ?? null) : null;
}

/** Pusty wiersz pod wskazanym. @param {Element} row */
export function addRowAfter(row) {
  const doc = /** @type {Document} */ (row.ownerDocument);
  const tr = doc.createElement('tr');
  for (let i = 0; i < cellsOf(row).length; i++) {
    const td = doc.createElement('td');
    fixCell(td);
    tr.appendChild(td);
  }
  row.after(tr);
  return tr;
}

/** Pusta kolumna na prawo od x. @param {Element} table @param {number} x */
export function addColumnAfter(table, x) {
  const doc = /** @type {Document} */ (table.ownerDocument);
  const rows = rowsOf(table);
  if (!rows.length || cellsOf(rows[0]).length >= MAX_TABLE_COLS) return false;
  rows.forEach((row, y) => {
    const cell = doc.createElement(y === 0 ? 'th' : 'td');
    fixCell(cell);
    cellsOf(row)[x].after(cell);
  });
  return true;
}

/**
 * Usuwa wiersz. Gdy znika nagłówek, przejmuje go następny wiersz.
 * @param {Element} row
 * @returns {boolean} false, gdy to był ostatni wiersz (tabelę usuwa wywołujący)
 */
export function removeRow(row) {
  const table = /** @type {Element} */ (row.closest('table'));
  if (rowsOf(table).length <= 1) return false;
  row.remove();
  const doc = /** @type {Document} */ (table.ownerDocument);
  for (const cell of cellsOf(rowsOf(table)[0])) {
    if (cell.tagName === 'TH') continue;
    const th = doc.createElement('th');
    th.append(...Array.from(cell.childNodes));
    cell.replaceWith(th);
  }
  return true;
}

/** @param {Element} table @param {number} x @returns {boolean} false przy ostatniej kolumnie */
export function removeColumn(table, x) {
  const rows = rowsOf(table);
  if (cellsOf(rows[0]).length <= 1) return false;
  rows.forEach((row) => cellsOf(row)[x]?.remove());
  return true;
}

/**
 * Przywraca tabeli jej kształt: nagłówek z <th>, równe wiersze, bez pustych
 * pozostałości. Poprawnej nie rusza.
 * @param {Element} table
 * @returns {boolean} czy coś zmieniono
 */
export function repairTable(table) {
  const doc = /** @type {Document} */ (table.ownerDocument);
  let changed = false;
  // Kursor między komórkami: przeglądarka wstawia tam tekst albo akapit.
  // Treść przechodzi do najbliższej komórki, żeby nic nie przepadło.
  for (const holder of [table, ...Array.from(table.querySelectorAll('tbody, thead, tr'))]) {
    if (holder.closest('table') !== table) continue;
    const allowed = holder.tagName === 'TR' ? /^(TD|TH)$/ : /^(TBODY|THEAD|TR)$/;
    for (const child of Array.from(holder.childNodes)) {
      if (allowed.test(child.nodeName)) continue;
      const text = (child.textContent ?? '').trim();
      const cell = text
        ? (cellsOf(holder)[0] ?? table.querySelector(CELL))
        : null;
      if (text && !cell) continue;
      if (cell) {
        if (isCellEmpty(cell)) cell.replaceChildren();
        else if (child.nodeType === 3 || !/** @type {Element} */ (child).matches(CELL_BLOCKS)) {
          cell.prepend(doc.createElement('br')); // po bloku linię łamie flattenCell
        }
        cell.prepend(child);
      } else {
        child.remove();
      }
      changed = true;
    }
  }
  for (const row of rowsOf(table)) {
    if (cellsOf(row).length) continue;
    row.remove();
    changed = true;
  }
  const rows = rowsOf(table);
  if (!rows.length) {
    const p = doc.createElement('p');
    p.append(doc.createElement('br'));
    table.replaceWith(p);
    return true;
  }
  const width = Math.max(...rows.map((r) => cellsOf(r).length));
  rows.forEach((row, y) => {
    const tag = y === 0 ? 'TH' : 'TD';
    for (const cell of cellsOf(row)) {
      if (cell.querySelector(CELL_BLOCKS)) {
        cell.replaceChildren(...flattenCell(cell, doc));
        fixCell(cell);
        changed = true;
      }
      if (cell.tagName !== tag) {
        const next = doc.createElement(tag);
        next.append(...Array.from(cell.childNodes));
        cell.replaceWith(next);
        fixCell(next);
        changed = true;
      } else if (!cell.firstChild) {
        fixCell(cell);
        changed = true;
      }
    }
    for (let x = cellsOf(row).length; x < width; x++) {
      const cell = doc.createElement(tag);
      fixCell(cell);
      row.append(cell);
      changed = true;
    }
  });
  return changed;
}

/* ── Markdown i tekst ─────────────────────────────────────────── */

/** Linia pod nagłówkiem: |---|:---:| — co najmniej jedna kreska pionowa. */
const DELIMITER_RX = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

/** @param {string} line */
export function isTableDelimiter(line) {
  return line.length < 1000 && line.includes('|') && line.includes('-') && DELIMITER_RX.test(line);
}

/**
 * Dzieli wiersz tabeli Markdown na komórki. `\|` to dosłowna kreska.
 * @param {string} line
 * @returns {string[]}
 */
export function splitTableRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  return s.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

/**
 * Czy wpisana linia to wiersz tabeli: "| a | b |". Kreski z obu stron,
 * żeby zwykłe "ls | grep x" nie zmieniło się w tabelę.
 * @param {string} line
 * @returns {string[]|null}
 */
export function typedTableRow(line) {
  const s = line.trim();
  if (!/^\|.+\|$/.test(s) || isTableDelimiter(s)) return null;
  const cells = splitTableRow(s);
  return cells.length >= 2 && cells.some(Boolean) ? cells : null;
}

/**
 * Tekst rozdzielony tabulatorami (wynik SQL, Excel bez HTML) → wiersze.
 * Każda linia musi mieć tyle samo kolumn, a pierwsza nie może mieć pustych:
 * to odróżnia dane od kodu wciętego tabulatorem.
 * @param {string} text
 * @returns {string[][]|null}
 */
export function parseTsv(text) {
  if (!text.includes('\t')) return null;
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n');
  if (lines.length < 2) return null;
  const rows = lines.map((l) => l.split('\t').map((c) => c.trim()));
  const cols = rows[0].length;
  if (cols < 2 || cols > MAX_TABLE_COLS) return null;
  if (rows.some((r) => r.length !== cols) || rows[0].some((c) => !c)) return null;
  return rows;
}

/* ── Tabele z obcego HTML ─────────────────────────────────────── */

/**
 * Treść komórki jako inline: bloki rozdziela <br>, punkt listy dostaje "• ".
 * @param {Element} cell @param {Document} doc
 * @returns {Node[]}
 */
export function flattenCell(cell, doc) {
  /** @type {Node[]} */
  const out = [];
  let pendingBreak = false;
  /** @param {Node} n */
  const push = (n) => {
    if (pendingBreak && out.length) out.push(doc.createElement('br'));
    pendingBreak = false;
    out.push(n);
  };
  /** @param {Element} parent */
  const walk = (parent) => {
    for (const child of Array.from(parent.childNodes)) {
      if (child.nodeType === 3) {
        const text = (child.textContent ?? '').replace(/[ \t\r\n]+/g, ' ');
        // Spacja po niczym albo przed nową linią to formatowanie źródła
        if (text !== ' ' || (out.length && !pendingBreak)) push(doc.createTextNode(text));
        continue;
      }
      if (child.nodeType !== 1) continue;
      const el = /** @type {Element} */ (child);
      if (el.tagName === 'HR') continue;
      if (FLAT_BLOCKS.test(el.tagName) && el.tagName !== 'SPAN') {
        pendingBreak = true;
        if (el.tagName === 'LI') push(doc.createTextNode('• '));
        walk(el);
        pendingBreak = true;
      } else {
        push(el);
      }
    }
  };
  walk(cell);
  // Brzegi: bez wiszących <br> i spacji
  while (out.length) {
    const last = out[out.length - 1];
    if (last.nodeName === 'BR' || (last.nodeType === 3 && !(last.textContent ?? '').trim())) out.pop();
    else break;
  }
  const first = out[0];
  if (first?.nodeType === 3) first.textContent = (first.textContent ?? '').trimStart();
  const end = out[out.length - 1];
  if (end?.nodeType === 3) end.textContent = (end.textContent ?? '').trimEnd();
  return out;
}

/**
 * Czy to tabela z danymi, a nie układ strony lub maila. Układ poznajemy po
 * jednej kolumnie albo wierszu, zagnieżdżeniu, blokach kodu i długich tekstach.
 * @param {Element} table
 */
export function isDataTable(table) {
  if (table.querySelector('table, pre, blockquote, details, img, hr')) return false;
  if (table.closest('li, blockquote, td, th')) return false;
  const rows = rowsOf(table).map(cellsOf).filter((r) => r.length);
  if (!rows.length || Math.max(...rows.map((r) => r.length)) < 2) return false;
  if (rows.length < 2 && !rows[0].every((c) => c.tagName === 'TH')) return false;
  return rows.flat().every((c) => (c.textContent ?? '').length <= MAX_DATA_CELL_CHARS);
}

/**
 * Obca tabela → nasz kształt. Scalone komórki rozkładamy na siatkę: treść
 * zostaje w pierwszej, pozostałe są puste, żeby kolumny się nie przesunęły.
 * @param {Element} table @param {Document} doc
 */
export function canonicalTable(table, doc) {
  /** @type {(Node[]|string)[][]} */
  const grid = [];
  rowsOf(table).forEach((tr, y) => {
    const row = (grid[y] ??= []);
    let x = 0;
    for (const cell of cellsOf(tr)) {
      while (row[x] !== undefined) x++;
      const w = _span(cell, 'colspan');
      const h = Math.min(_span(cell, 'rowspan'), 200);
      const nodes = flattenCell(cell, doc);
      for (let dy = 0; dy < h; dy++) {
        if (y + dy >= rowsOf(table).length) break;
        const target = (grid[y + dy] ??= []);
        for (let dx = 0; dx < w && x + dx < MAX_TABLE_COLS; dx++) {
          target[x + dx] = dx || dy ? '' : nodes;
        }
      }
      x += w;
    }
  });
  const rows = grid.map((r) => Array.from(r, (c) => c ?? '')).filter((r) => r.some((c) => c.length));
  return buildTable(doc, rows.length ? rows : [['']]);
}

/** @param {Element} cell @param {string} name */
function _span(cell, name) {
  const n = parseInt(cell.getAttribute(name) ?? '1', 10);
  return Number.isFinite(n) && n > 1 ? Math.min(n, MAX_TABLE_COLS) : 1;
}

/**
 * Wiersz jako jedna linia "a | b" — tam, gdzie tabela się nie zmieści
 * (cytat, podgląd). @param {Element} row @param {Document} doc
 */
export function rowAsInline(row, doc) {
  /** @type {Node[]} */
  const out = [];
  cellsOf(row).forEach((cell, i) => {
    if (i) out.push(doc.createTextNode(' | '));
    out.push(...Array.from(cell.childNodes).filter((n) => n.nodeName !== 'BR'));
  });
  return out;
}

/**
 * Zaznaczenie przez kilka komórek jednej tabeli.
 * @param {Range} range
 * @returns {HTMLTableCellElement[]|null} null, gdy zaznaczenie jest w jednej
 *   komórce albo wychodzi poza tabelę
 */
export function selectedCells(range) {
  const a = cellOf(range.startContainer);
  const b = cellOf(range.endContainer);
  if (!a || !b || a === b || tableOf(a) !== tableOf(b)) return null;
  const all = rowsOf(tableOf(a)).flatMap(cellsOf);
  return all.slice(all.indexOf(a), all.indexOf(b) + 1);
}

/**
 * Kopia zaznaczenia z wnętrza tabeli to gołe <tr>/<td>, które po wklejeniu
 * zlewają się w jedną linię. Oddajemy im tabelę.
 * @param {Element} wrap @param {Range} range
 */
export function restoreCopiedTableContext(wrap, range) {
  const picked = selectedCells(range);
  if (!picked) return;
  const doc = /** @type {Document} */ (wrap.ownerDocument);
  const direct = Array.from(wrap.children);
  if (!direct.some((c) => /^(TD|TH|TR|TBODY|THEAD)$/.test(c.tagName))) return;
  const rows = direct.some((c) => c.tagName === 'TD' || c.tagName === 'TH')
    ? [direct]
    : Array.from(wrap.querySelectorAll('tr')).map(cellsOf);
  wrap.replaceChildren(buildTable(doc, rows.map((r) => r.map((c) => Array.from(c.childNodes)))));
}
