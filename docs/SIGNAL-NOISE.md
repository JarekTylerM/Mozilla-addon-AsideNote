# Sygnał i szum — zasady wyglądu

Panel ma około 300 px szerokości i jest stale na widoku. Jeśli wszystko
przyciąga wzrok, nic nie przyciąga. Każdy element ma więc **jeden poziom
uwagi**, a wyróżnienie trzeba uzasadnić.

## Poziomy

| Poziom | Kiedy | Co tu należy | Środki |
|---|---|---|---|
| **Alarm** | możesz coś stracić albo ujawnić | wykryte hasło, błąd zapisu | ramka, tło, przycisk; nigdy nieprzygaszany |
| **Teraz** | zmienia to, co robisz w tej chwili | zadanie w trakcie, termin, który minął, gwiazdka | jeden środek na znaczenie |
| **Treść** | po to otwierasz panel | tytuły, tekst notatki, pola do odhaczenia | `--text`, bez koloru |
| **Tło** | pomaga się odnaleźć | nagłówki sekcji, liczniki, tagi, zwykłe daty, ikony | `--text-3`, bez wypełnień |

## Jeden kolor, jedno znaczenie

| Token | Znaczy | Tylko tu |
|---|---|---|
| `--gold` | ważne, oznaczone przez użytkownika | gwiazdka: lista, nagłówek, menu |
| `--now` | nad tym pracuję | wiersz i symbol „w trakcie” |
| `--callout-warning-*` | uwaga, ryzyko | pasek o haśle, pełna pamięć, ramka „Ostrzeżenie” |
| `--danger` | błąd albo nieodwracalne działanie | komunikaty błędów, usuwanie |
| kolor tagu | kategoria, nigdy ważność | na liście tylko kropka |

## Reguły

1. **Ten sam stan zawsze wygląda tak samo.** Piąta gwiazdka nie blednie
   dlatego, że są już cztery. Gdy wyróżnień jest za dużo, wyciszamy
   dekoracje, a nie znaczenia.
2. **Kolor nigdy nie jest jedynym nośnikiem.** „W trakcie” ma też pasek
   i pogrubienie, „ważne” ma kształt gwiazdki, tag ma nazwę.
3. **Pogrubiony tytuł na liście** ma tylko zadanie w trakcie.
4. **Zaległości bez czerwieni.** Kontrast i grubość wystarczą. Kolor alarmu
   zniechęca do otwierania listy.
5. **Tło też musi być czytelne:** tekst co najmniej 4,5:1, ikony, ramki pól
   i symbole co najmniej 3:1, w obu motywach.
6. **Bez przełącznika intensywności.** To jeszcze jedna decyzja i drugi zestaw
   wyglądu do utrzymania. Do mocniejszego wyciszenia służy tryb zen.

## Czego nie wyciszać

Pola szybkiego dodawania, tytułów, pól do odhaczenia, obwódki fokusu
klawiatury, aktywnego filtra, błędu zapisu i ostrzeżenia o haśle.

## Zanim dodasz wyróżnienie

1. Do którego poziomu należy? Jeśli do tła, nie potrzebuje wyróżnienia.
2. Czy to znaczenie ma już swój kolor? Użyj go. Jeśli nie, spróbuj najpierw
   kontrastu, grubości albo odstępu.
3. Czy widać je bez rozróżniania barw?

Kolorów `--gold` i `--now` pilnuje `tests/signal-noise.test.mjs`: nowe
użycie nie przejdzie testów, dopóki nie trafi na listę razem z powodem.
