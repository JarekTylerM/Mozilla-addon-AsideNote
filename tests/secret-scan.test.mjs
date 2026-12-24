/**
 * secret-scan.test.mjs — co jest hasłem lub kluczem, a co zwykłą notatką IT
 *
 * Wartości są zmyślone i sklejane z kawałków, żeby skanery sekretów
 * na GitHubie nie brały ich za prawdziwe.
 */

import { test, expect, results } from './_runner.mjs';
import { findSecrets, hasSecret, maskSecrets, SECRET_MASK } from './secret-scan.mjs';

console.log('\n1. Wykrywa');

const HITS = {
  'token GitHuba': 'ghp_' + 'a1B2'.repeat(9),
  'klucz AWS': 'AKIA' + 'ABCD1234EFGH5678',
  'token Slacka': 'xoxb-' + '1234567890-abcdef',
  JWT: ['eyJhbGciOiJI', 'eyJzdWIiOiIx', 'c2lnbmF0dXJl'].join('.'),
  'nagłówek Authorization w curl': 'curl -H "Authorization: Bearer abc123" https://api.test.local/v1',
  'hasło po polsku': 'Hasło do VPN: Test1234!',
  'hasło bez ogonków': 'haslo: Test1234!',
  'zmienna .env': 'DB_PASSWORD=Zima2026!',
  'JSON z sekretem': '{"clientSecret": "ab12cd34ef"}',
  'adres bazy z hasłem': 'postgres://app:tajne@db.local/x',
  'token w adresie': 'https://x.test/a?access_token=abcd1234efgh&b=1',
  'connection string': 'Server=db;User Id=sa;Password=Zima2026!;',
};
for (const [name, text] of Object.entries(HITS)) {
  test(name, () => expect(hasSecret(text)).toBe(true));
}

console.log('\n2. Nie zgłasza fałszywie');

const MISSES = {
  'hash commita': 'poprawione w 9d890a1c5f54dac18471ba5547e88111d26afceb',
  GUID: 'ID: 3f2504e0-4f89-11d3-9a0c-0305e82c3301',
  'zmienna CSS z kolorem': '--color-token: #1a2b3c;',
  'kolor pod kluczem token': 'token: #1a2b3c',
  'kod wczytujący hasło': 'const password = getPassword1();',
  'zmienna środowiskowa': 'password=${DB_PASS1}',
  'miejsce do wypełnienia': 'Authorization: Bearer <token>',
  'zdanie o haśle': 'Hasło nie działa: klient dzwonił dwa razy',
  'termin ważności hasła': 'Hasło wygasa: 24.12.2026',
  'adres z portem': 'http://localhost:8080/panel',
  'zadanie': 'Zresetować hasło użytkownika jutro 10:00',
  'typ w kodzie': 'token: string;',
  'klucz publiczny': '-----BEGIN PUBLIC KEY-----',
};
for (const [name, text] of Object.entries(MISSES)) {
  test(name, () => expect(findSecrets(text)).toEqual([]));
}

console.log('\n3. Ukrywanie');

test('etykieta zostaje, wartość znika', () => {
  expect(maskSecrets('Hasło do VPN: Test1234! i dalej')).toBe(`Hasło do VPN: ${SECRET_MASK} i dalej`);
});
test('ukryty tekst nie jest zgłaszany drugi raz', () => {
  for (const text of Object.values(HITS)) expect(hasSecret(maskSecrets(text))).toBe(false);
});
test('hasło w cudzysłowie ze spacją i przecinkiem znika w całości', () => {
  expect(maskSecrets('password = "Zima, 2026 x"')).toBe(`password = "${SECRET_MASK}"`);
});
test('klucz prywatny znika razem z treścią, także ucięty', () => {
  const head = '-----BEGIN RSA ' + 'PRIVATE KEY-----\nMIIabc\n';
  expect(maskSecrets('a\n' + head + '-----END RSA ' + 'PRIVATE KEY-----\nb')).toBe(`a\n${SECRET_MASK}\nb`);
  expect(maskSecrets(head)).toBe(SECRET_MASK);
});

console.log('\n4. Duże wklejki');

test('200 KB złośliwego tekstu nie zawiesza panelu', () => {
  const units = ['a', 'eyJ', 'password', 'hasło ', 'a.', '-----BEGIN PRIVATE KEY', 'sk-', 'http://', '?key='];
  const start = performance.now();
  for (const u of units) findSecrets(u.repeat(Math.ceil(200_000 / u.length)));
  const ms = performance.now() - start;
  if (ms > 3000) throw new Error(`skan trwał ${Math.round(ms)} ms`);
});

await results();
