/**
 * editor-table.test.mjs — tabele: kształt, Markdown, wklejanie, kopiowanie
 * oraz znaczniki Markdown wpisywane z klawiatury.
 *
 * Uruchomienie: node tests/editor-table.test.mjs
 */

import { createRequire } from 'module';
const { JSDOM } = createRequire(import.meta.url)('jsdom');

const { window: win } = new JSDOM(
  '<!DOCTYPE html><body><div id="editor" contenteditable="true"></div></body>',
);
Object.assign(globalThis, {
  window: win, document: win.document, Node: win.Node, DOMParser: win.DOMParser,
});

const { test, expect, results } = await import('./_runner.mjs');
const T = await import('../scripts/editor-table.js');
const { htmlToMarkdown, markdownToHtml, looksLikeMarkdown } = await import('../scripts/editor-markdown.js');
const { normalizePastedHTML } = await import('../scripts/editor-paste-normalize.js');
const { insertPastedHTML } = await import('../scripts/editor-paste-insert.js');
const { prepareExportHTML } = await import('../scripts/editor-copy-export.js');
const { sanitizeHTML, htmlToPreviewText } = await import('../scripts/sanitize.js');
const { detectSpaceTrigger } = await import('../scripts/editor-block-analyzer.js');
const { findInlinePattern } = await import('../scripts/editor-pattern.js');

const editor = document.getElementById('editor');
const clean = (h) => sanitizeHTML(normalizePastedHTML(h));
const dom = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d; };
const text = (table) => T.rowsOf(table).map((r) => T.cellsOf(r).map((c) => c.textContent));
const caret = (node, at = 0, end = node, endAt = at) =>
  window.getSelection().setBaseAndExtent(node, at, end, endAt);
const TABLE = '<table><tbody><tr><th>Pole</th><th>Typ</th></tr><tr><td>NIP</td><td>tekst</td></tr></tbody></table>';
const MD = '| Pole | Typ |\n| --- | --- |\n| NIP | tekst |';

console.log('\n1. Markdown');

test('tabela w obie strony bez strat', () => {
  expect(markdownToHtml(MD)).toBe(TABLE);
  expect(htmlToMarkdown(dom(TABLE))).toBe(MD);
});
test('kreska, łamanie i formatowanie w komórce przetrwają obieg', () => {
  const html = '<table><tbody><tr><th>a|b</th><th><strong>c</strong></th></tr><tr><td>x<br>y</td><td><code>z</code></td></tr></tbody></table>';
  const md = htmlToMarkdown(dom(html));
  expect(md).toBe('| a\\|b | **c** |\n| --- | --- |\n| x<br>y | `z` |');
  expect(markdownToHtml(md)).toBe(html);
});
test('zapis bez skrajnych kresek i z wyrównaniem', () => {
  expect(text(dom(markdownToHtml('a | b\n:--|--:\n1 | 2')).firstChild)).toEqual([['a', 'b'], ['1', '2']]);
});
test('krótszy wiersz dostaje puste komórki', () => {
  expect(text(dom(markdownToHtml('| a | b |\n|---|---|\n| 1 |')).firstChild)).toEqual([['a', 'b'], ['1', '']]);
});
test('tekst przed tabelą i po niej zostaje osobno', () => {
  const kids = Array.from(dom(markdownToHtml(`Opis\n${MD}\n\nKoniec`)).children).map((e) => e.tagName);
  expect(kids).toEqual(['P', 'TABLE', 'P']);
});
test('sama tabela jest rozpoznana jako Markdown, potok w terminalu nie', () => {
  expect(looksLikeMarkdown(MD)).toBe(true);
  expect(looksLikeMarkdown('ps aux | grep java\nls | wc -l')).toBe(false);
});

console.log('\n2. Wklejanie');

