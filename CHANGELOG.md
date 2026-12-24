# Co nowego w AsideNotes

Tu po kolei zapisujemy, co się zmienia w dodatku. Zwykłymi słowami — tak,
żeby każdy wiedział, co może teraz zrobić, bez czytania instrukcji.

<!--
  Jak dopisywać (dla autora):
  - Jedna zmiana = jeden punkt. Najpierw krótko CO (pogrubione), potem JAK
    tego użyć, najlepiej na przykładzie z życia („Kup mleko”, nie „node”).
  - Bez słów technicznych: zamiast „blockquote” — „cytat”, zamiast
    „handler”, „parser”, „storage” — opisz, co widzi użytkownik.
  - Bez form „zrobiłeś/zrobiłaś”: pisz „zrób”, „możesz”, „widać”.
  - Sekcje: Nowe / Wygodniej / Naprawione. Pustą sekcję usuń.
  - Zmiany widoczne tylko w wersji testowej (DEV) i w budowaniu paczek
    nie trafiają tutaj.
-->

## Wersja 1.1 — w przygotowaniu

### Nowe

- **Tabele.** Napisz `| Pole | Typ |` i wciśnij Enter albo wybierz „Tabela”
  z menu `/`. Tab przechodzi do następnej komórki, Enter schodzi niżej
  i dokłada wiersz, a Enter w pustym wierszu wychodzi pod tabelę. Pasek na
  dole dodaje i usuwa wiersze oraz kolumny. Tabelę możesz też wkleić:
  z ClickUp, Excela, Markdown albo prosto z wyniku zapytania SQL.

- **Uprzedzenie o długiej notatce.** Gdy notatka zbliża się do 50 KB, zobaczysz
  to pod nią, zanim cokolwiek przestanie się zapisywać.

- **Podpowiedź przy wklejonym haśle.** Zdarzy się wkleić hasło albo klucz
  razem z resztą tekstu? Pod notatką pojawi się spokojny pasek. „Ukryj”
  zamieni hasło na kropki (Ctrl+Z cofa), „Zostaw” schowa pasek. Nic nie jest
  blokowane i nic nie opuszcza komputera.

- **Powiadomienia bez tytułów.** W Ustawieniach → Ogólne → Przypomnienia
  zaznacz „Nie pokazuj tytułów zadań w powiadomieniach”. Przypomnienie nadal
  przyjdzie, ale nikt obok nie przeczyta, czego dotyczy.

- **Szukanie w notatce.** Otwórz notatkę i wciśnij Ctrl+F (albo Alt+F).
  Wpisz słowo — każde miejsce, w którym występuje, podświetli się na żółto.
  Strzałkami ↑ ↓ obok pola (albo Enterem) przeskakujesz między nimi.
  Gdy słowa nie ma, pole zrobi się czerwone.

- **Przesuwanie kawałków notatki myszką.** Podjedź myszką do lewego brzegu
  notatki i chwilę poczekaj — pojawi się mały uchwyt z kropkami ⠿. Złap go
  i przeciągnij akapit w inne miejsce. Tak samo przeniesiesz:
  - jeden punkt listy — uchwyt tuż przed kropką punktu,
  - całą listę naraz — uchwyt przy samym brzegu notatki,
  - kilka akapitów naraz — najpierw je zaznacz,
  - tekst do środka cytatu albo z cytatu na zewnątrz.

  Wolisz klawiaturę? Alt+↑ i Alt+↓ robią to samo. Uchwyt przeszkadza? Wyłącz
  go w Ustawieniach → Wygląd.

- **Poranne podsumowanie.** Codziennie o 9:00 pojawi się jedno przypomnienie:
  co masz na dziś (zadania bez konkretnej godziny) i co czeka do nadrobienia.
  Można je wyłączyć w Ustawieniach → Ogólne.

- **Przycisk „Na jutro”.** Gdy termin zadania wypada dziś albo już minął,
  obok daty pojawia się „Na jutro” — jedno kliknięcie przesuwa zadanie
  na następny dzień.

- **Łatwiejsze tagi.** Alt+G otwiera tagi otwartej notatki. Wpisz kilka liter,
  żeby znaleźć tag, albo wpisz nową nazwę i wciśnij Enter — tag powstanie od
  razu i przypnie się do notatki.

