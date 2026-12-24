/**
 * signal-noise.test.mjs — strażnik zasad z docs/SIGNAL-NOISE.md
 *
 * Złoto znaczyło kiedyś naraz „ważne”, „w trakcie”, „zaległe” i „mało
 * miejsca”. Każde nowe użycie wydawało się drobne, a razem odebrały mu
 * znaczenie. Nowe miejsce dopisz tu dopiero, gdy pasuje do zasad.
 */

import { readFileSync, readdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { test, expect, results } from './_runner.mjs';

const dir = fileURLToPath(new URL('../styles/', import.meta.url));
const css = readdirSync(dir)
  .filter((f) => f.endsWith('.css') && f !== 'tokens.css')
  .map((f) => readFileSync(dir + f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''))
  .join('\n');

/** Selektory reguł, które używają danego tokenu. */
function usedBy(token) {
  const rx = new RegExp(`var\\(${token}\\)`);
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((m) => rx.test(m[2]))
    .map((m) => m[1].trim().replace(/\s+/g, ' '))
    .sort();
}

test('złoto to tylko „ważne”', () => {
  expect(usedBy('--gold')).toEqual([
    '#pin-important.is-active',
    '.note-item__star',
    '.note-menu [aria-checked="true"] .note-menu__icon',
    '.title-field__status',
  ].sort());
});

test('--now to tylko „w trakcie”', () => {
  expect([...new Set([...usedBy('--now'), ...usedBy('--now-bg')])].sort()).toEqual([
    '#pin-focus.is-active',
    '#status-focus',
    '.note-item--focused, .note-item--focused:hover',
    '.note-menu #focus-btn[aria-checked="true"] .note-menu__icon',
  ].sort());
});

test('dawne odcienie złota nie wracają', () => {
  for (const token of ['--gold-bg', '--gold-bg-strong', '--gold-border', '--gold-text']) {
    expect(usedBy(token)).toEqual([]);
  }
});

await results();