test('scalone komórki nie przesuwają kolumn', () => {
  const out = dom(clean('<table><tr><td colspan="2">A</td><td>B</td></tr><tr><td rowspan="2">1</td><td>2</td><td>3</td></tr><tr><td>4</td><td>5</td></tr></table>'));
  expect(text(out.firstChild)).toEqual([['A', '', 'B'], ['1', '2', '3'], ['', '4', '5']]);
});
test('akapity i punkty w komórce to linie', () => {
  const out = clean('<table><tr><th>a</th><th>b</th></tr><tr><td><p>x</p><p>y</p></td><td><ul><li>1</li><li>2</li></ul></td></tr></table>');
  expect(out.includes('<td>x<br>y</td><td>• 1<br>• 2</td>')).toBe(true);
});
test('wynik SQL rozdzielony tabulatorami to tabela', () => {
  expect(T.parseTsv('id\tnazwa\n1\tAdam\n2\t\n')).toEqual([['id', 'nazwa'], ['1', 'Adam'], ['2', '']]);
});
test('kod wcięty tabulatorem i jedna linia to nie tabela', () => {
  expect(T.parseTsv('if (a) {\n\tb();\n}')).toBe(null);
  expect(T.parseTsv('\ta\n\tb')).toBe(null);
  expect(T.parseTsv('a\tb')).toBe(null);
});
test('do cytatu tabela wchodzi jako linie', () => {
  editor.innerHTML = '<blockquote><p>q</p></blockquote>';
  caret(editor.querySelector('p').firstChild, 1);
  insertPastedHTML(editor, TABLE);
  expect(editor.querySelector('table')).toBe(null);
  expect(editor.textContent).toBe('qPole | TypNIP | tekst');
});
test('tabela wklejona w komórkę wypełnia sąsiednie i dokłada wiersze', () => {
  editor.innerHTML = TABLE;
  caret(editor.querySelectorAll('td')[0], 0);
  insertPastedHTML(editor, '<table><tbody><tr><td>1</td><td>2</td></tr><tr><td>3</td><td>4</td></tr></tbody></table>');
  expect(editor.querySelectorAll('table').length).toBe(1);
  expect(text(editor.firstChild)).toEqual([['Pole', 'Typ'], ['1', '2'], ['3', '4']]);
});
test('akapity wklejone w komórkę nie rozrywają tabeli', () => {
  editor.innerHTML = TABLE;
  caret(editor.querySelectorAll('td')[0].firstChild, 3);
  insertPastedHTML(editor, '<p>a</p><p>b</p>');
  expect(editor.querySelector('td').innerHTML).toBe('NIPa<br>b');
});
test('wklejenie w zaznaczenie przez komórki zostawia ich liczbę', () => {
  editor.innerHTML = TABLE;
  const td = editor.querySelectorAll('td');
  caret(td[0].firstChild, 1, td[1].firstChild, 2);
  insertPastedHTML(editor, '<p>nowe</p>');
  expect(text(editor.firstChild)).toEqual([['Pole', 'Typ'], ['nowe', '']]);
});

console.log('\n3. Kopiowanie');

test('część tabeli kopiuje się jako tabela', () => {
  editor.innerHTML = TABLE;
  const td = editor.querySelectorAll('td');
  caret(td[0].firstChild, 0, td[1].firstChild, 5);
  const range = window.getSelection().getRangeAt(0);
  const wrap = document.createElement('div');
  wrap.append(range.cloneContents());
  T.restoreCopiedTableContext(wrap, range);
  expect(text(wrap.firstChild)).toEqual([['NIP', 'tekst']]);
});
test('schowek niesie ramki dla Outlooka, a powrót do notatki je gubi', () => {
  const out = prepareExportHTML(dom(TABLE), () => '');
  expect(out.includes('border:1px solid')).toBe(true);
  expect(clean(out)).toBe(TABLE);
});

console.log('\n4. Zmiany kształtu');

test('usunięcie nagłówka przenosi go na następny wiersz', () => {
  const table = dom(TABLE).firstChild;
  expect(T.removeRow(T.rowsOf(table)[0])).toBe(true);
  expect(table.innerHTML).toBe('<tbody><tr><th>NIP</th><th>tekst</th></tr></tbody>');
  expect(T.removeRow(T.rowsOf(table)[0])).toBe(false);
});
test('kolumny: dodanie, usunięcie, limit', () => {
  const table = dom(TABLE).firstChild;
  T.addColumnAfter(table, 0);
  expect(text(table)).toEqual([['Pole', '', 'Typ'], ['NIP', '', 'tekst']]);
  T.removeColumn(table, 1);
  expect(table.outerHTML).toBe(TABLE);
  for (let i = 0; i < 50; i++) T.addColumnAfter(table, 0);
  expect(T.cellsOf(T.rowsOf(table)[0]).length).toBe(T.MAX_TABLE_COLS);
});