- **Własne skróty do otwierania dodatku.** Jeśli skrót, który otwiera
  AsideNotes, gryzie się z inną aplikacją, zmień go: Ustawienia → Skróty →
  „Zmień”, a potem wciśnij nową kombinację. „Domyślny” przywraca poprzednią.
  Na górze zakładki Skróty jest też wyszukiwarka — wpisz np. „tag”.

- **Kiedy była ostatnia kopia zapasowa.** W Ustawieniach → Ogólne, przy
  przycisku eksportu, widać np. „Ostatni eksport: 12 dni temu”. Łatwiej
  pamiętać, żeby od czasu do czasu zrobić kopię notatek.

- **Daty i godziny tak, jak się mówi.** W szybkim dodawaniu działają teraz
  także „!kino jutro o 18”, „!fryzjer o 10.30”, „!koncert 15 sierpnia”,
  „!spacer za 2 tygodnie” i „w przyszłym tygodniu”. Po angielsku: „5pm”,
  „Aug 15”, „in two weeks”, „next week”.

- **Termin wpisany w tytule.** W otwartym zadaniu dopisz w tytule np.
  „jutro o 18 #dom” — pod tytułem zobaczysz, co się zmieni, a Enter to
  zapisze. Wyjście z pola niczego nie zmienia. W notatce tak samo dodasz
  tag, a „!” na początku tytułu zamieni ją w zadanie.

- **Kod wkleja się jako kod.** Ustawienia, polecenia czy kawałek programu
  — z czatu, edytora, ClickUp albo maila w Outlooku — trafiają do bloku kodu:
  linia pod linią, bez klikalnych linków w środku.

- **Kopiowanie do ClickUp i Outlooka.** Skopiowana notatka zachowuje tam
  pogrubienie, kod linia po linii, kratki listy zadań (☐ ☑), opis wyróżnienia
  („Notatka:”, „Wskazówka:”) i treść rozwijanego bloku. W ClickUp także
  nagłówki i przekreślenie. Skopiowana z powrotem do notatki wraca do
  pierwotnej postaci.

### Wygodniej

- **Markdown działa tak, jak go piszesz.** `- [ ] zadanie` od razu daje pole
  do odhaczenia, ```` ```js ```` i Enter otwiera blok kodu, a `> [!TIP]` ramkę.
  Doszły też `+ `, `1) ` i `#### `.

