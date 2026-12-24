// @ts-check
/* ══════════════════════════════════════════════════════════════
   background.js — alarmy, powiadomienia, toggle sidebara
   UWAGA: brak importu z i18n.js / alarms.js (background nie jest
   modułem ES w MV2). Tłumaczenia przez browser.i18n.getMessage
   bezpośrednio.

   DUPLIKAT LOGIKI: rescheduleOnBoot() poniżej powiela inwariant
   isAlarmable() oraz obliczenie `when` z alarms.js::scheduleAlarm.
   Background nie może zaimportować tych funkcji (nie-ESM), więc trzyma
   własną kopię. Przy zmianie logiki w alarms.js — zsynchronizuj TUTAJ.
   ══════════════════════════════════════════════════════════════ */

// Re-schedule alarmów po restarcie przeglądarki
// (kopia logiki alarms.js::scheduleAlarm — patrz nagłówek pliku)
async function rescheduleOnBoot() {
  const res = await browser.storage.local.get("notes");
  const notes = res.notes || [];
  await browser.alarms.clearAll();
  // clearAll skasował też alarm podsumowania — zaplanuj go od nowa
  await scheduleDigest();
  const now = Date.now();
  notes.forEach((/** @type {Note} */ note) => {
    // inwariant isAlarmable (kopia z alarms.js)
    if (note.type !== "task" || !note.due || note.completed) return;
    // type guard — time musi być stringiem "HH:MM"
    if (typeof note.time !== "string" || !note.time) return;
    const [h, m] = note.time.split(":").map(Number);
    const dt = new Date(note.due);
    dt.setHours(h, m, 0, 0);
    // uwzględnij reminder offset — tak samo jak alarms.js::scheduleAlarm
    const offsetMs = (note.reminder ?? 0) * 60000;
    const when = dt.getTime() - offsetMs;
    // Number.isFinite odrzuca NaN z niepoprawnego time/due (storage poisoning)
    if (Number.isFinite(when) && when > now) {
      browser.alarms.create(note.id, { when });
    }
  });
}
browser.runtime.onStartup.addListener(rescheduleOnBoot);
browser.runtime.onInstalled.addListener(rescheduleOnBoot);

/* ── Poranne podsumowanie ───────────────────────────────────────
   Zadanie z samą datą (bez godziny) nie kwalifikuje się do własnego
   alarmu (isAlarmable wymaga time). Zamiast N powiadomień o 9:00 —
   jedno zbiorcze: zadania na dziś bez godziny + liczba zaległych.
   Wyłączalne w ustawieniach (uiSettings.morningDigest, domyślnie on).

   Alarm przeplanowywany co dzień jawnym `when` (nie periodInMinutes),
   żeby zmiana czasu letni/zimowy nie przesuwała go o godzinę.
   Gdy przeglądarka startuje po 9:00, a dzisiejszego podsumowania jeszcze
   nie było (_lastDigestDay) — pokazujemy je minutę po starcie.

   DIGEST_ALARM — KOPIA stałej z alarms.js (background nie jest ESM). */
const DIGEST_ALARM = "__digest";
const DIGEST_HOUR = 9;

