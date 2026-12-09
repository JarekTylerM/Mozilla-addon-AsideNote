// @ts-check
/* ══════════════════════════════════════════════════════════════
   notes-trash.js — czyste transformacje kosza i typu notatki
   ──────────────────────────────────────────────────────────────
   Wydzielone z notes.js, żeby ścieżki TRACĄCE DANE (usunięcie →
   kosz → przywrócenie, konwersja typu) były testowalne bez harnessu
   DOM/browser. Wzorzec: quick-capture-core.js.

   Kontrakt: funkcje są czyste — nie dotykają DOM, storage ani alarmów,
   nie mutują argumentów, zwracają NOWE tablice/obiekty. Orkiestracja
   (saveNotes, renderList, clearAlarm, event 'noteTrashed') zostaje
   w notes.js, który te funkcje woła.
   ══════════════════════════════════════════════════════════════ */

/**
 * Przenosi notatkę o danym id do kosza (na początek).
 *
 * Kosz niczego sam nie wyrzuca: wpis zostaje w nim, dopóki użytkownik go
 * nie usunie. Dlatego pełny kosz ODMAWIA przyjęcia wpisu (`full`), zamiast
 * po cichu gubić najstarszy — notatka zostaje wtedy na liście, a caller
 * mówi użytkownikowi, że trzeba zrobić miejsce.
 *
 * @param {Note[]} notes - aktywne notatki
 * @param {DeletedNote[]} deletedNotes - bieżący kosz
 * @param {string} id - id notatki do usunięcia
 * @param {number} maxDeleted - górny limit kosza (MAX_DELETED)
 * @param {number} [now] - znacznik czasu (wstrzykiwalny dla testów)
 * @returns {{ notes: Note[], deletedNotes: DeletedNote[], trashed: Note|null, full: boolean }}
 *   trashed=null gdy notatki nie było albo kosz jest pełny (nic się nie zmienia)
 */
export function moveToTrash(notes, deletedNotes, id, maxDeleted, now = Date.now()) {
  const note = notes.find((n) => n.id === id) ?? null;
  if (!note) {
    return { notes, deletedNotes, trashed: null, full: false };
  }
  if (deletedNotes.length >= maxDeleted) {
    return { notes, deletedNotes, trashed: null, full: true };
  }
  const deleted = /** @type {DeletedNote} */ ({ ...note, deletedAt: now });
  return {
    notes: notes.filter((n) => n.id !== id),
    deletedNotes: [deleted, ...deletedNotes],
    trashed: note,
    full: false,
  };
}

/** Po ilu dniach wpis w koszu liczy się jako stary (propozycja sprzątania). */
export const TRASH_OLD_DAYS = 30;

/**
 * Dzieli kosz na wpisy stare i pozostałe. Służy tylko do PROPOZYCJI
 * sprzątania w ustawieniach — o usunięciu decyduje użytkownik.
 *
 * @param {DeletedNote[]} deletedNotes
 * @param {number} [now]
 * @param {number} [days]
 * @returns {{ old: DeletedNote[], rest: DeletedNote[] }}
 */
export function splitOldTrash(deletedNotes, now = Date.now(), days = TRASH_OLD_DAYS) {
  const cutoff = now - days * 24 * 60 * 60 * 1000;
  /** @type {DeletedNote[]} */
  const old = [];
  /** @type {DeletedNote[]} */
  const rest = [];
  for (const n of deletedNotes) (n.deletedAt < cutoff ? old : rest).push(n);
  return { old, rest };
}

/**
 * Przywraca notatkę z kosza — odwrotność moveToTrash. Zdejmuje pole
 * deletedAt i wstawia notatkę na początek aktywnych.
 *
 * @param {Note[]} notes
 * @param {DeletedNote[]} deletedNotes
 * @param {string} id
 * @returns {{ notes: Note[], deletedNotes: DeletedNote[], restored: Note|null }}
 *   restored=null gdy notatki nie ma w koszu (nic się nie zmienia)
 */
export function restoreFromTrash(notes, deletedNotes, id) {
  const idx = deletedNotes.findIndex((n) => n.id === id);
  if (idx === -1) {
    return { notes, deletedNotes, restored: null };
  }
  const { deletedAt, ...note } = deletedNotes[idx];
  const nextDeleted = deletedNotes.slice(0, idx).concat(deletedNotes.slice(idx + 1));
  const nextNotes = [/** @type {Note} */ (note), ...notes];
  return { notes: nextNotes, deletedNotes: nextDeleted, restored: /** @type {Note} */ (note) };
}

/**
 * Czy notatkę można wyrzucić bez pytania przy wyjściu z edytora.
 *
 * Powód: autozapis odpala 600 ms po ostatnim znaku i od tej chwili notatka
 * istnieje. Skasowanie treści już jej nie usuwa — zostaje na liście jako
 * "Bez tytułu", a kosz w edytorze jest wtedy WYŁĄCZONY (updateDeleteState
 * blokuje go dla pustej notatki), więc user nie ma jak jej stąd usunąć.
 * Stąd biorą się listy pełne pustych wpisów i przypadkowych "/".
 *
 * Reguła: wyrzucamy tylko to, co nie niesie ŻADNEJ intencji. Każdy ślad
 * decyzji użytkownika — tag, termin, godzina, gwiazdka, oznaczenie
 * "w trakcie" — chroni notatkę, nawet jeśli nie ma w niej tekstu.
 *
 * Pusta notatka nie zawiera danych, więc caller usuwa ją wprost, z
 * pominięciem kosza — trzymanie tam pustych wpisów tylko by go zaśmiecało.
 *
 * @param {Note|null|undefined} note
 * @param {object} ctx
 * @param {boolean} ctx.textEmpty tytuł i treść puste (liczone z żywego
 *   edytora przez isNoteEmpty — HTML w note.content bywa `<p><br></p>`)
 * @param {boolean} [ctx.inFocus] notatka jest oznaczona jako "w trakcie"
 *   (focusIds żyje poza notatką, więc caller musi to podać)
 * @returns {boolean}
 */
export function isDiscardableNote(note, { textEmpty, inFocus = false }) {
  if (!note) return false;
  if (!textEmpty) return false;
  if (inFocus) return false;
  if (note.tags?.length) return false;
  if (note.due || note.time) return false;
  if (note.important) return false;
  return true;
}

/**
 * Zwraca zmiany pól przy konwersji typu note↔task. NIE mutuje wejścia —
 * caller robi Object.assign na notatce w stanie, żeby zachować referencje,
 * na których polega renderList.
 *
 * note → task: dokłada completed=false, jeśli pole nie istniało.
 * task → note: zmienia tylko type (completed zostaje nietknięte, żeby
 * ponowna konwersja z powrotem odzyskała poprzedni stan wykonania).
 *
 * @param {Note} note
 * @returns {{ type: "note" | "task", completed?: boolean }}
 */
export function flippedType(note) {
  if (note.type === "note") {
    return {
      type: "task",
      completed: note.completed === undefined ? false : note.completed,
    };
  }
  return { type: "note" };
}