- **Zaznacz i wciśnij znak.** Zaznaczony tekst + `` ` `` daje kod, + * pochylenie,
  + ** pogrubienie, + ~ przekreślenie. Wcześniej znak kasował zaznaczenie.

- **Łatwiej wyjść z cytatu.** Wystarczy Enter w pustej linii, jak w liście.
  Strzałka w dół wychodzi też z cytatu, kodu i tabeli na końcu notatki.

- **Od razu widać, co ważne.** Złota jest już tylko gwiazdka. Zadanie
  „w trakcie” ma zielony pasek i jako jedyne pogrubiony tytuł, a data, która
  minęła, jest wyraźniejsza. Tagi na liście to teraz mała kolorowa kropka
  z nazwą, więc nie odciągają wzroku od tytułów.

- **Spokojniejszy wygląd.** Lista nie jest już pocięta na paski: wpisy
  grupują odstępy, a tytuły i tagi stoją w jednej linii. Na tytuł jest też
  więcej miejsca. Ramki w notatkach (np. „Ostrzeżenie”) mają polskie podpisy
  i zwykłe pismo zamiast pochyłego, a w ciemnym motywie widać wreszcie
  ptaszek przy odhaczonym punkcie.

- **Kosz niczego sam nie wyrzuca.** Usunięta notatka albo zadanie zostaje
  w koszu, dopóki tego nie usuniesz. Wcześniej wpisy znikały po 30 dniach,
  a przy więcej niż 50 najstarszy przepadał od razu. Stare wpisy usuniesz
  jednym przyciskiem: Ustawienia → Kosz → „Usuń starsze niż 30 dni”.

- **Długie sekcje listy są krótsze.** Gdy w sekcji jest dużo wpisów, widać
  pierwsze 7 i przycisk „Pokaż jeszcze”. Nic nie znika: licznik przy nazwie
  sekcji pokazuje wszystko, a wyszukiwanie znajduje także schowane wpisy.
  „Dziś” zawsze widać w całości.

- **Uporządkowane ustawienia.** Zamiast jednej długiej strony są cztery
  zakładki: Ogólne (prywatność, kopia zapasowa, przypomnienia, przewodnik,
  kosz), Wygląd, Tagi i Skróty. Nic nie jest już schowane w zwijanych
  sekcjach, a informacja o prywatności stoi na samej górze.

- **Mniej przełączników.** Pasek formatowania ustawiasz jednym wyborem:
  Ukryty, Podstawowy albo Pełny. Ikony w nagłówku notatki wybierasz
  kliknięciem, a podgląd od razu pokazuje, jak to będzie wyglądać.

- **Krótszy przewodnik.** 4 lekcje zamiast 7, z prostszymi przykładami.
  Wszystkie znajdziesz w Ustawieniach → Ogólne → Przewodnik.

- **Szybsze listy i nagłówki.** Wpisz „- ” albo „1. ” na początku linii,
  a zamieni się w punkt listy. „## ” zrobi z niej nagłówek. Działa także
  w linii, w której jest już tekst.

- **Z tytułu prosto do treści.** Enter w polu tytułu przenosi do pisania
  treści notatki.

- **Cofnij po zmianach z tytułu.** Gdy Enter w tytule ustawi termin, tag
  albo zamieni notatkę w zadanie, na dole pojawi się „Cofnij” — jedno
  kliknięcie przywraca wszystko, jak było.

- **Okienko szybkiego dodawania pamięta tekst.** Zamknięte przypadkiem
  (Esc albo kliknięcie obok) okienko przy następnym otwarciu pokaże to, co
  było wpisane — zaznaczone, więc pisanie od nowa po prostu je zastąpi.
  Po dodaniu wpisu przez chwilę widać „✓ Zadanie dodane”.

- **Podgląd mówi, czego nie użył.** Gdy w szybkim dodawaniu wpiszesz
  „25:00” albo „30.02”, pod podglądem pojawi się, że ten fragment zostaje
  w tytule. A przy notatce z datą („spacer jutro”) — że „!” na początku
  zrobi z niej zadanie z terminem.

- **Wklejanie bez formatowania.** Ctrl+Shift+V wkleja sam tekst — bez
  kolorów, czcionek i ramek ze strony, z której kopiujesz.

- **Alt+F nie zamyka już notatki.** W otwartej notatce otwiera szukanie
  w treści. Na liście notatek dalej otwiera filtry.

- **Spokojniejszy wygląd.** Pasek szukania i uchwyt do przesuwania są
  stonowane i pojawiają się tylko wtedy, gdy są potrzebne — nic nie mruga
  ani nie skacze przy zwykłym pisaniu.

- **Tryb zen zaczyna od dzisiaj.** Najpierw widać to, co jest na dziś,
  a rzeczy do nadrobienia są pod spodem.

- **Wiadomo, dokąd trafił nowy wpis.** Gdy dodasz „!basen jutro”, a sekcja
  „Jutro” jest zwinięta, pod polem pojawi się na chwilę „✓ Zadanie dodane —
  jest w sekcji „Jutro””, a nagłówek sekcji mignie.

- **Kalendarz czytelny dla czytnika ekranu.** Każdy dzień ma pełną datę,
  np. „wtorek, 17 listopada 2026”, a strzałki mają podpisy „Poprzedni
  miesiąc” i „Następny miesiąc”.

- **Prostsze słowa w skrótach klawiszowych:** „pasek narzędzi” zamiast
  „toolbar” i „pole szybkiego dodawania” zamiast „capture”.

- **Spokojne potwierdzenie po odhaczeniu zadania.** Na dole na chwilę
  pojawi się „✓ Ukończone” z przyciskiem Cofnij. Przy zadaniu, które się
  powtarza, od razu widać, kiedy wróci, np. „następne: wt., 24 lis”.

- **Więcej czasu na Cofnij i skrót Ctrl+Z.** Pasek z Cofnij zostaje na
  8 sekund. Na liście wystarczy Ctrl+Z, żeby cofnąć usunięcie, odhaczenie
  albo zmiany z tytułu. W tekście Ctrl+Z dalej cofa pisanie.

- **Spokojniejsze dymki z podpowiedzią.** Dymek pojawia się, gdy
  zatrzymasz kursor na przycisku, a nie gdy tylko przez niego przejeżdżasz.
  Jeśli już jest widoczny, przy szybkim przesuwaniu po pasku stoi w miejscu
  i miękko przechodzi do przycisku, przy którym się zatrzymasz. Z klawiatury
  (Tab) podpowiedź pojawia się od razu.

- **Przewodnik i skróty bez żargonu programistów.** Zamiast „fokus”,
  „składnia”, „popup” czy „kod inline” jest „przejdź do”, „okno szybkiego
  dodawania” i „kod w tekście”. Zostały pojęcia znane z pracy biurowej:
  formatowanie, wcięcie, Nagłówek 1, Markdown. Każdy krok przewodnika mówi
  o jednej rzeczy, a każdy skrót jest opisany tak samo: co się stanie.
  Ostatnia lekcja nazywa się teraz „Skupienie i Twoje dane”.

- **Czytelniejsza lista skrótów.** Opis jest po lewej, a klawisze równo
  przy prawej krawędzi, więc najpierw widać, co się stanie, a potem, czym
  to zrobić. Przyciski „Zmień” stoją jeden pod drugim.

- **Pomoc szybkiego dodawania zaczyna się od „Jak to działa”.** Pod „?”
  w oknie szybkiego dodawania i w ustawieniach najpierw widać zasadę:
  wszystko w jednej linii, zadanie zaczyna się od !, termin i godzinę
  dopisujesz słowami w dowolnym miejscu, a reszta zostaje tytułem. Potem
  jeden pełny przykład, „!!raport dla klienta jutro 9:00 #praca”,
  rozłożony na części. Niżej jest ściąga w grupach: Rodzaj wpisu, Termin,
  Godzina i powtarzanie, Tagi i tekst dosłowny.

- **Pasek z Cofnij nie blokuje pracy.** Zamkniesz go przyciskiem ✕ albo
  po prostu klikając gdzie indziej, np. w zarządzanie tagami: pasek znika,
  a kliknięcie od razu działa.

- **Pole do odhaczenia łatwiej zobaczyć i trafić.** Kwadracik jest trochę
  większy, ma wyraźniejszą ramkę, a kliknąć można też tuż obok niego.

- **Termin z przeszłości to zwykła data.** Zamiast „12 dni temu” widać
  np. „3 lis”, bez liczenia, ile dni minęło.

- **Spokojniejszy pierwszy ekran.** Przy pustej liście widać tylko pole
  do dodawania i zaproszenie z przykładami. Szukanie, filtry i przełącznik
  „Wszystko / Notatki / Zadania” pojawią się po pierwszym wpisie.

- **Przewodnik startuje, kiedy chcesz.** Nie wyskakuje już sam przy
  pierwszym otwarciu. Na pustej liście jest przycisk „Pokaż przewodnik”,
  a wszystkie lekcje są w ustawieniach (⚙).

- **Przewodnik nie zasłania podglądu.** Dymek stoi niżej, więc widać,
  co powstanie z wpisanego tekstu. Teksty lekcji są krótsze: jeden krok
  to jedna rzecz.

- **`!!` oznacza tylko „ważne”.** Wcześniej od razu dokładało też
  „w trakcie”. Teraz każdy znak robi jedną rzecz: `!!` to ważne, `!>` to
  w trakcie, a `!!>` oba naraz, np. „!!>raport”.

- **Lista dla czytnika ekranu.** Każdy wpis jest odczytywany jednym
  zdaniem, np. „kino, zadanie, jutro, ważne, #dom”, a pole do odhaczenia
  mówi, czy jest zaznaczone.

- **Dostępność na poziomie WCAG A.** Dodatek da się obsłużyć samą
  klawiaturą i czytnikiem ekranu:
  - kalendarz otwiera się Enterem z fokusem na wybranym dniu, Esc
    zamyka go i wraca na przycisk terminu, a po wyborze dnia fokus
    też tam wraca,
  - menu „/” w notatce mówi, która pozycja jest podświetlona,
  - nagłówki sekcji listy („Dzisiaj”, „Jutro”…) są prawdziwymi
    nagłówkami, więc można po nich skakać,
  - pole szybkiego dodawania, przypomnienie, zmiana nazwy tagu,
    przyciski „✕”, „—” i „wstecz” w przewodniku mają czytelne nazwy,
  - błędy w polach (np. pusty tytuł) czytnik odczytuje od razu.

- **Dostępność na poziomie WCAG AA.** Bez nowych kolorów i bez dodatkowego
  „szumu”, tylko tam, gdzie coś było za blade albo za małe:
  - szare podpowiedzi, daty i ikony są o ton ciemniejsze, żeby dało się
    je przeczytać także na jaśniejszym tle,
  - obwódka pokazująca, gdzie jesteś klawiaturą, i ramka klikniętego pola
    są wyraźniejsze,
  - dymek z podpowiedzią nie znika, gdy najedziesz na niego kursorem, więc
    dłuższy tekst da się spokojnie doczytać,
  - przyciski w pasku notatki mają większe pole kliknięcia, a sam rysunek
    ikon się nie zmienił,
  - pasek z „Cofnij” przesuwa się wyżej, jeśli zasłaniałby miejsce, do
    którego przechodzisz klawiszem Tab,
  - tarcza bezpieczeństwa w spoczynku jest szara jak sąsiednie ikony,
    czerwień pojawia się dopiero po najechaniu.

- **Nowe ustawienie: Układ (Ustawienia → Wygląd).** „Wygodny” (domyślny)
  ma większe przyciski w pasku notatki. „Kompaktowy” wraca do dawnych,
  mniejszych rozmiarów i mieści więcej, gdy panel jest wąski, np. przy
  przeglądarce na pół ekranu.

### Naprawione

- Spacja po `**pogrubieniu**` nie znika, a dalszy tekst nie jest pogrubiony.
- `> cytat` nie wciąga już akapitu, który stoi nad nim.
- Lista zaczęta tuż pod kreską `---` nie czyści całej notatki.
- `2*3*4` zostaje działaniem, a nie pochyłą trójką.
- Backspace pod separatorem usuwa sam separator, a akapit zostaje cały.
- Komentarz `# …` wpisany w bloku kodu nie kasuje już notatki.
- Tab w bloku kodu wcina linię (Shift+Tab cofa), zamiast uciekać na przyciski.
- Kod nałożony na kilka akapitów naraz zostaje w tych akapitach.
- Ctrl+Z po pogrubieniu cofa samo pogrubienie, a nie też wpisany tekst.
- Ctrl+Z działa od pierwszego naciśnięcia także wtedy, gdy zostaje pusta linia.

