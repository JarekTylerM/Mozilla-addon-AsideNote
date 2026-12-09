/**
 * note-sections.test.mjs — podział listy na sekcje i przycisk "+" w sekcji
 *
 * Główna własność: element utworzony przyciskiem "+" ma trafić do sekcji,
 * w której kliknięto. Sprawdzana dla każdego dnia roku, razem ze zmianami
 * czasu, końcami miesięcy i weekendami.
 */

import { test, expect, results } from './_runner.mjs';
import {
  SECTION_ORDER,
  bucketFor,
  newItemForSection,
  alwaysVisibleSections,
  SECTION_ROW_LIMIT,
  isSectionLimited,
  limitSection,
  dayKey,
  msUntilNextDay,
} from './note-sections.mjs';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const task = (due) => ({ type: 'task', due });

// Sobota 7 listopada 2026, południe
const SAT = at(2026, 11, 7);
// Środa 4 listopada 2026, południe
const WED = at(2026, 11, 4);

// ── bucketFor ─────────────────────────────────────────────────────

console.log('\n1. bucketFor');

test('notatka, ukończone i zadanie bez terminu', () => {
  expect(bucketFor({ type: 'note' }, WED)).toBe('notes');
  expect(bucketFor({ type: 'task', completed: true, due: at(2026, 11, 4) }, WED)).toBe('done');
  expect(bucketFor({ type: 'task', due: null }, WED)).toBe('unscheduled');
});

test('granice dni liczone od północy', () => {
  expect(bucketFor(task(at(2026, 11, 3, 23)), WED)).toBe('overdue');
  expect(bucketFor(task(at(2026, 11, 4, 0)), WED)).toBe('today');
  expect(bucketFor(task(at(2026, 11, 5, 0)), WED)).toBe('tomorrow');
  expect(bucketFor(task(at(2026, 11, 6, 0)), WED)).toBe('week');
  expect(bucketFor(task(at(2026, 11, 8, 0)), WED)).toBe('week');
  expect(bucketFor(task(at(2026, 11, 9, 0)), WED)).toBe('month');
  expect(bucketFor(task(at(2026, 11, 30, 0)), WED)).toBe('month');
  expect(bucketFor(task(at(2026, 12, 1, 0)), WED)).toBe('later');
});

// ── newItemForSection ─────────────────────────────────────────────

console.log('\n2. newItemForSection');

test('sekcje bez przycisku: zaległe i zakończone', () => {
  expect(newItemForSection('overdue', WED)).toBe(null);
  expect(newItemForSection('done', WED)).toBe(null);
});

test('typ i termin dla konkretnego dnia', () => {
  expect(newItemForSection('notes', WED)).toEqual({ type: 'note', due: null });
  expect(newItemForSection('unscheduled', WED)).toEqual({ type: 'task', due: null });
  expect(newItemForSection('today', WED).due).toBe(at(2026, 11, 4, 0));
  expect(newItemForSection('tomorrow', WED).due).toBe(at(2026, 11, 5, 0));
  expect(newItemForSection('week', WED).due).toBe(at(2026, 11, 8, 0));
  expect(newItemForSection('month', WED).due).toBe(at(2026, 11, 30, 0));
  expect(newItemForSection('later', WED).due).toBe(at(2026, 12, 1, 0));
});

test('termin to zawsze północ', () => {
  for (const section of ['today', 'tomorrow', 'week', 'month', 'later']) {
    const d = new Date(newItemForSection(section, SAT).due);
    expect(d.getHours() + d.getMinutes()).toBe(0);
  }
});

test('"+" tworzy element w tej sekcji — każdy dzień dwóch lat', () => {
  const addable = SECTION_ORDER.filter((s) => newItemForSection(s, WED));
  for (let offset = 0; offset < 730; offset++) {
    const now = new Date(2026, 0, 1 + offset, 12).getTime();
    // Sekcja bywa pusta z definicji (w sobotę nie ma dni "tego tygodnia"
    // poza jutrem). Wtedy nie da się w niej nic kliknąć, więc jej nie liczymy.
    const reachable = new Set(
      Array.from({ length: 70 }, (_, i) =>
        bucketFor(task(new Date(new Date(now).getFullYear(), new Date(now).getMonth(), new Date(now).getDate() + i).getTime()), now),
      ),
    );
    reachable.add('notes').add('unscheduled');
    for (const section of addable) {
      if (!reachable.has(section)) continue;
      const item = newItemForSection(section, now);
      const got = bucketFor(item, now);
      if (got !== section) {
        throw new Error(`${new Date(now).toDateString()}: "+" w ${section} trafia do ${got}`);
      }
    }
  }
});

// ── alwaysVisibleSections ─────────────────────────────────────────

console.log('\n3. alwaysVisibleSections');

test('bez filtrów: miejsce na nowe zadanie i nową notatkę', () => {
  expect(alwaysVisibleSections({ filterType: 'all' })).toEqual(['unscheduled', 'notes']);
});

test('filtr typu zostawia tylko pasującą sekcję', () => {
  expect(alwaysVisibleSections({ filterType: 'task' })).toEqual(['unscheduled']);
  expect(alwaysVisibleSections({ filterType: 'note' })).toEqual(['notes']);
});