test('tabela uszkodzona kasowaniem wraca do kształtu, poprawna zostaje', () => {
  const broken = dom('<table><tbody><tr><td></td><td>d</td></tr><tr></tr><tr><td>e</td></tr></tbody></table>');
  expect(T.repairTable(broken.firstChild)).toBe(true);
  expect(broken.innerHTML).toBe('<table><tbody><tr><th><br></th><th>d</th></tr><tr><td>e</td><td><br></td></tr></tbody></table>');
  expect(T.repairTable(broken.firstChild)).toBe(false);
  // Tak zostawiają ją przeglądarki, gdy kursor stanie między komórkami
  const mixed = dom('<table><tbody><tr><th>a</th></tr><tr><td></td></tr></tbody></table>');
  const [, second] = mixed.querySelectorAll('tr');
  second.firstChild.append(...dom('<p>x</p><p>y</p>').childNodes);
  second.prepend(...dom('<hr><p>luzem</p>').childNodes);
  T.repairTable(mixed.firstChild);
  expect(mixed.innerHTML).toBe('<table><tbody><tr><th>a</th></tr><tr><td>luzem<br>x<br>y</td></tr></tbody></table>');
  const gone = dom('<table><tbody></tbody></table>');
  T.repairTable(gone.firstChild);
  expect(gone.innerHTML).toBe('<p><br></p>');
});

console.log('\n5. Bezpieczeństwo');

test('tabela traci wszystkie atrybuty', () => {
  expect(sanitizeHTML('<table onclick="x()" style="position:fixed" background="http://a.test/x"><tbody><tr id="a"><td colspan="9" onmouseover="x()">a</td></tr></tbody></table>'))
    .toBe('<table><tbody><tr><td>a</td></tr></tbody></table>');
});
test('drugie przejście niczego nie zmienia ani nie ożywia (mXSS)', () => {
  for (const h of [
    '<table><b><tr><td><img src=x onerror=alert(1)>',
    '<table><style><!--</style><td><a href="javascript:alert(1)">x</a>',
    '<svg><table><tr><td><script>alert(1)</script>',
    '<table><tr><td><table><tr><td>&lt;img src=x onerror=1&gt;</td></tr></table>',
  ]) {
    const once = sanitizeHTML(h);
    expect(sanitizeHTML(once)).toBe(once);
    expect(/<(img|script|style|svg)|javascript:|<[^>]*\son/i.test(once)).toBe(false);
  }
});
test('podgląd na liście nie skleja komórek', () => {
  expect(htmlToPreviewText(TABLE)).toBe('Pole Typ\nNIP tekst');
});

console.log('\n6. Markdown z klawiatury');

test('"[ ]" i "[x]" w świeżym punkcie to pole do odhaczenia', () => {
  expect(detectSpaceTrigger('', '[ ]')).toEqual({ trigger: 'checklist', checked: false });
  expect(detectSpaceTrigger('', '[x]')).toEqual({ trigger: 'checklist', checked: true });
});
test('"+", "1)" i "[!TIP]"', () => {
  expect(detectSpaceTrigger('', '+').trigger).toBe('bullet');
  expect(detectSpaceTrigger('', '1)')).toEqual({ trigger: 'ordered', start: 1 });
  expect(detectSpaceTrigger('', '[!TIP]')).toEqual({ trigger: 'callout', type: 'tip' });
});
test('działania i odstępy nie stają się formatowaniem', () => {
  expect(findInlinePattern('2*3', '*')).toBe(null);
  expect(findInlinePattern('a ** b *', '*')).toBe(null);
  expect(findInlinePattern('słowo *kursywa', '*').tag).toBe('em');
  expect(findInlinePattern('(**x*', '*').tag).toBe('strong');
});
test('wiersz tabeli wymaga kresek z obu stron', () => {
  expect(T.typedTableRow('| Pole | Typ |')).toEqual(['Pole', 'Typ']);
  expect(T.typedTableRow('ls | grep x')).toBe(null);
  expect(T.typedTableRow('|---|---|')).toBe(null);
});

await results();
