/**
 * trash-storage.test.mjs — kosz niczego sam nie usuwa
 *
 * Kosz to miejsce, z którego wpisy usuwa wyłącznie użytkownik: w zadaniu
 * bywa zapisane rozwiązanie, którego nie ma nigdzie indziej. Te testy
 * pilnują odczytu i zapisu kosza w storage.js — żeby nie wróciło wygasanie
 * po czasie ani wypychanie najstarszych wpisów.
 *
 * Uruchomienie: node tests/trash-storage.test.mjs
 */

import { test, testAsync, expect, results } from './_runner.mjs';

/** @type {Record<string, any>} */
let store = {};
globalThis.browser = /** @type {any} */ ({
  storage: {
    local: {
      get: async (key) => ({ [key]: store[key] }),
      set: async (obj) => {
        Object.assign(store, JSON.parse(JSON.stringify(obj)));
      },
    },
  },
});

const { loadDeletedNotes, saveDeletedNotes, MAX_DELETED } = await import('./storage.mjs');

const DAY = 24 * 60 * 60 * 1000;
const mk = (id, deletedAt) => ({
  id, type: 'note', title: id, content: '', created: 1, tags: [], deletedAt,
});

console.log('\n1. Odczyt kosza');

testAsync('wpis sprzed roku zostaje w koszu', async () => {
  store = { deletedNotes: [mk('fresh', Date.now()), mk('ancient', Date.now() - 365 * DAY)] };
  const loaded = await loadDeletedNotes();
  expect(loaded.map((n) => n.id)).toEqual(['fresh', 'ancient']);
});

testAsync('wpis bez daty usunięcia zostaje i dostaje bieżącą datę', async () => {
  const { deletedAt, ...noDate } = mk('nodate', 0);
  store = { deletedNotes: [noDate] };
  const before = Date.now();
  const loaded = await loadDeletedNotes();
  expect(loaded.length).toBe(1);
  expect(loaded[0].id).toBe('nodate');
  expect(loaded[0].deletedAt >= before).toBe(true);
});

testAsync('śmieci bez identyfikatora są pomijane, reszta zostaje', async () => {
  store = { deletedNotes: [null, 7, { title: 'bez id' }, { id: '' }, mk('ok', 1)] };
  const loaded = await loadDeletedNotes();
  expect(loaded.map((n) => n.id)).toEqual(['ok']);
});

testAsync('zepsute typy pól są prostowane, wpis zostaje', async () => {
  store = {
    deletedNotes: [{ id: 'x', title: 123, content: null, type: 'bogus', tags: {}, deletedAt: 5 }],
  };
  const [n] = await loadDeletedNotes();
  expect(n.id).toBe('x');
  expect(n.title).toBe('');
  expect(n.content).toBe('');
  expect(n.type).toBe('note');
  expect(n.tags).toEqual([]);
  expect(n.deletedAt).toBe(5);
});

testAsync('zepsuty klucz (nie tablica) daje pusty kosz zamiast błędu', async () => {
  store = { deletedNotes: {} };
  expect(await loadDeletedNotes()).toEqual([]);
});

console.log('\n2. Zapis kosza');

testAsync('zapis nie ucina kosza większego niż dawny limit 50', async () => {
  store = {};
  const many = Array.from({ length: 300 }, (_, i) => mk('n' + i, i));
  await saveDeletedNotes(many);
  expect(store.deletedNotes.length).toBe(300);
});

test('bezpiecznik rozmiaru jest równy limitowi importu notatek', () => {
  expect(MAX_DELETED).toBe(2000);
});

await results();
