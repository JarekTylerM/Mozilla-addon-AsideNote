# AsideNotes WorkStation — model zagrożeń

Uzupełnienie [karty bezpieczeństwa](SECURITY.md) dla osoby, która ocenia
dodatek przed dopuszczeniem do użytku. Karta mówi, **co** dodatek robi. Tu
jest, **przed czym** chroni, przed czym nie, i jak to sprawdzić samodzielnie.

## 1. Co chronimy

| Zasób | Dlaczego jest wrażliwy |
|---|---|
| Treść i tytuły notatek | mogą zawierać nazwy klientów, systemów, fragmenty logów |
| Sekrety wklejone przez pomyłkę | hasło lub token w notatce działa tak samo jak na kartce |
| Sesja przeglądarki użytkownika | dodatek nie może stać się drogą do otwartych stron |
| Dostępność notatek | to pamięć robocza; ich utrata zatrzymuje pracę |

## 2. Przepływ danych

```
 klawiatura, schowek ─┐
 plik importu (JSON) ─┼─► sanityzacja ─► storage.local (profil Firefoksa, jawny tekst)
                      │   sanitize.js          │
                      │                        ├─► panel i okienko dodawania (ponowna sanityzacja)
                      │                        ├─► powiadomienie systemowe (bez tytułów)
 polityka IT ─────────┘                        ├─► schowek (na żądanie)
 (tylko do odczytu)                            └─► plik eksportu JSON (na żądanie, można zablokować)

 Sieć: brak. Strony i karty: brak dostępu w obie strony.
```

## 3. Granice zaufania

| Granica | Kto jest po drugiej stronie | Co ją trzyma |
|---|---|---|
| strona WWW ↔ dodatek | każda odwiedzana strona | brak uprawnień do stron, skryptów w stronach i zasobów dla stron |
| schowek → notatka | dowolna strona, mail, dokument | biała lista tagów i atrybutów, CSP |
| plik importu → dane | plik od innej osoby | limity, walidacja każdego pola, ta sama sanityzacja |
| dodatek → sieć | — | `connect-src 'none'`, brak kodu sieciowego |
| dodatek → system | inne programy na stacji | **nic**: poza zasięgiem dodatku |

## 4. Zagrożenia

Ocena: szansa i skutek przy obecnych zabezpieczeniach.

| # | Zagrożenie | Zabezpieczenie | Zostaje |
|---|---|---|---|
| 1 | Użytkownik zapisuje hasło lub token | lokalne rozpoznawanie i „Ukryj”, ostrzeżenie w ustawieniach | **średnie**: to podpowiedź, nie blokada; nietypowego hasła bez etykiety nie rozpozna |
| 2 | Program albo osoba z dostępem do profilu czyta notatki | BitLocker, blokada stacji, uprawnienia konta — po stronie firmy | **średnie**: notatki są niezaszyfrowane |
| 3 | Tytuł zadania widać na ekranie blokady | w WorkStation tytuły ukryte domyślnie, IT może to wymusić | niskie |
| 4 | Złośliwa treść ze schowka lub importu uruchamia kod (XSS) | sanityzacja przy zapisie i odczycie, CSP bez `unsafe-inline` dla skryptów, test pilnujący każdego `innerHTML` | niskie |
| 5 | Podmieniona aktualizacja | brak własnego adresu aktualizacji, podpis Mozilli, SHA-256, przypięcie wersji przez IT | niskie, jeśli IT przypina wersję |
| 6 | Link w notatce prowadzi do fałszywej strony | tylko `http(s)`, `mailto`, `tel`; adres widać po najechaniu | niskie: jak link w mailu |
| 7 | Kopia JSON zostaje na dysku lub udziale | `disableExport` w polityce | niskie po włączeniu |
| 8 | Dane zostają dłużej, niż pozwala polityka | ręczne czyszczenie kosza | **do ustalenia**: dodatek nic nie usuwa sam |
| 9 | Utrata notatek (błąd, odinstalowanie) | kosz, cofanie, kopia przed importem, eksport, testy losowe edytora | niskie |

Poza zakresem: złośliwe oprogramowanie na zalogowanym koncie, administrator
stacji i błędy samego Firefoksa. Przed nimi żaden dodatek nie obroni swoich
danych.

## 5. Co wolno zapisywać — propozycja zasad

| Dane | W notatkach |
|---|---|
| zadania, przypomnienia, własne notatki robocze | tak |
| kod, konfiguracja i logi **po usunięciu** sekretów i danych osobowych | tak |
| numery zgłoszeń, nazwy systemów | tak, jeśli nie zabrania tego polityka firmy |
| dane osobowe klientów | tylko zgodnie z polityką firmy |
| hasła, tokeny, klucze, kody dostępu | nie — od tego jest menedżer haseł |

## 6. Gdy sekret jednak trafi do notatki

1. **Zmień sekret** w systemie, którego dotyczy. Ukrycie w notatce nie cofa
   tego, że był zapisany.
2. Kliknij „Ukryj” albo usuń wpis, a potem usuń go też z kosza.
3. Usuń kopie JSON zrobione w tym czasie. Kopia sprzed importu znika po
   cofnięciu importu albo przy następnym imporcie.
4. Zgłoś zdarzenie według zasad firmy.

## 7. Jak sprawdzić samodzielnie

| Pytanie | Polecenie lub miejsce |
|---|---|
| Czy paczka pochodzi z tych źródeł? | `npm run build:workstation` na wskazanym commicie i porównanie `.sha256` |
| Jakie ma uprawnienia i CSP? | `dist-workstation/manifest.json` |
| Czy coś się zmieniło w powierzchni ataku? | `npm test` (plik `tests/security-surface.test.mjs`) |
| Czy zachowuje się tak w prawdziwym Firefoksie? | `npm run test:firefox`: instaluje gotową paczkę i sprawdza m.in. blokadę sieci, powiadomienia i usuwanie hasła |
| Czy edytor nie gubi treści? | `npm run test:fuzz` |
| Czy zależności są bezpieczne? | `npm audit`; w paczce nie ma żadnych |
| Czy łączy się z siecią? | `about:debugging` → Zbadaj → Sieć podczas pracy |

Kod w paczce WorkStation nie jest zminifikowany, więc da się go czytać
i porównać ze źródłami plik po pliku.

## 8. Czego nie sprawdzono

- Dodatek nie przeszedł niezależnego testu penetracyjnego.
- Zasady IT (`disableExport`, `forcePrivateNotifications`) mają testy kodu,
  ale nie były jeszcze uruchomione na stacji z prawdziwym `policies.json`.
  Warto to zrobić w pilotażu.
- Rozpoznawanie sekretów ma testy na typowych formatach, bez pomiaru
  skuteczności na prawdziwych danych.

## 9. Wydanie nowej wersji

1. Zmiana trafia do `main` przez pull request.
2. Zielone: `npm test`, `npm run typecheck`, `npm run test:fuzz`,
   `npm run test:firefox`, `npm audit`.
3. `npm run build:workstation`; numer commita i SHA-256 idą do opisu wydania.
4. Podpis w AMO, a potem przekazanie podpisanego `.xpi` działowi IT.
5. Każda zmiana uprawnień, CSP lub zasad IT wymaga ponownej oceny. Pilnuje
   tego `tests/security-surface.test.mjs`.
