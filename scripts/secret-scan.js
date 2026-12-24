// @ts-check
/* ══════════════════════════════════════════════════════════════
   secret-scan.js — rozpoznawanie haseł, tokenów i kluczy w tekście
   ──────────────────────────────────────────────────────────────
   Notatki nie są szyfrowane, a przy debugowaniu łatwo wkleić log albo
   polecenie curl razem z tokenem. Ten moduł tylko WSKAZUJE takie miejsca.
   O ukryciu decyduje użytkownik (secret-bar.js); nic nie jest blokowane.

   Czyste funkcje: bez DOM, bez zapisu, bez logowania. Znalezionej wartości
   nie wolno wypisywać do konsoli ani zapisywać poza samą notatką.

   Zasada przeciw fałszywym alarmom: liczy się znany format (ghp_, AKIA…)
   albo jawny kontekst ("hasło:", "Authorization:"). Sam długi losowy ciąg
   nie wystarcza — hash commita i GUID to codzienność w notatkach IT.

   Wyrażenia mają ograniczone powtórzenia i zaczynają się na granicy słowa,
   żeby wklejony wielki log nie zawiesił panelu.
   ══════════════════════════════════════════════════════════════ */

export const SECRET_MASK = '••••••';

/** Znane formaty: całe dopasowanie jest sekretem. */
const FORMATS = [
  /-----BEGIN (?:[A-Z0-9]{1,12} ){0,3}PRIVATE KEY(?: BLOCK)?-----[\s\S]*?(?:-----END (?:[A-Z0-9]{1,12} ){0,3}PRIVATE KEY(?: BLOCK)?-----|$)/g,
  /(?<![\w-])gh[pousr]_[A-Za-z0-9]{30,}/g,
  /(?<![\w-])github_pat_[A-Za-z0-9_]{20,}/g,
  /(?<![\w-])glpat-[\w-]{20,}/g,
  /(?<![\w-])(?:AKIA|ASIA)[A-Z0-9]{16}(?![A-Z0-9])/g,
  /(?<![\w-])xox[abeprs]-[A-Za-z0-9-]{10,}/g,
  /(?<![\w-])AIza[\w-]{35}/g,
  /(?<![\w-])[sr]k_live_[A-Za-z0-9]{16,}/g,
  /(?<![\w-])sk-(?=[\w-]*\d)[\w-]{24,}/g,
  /(?<![\w-])eyJ[\w-]{8,}\.eyJ[\w-]{8,}\.[\w-]{8,}/g,
];

/** Kontekst: sekretem jest tylko grupa `v`, etykieta zostaje w notatce. */
const CONTEXTS = [
  // Authorization: Bearer … / Basic …
  { rx: /(?<!\w)authorization["']?[ \t]*[:=][ \t]*["']?(?:bearer|basic|token)[ \t]+(?<v>[^\s"']{6,})/gdi, loose: true },
  // postgres://user:haslo@host
  { rx: /(?<![a-z0-9+.-])[a-z][a-z0-9+.-]{1,20}:\/\/[^\s:@/]{0,100}:(?<v>[^\s@/]{1,200})@/gdi, loose: true },
  // ?access_token=… w adresie
  { rx: /[?&](?:access_token|refresh_token|id_token|token|api_?key|key|secret|password|sig|signature)=(?<v>[^\s&#"'<>]{8,})/gdi, loose: false },
  // DB_PASSWORD=…, "clientSecret": "…", api-key: …
  {
    rx: /(?<![\w-])[\w.-]{0,30}?(?:password|passwd|passphrase|pwd|secret|token|api[_-]?key|account[_-]?key|access[_-]?key|private[_-]?key)["']?[ \t]*[:=][ \t]*(?:"(?<v>[^"\n]{6,})"|'(?<w>[^'\n]{6,})'|(?<x>[^\s"']{6,}))/gdi,
    loose: false,
  },
  // Hasło do VPN: … (do trzech słów między etykietą a dwukropkiem)
  { rx: /(?<![\p{L}\d])(?:has[łl]o|has[łl]a|password)(?:[ \t]+[^\s:=]{1,20}){0,3}[ \t]*[:=][ \t]*(?<v>\S{6,})/gdiu, loose: false },
];

const PLACEHOLDER_RX =
  /^(?:[*•.x_-]+|<.*>?|\$.*|%.*%|\{\{.*|\[.*\]|(?:your|twoj|twój|my|example|sample|przyk).*|changeme.*|process\.env.*|null|undefined|true|false)[;,.]?$/i;
const COLOR_RX = /^#[0-9a-f]{3,8}[;,]?$/i;
const DATE_RX = /^\d{1,4}[.\-/:]\d{1,2}(?:[.\-/:]\d{1,4})?[;,.]?$/;
const CSS_SIZE_RX = /^-?\d*\.?\d+(?:px|r?em|%|vh|vw|m?s)[;,]?$/i;

/**
 * Czy wartość po etykiecie wygląda na hasło, a nie na zwykłe słowo, kolor,
 * datę, adres albo wywołanie funkcji.
 * @param {string} value
 */
function _looksSecret(value) {
  if (COLOR_RX.test(value) || DATE_RX.test(value) || CSS_SIZE_RX.test(value)) return false;
  if (/^https?:\/\/[^@]*$/i.test(value)) return false;
  if (/^[\w$.]{2,}\(/.test(value)) return false;
  return /[\d!@#$%^&*?]/.test(value);
}

/**
 * @typedef {{ start: number, end: number }} SecretRange
 */

/**
 * Miejsca w tekście, które wyglądają na sekret. Posortowane, bez nakładania.
 * @param {string} text
 * @returns {SecretRange[]}
 */
export function findSecrets(text) {
  if (typeof text !== 'string' || text.length < 6) return [];
  /** @type {SecretRange[]} */
  const found = [];

  for (const rx of FORMATS) {
    for (const m of text.matchAll(rx)) {
      found.push({ start: m.index, end: m.index + m[0].length });
    }
  }
  for (const { rx, loose } of CONTEXTS) {
    for (const m of text.matchAll(rx)) {
      const groups = /** @type {any} */ (m).indices?.groups ?? {};
      const range = groups.v ?? groups.w ?? groups.x;
      if (!range) continue;
      const value = text.slice(range[0], range[1]);
      if (PLACEHOLDER_RX.test(value)) continue;
      if (!loose && !_looksSecret(value)) continue;
      found.push({ start: range[0], end: range[1] });
    }
  }

  found.sort((a, b) => a.start - b.start || b.end - a.end);
  /** @type {SecretRange[]} */
  const merged = [];
  for (const r of found) {
    const last = merged[merged.length - 1];
    if (last && r.start < last.end) last.end = Math.max(last.end, r.end);
    else merged.push({ ...r });
  }
  return merged;
}

/** @param {string} text @returns {boolean} */
export function hasSecret(text) {
  return findSecrets(text).length > 0;
}

/**
 * Tekst z sekretami zamienionymi na kropki. Etykiety ("hasło:") zostają.
 * @param {string} text
 * @returns {string}
 */
export function maskSecrets(text) {
  let out = '';
  let pos = 0;
  for (const { start, end } of findSecrets(text)) {
    out += text.slice(pos, start) + SECRET_MASK;
    pos = end;
  }
  return out + text.slice(pos);
}