test('wyszukiwanie, tagi, data, "w trakcie" i zen nie pokazują pustych sekcji', () => {
  const base = { filterType: 'all' };
  expect(alwaysVisibleSections({ ...base, searchQuery: 'x' })).toEqual([]);
  expect(alwaysVisibleSections({ ...base, filterTags: ['t'] })).toEqual([]);
  expect(alwaysVisibleSections({ ...base, filterDate: 1 })).toEqual([]);
  expect(alwaysVisibleSections({ ...base, filterInProgress: true })).toEqual([]);
  expect(alwaysVisibleSections({ ...base, zenMode: true })).toEqual([]);
});

// ── Limit wierszy w sekcji ────────────────────────────────────────

console.log('\n4. Limit wierszy w sekcji');

const rows = (n) => Array.from({ length: n }, (_, i) => ({ id: `n${i}` }));
const ids = (list) => list.map((r) => r.id);

test('krótka sekcja zostaje w całości', () => {
  const items = rows(SECTION_ROW_LIMIT);
  expect(limitSection(items)).toEqual({ shown: items, hidden: 0 });
});

test('długa sekcja pokazuje początek i liczy resztę', () => {
  const { shown, hidden } = limitSection(rows(30));
  expect(ids(shown)).toEqual(ids(rows(SECTION_ROW_LIMIT)));
  expect(hidden).toBe(30 - SECTION_ROW_LIMIT);
});

test('jeden czy dwa wiersze ponad limit nie są chowane', () => {
  expect(limitSection(rows(SECTION_ROW_LIMIT + 1)).hidden).toBe(0);
  expect(limitSection(rows(SECTION_ROW_LIMIT + 2)).hidden).toBe(0);
  expect(limitSection(rows(SECTION_ROW_LIMIT + 3)).hidden).toBe(3);
});

test('rozwinięta sekcja pokazuje wszystko', () => {
  const items = rows(30);
  expect(limitSection(items, { expanded: true })).toEqual({ shown: items, hidden: 0 });
});

test('wyróżniony wpis spoza limitu zostaje widoczny, w swojej kolejności', () => {
  const { shown, hidden } = limitSection(rows(30), { keep: (r) => r.id === 'n20' });
  expect(ids(shown)).toEqual([...ids(rows(SECTION_ROW_LIMIT)), 'n20']);
  expect(hidden).toBe(30 - SECTION_ROW_LIMIT - 1);
});

test('"Dziś" nigdy nie jest ucinane', () => {
  expect(isSectionLimited('today', { filterType: 'all' })).toBe(false);
  expect(isSectionLimited('notes', { filterType: 'all' })).toBe(true);
  expect(isSectionLimited('done', { filterType: 'all' })).toBe(true);
});

test('wyszukiwanie i filtry zawężające pokazują wszystkie wyniki', () => {
  const base = { filterType: 'all' };
  expect(isSectionLimited('notes', { ...base, searchQuery: 'x' })).toBe(false);
  expect(isSectionLimited('notes', { ...base, filterTags: ['t'] })).toBe(false);
  expect(isSectionLimited('notes', { ...base, filterDate: 1 })).toBe(false);
  expect(isSectionLimited('notes', { ...base, filterInProgress: true })).toBe(false);
  // Sam filtr typu niczego nie zawęża wewnątrz sekcji
  expect(isSectionLimited('notes', { filterType: 'note' })).toBe(true);
});

// ── Zmiana dnia ───────────────────────────────────────────────────

console.log('\n5. Zmiana dnia');

test('dayKey: ten sam dzień daje ten sam klucz, północ go zmienia', () => {
  expect(dayKey(at(2026, 11, 4, 0))).toBe(dayKey(at(2026, 11, 4, 23)));
  expect(dayKey(at(2026, 11, 4, 23)) === dayKey(at(2026, 11, 5, 0))).toBe(false);
  // 1.12 i 11.1 nie mogą się zlać w jeden klucz
  expect(dayKey(at(2026, 1, 11)) === dayKey(at(2026, 11, 1))).toBe(false);
});

test('msUntilNextDay: zawsze trafia w początek następnego dnia', () => {
  for (const now of [at(2026, 11, 4, 0), at(2026, 11, 4, 12), at(2026, 12, 31, 23)]) {
    const next = now + msUntilNextDay(now);
    expect(dayKey(next) === dayKey(now)).toBe(false);
    expect(new Date(next).getHours()).toBe(0);
    expect(dayKey(next - 1)).toBe(dayKey(now));
  }
});

test('msUntilNextDay: doba ze zmianą czasu (23 h i 25 h)', () => {
  // 29 marca 2026 i 25 października 2026 — zmiana czasu w Polsce
  for (const day of [at(2026, 3, 29, 0), at(2026, 10, 25, 0)]) {
    const next = day + msUntilNextDay(day);
    expect(new Date(next).getHours()).toBe(0);
    expect(new Date(next).getDate()).toBe(new Date(day).getDate() + 1);
  }
});

await results();