- **Wklejanie do cytatu.** Tekst wklejony do cytatu zostaje w cytacie,
  zamiast lądować pod nim. Lista zamienia się w linie „• Mleko”, „• Chleb”.

- **Kopiowanie list.** Skopiowana lista numerowana wkleja się jako numerowana
  i liczy dalej od właściwego numeru. Lista zadań z kratkami wkleja się
  z kratkami.

- **Wklejanie z ClickUp.** Punkty nie zamieniają się już w numerację,
  podpunkty zachowują wcięcie, a rozwijane bloki i cytaty wklejają się bez
  pustych linii dookoła.

- **Wklejanie z Outlooka.** Linie kodu nie zlewają się w jedną, a lista
  zadań zachowuje kratki.

- **Szybkie dodawanie w innych językach przeglądarki.** Przy przeglądarce
  po angielsku (np. Wielka Brytania) albo po niemiecku rozumie „tomorrow”,
  „friday” i daty zapisane jako dzień/miesiąc.

- **Przewodnik nie przeszkadza w pisaniu.** W czasie lekcji strzałki
  w polu tekstowym przesuwają kursor, a Esc zamyka menu — zamiast
  przełączać krok albo wyłączać cały przewodnik.

- **Jasny komunikat, gdy wpis się nie zapisze.** Okienko szybkiego
  dodawania mówi, że tekst został w polu i Enter spróbuje jeszcze raz —
  i nie znika po sekundzie.

- **Bezpieczniejsze linki.** Linki w notatkach otwierają tylko strony WWW,
  adresy e-mail i numery telefonów. Inne, nawet wklejone albo
  zaimportowane, zostają zwykłym tekstem.