/** @param {Date} d */
function _dayKey(d) {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

async function scheduleDigest() {
  const { _lastDigestDay } = await browser.storage.local.get("_lastDigestDay");
  const now = new Date();
  const todayAt = new Date(now);
  todayAt.setHours(DIGEST_HOUR, 0, 0, 0);

  let when;
  if (now < todayAt) {
    when = todayAt.getTime();
  } else if (_lastDigestDay !== _dayKey(now)) {
    when = Date.now() + 60_000; // spóźnione dzisiejsze podsumowanie
  } else {
    const tomorrowAt = new Date(todayAt);
    tomorrowAt.setDate(tomorrowAt.getDate() + 1);
    when = tomorrowAt.getTime();
  }
  browser.alarms.create(DIGEST_ALARM, { when });
}

/* ── Powiadomienia bez tytułów ──────────────────────────────────
   Tytuł zadania trafia do centrum powiadomień i na ekran blokady. Kolejność:
   polityka IT → wybór użytkownika → domyślnie włączone w wersji WorkStation.
   KOPIA reguły z policy.js::hidesNotificationTitles (background nie jest ESM). */
const IS_WORKSTATION = /-workstation@/.test(browser.runtime.id);

/** @param {any} uiSettings */
async function _hideTitles(uiSettings) {
  try {
    const policy = await browser.storage.managed.get();
    if (policy.forcePrivateNotifications === true) return true;
  } catch {
    // brak polityki dla tego dodatku
  }
  const own = uiSettings?.privateNotifications;
  return typeof own === "boolean" ? own : IS_WORKSTATION;
}

async function showDigest() {
  const now = new Date();
  // Znacznik PRZED pokazaniem — nawet przy wyłączonym ustawieniu albo pustej
  // liście ten dzień jest "obsłużony" i scheduleDigest wybierze jutro.
  await browser.storage.local.set({ _lastDigestDay: _dayKey(now) });

  const res = await browser.storage.local.get(["notes", "uiSettings"]);
  if (res.uiSettings?.morningDigest === false) return;

  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const start = startOfToday.getTime();
  const end = start + 86400000;

  const tasks = /** @type {Note[]} */ (Array.isArray(res.notes) ? res.notes : [])
    .filter((n) => n && n.type === "task" && !n.completed && typeof n.due === "number");
  /** @param {Note} n */
  const dueOf = (n) => /** @type {number} */ (n.due);
  const today = tasks.filter((n) => dueOf(n) >= start && dueOf(n) < end && !n.time);
  const overdue = tasks.filter((n) => dueOf(n) < start);
  if (today.length === 0 && overdue.length === 0) return;

  const fallback = browser.i18n.getMessage("note_untitled") || "—";
  const hideTitles = await _hideTitles(res.uiSettings);
  const lines = hideTitles
    ? [browser.i18n.getMessage("notif_private_body")]
    : today
        .slice(0, 5)
        .map((n) => "• " + ((typeof n.title === "string" && n.title.trim()) || fallback));
  if (!hideTitles && today.length > 5) lines.push(`… +${today.length - 5}`);
  if (overdue.length > 0) {
    lines.push(browser.i18n.getMessage("notif_digest_overdue", [String(overdue.length)]));
  }

  browser.notifications.create("digest", {
    type: "basic",
    iconUrl: browser.runtime.getURL(
      "assets/icons/mdi--notebook-edit-outline-48.png",
    ),
    title: today.length > 0
      ? browser.i18n.getMessage("notif_digest_title", [String(today.length)])
      : browser.i18n.getMessage("notif_digest_overdueOnly", [String(overdue.length)]),
    message: lines.join("\n"),
  });
}

// Event page (persistent: false) — przy przebudzeniu bez onStartup alarm
// podsumowania może nie istnieć (np. po aktualizacji bez restartu);
// odtwórz go, jeśli go brakuje.
browser.alarms.get(DIGEST_ALARM).then((a) => {
  if (!a) scheduleDigest();
});

// Wersja testowa ma identyfikator z "-dev@" (build-dev-manifest.mjs)
const IS_DEV_BUILD = /-dev@/.test(browser.runtime.id);

// Tymczasowe załadowanie z głównym identyfikatorem działa na danych zainstalowanego
// dodatku. Sidebar pokazuje wtedy ostrzeżenie. storage.session znika z zamknięciem
// przeglądarki, więc zainstalowana wersja nie odziedziczy tego znacznika.
browser.runtime.onInstalled.addListener((details) => {
  browser.storage.session.set({
    // WorkStation ma własne ID i do podpisania jest zawsze ładowany tymczasowo
    tempOverInstalled: !!details.temporary && !IS_DEV_BUILD && !IS_WORKSTATION,
  });
});

// Powiadomienie gdy alarm odpali
browser.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === DIGEST_ALARM) {
    try {
      await showDigest();
    } finally {
      await scheduleDigest();
    }
    return;
  }
  const res = await browser.storage.local.get(["notes", "uiSettings"]);
  const hideTitle = await _hideTitles(res.uiSettings);
  const note = /** @type {Note[]} */ (res.notes || []).find(
    (n) => n.id === alarm.name,
  );
  const reminder = note?.reminder ?? 0;

  // Body powiadomienia — trzy warianty
  let message;
  if (!note?.time) {
    message = browser.i18n.getMessage("notif_message_noTime");
  } else if (reminder === 0) {
    message = browser.i18n.getMessage("notif_message_onTime", [note.time]);
  } else if (reminder === 60) {
    message = browser.i18n.getMessage("notif_message_1hBefore", [note.time]);
  } else {
    message = browser.i18n.getMessage("notif_message_minBefore", [
      note.time,
      String(reminder),
    ]);
  }

  browser.notifications.create("notif_" + alarm.name, {
    type: "basic",
    iconUrl: browser.runtime.getURL(
      "assets/icons/mdi--notebook-edit-outline-48.png",
    ),
    title:
      (IS_DEV_BUILD ? "AsideNotes DEV: " : "AsideNotes: ") +
      ((!hideTitle && note?.title) || browser.i18n.getMessage("notif_title_fallback")),
    message,
  });
});

// Toggle sidebara
browser.commands.onCommand.addListener((command) => {
  if (command === "toggle-sidebar") browser.sidebarAction.toggle();
});

browser.notifications.onClicked.addListener((notificationId) => {
  // ID powiadomienia = "notif_<noteId>" (patrz onAlarm wyżej) — zapisz
  // pending select, żeby sidebar zaznaczył zadanie którego dotyczył alarm.
  // Sidebar otwarty: odbierze przez storage.onChanged; zamknięty: przy boot.
  if (notificationId.startsWith("notif_")) {
    const noteId = notificationId.slice("notif_".length);
    if (/^[A-Za-z0-9_-]{1,100}$/.test(noteId)) {
      browser.storage.local.set({ _pendingSelectId: noteId });
    }
  }
  browser.sidebarAction.open();
});

// ── Message relay: popup → sidebar ──────────────
// Weryfikacja sender.id — patrz komentarz w app.js.
// _pendingSelectId jest walidowany przed zapisem (isValidId regex).
browser.runtime.onMessage.addListener((msg, sender) => {
  if (sender.id !== browser.runtime.id) return;
  if (!msg || typeof msg !== "object") return;
  if (msg.action === "openAndSelect") {
    // Waliduj noteId przed zapisem do storage — zapobiega wstrzyknięciu
    // przez potencjalnie skompromitowany kontekst popup.html
    if (
      typeof msg.noteId === "string" &&
      /^[A-Za-z0-9_-]{1,100}$/.test(msg.noteId)
    ) {
      browser.storage.local.set({ _pendingSelectId: msg.noteId });
    }
  }
  // Odświeżenie listy w sidebarze po dodaniu notatki z popupu dzieje się
  // przez storage.onChanged (app.js) — nie wymaga osobnego komunikatu.
});
