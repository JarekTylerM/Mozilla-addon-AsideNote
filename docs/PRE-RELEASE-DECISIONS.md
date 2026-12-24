# Decyzje przed wydaniem

Rzeczy, których nie rozstrzygnie kod. Po decyzji wpisz ją w wierszu
„Decyzja” razem z datą.

## 1. ID wersji WorkStation — nieodwracalne

**Teraz:** `asidenotes-tyler-workstation@addons.mozilla.org`
(`WORKSTATION_ADDON_ID` w `build-dev-manifest.mjs`).

Firefox wiąże notatki z ID. Po podpisaniu i zainstalowaniu zmiana ID oznacza
osobny dodatek z pustymi notatkami; dane trzeba by przenieść eksportem.

**Decyzja:** _(do uzupełnienia)_

## 2. Podpis i dostarczanie WorkStation

Zwykły Firefox instaluje na stałe tylko dodatki podpisane przez Mozillę.
Wczytany przez `about:debugging` znika po zamknięciu przeglądarki.

- **A. AMO, „Na własną rękę”** (zalecane): Mozilla podpisuje plik, nie ma go
  w publicznym katalogu, a rozdaje go dział IT.
- **B. Publiczny wpis w AMO:** każdy może zainstalować, aktualizuje Mozilla.

**Decyzja:** _(do uzupełnienia)_

## 3. Czas przechowywania notatek

Nic nie usuwa się samo i to świadoma decyzja (kosz bez cichego kasowania).
Polityka firmy może jednak wymagać usuwania po określonym czasie. Pytanie do
działu bezpieczeństwa, zanim powstanie kod.

**Decyzja:** _(do uzupełnienia)_

## 4. Numer wersji

`manifest.json` ma `1.0.1`, a CHANGELOG opisuje `1.1` w przygotowaniu.
AMO wymaga wyższego numeru przy każdym wysłaniu.

**Decyzja:** _(do uzupełnienia)_

## 5. Polityka prywatności w AMO

AMO prosi o nią także przy braku zbierania danych. Propozycja:

> AsideNotes nie zbiera ani nie przesyła żadnych danych użytkownika. Notatki
> i ustawienia pozostają w pamięci przeglądarki na urządzeniu użytkownika.
> Dodatek nie łączy się z żadnym serwerem.

> AsideNotes does not collect or transmit any user data. Notes and settings
> remain in the browser's storage on the user's device. The add-on does not
> connect to any server.

**Decyzja:** _(do uzupełnienia)_

## 6. Opis i zrzuty ekranu do AMO

Potrzebne tylko przy publicznym wpisie. Zrzuty z prawdziwego Firefoksa zrobi
`npm run test:firefox -- --shots=zrzuty`. Dane na nich są zmyślone.

**Decyzja:** _(do uzupełnienia)_
