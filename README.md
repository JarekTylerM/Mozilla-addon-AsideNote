# AsideNotes

**A lightweight notepad in the browser sidebar.** Rich-text notes and tasks, always one keystroke away — no account, no server, no telemetry.

![Firefox 120+](https://img.shields.io/badge/Firefox-120%2B-FF7139?logo=firefoxbrowser&logoColor=white)
![Manifest V2](https://img.shields.io/badge/Manifest-V2-blue)
![License MPL-2.0](https://img.shields.io/badge/License-MPL--2.0-brightgreen)
![No telemetry](https://img.shields.io/badge/telemetry-none-success)

AsideNotes lives in the Firefox sidebar. Everything you write stays in `browser.storage.local` on your own machine. The extension declares `data_collection_permissions: ["none"]` and requests exactly three permissions: `storage`, `alarms`, `notifications`.

What changed in each version, in plain words: [CHANGELOG.md](CHANGELOG.md) (Polish).

---

## Features

**Notes and tasks in one list.** A task is a note with a due date, an optional time, a reminder, and a recurrence rule. Toggle a note into a task and back at any time.

**Rich-text editor** with a slash menu (`/`), inline markdown shortcuts, and 17 block commands: headings, bullet/numbered/checklist lists, toggle lists, code blocks, quotes, links, tables, and five callout styles (Note, Tip, Important, Warning, Caution). Escape a marker with `\` to keep it literal.

**Markdown round-trip.** `Alt+K` copies a note as Markdown; pasting Markdown back converts it to formatting — headings, lists (nested, numbered, task), quotes, callouts, fenced code, inline emphasis and links. Conversion only fires when the text actually opens a block, and never inside a code block. Images stay literal: they are not in the sanitiser whitelist (see [Security model](#security-model)).

**Tables.** Type `| Field | Type |` and press `Enter`, or pick Table from the `/` menu. `Tab` moves to the next cell, `Enter` goes down and adds a row, `Enter` in an empty row leaves the table. Markdown tables, tab-separated text (SQL results) and tables copied from other apps paste as tables; layout tables from e-mails still become plain text. The first row is always the header, as Markdown requires; merged cells are split and column alignment is not kept.

**Quick capture** from the toolbar popup or the sidebar — a single input that parses natural language, with a live preview of what you are about to create:

| You type | You get |
|---|---|
| `Buy milk` | a note |
| `!Buy milk` | a task |
| `!Call Ann tomorrow 15:00` | a task, due tomorrow at 15:00 |
| `!Concert Aug 15 at 7pm` | a task on August 15th, 19:00 |
| `!Dentist in 2 weeks` | a task due in two weeks (also `next week`, `in a month`) |
| `!Standup daily` | a task that repeats daily |
| `!!Ship the release` | an **important** task, due today |
| `!>Refactor parser` | a task marked **in progress**, due today |
| `!!>Hotfix` | important **and** in progress at once |
| `Weekend idea #home` | a note with the tag **home** — created if it does not exist yet |
| `!"version 6/15"` | a task with literal text: quotes switch off date and tag parsing |

Dates are locale-aware: English recognises `tomorrow`, `today`, `in 3 days`, weekday names (`on friday`, `every tuesday`) and `MM/DD`; Polish recognises `jutro`, `dziś`/`dzisiaj`, `pojutrze`, `za 3 dni`, inflected weekday names (`w środę`, `co wtorek`) and `DD.MM`. Other languages get the English words, with `DD/MM`. An invalid date (`30.02`) or time (`25:99`) is deliberately *not* matched — the text stays in the title and the preview says why, rather than it being silently misread. A note with a date in it (`call Ann tomorrow`) gets a hint that `!` turns it into a task.

The same syntax works in the **title of an open note**: the line under the title shows what Enter will apply (`tomorrow at 18:00 · #home`). Nothing changes until you press Enter, and whatever was already in the title stays literal.

**Tags** with colours, filtering, and search across titles and content.

**Password notice.** Text that looks like a password, token or private key gets a quiet bar under the note: **Hide** replaces it with dots, **Keep** dismisses the bar. Detection is local and never blocks typing. Notes are not encrypted, so a leaked secret should be changed, not only hidden.

**Reminders** via `alarms` + desktop `notifications`, with recurrence: daily, weekly, monthly, yearly, or a custom set of weekdays. Task titles can be left out of notifications (Settings → General → Reminders).

**Two screens** — the list fills the panel; an open note gets the whole panel too, and `←` or `Esc` takes you back. **Zen mode** (tasks only), collapsible sections (Today, To catch up, Done…), and per-note cursor resume — reopen a note and the caret is where you left it.

**Trash** — deleted notes stay in the trash until you delete them yourself; nothing expires automatically. Items older than 30 days can be removed with one button.

**Import / export** to JSON, with a backup snapshot taken automatically before any import so the operation is reversible.

**Readable typeface option.** Settings → Appearance lets you switch the whole interface from the system font to **Lexend**, a typeface designed for reading fluency — wider letter spacing and more distinct letter shapes, which can help with dyslexia, low vision and eye strain. The font ships inside the package (latin + latin-ext subsets, ~74 KB); nothing is ever fetched from a CDN, so switching it leaks no request.

**Bilingual UI** — English and Polish, 658 translated strings each. The language follows the browser, and so do the words quick capture understands: an English Firefox reads `tomorrow`, not `jutro`.

---

## Install from source

There is no addons.mozilla.org listing yet, so load it as a temporary extension:

```bash
git clone https://github.com/JarekTylerM/Mozilla-addon-AsideNote.git
cd Mozilla-addon-AsideNote
```

```bash
npm run build:dev   # → dist-dev/
```

1. Open `about:debugging#/runtime/this-firefox` in Firefox.
2. Click **Load Temporary Add-on…**
3. Select `dist-dev/manifest.json`.

This test build has its own add-on ID, so its notes are **separate** from an installed AsideNotes, and both can run side by side. It is called **AsideNotes DEV**, has an orange icon and a small DEV marker next to the security icon, and uses `Alt+Shift+D` / `Alt+Shift+A`. It is unloaded when Firefox closes.

Do not load `manifest.json` from the repo root while you use the installed add-on: it has the same ID, replaces the installed version and works on the same notes. The sidebar shows a warning if that happens.

To keep the test build installed permanently, sign it through AMO as a self-distributed add-on:

1. `npm run build:self` creates `asidenotes-dev-<version>.zip` and adds the version to `updates/asidenotes-dev.json`.
2. Upload the ZIP on AMO, choosing **On your own**, and download the signed `.xpi`.
3. Publish it as `asidenotes-dev-<version>.xpi` in a GitHub release tagged `dev-v<version>`, and commit the updates file to `main`. Installed copies then update themselves.

Every upload needs a higher `version` in `manifest.json`.

To build a distributable package:

```bash
npm install
node build.mjs      # → dist/ and asidenotes-<version>.zip
```

Requires **Firefox 120+** (`strict_min_version`).

**WorkStation** (company use): `npm run build:workstation` → `dist-workstation/`, a ZIP and its `.sha256`. Separate add-on ID and data, unminified code, notification titles hidden by default, and two settings an IT department can enforce. See [docs/SECURITY.md](docs/SECURITY.md), section 7.

**Chrome and Edge** (Manifest V3, Chrome/Edge 116+): `npm run build:chromium` → `dist-chromium/` and `asidenotes-chromium-<version>.zip`. The code is shared; browser differences live in [platform/chromium/](platform/chromium/README.md), which also covers publishing to Chrome Web Store and Edge Add-ons.

---

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Alt+Shift+Q` | Toggle the sidebar |
| `Alt+Shift+S` | Open quick capture |
| `Alt+G` | Note tags — search, toggle, or create one without leaving the keyboard |
| `Ctrl+F` | Find in the open note (`Enter` / `Shift+Enter` or `F3` walk the matches, `Esc` closes) |
| `Ctrl+B` / `Ctrl+I` / `Ctrl+U` | Bold / italic / underline |
| `Ctrl+Shift+X` | Strikethrough |
| ``Ctrl+` `` | Inline code |
| `Ctrl+K` | Insert link |
| `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` | Undo / redo / redo |
| `Ctrl+V` / `Ctrl+Shift+V` | Paste (Markdown becomes formatting) / paste as plain text |
| `Ctrl+S` | Save now (autosave runs anyway) |
| `Alt+↑` / `Alt+↓` | Move the block, list item or selection |
| `Tab` / `Shift+Tab` | Indent a list item or a line of code; next / previous table cell |
| `Enter` on an empty line | Leave a list, quote or table |
| Select text, then `` ` ``, `*` or `~` | Code, italic (again: bold), strikethrough |

The first two work browser-wide, so they can clash with another app or add-on. Change them in the sidebar: **Shortcuts** panel → **Change** → press the new combination (**Default** puts `Alt+Shift+Q` back). In Chrome and Edge, use `chrome://extensions/shortcuts`.

In quick capture, `Enter` adds the item; `Shift+Enter` adds it **and** opens it in the sidebar.

The full list lives in the sidebar: **Shortcuts** panel, with a search box that filters both tabs at once.

**Find in the note.** The browser's own `Ctrl+F` searches the page behind the sidebar, not the note, so the sidebar takes that shortcut over: a find bar above the toolbar counts the matches, walks them with `Enter` / `Shift+Enter` (or `F3`), and highlights them without touching the note — highlights go through the CSS Custom Highlight API, and where it is missing the current match is simply selected. Accents and case are ignored, so `lodz` finds `Łódź`. The search box above the list (`Alt+S`) stays what it was: it picks the note (title, body and tag names), while `Ctrl+F` finds the place inside it.

**Tags from the note.** `Alt+G` (or the `+ add tag` chip) opens one field that both searches and names: type, and the list narrows; press `Enter` on a name that does not exist yet and the tag is created and attached to the note on the spot. Arrows walk the list, `Enter` toggles a tag, `Esc` closes and hands focus back.

---

## Development

Vanilla ES modules, zero frameworks, no bundler. TypeScript is used as a *type checker over JavaScript* (`checkJs`, JSDoc annotations, per-file `// @ts-check`) — there is no `.ts` source and nothing is transpiled.

Three gates must be green before any change lands:

```bash
npm test           # plain Node — no test framework
npm run typecheck  # tsc --noEmit, strict, checkJs
node build.mjs     # minify + package
```

`tests/run.mjs` regenerates the `tests/*.mjs` mirrors from `scripts/*.js` on every run, so the suite always exercises current source. Those mirrors are gitignored — never edit them by hand.

### Random editor test

```bash
npm run test:fuzz                          # every browser found: Firefox, Edge, Chrome
npm run test:fuzz -- --seconds=300         # search longer
npm run test:fuzz -- --browser=firefox --seed=1381 --runs=1   # replay a failure
```

jsdom cannot edit text, so `npm test` misses bugs where typing, the browser, undo and tables meet. This test drives the real editor in a headless browser: it types, pastes, selects and undoes at random, and after every step checks that the document still has a valid shape. At the end of a run it also checks that saving keeps the text and that undoing everything and redoing it gives the same note. Run it after any change to `scripts/editor*.js` or `scripts/undo.js`.

It takes about 40 seconds and is separate from `npm test` because it needs an installed browser. The browser uses a temporary profile that is removed afterwards. Key presses are simulated, so check keyboard layouts and dead keys by hand.

### The real add-on in Firefox

```bash
npm run test:firefox                       # builds the WorkStation package and checks it
npm run test:firefox -- --shots=screens    # also saves screenshots
```

Installs the finished package in a headless Firefox and drives it with real key presses: quick capture, Markdown typing, tables, Polish characters, the password notice, reminders and the network block. Run it before every release.

### Previewing the sidebar outside Firefox

The sidebar needs `browser.*`, so opening `sidebar.html` as a file gives a blank screen. `tools/preview-server.mjs` serves the project and assembles `/preview-harness.html` on the fly: the same `sidebar.html` plus a stub for `browser.*` (storage in `localStorage`, strings from `_locales/pl`). Nothing is written to disk, so the package never sees it.

```bash
node tools/preview-server.mjs . 5199   # → http://localhost:5199/preview-harness.html
```

Layout, panels and editor behaviour are real; alarms, commands and anything else behind the stubbed API are not. Firefox remains the place to verify the extension itself.

### Layout

```
scripts/
  storage.js     ← the only module that touches browser.storage.local
  sanitize.js    ← the only definition of the tag/attribute whitelist
  notes.js       ← note model, list rendering, selection
  editor*.js     ← editor core, toolbar, slash menu, markdown, paste, tables
  app.js         ← sidebar bootstrap and shared state
  panel.js       ← settings, tags, trash, import/export
  policy.js      ← rules enforced by an IT department (read-only)
  secret-*.js    ← password and token detection, the notice bar
  parser.js      ← quick-capture natural-language parser (shared)
  quick-capture-*.js ← capture item factory, typing preview, syntax help (shared)
background.js    ← event page: alarms, notifications, commands
```

`storage.js` and `sanitize.js` are deliberate chokepoints. Persistence and sanitisation each have exactly one implementation; if you find yourself writing a second one, that's the bug.

### Data model

Notes carry a `schemaVersion` (currently **3**). `loadNotes()` migrates older data forward through `migrateNotes()` and re-persists it. Import runs through the same migration path, so a JSON export from an older version restores cleanly. Every load also passes through a defensive type-normalisation step that survives hand-edited storage.

---

## Security model

> Evaluating AsideNotes for company use? See **[docs/SECURITY.md](docs/SECURITY.md)** and **[docs/THREAT-MODEL.md](docs/THREAT-MODEL.md)** (Polish) — permissions, network isolation, residual risk and enterprise deployment, each claim with a way to verify it and guarded by `tests/security-surface.test.mjs`.

Content is sanitised **on write**, not only on import — so whatever reaches storage is already clean. `selectNote()` re-sanitises on read anyway, as defence in depth against storage tampering via devtools.

`sanitizeHTML()` parses into a detached `DOMParser` document (an `<img onerror=…>` never fires), then unwraps every tag outside the whitelist, keeping its cleaned content. Scripts, styles, frames and form controls are dropped together with what is inside them. The whitelist:

`P DIV BR SPAN H1 H2 H3 STRONG B EM I U S STRIKE UL OL LI BLOCKQUOTE CODE PRE A HR DETAILS SUMMARY TABLE THEAD TBODY TR TH TD`

Attributes are whitelisted per tag, so no `on*` handler can survive. `<a href>` is validated and forced to `rel`/`target`. Recursion depth is capped at 60 levels to keep hostile markup from overflowing the stack.

Hard limits (all in `sanitize.js`):

| Limit | Value |
|---|---|
| Note content | 50 KB (the panel warns from 90%) |
| Note title | 200 chars |
| Tag name | 50 chars |
| Paste (raw HTML, pre-sanitise) | 200 KB |
| Notes per import | 2 000 |
| Tags per import | 500 |

These exist for memory-safety and DoS reasons. Treat them as load-bearing.

---

## Contributing

Keep the three gates green. `npm test` does not cover the UI modules (`editor.js`, `notes.js`, `panel.js`, `app.js`): run `npm run test:fuzz` after editor changes and `npm run test:firefox` after any of them. Settings, drag and drop and the look itself still need a manual check. Visual rules: [docs/SIGNAL-NOISE.md](docs/SIGNAL-NOISE.md).

---

## License

Licensed under the **Mozilla Public License 2.0** — see [LICENSE](LICENSE).

The bundled **Lexend** typeface is © 2018 The Lexend Project Authors and is distributed under the **SIL Open Font License 1.1** — see [assets/fonts/OFL.txt](assets/fonts/OFL.txt). It is redistributed unmodified.

---

<details>
<summary><b>🇵🇱 Wersja polska</b></summary>

<br>

**Lekki notatnik w panelu bocznym przeglądarki.** Notatki i zadania z formatowaniem, zawsze o jeden skrót klawiszowy stąd — bez konta, bez serwera, bez telemetrii.

Wszystko, co napiszesz, zostaje w `browser.storage.local` na Twoim komputerze. Rozszerzenie deklaruje `data_collection_permissions: ["none"]` i prosi dokładnie o trzy uprawnienia: `storage`, `alarms`, `notifications`.

Co się zmieniło w kolejnych wersjach, zwykłymi słowami: [CHANGELOG.md](CHANGELOG.md).

## Funkcje

**Notatki i zadania na jednej liście.** Zadanie to notatka z terminem, opcjonalną godziną, przypomnieniem i regułą powtarzania. Notatkę można w każdej chwili zamienić w zadanie i z powrotem.

**Edytor rich-text** z menu ukośnika (`/`), skrótami markdown w locie i 17 komendami blokowymi: nagłówki, listy punktowane/numerowane/checklisty, listy zwijane, bloki kodu, cytaty, linki, tabele i pięć rodzajów callout (Notatka, Wskazówka, Ważne, Ostrzeżenie, Uwaga).

**Tabele.** Wpisz `| Pole | Typ |` i Enter albo wybierz „Tabela” z menu `/`. Tab przechodzi do następnej komórki, Enter schodzi niżej i dokłada wiersz, a w pustym wierszu wychodzi pod tabelę. Wkleisz też tabelę z Markdown, z innego programu i wynik SQL z tabulatorami. Pierwszy wiersz jest zawsze nagłówkiem.

**Wersja do firmy (WorkStation).** `npm run build:workstation` tworzy osobną paczkę z własnymi danymi, czytelnym kodem i ukrytymi tytułami w powiadomieniach. Szczegóły: [docs/SECURITY.md](docs/SECURITY.md), punkt 7.

**Szybkie dodawanie** z popupu na pasku narzędzi albo z panelu bocznego — jedno pole, które rozumie język naturalny, z podglądem tego, co zaraz powstanie:

| Wpisujesz | Dostajesz |
|---|---|
| `Kup mleko` | notatkę |
| `!Kup mleko` | zadanie |
| `!Zadzwoń do Ani jutro 15:00` | zadanie na jutro, 15:00 |
| `!Koncert 15 sierpnia o 19` | zadanie na 15 sierpnia, 19:00 |
| `!Fryzjer za 2 tygodnie o 10.30` | zadanie za dwa tygodnie, 10:30 (też `w przyszłym tygodniu`, `za miesiąc`) |
| `!Standup codziennie` | zadanie powtarzane codziennie |
| `!!Wypuść wydanie` | zadanie **ważne**, termin dziś |
| `!>Refaktor parsera` | zadanie **w trakcie**, termin dziś |
| `!!>Hotfix` | zadanie ważne **i** w trakcie naraz |
| `Pomysł na weekend #dom` | notatkę z tagiem **dom** — tag powstanie, jeśli go jeszcze nie ma |
| `!"wersja 1.10"` | zadanie z dosłownym tekstem: cudzysłów wyłącza szukanie dat i tagów |

Daty zależą od języka: polski rozpoznaje `jutro`, `dziś`/`dzisiaj`, `pojutrze`, `za 3 dni`, odmienione nazwy dni (`w środę`, `co wtorek`) i `DD.MM`; angielski — `tomorrow`, `today`, `in 3 days`, nazwy dni (`on friday`, `every tuesday`) i `MM/DD`. Niepoprawna data (`30.02`) lub godzina (`25:99`) **celowo nie jest dopasowywana** — fragment zostaje w tytule, żebyś zobaczył, że nie został zrozumiany. Podgląd mówi wtedy, dlaczego. To lepsze niż ciche zrozumienie źle. Notatka z datą w treści (`spacer jutro`) dostaje podpowiedź, że `!` zrobi z niej zadanie.

Ta sama składnia działa w **tytule otwartej notatki**: linia pod tytułem pokazuje, co zapisze Enter (`jutro o 18:00 · #dom`). Nic się nie zmienia, dopóki nie wciśniesz Entera, a to, co już było w tytule, zostaje dosłownie.

**Tagi** z kolorami, filtrowaniem i wyszukiwaniem po tytułach i treści.

**Podpowiedź o haśle.** Tekst, który wygląda na hasło, token lub klucz, dostaje spokojny pasek pod notatką: „Ukryj” zamienia go na kropki, „Zostaw” chowa pasek. Rozpoznawanie działa lokalnie i niczego nie blokuje. Notatki nie są szyfrowane, więc ujawnione hasło trzeba zmienić, a nie tylko ukryć.

**Przypomnienia** przez `alarms` + powiadomienia systemowe, z powtarzaniem: codziennie, co tydzień, co miesiąc, co rok lub we własnym zestawie dni tygodnia. Tytuły zadań można ukryć w powiadomieniach (Ustawienia → Ogólne → Przypomnienia).

**Dwa ekrany** — lista wypełnia panel; otwarta notatka też dostaje cały panel, a `←` lub `Esc` wraca na listę. **Tryb zen** (tylko zadania), zwijane sekcje (Dziś, Do nadrobienia, Zrobione…) oraz wznawianie pozycji kursora — otwierasz notatkę i karetka stoi tam, gdzie ją zostawiłeś.

**Kosz** — usunięte notatki zostają w koszu, dopóki sam ich nie usuniesz; nic nie wygasa automatycznie. Wpisy starsze niż 30 dni można usunąć jednym przyciskiem.

**Import / eksport** do JSON. Przed każdym importem automatycznie zapisywana jest migawka danych, więc operacja jest odwracalna.

**Dwujęzyczny interfejs** — polski i angielski, po 658 przetłumaczonych ciągów. Język bierze się z przeglądarki, także słowa w szybkim dodawaniu: angielski Firefox zrozumie `tomorrow`, ale nie `jutro`.

## Instalacja ze źródeł

Wtyczki nie ma jeszcze na addons.mozilla.org, więc załaduj ją tymczasowo:

```bash
npm run build:dev   # → dist-dev/
```

1. Otwórz `about:debugging#/runtime/this-firefox`.
2. Kliknij **Załaduj tymczasowy dodatek…**
3. Wskaż `dist-dev/manifest.json`.

Ta wersja testowa ma własny identyfikator, więc jej notatki są **oddzielone** od zainstalowanego AsideNotes i obie mogą działać naraz. Nazywa się **AsideNotes DEV**, ma pomarańczową ikonę, mały znacznik DEV obok ikony bezpieczeństwa oraz skróty `Alt+Shift+D` / `Alt+Shift+A`. Znika po zamknięciu Firefoksa.

Nie ładuj `manifest.json` z katalogu głównego, gdy używasz zainstalowanego dodatku: ma ten sam identyfikator, zastępuje zainstalowaną wersję i pracuje na tych samych notatkach. Panel boczny ostrzeże, jeśli tak się stanie.

Aby mieć wersję testową zainstalowaną na stałe, podpisz ją w AMO jako dodatek dystrybuowany samodzielnie:

1. `npm run build:self` tworzy `asidenotes-dev-<wersja>.zip` i dopisuje wersję do `updates/asidenotes-dev.json`.
2. Wyślij ZIP na AMO, wybierając **Na własną rękę**, i pobierz podpisany plik `.xpi`.
3. Opublikuj go jako `asidenotes-dev-<wersja>.xpi` w wydaniu GitHuba z tagiem `dev-v<wersja>`, a plik aktualizacji zacommituj do `main`. Zainstalowane kopie zaktualizują się same.

Każde wysłanie wymaga wyższego `version` w `manifest.json`.

Paczka do dystrybucji: `npm install && node build.mjs`.

Wymaga **Firefoksa 120+**.

**Chrome i Edge** (Manifest V3, Chrome/Edge 116+): `npm run build:chromium` → `dist-chromium/` i `asidenotes-chromium-<wersja>.zip`. Kod jest wspólny; różnice przeglądarek są w [platform/chromium/](platform/chromium/README.md), tam też publikacja w Chrome Web Store i Edge Add-ons.

## Skróty klawiszowe

| Skrót | Działanie |
|---|---|
| `Alt+Shift+Q` | Pokaż/ukryj panel boczny |
| `Alt+Shift+S` | Otwórz szybkie dodawanie |
| `Alt+G` | Tagi notatki: szukaj, przypnij albo utwórz nowy |
| `Ctrl+F` | Szukaj w otwartej notatce (`Enter` / `Shift+Enter` albo `F3` przeskakuje, `Esc` zamyka) |
| `Ctrl+B` / `Ctrl+I` / `Ctrl+U` | Pogrubienie / kursywa / podkreślenie |
| `Ctrl+Shift+X` | Przekreślenie |
| ``Ctrl+` `` | Kod w linii |
| `Ctrl+K` | Wstaw link |
| `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` | Cofnij / ponów / ponów |
| `Ctrl+V` / `Ctrl+Shift+V` | Wklej (Markdown zamienia się w formatowanie) / wklej czysty tekst |
| `Ctrl+S` | Zapisz teraz (autozapis i tak działa) |
| `Alt+↑` / `Alt+↓` | Przenieś blok, punkt listy albo zaznaczenie |
| `Tab` / `Shift+Tab` | Wcięcie punktu listy lub linii kodu; następna / poprzednia komórka tabeli |
| `Enter` w pustej linii | Wyjście z listy, cytatu lub tabeli |
| Zaznacz tekst, potem `` ` ``, `*` albo `~` | Kod, pochylenie (drugi raz: pogrubienie), przekreślenie |

Dwa pierwsze działają w całej przeglądarce, więc mogą kolidować z inną aplikacją albo dodatkiem. Zmienisz je w panelu: **Skróty** → **Zmień** → naciśnij nową kombinację (**Domyślny** przywraca `Alt+Shift+Q`). W Chrome i Edge służy do tego `chrome://extensions/shortcuts`.

W szybkim dodawaniu `Enter` dodaje element, a `Shift+Enter` dodaje **i** otwiera go w panelu.

## Rozwój

Czyste moduły ES, zero frameworków, bez bundlera. TypeScript służy jako *sprawdzacz typów nad JavaScriptem* (`checkJs`, adnotacje JSDoc, `// @ts-check` per plik) — nie ma źródeł `.ts` i nic nie jest transpilowane.

Trzy bramki muszą być zielone przed każdą zmianą:

```bash
npm test           # testy w czystym Node — bez frameworka testowego
npm run typecheck  # tsc --noEmit, strict, checkJs
node build.mjs     # minifikacja + paczka
```

Po zmianie w edytorze uruchom też test losowy: `npm run test:fuzz`. Przez około 40 sekund pisze, wkleja i cofa na chybił trafił w Firefoksie, Edge i Chrome (tych, które są zainstalowane), a po każdym kroku sprawdza, czy notatka jest cała. Znaleziony błąd podaje razem z poleceniem, które go powtarza.

`tests/run.mjs` przy każdym uruchomieniu regeneruje mirrory `tests/*.mjs` z `scripts/*.js`, więc suite zawsze testuje aktualne źródła. Mirrory są w `.gitignore` — nigdy ich nie edytuj ręcznie.

`storage.js` i `sanitize.js` to celowe wąskie gardła. Persystencja i sanityzacja mają dokładnie po jednej implementacji; jeśli piszesz drugą — to jest ten bug.

## Model bezpieczeństwa

> Ocena do użytku w firmie: **[docs/SECURITY.md](docs/SECURITY.md)** i **[model zagrożeń](docs/THREAT-MODEL.md)** — uprawnienia, izolacja od sieci, ryzyko rezydualne i wdrożenie przez polityki Firefoksa; każde twierdzenie ze sposobem weryfikacji.

Treść jest sanityzowana **przy zapisie**, nie tylko przy imporcie — dane w storage są zawsze czyste. `selectNote()` sanityzuje ponownie przy odczycie, jako defense-in-depth na wypadek manipulacji storage przez devtools.

`sanitizeHTML()` parsuje w odłączonym dokumencie `DOMParser` (`<img onerror=…>` nigdy nie wystrzeli), a znaczniki spoza białej listy rozpakowuje, zostawiając ich oczyszczoną treść. Skrypty, style, ramki i pola formularzy znikają razem z zawartością. Atrybuty są na białej liście per tag, więc żaden handler `on*` nie przejdzie. Głębokość rekurencji ograniczona do 60 poziomów.

Twarde limity (`sanitize.js`): treść 50 KB, tytuł 200 znaków, nazwa tagu 50 znaków, wklejanie 200 KB, import 2 000 notatek / 500 tagów. Istnieją z powodów pamięciowych i anty-DoS, więc nie podnoś ich bez powodu. O zbliżaniu się do limitu treści panel uprzedza od 90%.

## Współtworzenie

Trzymaj trzy bramki zielone. `npm test` nie obejmuje modułów interfejsu (`editor.js`, `notes.js`, `panel.js`, `app.js`): po zmianach w edytorze uruchom `npm run test:fuzz`, a po zmianie któregokolwiek z nich `npm run test:firefox`, który instaluje gotową paczkę w Firefoksie i obsługuje ją klawiszami. Ustawienia, przeciąganie i sam wygląd trzeba nadal obejrzeć ręcznie. Zasady wyglądu: [docs/SIGNAL-NOISE.md](docs/SIGNAL-NOISE.md).

## Licencja

Na licencji **Mozilla Public License 2.0** — zobacz [LICENSE](LICENSE).

</details>
