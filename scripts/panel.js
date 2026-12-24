// @ts-check
/* ══════════════════════════════════════════════════════════════
   panel.js — panel personalizacji + tag selector + filter bar
   ══════════════════════════════════════════════════════════════ */
import { switchPanelTab } from "./app.js";
import {
  tagState,
  getTag,
  createTag,
  findTagByName,
  updateTag,
  deleteTag,
  makeTagPill,
  PALETTE,
  updateTagColor,
} from "./tags.js";
import {
  state,
  renderList,
  saveActiveNote,
  restoreDeletedNote,
  setPinnedActions,
} from "./notes.js";
import { splitOldTrash, TRASH_OLD_DAYS } from "./notes-trash.js";
import { normalizePinnedActions } from "./note-menu.js";
import {
  saveNotes,
  saveFilterPrefs,
  saveTags,
  saveUiSettings,
  saveFocusId,
  saveLastBackupBeforeImport,
  migrateNotes,
  CURRENT_SCHEMA,
  saveDeletedNotes,
  loadLastBackupBeforeImport,
  clearLastBackupBeforeImport,
} from "./storage.js";
import { rescheduleAll } from "./alarms.js";
import { t } from "./i18n.js";
import { setTooltipsEnabled } from "./tooltip.js";
import { createFocusTrap } from "./focus-trap.js";
import { lastExportInfo } from "./last-export.js";
import { hidesNotificationTitles, isWorkstationBuild } from "./policy.js";
import {
  sanitizeImportedNote,
  sanitizeImportedTag,
  MAX_TAG_NAME_LEN,
  MAX_IMPORT_NOTES,
  MAX_IMPORT_TAGS,
  htmlToPreviewText,
} from "./sanitize.js";
/** @param {string} id @returns {HTMLElement} */
const _byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
/** @param {Event} e @returns {Element|null} */
const _target = (e) => /** @type {Element|null} */ (e.target);
/** @param {Event} e @returns {HTMLInputElement} — input, ktory wywolal zdarzenie */
const _inp = (e) => /** @type {HTMLInputElement} */ (e.target);
/** @param {string} id @returns {HTMLInputElement} */
const _byInput = (id) =>
  /** @type {HTMLInputElement} */ (document.getElementById(id));

// Elementy panelu są zawsze w sidebar.html — rzutujemy z pominięciem null.
const mainView = _byId("main-view");
const panelEl = _byId("panel");
const tagsList = _byId("tags-list");
const tagDropdown = _byId("tag-dropdown");
const tagOptions = _byId("tag-options");
const selectorPills = _byId("tag-selector-pills");
const tagSearchInput = _byInput("tag-search-input");
const tagCreateBtn = _byId("tag-create-btn");
const tagDropdownHint = _byId("tag-dropdown-hint");
const tagDropdownError = _byId("tag-dropdown-error");

/* ══ Panel personalizacji ═══════════════════════ */

export function openPanel() {
  mainView.hidden = true;
  panelEl.hidden = false;
  _renderTagsPanel();
  updateStorageUsage();
  // Przy każdym otwarciu: panel boczny bywa otwarty przez wiele dni,
  // a "N dni temu" liczy się od dziś
  updateLastExportInfo();
  renderDeletedNotes();
  initUndoImport();
}

export function closePanel() {
  panelEl.hidden = true;
  mainView.hidden = false;
}

function _renderTagsPanel() {
  tagsList.innerHTML = "";

  if (tagState.tags.length === 0) {
    const msg = document.createElement("p");
    msg.className = "panel-empty";
    msg.textContent = t("panel_tags_empty");
    tagsList.appendChild(msg);
    return;
  }

  tagState.tags.forEach(_renderTagRow);
}

/** @param {Tag} tag */
function _renderTagRow(tag) {
  const row = document.createElement("div");
  row.className = "tag-manage-row";

  const left = document.createElement("div");
  left.className = "tag-manage-left";
  left.appendChild(makeTagPill(tag));

  const count = state.notes.filter(
    (n) => Array.isArray(n.tags) && n.tags.includes(tag.id),
  ).length;
  const countEl = document.createElement("span");
  countEl.className = "tag-manage-count";
  countEl.textContent = String(count);
  if (tag.color?.bg && tag.color?.fg) {
    countEl.style.backgroundColor = _hexAlpha(tag.color.bg, 0.35);
    countEl.style.color = tag.color.fg;
    countEl.style.borderColor = _hexAlpha(tag.color.fg, 0.25);
  }
  const nameEl = document.createElement("span");
  nameEl.className = "tag-manage-name";
  nameEl.textContent = tag.name;

  const editInput = document.createElement("input");
  editInput.className = "tag-manage-input";
  editInput.setAttribute("aria-label", t("panel_tags_edit"));
  editInput.value = tag.name;
  editInput.hidden = true;

  left.appendChild(nameEl);
  left.appendChild(editInput);

  const actions = document.createElement("div");
  actions.className = "tag-manage-actions";

  const editBtn = document.createElement("button");
  editBtn.className = "icon-btn icon-btn--sm icon-btn--ghost icon--edit";
  editBtn.setAttribute("aria-label", t("panel_tags_edit"));
  editBtn.title = t("panel_tags_edit");

  // Inline error pod editInput — pokazywany gdy walidacja zwróci błąd
  const editError = document.createElement("div");
  editError.className = "validation-error";
  // Czytnik ekranu ogłasza błąd od razu, bez szukania go pod polem
  editError.setAttribute("role", "alert");
  editError.hidden = true;

  let editing = false;
  editBtn.onclick = () => {
    if (!editing) {
      editing = true;
      nameEl.hidden = true;
      editInput.hidden = false;
      editError.hidden = true;
      editInput.focus();
      editBtn.className =
        "icon-btn icon-btn--sm icon-btn--ghost icon--edit is-active";
    } else {
      const name = editInput.value.trim();
      if (!name) {
        editError.textContent = t("validation_empty");
        editError.hidden = false;
        return;
      }
      const result = updateTag(tag.id, name);
      if (!result.ok) {
        editError.textContent = t(result.error ?? "");
        editError.hidden = false;
        return;
      }
      _renderTagsPanel();
      renderTagSelector();
      renderList();
    }
  };

  // Live feedback przy wpisywaniu — pokazuj komunikat o limicie zanim user kliknie save
  editInput.addEventListener("input", () => {
    const value = editInput.value;
    if (value.length > MAX_TAG_NAME_LEN) {
      editError.textContent = t("validation_tooLong");
      editError.hidden = false;
    } else {
      editError.hidden = true;
    }
  });

  editInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") editBtn.click();
    if (e.key === "Escape") {
      editing = false;
      editInput.hidden = true;
      nameEl.hidden = false;
      editError.hidden = true;
      editBtn.className = "icon-btn icon-btn--sm icon-btn--ghost icon--edit";
    }
  });

  const upBtn = document.createElement("button");
  upBtn.className = "icon-btn icon-btn--sm icon-btn--ghost icon--tag-up";
  upBtn.setAttribute("aria-label", t("panel_tags_moveUp"));
  upBtn.title = t("panel_tags_moveUp");
  upBtn.onclick = () => {
    const idx = tagState.tags.findIndex((t) => t.id === tag.id);
    if (idx <= 0) return;
    [tagState.tags[idx - 1], tagState.tags[idx]] = [
      tagState.tags[idx],
      tagState.tags[idx - 1],
    ];
    saveTags(tagState.tags);
    _renderTagsPanel();
  };

  const downBtn = document.createElement("button");
  downBtn.className = "icon-btn icon-btn--sm icon-btn--ghost icon--tag-down";
  downBtn.setAttribute("aria-label", t("panel_tags_moveDown"));
  downBtn.title = t("panel_tags_moveDown");
  downBtn.onclick = () => {
    const idx = tagState.tags.findIndex((t) => t.id === tag.id);
    if (idx >= tagState.tags.length - 1) return;
    [tagState.tags[idx], tagState.tags[idx + 1]] = [
      tagState.tags[idx + 1],
      tagState.tags[idx],
    ];
    saveTags(tagState.tags);
    _renderTagsPanel();
  };

  const delBtn = document.createElement("button");
  delBtn.className =
    "icon-btn icon-btn--sm icon-btn--ghost icon--bin tag-manage-del";
  delBtn.setAttribute("aria-label", t("panel_tags_delete"));
  delBtn.title = t("panel_tags_delete");
  delBtn.onclick = () => _openTagDeleteModal(tag);

  const colorBtn = document.createElement("button");
  colorBtn.className =
    "icon-btn icon-btn--sm icon-btn--ghost icon--color-palette";
  colorBtn.setAttribute("aria-label", t("panel_tags_changeColor"));
  colorBtn.title = t("panel_tags_changeColor");
  colorBtn.onclick = (e) => {
    e.stopPropagation();
    _openColorPicker(tag, colorBtn);
  };

  actions.appendChild(upBtn);
  actions.appendChild(downBtn);
  actions.appendChild(colorBtn);
  actions.appendChild(editBtn);
  actions.appendChild(delBtn);
  row.appendChild(left);
  row.appendChild(actions);
  row.appendChild(editError); // pełna szerokość pod row dla komunikatu walidacji
  tagsList.appendChild(row);
}

/** @param {Tag} tag */
function _openTagDeleteModal(tag) {
  const modal = _byId("tag-delete-modal");
  const desc = _byId("tag-delete-desc");
  const list = _byId("tag-delete-list");
  const btnConfirm = _byId("tag-delete-confirm");
  const btnCancel = _byId("tag-delete-cancel");
  const btnClose = _byId("tag-delete-close");
  const backdrop = _byId("tag-delete-backdrop");

  // Znajdź powiązane elementy
  const affected = state.notes.filter(
    (n) => Array.isArray(n.tags) && n.tags.includes(tag.id),
  );
  const notes = affected.filter((n) => n.type === "note");
  const tasks = affected.filter((n) => n.type === "task");

  // Opis
  if (affected.length === 0) {
    desc.textContent = t("tag_delete_unused", [tag.name]);
  } else {
    desc.textContent = t("tag_delete_desc", [
      tag.name,
      String(notes.length),
      String(tasks.length),
    ]);
  }

  // Lista elementów
  list.innerHTML = "";
  affected.forEach((n) => {
    const item = document.createElement("div");
    item.className = "tag-delete-item";

    const icon = document.createElement("span");
    icon.className = `tag-delete-item__icon tag-delete-item__icon--${n.type}`;

    const title = document.createElement("span");
    title.className = "tag-delete-item__title";
    title.textContent = n.title || t("note_untitled");

    item.appendChild(icon);
    item.appendChild(title);
    list.appendChild(item);
  });

  modal.hidden = false;

  // Pułapka fokusu + Escape. aria-modal="true" bez trapu pozwalał Tabowi uciec
  // do treści pod modalem; trap bez Escape byłby keyboard trapem (WCAG 2.1.2) —
  // dlatego oba naraz. Fokus startuje na Anuluj (bezpieczna opcja w dialogu
  // niszczącym) i wraca do przycisku usuwania tagu po zamknięciu.
  const trap = createFocusTrap(modal);
  /** @param {KeyboardEvent} e */
  const onKeydown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  };

  // Zamknij
  const close = () => {
    modal.hidden = true;
    document.removeEventListener("keydown", onKeydown);
    trap.release();
  };
  btnClose.onclick = close;
  btnCancel.onclick = close;
  backdrop.onclick = close;

  document.addEventListener("keydown", onKeydown);
  trap.activate({ initialFocus: btnCancel });

  // Potwierdź usunięcie
  btnConfirm.onclick = () => {
    close();
    deleteTag(tag.id);
    state.notes.forEach((n) => {
      if (n.tags) n.tags = n.tags.filter((id) => id !== tag.id);
    });
    saveNotes(state.notes);
    _renderTagsPanel();
    renderTagSelector();
    renderList();
  };
}

/** @param {string} hex @param {number} alpha */
function _hexAlpha(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function initAddTagForm() {
  const input = _byInput("new-tag-input");
  const btn = _byId("add-tag-btn");
  const errorEl = _byId("new-tag-error");

  const showError = (/** @type {string} */ key) => {
    if (errorEl) {
      errorEl.textContent = t(key);
      errorEl.hidden = false;
    }
  };
  const hideError = () => {
    if (errorEl) errorEl.hidden = true;
  };

  const doAdd = () => {
    const name = input.value.trim();
    if (!name) {
      showError("validation_empty");
      return;
    }
    const result = createTag(name);
    if (!result.ok) {
      showError(result.error ?? "");
      return;
    }
    hideError();
    input.value = "";
    _renderTagsPanel();
    renderTagSelector();
  };

  btn.onclick = doAdd;
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") doAdd();
  });

  // Live feedback przy wpisywaniu — pokazuj limit zanim user kliknie add
  input.addEventListener("input", () => {
    if (input.value.length > MAX_TAG_NAME_LEN) {
      showError("validation_tooLong");
    } else {
      hideError();
    }
  });
}

/* ══ Filtr skrótów ══════════════════════════════

   Skrótów jest ~60 w dwóch podzakładkach — szukanie wzrokiem było
   najwolniejszą częścią tej zakładki. Pole filtruje OBIE podzakładki naraz:
   pasujące wiersze zostają, sekcje bez trafień znikają, a na czas szukania
   pokazujemy obie listy (inaczej trafienie z drugiej podzakładki byłoby
   niewidoczne i wyglądało jak brak wyniku).
   ══════════════════════════════════════════════ */

export function initShortcutsFilter() {
  const input = _byInput("shortcuts-filter-input");
  const empty = _byId("shortcuts-filter-empty");
  const subtabs = /** @type {HTMLElement|null} */ (
    document.querySelector(".shortcuts-subtabs")
  );
  if (!input) return;

  const panes = /** @type {HTMLElement[]} */ ([
    _byId("shortcuts-pane-general"),
    _byId("shortcuts-pane-editor"),
  ]);

  input.addEventListener("input", () => {
    const query = input.value.trim().toLocaleLowerCase();
    const searching = query.length > 0;
    let hits = 0;

    // Którą podzakładkę przywrócić po wyczyszczeniu filtra — mówi o tym
    // przycisk podzakładki (app.js nadaje mu is-active)
    const activeTab =
      /** @type {HTMLElement|null} */ (
        document.querySelector(".shortcuts-subtab.is-active")
      )?.dataset.shortcutsTab ?? "general";

    for (const pane of panes) {
      // Podczas szukania obie listy są widoczne — inaczej trafienie z drugiej
      // podzakładki wyglądałoby jak brak wyniku
      pane.hidden = searching ? false : pane.id !== `shortcuts-pane-${activeTab}`;

      for (const section of pane.querySelectorAll(".panel-shortcuts__section")) {
        let sectionHits = 0;
        for (const row of section.querySelectorAll("li")) {
          const li = /** @type {HTMLElement} */ (row);
          const match =
            !searching || (li.textContent ?? "").toLocaleLowerCase().includes(query);
          li.hidden = !match;
          if (match && searching) sectionHits++;
        }
        /** @type {HTMLElement} */ (section).hidden = searching && sectionHits === 0;
        hits += sectionHits;
      }
    }

    if (subtabs) subtabs.hidden = searching;
    empty.hidden = !searching || hits > 0;
  });

  // Esc w polu: najpierw czyści filtr, dopiero puste pole oddaje Esc dalej
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !input.value) return;
    e.preventDefault();
    e.stopPropagation();
    input.value = "";
    input.dispatchEvent(new Event("input"));
  });
}

/* ══ Tag selector (w edytorze) ══════════════════

   Dropdown ma jedno pole tekstowe, które robi za wyszukiwarkę I za nazwę
   nowego tagu. Wcześniej jedyną drogą do nowego tagu był panel ustawień —
   w trakcie pisania notatki oznaczało to porzucenie klawiatury i tekstu.
   Teraz: Alt+G otwiera, wpisujesz nazwę, Enter (albo „+") tworzy tag i od
   razu przypina go do notatki, strzałki chodzą po liście, Esc zamyka.
   ══════════════════════════════════════════════ */

export function initTagSelector() {
  document.addEventListener("click", (e) => {
    const sel = _byId("tag-selector");
    if (!sel?.contains(/** @type {Node} */ (e.target))) closeTagDropdown(false);
  });

  // Esc zamyka dropdown gdy fokus jest w środku
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || tagDropdown.hidden) return;
    const focused = document.activeElement;
    if (!tagDropdown.contains(focused)) return;
    e.preventDefault();
    // Immediate — patrz date-picker.js: globalny Esc zamknąłby notatkę
    e.stopImmediatePropagation();
    closeTagDropdown();
  });

  // Strzałki: pole → lista → pole. Enter w polu tworzy tag (albo przypina
  // istniejący o tej nazwie), Enter na pozycji listy przełącza ją — bez myszy.
  tagDropdown.addEventListener("keydown", _onTagDropdownKeydown);
  tagSearchInput.addEventListener("input", () => {
    _hideTagDropdownError();
    _syncTagDropdown();
  });
  tagCreateBtn.onclick = () => _createTagFromSearch();

  _byId("goto-panel").onclick = () => {
    closeTagDropdown(false);
    openPanel();
    switchPanelTab("tags");
  };

  // Tag utworzony przez #nazwa w szybkim dodawaniu ma być od razu widoczny
  // w panelu, selektorze i otwartych filtrach
  document.addEventListener("tagsChanged", () => {
    _renderTagsPanel();
    renderTagSelector();
    if (!tagDropdown.hidden) _syncTagDropdown();
    if (!_byId("filter-bar").hidden) _renderFilterOptions(_byId("filter-options"));
  });
}

/** Tagi przypięte do otwartej notatki. */
function _activeTagIds() {
  const note = state.activeId
    ? state.notes.find((n) => n.id === state.activeId)
    : null;
  return note?.tags ?? [];
}

/** Otwiera dropdown z kursorem w polu — wejście dla Alt+G i dla „+ dodaj tag". */
export function openTagDropdown() {
  tagDropdown.hidden = false;
  tagSearchInput.value = "";
  _hideTagDropdownError();
  _syncTagDropdown();
  tagSearchInput.focus();
}

/**
 * @param {boolean} [focusBack=true] oddaj fokus przyciskowi „+ dodaj tag"
 *   (po Esc — żeby ręce zostały na klawiaturze; po kliknięciu obok — nie)
 */
export function closeTagDropdown(focusBack = true) {
  if (tagDropdown.hidden) return;
  tagDropdown.hidden = true;
  _hideTagDropdownError();
  if (!focusBack) return;
  const addBtn = /** @type {HTMLElement|null} */ (
    document.querySelector("#tag-selector-pills .tag-add-btn")
  );
  addBtn?.focus();
}

function _toggleTagDropdown() {
  if (tagDropdown.hidden) openTagDropdown();
  else closeTagDropdown();
}

/** Pozycje, po których chodzą strzałki. */
function _tagDropdownStops() {
  return [
    tagSearchInput,
    .../** @type {HTMLElement[]} */ ([
      ...tagOptions.querySelectorAll(".tag-option-item"),
    ]),
  ];
}

/** @param {KeyboardEvent} e */
function _onTagDropdownKeydown(e) {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    const stops = _tagDropdownStops();
    if (stops.length < 2) return;
    const here = stops.indexOf(
      /** @type {HTMLElement} */ (document.activeElement),
    );
    const step = e.key === "ArrowDown" ? 1 : -1;
    // Zawijanie: z końca listy wracamy do pola, z pola schodzimy na koniec
    const next = (here === -1 ? 0 : here + step + stops.length) % stops.length;
    e.preventDefault();
    stops[next].focus();
    return;
  }

  if (e.key === "Enter" && document.activeElement === tagSearchInput) {
    e.preventDefault();
    const name = tagSearchInput.value.trim();
    if (!name) return;
    // Nazwa istniejącego tagu — Enter przypina go, zamiast zgłaszać duplikat
    const existing = findTagByName(name);
    if (existing) {
      _toggleTag(existing.id);
      tagSearchInput.value = "";
      _syncTagDropdown();
      return;
    }
    _createTagFromSearch();
  }
}

/** Tworzy tag z tego, co wpisano, i przypina go do notatki. */
function _createTagFromSearch() {
  const name = tagSearchInput.value.trim();
  if (!name) return;

  const result = createTag(name);
  if (!result.ok || !result.tag) {
    _showTagDropdownError(t(result.error ?? "validation_empty"));
    return;
  }
  _hideTagDropdownError();
  // Nowy tag od razu trafia na notatkę — po to się go tu tworzy
  _toggleTag(result.tag.id);
  _renderTagsPanel();
  tagSearchInput.value = "";
  _syncTagDropdown();
  tagSearchInput.focus();
}

/** @param {string} msg */
function _showTagDropdownError(msg) {
  tagDropdownError.textContent = msg;
  tagDropdownError.hidden = false;
}

function _hideTagDropdownError() {
  tagDropdownError.hidden = true;
}

/** Lista, podpowiedź i „+" zgodne z tym, co stoi w polu. */
function _syncTagDropdown() {
  const query = tagSearchInput.value.trim();
  _renderTagOptions(_activeTagIds(), query);

  const exists = query ? findTagByName(query) : null;
  const canCreate = !!query && !exists;
  tagCreateBtn.toggleAttribute("disabled", !canCreate);
  tagDropdownHint.hidden = !canCreate;
  if (canCreate) tagDropdownHint.textContent = t("tagSelector_create_hint", query);
}

export function renderTagSelector() {
  selectorPills.innerHTML = "";

  const activeTags = _activeTagIds();

  /** @type {Tag[]} */ ([...activeTags].map((id) => getTag(id)).filter(Boolean))
    .sort((a, b) => a.name.localeCompare(b.name))
    .forEach((tag) => {
      const pill = makeTagPill(tag, { removable: true });
      pill.title = t("tagSelector_pill_removeTitle");
      pill.onclick = () => _toggleTag(tag.id);
      selectorPills.appendChild(pill);
    });

  const addBtn = document.createElement("button");
  addBtn.className = "tag-add-btn";
  // Krótka wersja przycisku to samo "+" — bez etykiety czytnik ekranu
  // odczytałby "plus", a tooltip nic by nie wyjaśniał.
  addBtn.setAttribute("aria-label", t("tagSelector_addBtn_emptyTitle"));
  addBtn.title = t("tagSelector_addBtn_title");
  addBtn.textContent =
    activeTags.length === 0
      ? t("tagSelector_addBtn_long")
      : t("tagSelector_addBtn_short");
  addBtn.onclick = (e) => {
    e.stopPropagation();
    _toggleTagDropdown();
  };

  selectorPills.appendChild(addBtn);
}

/**
 * @param {string[]} activeTags tagi przypięte do notatki
 * @param {string} [query] filtr z pola wyszukiwania
 */
function _renderTagOptions(activeTags, query = "") {
  tagOptions.innerHTML = "";

  if (tagState.tags.length === 0) {
    const msg = document.createElement("div");
    msg.className = "tag-option-empty";
    msg.textContent = t("tagSelector_options_empty");
    tagOptions.appendChild(msg);
    return;
  }

  const wanted = query.toLocaleLowerCase();
  const matching = wanted
    ? tagState.tags.filter((tag) =>
        tag.name.toLocaleLowerCase().includes(wanted),
      )
    : tagState.tags;

  if (matching.length === 0) {
    const msg = document.createElement("div");
    msg.className = "tag-option-empty";
    msg.textContent = t("tagSelector_options_noMatch");
    tagOptions.appendChild(msg);
    return;
  }

  matching.forEach((tag) => {
    const isActive = activeTags.includes(tag.id);
    const item = document.createElement("button");
    item.type = "button";
    item.className = "tag-option-item" + (isActive ? " is-active" : "");
    item.dataset.tagId = tag.id;
    item.setAttribute("role", "option");
    item.setAttribute("aria-selected", isActive ? "true" : "false");

    const check = document.createElement("span");
    check.className = "tag-option-check";
    check.textContent = isActive ? "✓" : "";

    item.appendChild(check);
    item.appendChild(makeTagPill(tag));
    item.onclick = () => {
      _toggleTag(tag.id);
      // In-place toggle — zachowuje fokus klawiatury, dropdown zostaje otwarty
      const nowActive = item.classList.toggle("is-active");
      item.setAttribute("aria-selected", nowActive ? "true" : "false");
      check.textContent = nowActive ? "✓" : "";
    };

    tagOptions.appendChild(item);
  });
}

/** @param {string} msg */
function _showTagHint(msg) {
  const pills = _byId("tag-selector-pills");
  if (!pills) return;
  let hint = _byId("tag-selector-hint");
  if (!hint) {
    hint = document.createElement("span");
    hint.id = "tag-selector-hint";
    hint.className = "tag-selector-hint";
    pills.appendChild(hint);
  }
  hint.textContent = msg;
  hint.hidden = false;
  const _h = /** @type {any} */ (hint);
  clearTimeout(_h._timer);
  _h._timer = setTimeout(() => {
    hint.hidden = true;
  }, 2500);
}

/** @param {string} tagId */
function _toggleTag(tagId) {
  if (!state.activeId) {
    saveActiveNote();
    if (!state.activeId) {
      _showTagHint(t("tagSelector_noNote"));
      return;
    }
  }

  const note = state.notes.find((n) => n.id === state.activeId);
  if (!note) return;
  if (!note.tags) note.tags = [];

  const idx = note.tags.indexOf(tagId);
  if (idx === -1) note.tags.push(tagId);
  else note.tags.splice(idx, 1);

  saveNotes(state.notes);
  renderTagSelector();
  renderList();
}

/* ══ Filter bar ═════════════════════════════════ */

export function initFilter() {
  const filterBtn = _byId("filter-btn");
  const filterBar = _byId("filter-bar");
  const filterOpts = _byId("filter-options");

  filterBtn.onclick = () => {
    const willOpen = filterBar.hidden;
    filterBar.hidden = !filterBar.hidden;
    filterBtn.classList.toggle("is-active", !filterBar.hidden);
    if (willOpen) _renderFilterOptions(filterOpts);
  };
}

/** @param {HTMLElement} container */
function _renderFilterOptions(container) {
  container.innerHTML = "";

  // Toggle: ukryj zakończone
  const toggleRow = document.createElement("label");
  toggleRow.className = "filter-toggle";
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = state.filterHideCompleted;
  const labelText = document.createElement("span");
  labelText.textContent = t("filter_hideCompleted");
  toggleRow.appendChild(checkbox);
  toggleRow.appendChild(labelText);
  checkbox.onchange = (e) => {
    state.filterHideCompleted = _inp(e).checked;
    saveFilterPrefs({ hideCompleted: state.filterHideCompleted });
    renderList();
    document.dispatchEvent(new CustomEvent("filterChanged"));
  };
  container.appendChild(toggleRow);

  // Toggle: tylko w trakcie
  const inProgressRow = document.createElement("label");
  inProgressRow.className = "filter-toggle";
  const inProgressCb = document.createElement("input");
  inProgressCb.type = "checkbox";
  inProgressCb.checked = state.filterInProgress;
  const inProgressText = document.createElement("span");
  inProgressText.textContent = t("filter_inProgress");
  inProgressRow.appendChild(inProgressCb);
  inProgressRow.appendChild(inProgressText);
  inProgressCb.onchange = (e) => {
    state.filterInProgress = _inp(e).checked;
    renderList();
    document.dispatchEvent(new CustomEvent("filterChanged"));
  };
  container.appendChild(inProgressRow);

  // Tagi
  if (tagState.tags.length === 0) {
    const msg = document.createElement("span");
    msg.className = "filter-empty";
    msg.textContent = t("filter_tags_empty");
    container.appendChild(msg);
    return;
  }

  const sep = document.createElement("div");
  sep.className = "filter-separator";
  sep.textContent = t("filter_tags_separator");
  container.appendChild(sep);

  tagState.tags.forEach((tag) => {
    const isActive = state.filterTags.includes(tag.id);
    const count = state.notes.filter(
      (n) => Array.isArray(n.tags) && n.tags.includes(tag.id),
    ).length;
    const pill = makeTagPill(tag, { interactive: true });
    pill.classList.toggle("tag-pill--filter-active", isActive);
    pill.dataset.tagId = tag.id;
    const badge = document.createElement("span");
    badge.className = "tag-pill__count";
    badge.textContent = String(count);
    pill.appendChild(badge);
    pill.onclick = () => {
      const idx = state.filterTags.indexOf(tag.id);
      if (idx === -1) state.filterTags.push(tag.id);
      else state.filterTags.splice(idx, 1);
      pill.classList.toggle("tag-pill--filter-active");
      renderList();
      document.dispatchEvent(new CustomEvent("filterChanged"));
    };
    container.appendChild(pill);
  });
}

/* ── Cofnij ostatni import ─────────────────────── */

/** @param {any} [backupOverride] */
export async function initUndoImport(backupOverride = null) {
  const btn = _byId("undo-import-btn");
  const wrapper = _byId("undo-import-wrapper");
  const info = _byId("undo-import-info");
  if (!btn || !wrapper) return;

  const backup = backupOverride ?? (await loadLastBackupBeforeImport());
  if (!backup) {
    wrapper.hidden = true;
    return;
  }

  const date = new Date(backup.savedAt).toLocaleString();
  const count = backup.notes?.length ?? 0;
  info.textContent = t("panel_data_undoImport_info", [date, String(count)]);
  wrapper.hidden = false;

  btn.onclick = async () => {
    if (!window.confirm(t("panel_data_undoImport_confirm"))) return;

    state.notes = backup.notes ?? [];
    tagState.tags = backup.tags ?? [];

    await saveNotes(state.notes);
    await saveTags(tagState.tags);
    await clearLastBackupBeforeImport();

    wrapper.hidden = true;
    renderList();
    _renderTagsPanel();
    updateStorageUsage();

    info.textContent = t("panel_data_undoImport_done");
    info.hidden = false;
    setTimeout(() => {
      info.textContent = "";
    }, 3000);
  };
}

export function initDataActions() {
  _byId("export-btn").onclick = _exportData;
  _byId("import-input").addEventListener("change", (e) => {
    const file = _inp(e).files?.[0];
    if (file) _importData(file);
    /** @type {HTMLInputElement} */ (e.target).value = "";
  });
  document
    .getElementById("deleted-empty-btn")
    ?.addEventListener("click", _emptyDeletedNotes);
  document
    .getElementById("deleted-old-btn")
    ?.addEventListener("click", _removeOldDeletedNotes);
}

/* ── Storage usage ─────────────────────────────── */

/* Budżet własny wtyczki, nie limit przeglądarki: przeglądarki mają różne
   limity storage.local, a zapis ich nie sprawdza. Pasek zajętości liczy
   względem tej wartości, bo powyżej niej kopia zapasowa przestaje być
   odtwarzalna — patrz MAX_IMPORT_FILE_BYTES. Budżet obejmuje wszystko, co
   leży w pamięci (także kosz i migawkę sprzed importu), więc jego
   przekroczenie nie znaczy jeszcze, że kopia jest za duża: to sprawdzamy
   osobno, na prawdziwej treści eksportu (updateStorageUsage). */
const STORAGE_BUDGET = 5 * 1024 * 1024;

/* Największy plik przyjmowany przez import. Równy budżetowi: dopóki dane
   mieszczą się w budżecie, ich eksport da się wczytać z powrotem. Zmiana
   jednej z tych wartości bez drugiej rozjeżdża pasek z importem. */
const MAX_IMPORT_FILE_BYTES = STORAGE_BUDGET;

/** @param {number} bytes */
function _fmtBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Zwraca liczbę bajtów zajętych w storage.local.
 * Firefox nie implementuje storage.local.getBytesInUse (bug 1385832) —
 * fallback: serializacja wszystkich kluczy i pomiar długości w UTF-8.
 * Przybliżenie jest wystarczające dla paska zajętości.
 */
async function _getStorageBytes() {
  if (typeof browser.storage.local.getBytesInUse === "function") {
    try {
      return await browser.storage.local.getBytesInUse(null);
    } catch {
      // spadnij do fallbacku poniżej
    }
  }
  const all = await browser.storage.local.get(null);
  return new TextEncoder().encode(JSON.stringify(all)).length;
}

export async function updateStorageUsage() {
  const bar = _byId("storage-bar");
  const label = _byId("storage-label");
  if (!bar || !label) return;

  try {
    const used = await _getStorageBytes();
    const free = Math.max(0, STORAGE_BUDGET - used);
    const pct = Math.min(100, (used / STORAGE_BUDGET) * 100);

    // Eksport zawiera tylko notatki i tagi — jego rozmiar, a nie zajętość
    // pamięci, decyduje o tym, czy kopię da się wczytać z powrotem
    const backupBytes = new TextEncoder().encode(_buildExportJson()).length;
    const backupTooBig = backupBytes > MAX_IMPORT_FILE_BYTES;

    const level = backupTooBig || pct > 80 ? "danger" : pct > 55 ? "warn" : "";

    bar.style.width = `${pct}%`;
    bar.className =
      "storage-usage__bar" + (level ? ` storage-usage__bar--${level}` : "");

    // Najpierw to, co grozi utratą danych; ponad budżetem "wolne: 0 B"
    // nic nie mówi, więc mówimy wprost, że budżet jest przekroczony
    label.textContent = backupTooBig
      ? t("storage_backup_tooBig", [
          _fmtBytes(backupBytes),
          _fmtBytes(MAX_IMPORT_FILE_BYTES),
        ])
      : used > STORAGE_BUDGET
        ? t("storage_usage_over", [_fmtBytes(used), _fmtBytes(STORAGE_BUDGET)])
        : t("storage_usage_label", [
            _fmtBytes(used),
            _fmtBytes(STORAGE_BUDGET),
            _fmtBytes(free),
          ]);
    label.className =
      "storage-usage__label" + (level ? ` storage-usage__label--${level}` : "");
  } catch {
    label.textContent = t("storage_usage_unavailable");
  }
}

/* ── Ostatni eksport ───────────────────────────────
   storage.local to jedyna kopia notatek, a odinstalowanie dodatku ją kasuje.
   Sekcja "Dane" pokazuje więc wiek ostatniej kopii. Znacznik siedzi w
   uiSettings, które nie trafiają do pliku eksportu — import go nie nadpisze. */

/** @type {unknown} uiSettings.lastExportAt */
let _lastExportAt;

export function updateLastExportInfo() {
  const el = document.getElementById("last-export-info");
  if (!el) return;
  const info = lastExportInfo(_lastExportAt);
  el.textContent = t(`panel_data_lastExport_${info.kind}`, [String(info.days)]);
}

/** Treść pliku kopii — jedna dla eksportu i dla sprawdzenia jego rozmiaru. */
function _buildExportJson() {
  const data = {
    version: browser.runtime.getManifest().version,
    schemaVersion: CURRENT_SCHEMA,
    exportedAt: new Date().toISOString(),
    // Stan "w trakcie" żyje w focusIds (runtime) — do eksportu materializujemy
    // go jako flagę focus na zadaniach, żeby przetrwał cykl eksport/import
    // (import odczytuje flagę i odbudowuje focusIds — patrz _importData).
    notes: state.notes.map((n) =>
      state.focusIds.includes(n.id) ? { ...n, focus: true } : n,
    ),
    tags: tagState.tags,
  };
  return JSON.stringify(data, null, 2);
}

/** Zakaz eksportu z polityki IT — ustawia applyPolicy */
let _exportDisabled = false;

/**
 * Zasady działu IT (policy.js) i domyślne wersji WorkStation.
 * @param {import("./policy.js").Policy} policy
 * @param {Record<string, any>} settings
 */
export function applyPolicy(policy, settings) {
  _exportDisabled = policy.disableExport;
  _byInput("export-btn").disabled = _exportDisabled;
  _byId("export-disabled").hidden = !_exportDisabled;
  _byId("last-export-info").hidden = _exportDisabled;

  const toggle = _byInput("private-notifications-toggle");
  toggle.checked = hidesNotificationTitles(
    settings,
    policy,
    isWorkstationBuild(browser.runtime.id),
  );
  toggle.disabled = policy.forcePrivateNotifications;
  _byId("private-notifications-forced").hidden = !policy.forcePrivateNotifications;
  toggle.onchange = () => {
    saveUiSettings({ privateNotifications: toggle.checked });
  };
}

function _exportData() {
  // Nie tylko wyszarzony przycisk: zakaz obowiązuje każdą drogę do eksportu
  if (_exportDisabled) return;
  const blob = new Blob([_buildExportJson()], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `asidenotes-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  // Czas kliknięcia eksportu — rozszerzenie nie wie, czy plik zapisano
  _lastExportAt = Date.now();
  saveUiSettings({ lastExportAt: _lastExportAt }).catch(() => {});
  updateLastExportInfo();
}

/** @param {File} file */
function _importData(file) {
  const confirmed = window.confirm(t("import_confirm"));
  if (!confirmed) return;

  // Limit rozmiaru pliku — 5 MB to dużo nawet dla pełnych eksportów.
  // Chroni przed wyczerpaniem pamięci przy próbie wczytania monstrualnego JSON.
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    _showImportFeedback(t("import_error_fileTooLarge"), "error");
    return;
  }

  const reader = new FileReader();
  reader.onerror = () => {
    _showImportFeedback(t("import_error_prefix") + reader.error?.message, "error");
  };
  reader.onload = async (e) => {
    try {
      const data = JSON.parse(/** @type {string} */ (/** @type {FileReader} */ (e.target).result));

      if (!Array.isArray(data.notes))
        throw new Error(t("import_error_missingNotes"));

      // Hard limit liczby notatek/tagów — chroni przed DoS przez ogromny plik
      // który przeszedł walidację rozmiaru (np. milion pustych obiektów).
      if (data.notes.length > MAX_IMPORT_NOTES) {
        throw new Error(
          t("import_error_tooManyNotes", [String(MAX_IMPORT_NOTES)]),
        );
      }
      if (Array.isArray(data.tags) && data.tags.length > MAX_IMPORT_TAGS) {
        throw new Error(
          t("import_error_tooManyTags", [String(MAX_IMPORT_TAGS)]),
        );
      }

      // Backup bieżącego stanu PRZED nadpisaniem — import jest destruktywny
      // (zastępuje wszystkie notatki/tagi). Migawka pozwala cofnąć pomyłkę.
      // await: gdy zapis migawki się nie powiedzie, przerywamy import —
      // nadpisanie danych bez działającego backupu byłoby nieodwracalne.
      const _snapshot = {
        schemaVersion: CURRENT_SCHEMA,
        savedAt: new Date().toISOString(),
        notes: state.notes,
        tags: tagState.tags,
      };
      await saveLastBackupBeforeImport(_snapshot);

      // Migracja: importowany plik może pochodzić ze starszej wersji
      // schematu. Przepuszczamy przez ten sam mechanizm co loadNotes.
      const importedVersion = data.schemaVersion ?? 0;
      if (importedVersion > CURRENT_SCHEMA) {
        throw new Error(t("import_error_schemaVersion"));
      }
      const migrated = migrateNotes(data.notes, importedVersion);

      // Pełna walidacja każdej notatki — sanitizeImportedNote sprawdza:
      // - id (alfanumeryczny + _-, max 100 zn)
      // - type (note/task)
      // - title (string, control chars wycięte, max 200 zn)
      // - content (sanitizeHTML, przycięty do MAX_CONTENT_LEN = 50 KB;
      //   przycięcie jest raportowane userowi, patrz truncatedNotes niżej)
      // - created (timestamp w sensownym zakresie)
      // - tags (tablica valid ID)
      // - dla task: completed/focus/important (boolean), due (timestamp),
      //   time (HH:MM 00:00-23:59), reminder (jeden z [0,5,15,30,60])
      // Notatki bez wymaganych pól lub z niepoprawnym ID są ODRZUCANE.
      /** @type {Note[]} */
      const acceptedNotes = [];
      const seenNoteIds = new Set();
      let rejectedNotes = 0;
      let truncatedNotes = 0;
      for (const raw of migrated) {
        const result = sanitizeImportedNote(raw);
        if (!result.ok || !result.note) {
          rejectedNotes++;
          continue;
        }
        if (seenNoteIds.has(result.note.id)) {
          rejectedNotes++;
          continue;
        }
        if (result.truncated) truncatedNotes++;
        seenNoteIds.add(result.note.id);
        acceptedNotes.push(result.note);
      }

      // Walidacja tagów — odrzuca tagi bez id/name/color lub z niepoprawnym schematem.
      /** @type {Tag[]} */
      const acceptedTags = [];
      const seenTagIds = new Set();
      let rejectedTags = 0;
      if (Array.isArray(data.tags)) {
        for (const raw of data.tags) {
          const tag = sanitizeImportedTag(raw);
          if (!tag) {
            rejectedTags++;
            continue;
          }
          if (seenTagIds.has(tag.id)) {
            rejectedTags++;
            continue;
          }
          seenTagIds.add(tag.id);
          acceptedTags.push(tag);
        }
      }

      // Wyczyść referencje do tagów których nie ma w zaimportowanej liście.
      // Flagi focus z eksportu zasilają focusIds i są zdejmowane z notatek —
      // jedynym źródłem prawdy stanu "w trakcie" w runtime jest focusIds.
      const validTagIds = new Set(acceptedTags.map((t) => t.id));
      /** @type {string[]} */
      const importedFocusIds = [];
      const cleanedNotes = acceptedNotes.map((note) => {
        if (note.type === "task" && note.focus === true && !note.completed) {
          importedFocusIds.push(note.id);
        }
        const { focus, ...rest } = note;
        return {
          ...rest,
          tags: (note.tags ?? []).filter((id) => validTagIds.has(id)),
        };
      });

      state.notes = cleanedNotes;
      tagState.tags = acceptedTags;
      state.focusIds = importedFocusIds;

      // await — komunikat sukcesu dopiero gdy dane faktycznie trafiły do
      // storage; błąd zapisu (np. przekroczona quota) trafia do catch niżej.
      await saveNotes(state.notes);
      await saveTags(tagState.tags);
      await saveFocusId(state.focusIds);
      rescheduleAll(state.notes);

      // reset aktywnej notatki
      state.activeId = null;
      _byInput("title").value = "";
      _byId("editor").innerHTML = "";

      renderList();
      renderTagSelector();
      initUndoImport(_snapshot);
      _renderTagsPanel();

      // Info o sukcesie + ostrzeżenie jeśli były odrzucone
      const successMsg = t("import_success", [
        String(state.notes.length),
        String(tagState.tags.length),
      ]);
      const warnings = [];
      if (rejectedNotes > 0 || rejectedTags > 0) {
        warnings.push(
          t("import_warning_rejected", [
            String(rejectedNotes),
            String(rejectedTags),
          ]),
        );
      }
      if (truncatedNotes > 0) {
        warnings.push(t("import_warning_truncated", [String(truncatedNotes)]));
      }
      if (warnings.length) {
        _showImportFeedback(successMsg + " " + warnings.join(" "), "warning");
      } else {
        _showImportFeedback(successMsg, "success");
      }
    } catch (err) {
      _showImportFeedback(
        t("import_error_prefix") + (err instanceof Error ? err.message : String(err)),
        "error",
      );
    }
  };
  reader.readAsText(file);
}

/**
 * Inline feedback po imporcie zamiast natywnego alert(). Element
 * #import-feedback musi istnieć w panelu (sekcja "Dane" w sidebar.html).
 * Gdyby go nie było — graceful fallback do console.
 */
/** @param {string} text @param {string} variant */
function _showImportFeedback(text, variant) {
  const el = _byId("import-feedback");
  if (!el) {
    if (variant === "error") console.error(text);
    else console.info(text);
    return;
  }
  el.textContent = text;
  el.className = "import-feedback import-feedback--" + variant;
  el.hidden = false;
  setTimeout(() => {
    el.hidden = true;
  }, 5000);
}

export function togglePanel() {
  if (panelEl.hidden) openPanel();
  else closePanel();
}

/** @param {Record<string, any>} settings */
export function initUiSettings(settings) {
  _lastExportAt = settings.lastExportAt;
  updateLastExportInfo();

  // Toolbar toggle
  const toggle = _byInput("toolbar-toggle");
  if (toggle) {
    toggle.checked = settings.showToolbar ?? true;
    _applyToolbar(toggle.checked);
    toggle.onchange = () => {
      _applyToolbar(toggle.checked);
      saveUiSettings({ showToolbar: toggle.checked });
    };
  }

  // Wskazówki — opisy ikon paska i podpowiedź w pustej linii. Kiedyś dwa
  // osobne pola; obie rzeczy służą temu samemu (pomoc na start), więc jedno.
  // Zapisane osobno ustawienia stosujemy tak, jak były — pole jest zaznaczone,
  // gdy obie wskazówki są włączone, a zmiana ustawia obie naraz.
  const hintsToggle = _byInput("editor-hints-toggle");
  const tooltipsOn = settings.showToolbarTooltips ?? true;
  const placeholderOn = settings.showEditorPlaceholder ?? true;
  _applyToolbarTooltips(tooltipsOn);
  _applyEditorPlaceholder(placeholderOn);
  if (hintsToggle) {
    hintsToggle.checked = tooltipsOn && placeholderOn;
    hintsToggle.onchange = () => {
      const on = hintsToggle.checked;
      _applyToolbarTooltips(on);
      _applyEditorPlaceholder(on);
      saveUiSettings({ showToolbarTooltips: on, showEditorPlaceholder: on });
    };
  }

  // Uchwyt ⠿ do przeciągania bloków — da się wyłączyć (np. przy wrażliwości
  // na bodźce). CSS chowa go po atrybucie na <html> (editor.css:
  // data-block-handle); Alt+↑/↓ działa dalej.
  const blockHandleToggle = _byInput("block-handle-toggle");
  if (blockHandleToggle) {
    /** @param {boolean} on */
    const apply = (on) => {
      document.documentElement.dataset.blockHandle = on ? "" : "off";
    };
    blockHandleToggle.checked = settings.blockHandle ?? true;
    apply(blockHandleToggle.checked);
    blockHandleToggle.onchange = () => {
      apply(blockHandleToggle.checked);
      saveUiSettings({ blockHandle: blockHandleToggle.checked });
    };
  }

  // Poranne podsumowanie — zadania z samą datą (bez godziny) nie mają
  // własnego alarmu; background.js zbiera je w jedno powiadomienie o 9:00.
  // Ustawienie czyta background przy odpaleniu alarmu, więc wystarczy zapis.
  const digestToggle = _byInput("morning-digest-toggle");
  if (digestToggle) {
    digestToggle.checked = settings.morningDigest ?? true;
    digestToggle.onchange = () => {
      saveUiSettings({ morningDigest: digestToggle.checked });
    };
  }

  // Pełny toolbar — domyślnie podstawowy (bez czyszczenia formatowania,
  // separatora, cofnij/ponów: mają skróty / menu "/"). Widoczność robi CSS
  // po atrybucie na <html> (editor.css: data-toolbar-full).
  const fullToolbarToggle = _byInput("toolbar-full-toggle");
  if (fullToolbarToggle) {
    /** @param {boolean} on */
    const apply = (on) => {
      document.documentElement.toggleAttribute("data-toolbar-full", on);
    };
    fullToolbarToggle.checked = settings.fullToolbar ?? false;
    apply(fullToolbarToggle.checked);
    fullToolbarToggle.onchange = () => {
      apply(fullToolbarToggle.checked);
      saveUiSettings({ fullToolbar: fullToolbarToggle.checked });
    };
  }
  _initToolbarMode();

  // Nagłówek notatki — wciśnięte działanie jest ikoną w nagłówku, reszta
  // zostaje w menu ⋮. Zapisujemy listę przypiętych: pusta (domyślna) to
  // pełne menu.
  const pinned = normalizePinnedActions(settings.pinnedNoteActions);
  setPinnedActions(pinned);
  _initHeaderActions(pinned);

  // Ikona podglądu na liście: po najechaniu (domyślnie), zawsze albo wyłączona.
  // Widoczność robi CSS po atrybucie na <html> (list.css: data-preview-icon).
  const previewIconSelect = _byInput("preview-icon-select");
  if (previewIconSelect) {
    /** @param {string} value */
    const apply = (value) => {
      document.documentElement.dataset.previewIcon = value;
    };
    const saved = ["always", "off"].includes(settings.previewIcon)
      ? settings.previewIcon
      : "hover";
    previewIconSelect.value = saved;
    apply(saved);
    previewIconSelect.onchange = () => {
      apply(previewIconSelect.value);
      saveUiSettings({ previewIcon: previewIconSelect.value });
    };
  }

  // Przycisk "+" w sekcjach listy: domyślnie zawsze widoczny, bo samo najechanie
  // nie jest oczywiste (list.css: data-section-add).
  const sectionAddSelect = _byInput("section-add-select");
  if (sectionAddSelect) {
    /** @param {string} value */
    const apply = (value) => {
      document.documentElement.dataset.sectionAdd = value;
    };
    const saved = settings.sectionAdd === "hover" ? "hover" : "always";
    sectionAddSelect.value = saved;
    apply(saved);
    sectionAddSelect.onchange = () => {
      apply(sectionAddSelect.value);
      saveUiSettings({ sectionAdd: sectionAddSelect.value });
    };
  }

  // Układ: wygodny (domyślnie, pola kliknięcia 24px) albo kompaktowy
  // (dawne 20px). Rozmiary robi CSS po atrybucie na <html> (tokens.css).
  const densitySelect = _byInput("ui-density-select");
  if (densitySelect) {
    /** @param {string} value */
    const apply = (value) => {
      if (value === "compact") document.documentElement.dataset.density = "compact";
      else delete document.documentElement.dataset.density;
    };
    const saved = settings.density === "compact" ? "compact" : "comfortable";
    densitySelect.value = saved;
    apply(saved);
    densitySelect.onchange = () => {
      apply(densitySelect.value);
      saveUiSettings({ density: densitySelect.value });
    };
  }

  // Zoom
  const zoomSelect = _byInput("ui-zoom-select");
  if (zoomSelect) {
    zoomSelect.value = String(settings.uiZoom ?? 100);
    _applyZoom(settings.uiZoom ?? 100);
    zoomSelect.onchange = () => {
      const val = Number(zoomSelect.value);
      _applyZoom(val);
      saveUiSettings({ uiZoom: val });
    };
  }

  // Krój pisma
  const fontSelect = _byInput("ui-font-select");
  if (fontSelect) {
    fontSelect.value = settings.fontFamily ?? "system";
    _applyFont(settings.fontFamily ?? "system");
    fontSelect.onchange = () => {
      _applyFont(fontSelect.value);
      saveUiSettings({ fontFamily: fontSelect.value });
    };
  }

  // Color scheme
  _applyColorScheme(settings.colorScheme ?? "auto");
  _initSchemeToggle(settings.colorScheme ?? "auto");

  _initQuickSettings();
}

/** Kolejność zmiany motywu przyciskiem w dolnym pasku */
const QUICK_THEME_ORDER = ["auto", "dark", "light"];

/**
 * Szybkie ustawienia w dolnym pasku. Nie mają własnego stanu ani zapisu:
 * uruchamiają kontrolki panelu i czytają z nich wartości. Dzięki temu pasek
 * i panel nie mogą się rozjechać, a zapis jest w jednym miejscu.
 */
function _initQuickSettings() {
  const themeBtn = _byId("quick-theme");
  const fontBtn = _byId("quick-font");
  // Kroki −/+ są tylko w dolnym pasku; panel ma samą listę
  const zoomOutBtns = /** @type {HTMLButtonElement[]} */ (
    [_byId("quick-zoom-out")].filter(Boolean)
  );
  const zoomInBtns = /** @type {HTMLButtonElement[]} */ (
    [_byId("quick-zoom-in")].filter(Boolean)
  );
  const zoomValue = _byId("quick-zoom-value");
  const fontSelect = /** @type {HTMLSelectElement} */ (_byId("ui-font-select"));
  const zoomSelect = /** @type {HTMLSelectElement} */ (_byId("ui-zoom-select"));
  const zoomSteps = [...zoomSelect.options].map((o) => o.value);

  const currentScheme = () =>
    /** @type {HTMLElement|null} */ (document.querySelector(".scheme-btn[data-scheme].is-active"))
      ?.dataset.scheme ?? "auto";

  /** @param {HTMLSelectElement} select @param {string} value */
  const changeSelect = (select, value) => {
    select.value = value;
    select.dispatchEvent(new Event("change"));
  };

  const sync = () => {
    const scheme = currentScheme();
    QUICK_THEME_ORDER.forEach((s) => themeBtn.classList.remove(`icon--scheme-${s}`));
    themeBtn.classList.add(`icon--scheme-${scheme}`);
    const themeLabel = t("quickSettings_theme", [t(`panel_appearance_${scheme}`)]);
    themeBtn.title = themeLabel;
    themeBtn.setAttribute("aria-label", themeLabel);

    const fontLabel = t("quickSettings_font", [
      fontSelect.selectedOptions[0]?.textContent?.trim() ?? "",
    ]);
    fontBtn.title = fontLabel;
    fontBtn.setAttribute("aria-label", fontLabel);

    const step = zoomSteps.indexOf(zoomSelect.value);
    zoomValue.textContent = `${zoomSelect.value}%`;
    zoomOutBtns.forEach((btn) => {
      btn.disabled = step <= 0;
    });
    zoomInBtns.forEach((btn) => {
      btn.disabled = step >= zoomSteps.length - 1;
    });
  };

  themeBtn.onclick = () => {
    const idx = QUICK_THEME_ORDER.indexOf(currentScheme());
    const next = QUICK_THEME_ORDER[(idx + 1) % QUICK_THEME_ORDER.length];
    /** @type {HTMLElement|null} */ (
      document.querySelector(`.scheme-btn[data-scheme="${next}"]`)
    )?.click();
  };

  _byId("quick-tags").onclick = () => {
    if (panelEl.hidden) openPanel();
    switchPanelTab("tags");
  };

  fontBtn.onclick = () => {
    changeSelect(fontSelect, fontSelect.value === "lexend" ? "system" : "lexend");
  };

  zoomOutBtns.forEach((btn) => {
    btn.onclick = () => {
      changeSelect(zoomSelect, zoomSteps[zoomSteps.indexOf(zoomSelect.value) - 1]);
    };
  });
  zoomInBtns.forEach((btn) => {
    btn.onclick = () => {
      changeSelect(zoomSelect, zoomSteps[zoomSteps.indexOf(zoomSelect.value) + 1]);
    };
  });

  // Te same zdarzenia odpala też panel, więc zmiana w nim odświeża pasek
  document.addEventListener("themeChanged", sync);
  fontSelect.addEventListener("change", sync);
  zoomSelect.addEventListener("change", sync);
  sync();
}

/**
 * Pasek formatowania: Ukryty / Podstawowy / Pełny. Przełącznik nie ma
 * własnego stanu — ustawia dwa ukryte checkboxy (#toolbar-toggle czytają też
 * Alt+E i zen w app.js) i odpala ich change, a zapis robią ich handlery.
 * „Ukryty” nie rusza pola „pełny”, więc Alt+E przywraca poprzedni wariant.
 */
function _initToolbarMode() {
  const group = document.getElementById("toolbar-mode");
  const show = _byInput("toolbar-toggle");
  const full = _byInput("toolbar-full-toggle");
  if (!group || !show || !full) return;
  const buttons = /** @type {HTMLButtonElement[]} */ (
    [...group.querySelectorAll("[data-toolbar-mode]")]
  );
  const current = () => (!show.checked ? "off" : full.checked ? "full" : "basic");

  const sync = () => {
    const mode = current();
    for (const btn of buttons) {
      const on = btn.dataset.toolbarMode === mode;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-checked", String(on));
      btn.tabIndex = on ? 0 : -1;
    }
  };

  /** @param {HTMLInputElement} input @param {boolean} value */
  const set = (input, value) => {
    if (input.checked === value) return;
    input.checked = value;
    input.dispatchEvent(new Event("change"));
  };

  /** @param {string|undefined} mode */
  const choose = (mode) => {
    if (mode !== "off") set(full, mode === "full");
    set(show, mode !== "off");
    sync();
  };

  buttons.forEach((btn, i) => {
    btn.onclick = () => choose(btn.dataset.toolbarMode);
    // Strzałki jak w każdej grupie radio: wybór idzie za fokusem
    btn.onkeydown = (e) => {
      const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      const next = buttons[(i + step + buttons.length) % buttons.length];
      choose(next.dataset.toolbarMode);
      next.focus();
    };
  });
  show.addEventListener("change", sync);
  full.addEventListener("change", sync);
  sync();
}

/**
 * Działania w nagłówku notatki: przycisk wciśnięty = ikona w nagłówku, reszta
 * w menu ⋮. Podgląd nad przyciskami pokazuje skutek od razu.
 * @param {string[]} initial
 */
function _initHeaderActions(initial) {
  const buttons = /** @type {HTMLButtonElement[]} */ (
    [...document.querySelectorAll("button[data-note-action]")]
  );
  const previewIcons = /** @type {HTMLElement[]} */ (
    [...document.querySelectorAll("[data-preview-action]")]
  );
  let pinned = [...initial];

  const sync = () => {
    for (const btn of buttons) {
      btn.setAttribute(
        "aria-pressed",
        String(pinned.includes(btn.dataset.noteAction ?? "")),
      );
    }
    for (const icon of previewIcons) {
      icon.hidden = !pinned.includes(icon.dataset.previewAction ?? "");
    }
  };

  for (const btn of buttons) {
    btn.onclick = () => {
      const id = btn.dataset.noteAction ?? "";
      const next = new Set(pinned);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      // Kolejność jak w nagłówku, nie kolejność klikania
      pinned = buttons
        .map((b) => b.dataset.noteAction ?? "")
        .filter((a) => next.has(a));
      setPinnedActions(pinned);
      saveUiSettings({ pinnedNoteActions: pinned });
      sync();
    };
  }
  sync();
}

/** @param {boolean} on */
function _applyEditorPlaceholder(on) {
  document.documentElement.dataset.editorPlaceholder = on ? "" : "off";
}

/** @param {boolean} show */
function _applyToolbar(show) {
  _byId("toolbar").hidden = !show;
}

/**
 * Ustawia krój interfejsu. Podmieniamy atrybut, nie style — reszta idzie
 * przez token --font-ui w tokens.css, więc sidebar i popup zmieniają się
 * razem, bez dublowania listy fontów w JS.
 *
 * Gdy pliku Lexenda nie ma w paczce, @font-face nie zadziała i zostaje
 * fallback systemowy — przełącznik nigdy nie zostawia pustego interfejsu.
 *
 * @param {string} value "system" albo "lexend"
 */
function _applyFont(value) {
  if (value === "lexend") {
    document.documentElement.dataset.font = "lexend";
  } else {
    delete document.documentElement.dataset.font;
  }
}

/** @param {number} value */
function _applyZoom(value) {
  // Bazowy font-size to 81.25% (z base.css). Skalujemy proporcjonalnie.
  const base = 81.25;
  document.documentElement.style.fontSize =
    value === 100 ? "" : `${(base * value) / 100}%`;
}

/**
 * Ustawia data-theme na <html> na podstawie wybranego trybu.
 * 'auto'  → brak atrybutu (CSS media query prefers-color-scheme decyduje)
 * 'light' → data-theme="light"
 * 'dark'  → data-theme="dark"
 */
/** @param {string} scheme */
function _applyColorScheme(scheme) {
  const html = document.documentElement;
  if (scheme === "auto") {
    html.removeAttribute("data-theme");
  } else {
    html.dataset.theme = scheme;
  }
}

/** @param {string} activeScheme */
function _initSchemeToggle(activeScheme) {
  const btns = /** @type {NodeListOf<HTMLElement>} */ (
    document.querySelectorAll(".scheme-btn[data-scheme]")
  );
  if (!btns.length) return;

  // Zaznacz aktywny przycisk
  btns.forEach((btn) => {
    btn.classList.toggle(
      "is-active",
      btn.dataset.scheme === activeScheme,
    );
  });

  // Handler kliku
  btns.forEach((btn) => {
    btn.onclick = () => {
      const scheme = btn.dataset.scheme ?? "auto";
      _applyColorScheme(scheme);
      saveUiSettings({ colorScheme: scheme });
      btns.forEach((b) => b.classList.toggle("is-active", b === btn));
      document.dispatchEvent(new CustomEvent("themeChanged"));
    };
  });
}

/**
 * Włącza/wyłącza custom tooltips globalnie przez tooltip.js.
 */
/** @param {boolean} show */
function _applyToolbarTooltips(show) {
  setTooltipsEnabled(show);
}
/* ── Sanityzacja HTML z importu ────────────────── */

// Dozwolone tagi w content notatki. Wszystko poza tym idzie out.
// Sanityzacja HTML (ALLOWED_TAGS, ALLOWED_ATTRS, safeHref, _cleanNode)
// → przeniesiona do sanitize.js (importowane wyżej jako sanitizeHTML)
/* ══ Color picker ═══════════════════════════════ */

/** @type {HTMLElement|null} */
let _colorPickerEl = null;

/** @param {Tag} tag @param {HTMLElement} anchor */
function _openColorPicker(tag, anchor) {
  if (_colorPickerEl) {
    _colorPickerEl.remove();
    _colorPickerEl = null;
  }

  const picker = document.createElement("div");
  picker.className = "color-picker-popup";
  _colorPickerEl = picker;

  const grid = document.createElement("div");
  grid.className = "color-picker-grid";

  const isDark =
    document.documentElement.dataset.theme === "dark" ||
    (!document.documentElement.dataset.theme &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  PALETTE.forEach((color) => {
    const swatch = document.createElement("button");
    swatch.className = "color-picker-swatch";
    const swatchBg = isDark && color.darkBg ? color.darkBg : color.bg;
    const swatchFg = isDark && color.darkFg ? color.darkFg : color.fg;
    swatch.style.setProperty("--swatch-bg", swatchBg);
    swatch.style.setProperty("--swatch-fg", swatchFg);
    if (tag.color.bg === color.bg) swatch.classList.add("is-active");
    swatch.title = color.bg;
    swatch.onclick = () => {
      updateTagColor(tag.id, color);
      _colorPickerEl?.remove();
      _colorPickerEl = null;
      _renderTagsPanel();
      renderTagSelector();
      renderList();
    };
    grid.appendChild(swatch);
  });

  picker.appendChild(grid);

  const sep = document.createElement("div");
  sep.className = "color-picker-sep";
  picker.appendChild(sep);

  const customRow = document.createElement("label");
  customRow.className = "color-picker-custom";

  const customLabel = document.createElement("span");
  customLabel.textContent = t("panel_tags_customColor");

  const customInput = document.createElement("input");
  customInput.type = "color";
  customInput.value = tag.color.bg;
  customInput.className = "color-picker-input";

  customInput.addEventListener("change", () => {
    const bg = customInput.value;
    const r = parseInt(bg.slice(1, 3), 16);
    const g = parseInt(bg.slice(3, 5), 16);
    const b = parseInt(bg.slice(5, 7), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const fg = luminance > 0.5 ? "#1f2937" : "#f9fafb";
    updateTagColor(tag.id, { bg, fg });
    _colorPickerEl?.remove();
    _colorPickerEl = null;
    _renderTagsPanel();
    renderTagSelector();
    renderList();
  });

  customRow.appendChild(customLabel);
  customRow.appendChild(customInput);
  picker.appendChild(customRow);

  document.body.appendChild(picker);
  const rect = anchor.getBoundingClientRect();
  picker.style.position = "fixed";
  picker.style.top = `${rect.bottom + 4}px`;
  picker.style.left = `${Math.min(rect.left, window.innerWidth - (picker.getBoundingClientRect().width || 180) - 8)}px`;
  picker.style.zIndex = "9999";

  setTimeout(() => {
    document.addEventListener("click", function _close() {
      _colorPickerEl?.remove();
      _colorPickerEl = null;
      document.removeEventListener("click", _close);
    });
  }, 0);
}

/* ── Niedawno usunięte ─────────────────────────── */

export function renderDeletedNotes() {
  const container = _byId("deleted-notes-list");
  const countEl = _byId("deleted-notes-count");
  const emptyEl = _byId("deleted-notes-empty");
  const emptyBtn = _byId("deleted-empty-btn");
  if (!container) return;

  const items = state.deletedNotes ?? [];
  if (countEl) countEl.textContent = items.length ? `(${items.length})` : "";
  if (emptyBtn) emptyBtn.hidden = items.length === 0;

  // Stare wpisy nie znikają same — przycisk tylko proponuje sprzątanie
  const oldBtn = _byId("deleted-old-btn");
  if (oldBtn) {
    const oldCount = splitOldTrash(items).old.length;
    oldBtn.hidden = oldCount === 0;
    oldBtn.textContent = t("panel_deletedNotes_removeOld", [
      String(TRASH_OLD_DAYS),
      String(oldCount),
    ]);
  }

  if (items.length === 0) {
    container.hidden = true;
    if (emptyEl) emptyEl.hidden = false;
    return;
  }

  container.hidden = false;
  if (emptyEl) emptyEl.hidden = true;

  container.innerHTML = "";
  items.forEach((note) => {
    const row = document.createElement("div");
    row.className = "deleted-item";

    const info = document.createElement("div");
    info.className = "deleted-item__info";

    const iconClass = note.type === "task" ? "icon--task" : "icon--note";
    const title = note.title?.trim() || t("deletedNote_untitled");
    const ago = _timeAgo(note.deletedAt);
    const preview = _contentPreview(note.content);

    const previewTip = preview
      ? preview.length > 160
        ? preview.slice(0, 160) + "…"
        : preview
      : t("note_preview_empty");

    // Tytuł pochodzi od użytkownika (także z importu), więc trafia do DOM
    // jako tekst, nie jako HTML — pilnuje tego tests/security-surface.test.mjs
    const icon = document.createElement("span");
    icon.className = `deleted-item__icon ${iconClass}`;
    const titleEl = document.createElement("span");
    titleEl.className = "deleted-item__title";
    titleEl.textContent = title;
    const agoEl = document.createElement("span");
    agoEl.className = "deleted-item__ago";
    agoEl.textContent = ago;
    info.append(icon, titleEl, agoEl);

    const previewEl = document.createElement("div");
    previewEl.className = "deleted-item__preview";
    previewEl.hidden = true;
    previewEl.textContent = preview || t("deletedNote_noContent");

    info.style.cursor = "pointer";
    info.addEventListener("click", () => {
      previewEl.hidden = !previewEl.hidden;
      row.classList.toggle("deleted-item--expanded", !previewEl.hidden);
    });

    const actions = document.createElement("div");
    actions.className = "deleted-item__actions";

    const previewIconBtn = document.createElement("button");
    previewIconBtn.className = "note-item__preview icon--preview";
    previewIconBtn.setAttribute("aria-label", t("note_preview_ariaLabel"));
    previewIconBtn.title = previewTip;
    previewIconBtn.addEventListener("click", (e) => e.stopPropagation());
    actions.appendChild(previewIconBtn);

    const restoreBtn = document.createElement("button");
    restoreBtn.className =
      "icon-btn icon-btn--sm icon-btn--ghost icon--restore";
    restoreBtn.title = t("deletedNote_restore");
    restoreBtn.setAttribute("aria-label", t("deletedNote_restore"));
    restoreBtn.onclick = () => _restoreNote(note.id);

    const permBtn = document.createElement("button");
    permBtn.className =
      "icon-btn icon-btn--sm icon-btn--ghost icon--delete-forever deleted-item__delete-btn";
    permBtn.title = t("deletedNote_deletePermanently");
    permBtn.setAttribute("aria-label", t("deletedNote_deletePermanently"));
    permBtn.onclick = () => _permanentDelete(note.id);

    actions.appendChild(restoreBtn);
    actions.appendChild(permBtn);
    row.appendChild(info);
    row.appendChild(previewEl);
    row.appendChild(actions);
    container.appendChild(row);
  });
}

/** @param {string} id */
function _restoreNote(id) {
  // Rdzeń przywracania (stan + zapis + alarm + renderList) współdzielony
  // z akcją Cofnij w toaście — patrz notes.js::restoreDeletedNote
  if (!restoreDeletedNote(id)) return;
  renderDeletedNotes();
}

/** @param {string} id */
function _permanentDelete(id) {
  state.deletedNotes = state.deletedNotes.filter((n) => n.id !== id);
  saveDeletedNotes(state.deletedNotes);
  renderDeletedNotes();
  updateStorageUsage();
}

function _removeOldDeletedNotes() {
  const { old, rest } = splitOldTrash(state.deletedNotes);
  if (!old.length) return;
  const question = t("deletedNotes_confirmRemoveOld", [
    String(TRASH_OLD_DAYS),
    String(old.length),
  ]);
  if (!window.confirm(question)) return;
  state.deletedNotes = rest;
  saveDeletedNotes(rest);
  renderDeletedNotes();
  updateStorageUsage();
}

function _emptyDeletedNotes() {
  if (!state.deletedNotes.length) return;
  if (!window.confirm(t("deletedNotes_confirmEmpty"))) return;
  state.deletedNotes = [];
  saveDeletedNotes([]);
  renderDeletedNotes();
  updateStorageUsage();
}

/** @param {number} ts */
function _timeAgo(ts) {
  const sec = Math.floor((Date.now() - ts) / 1000);
  if (sec < 60) return t("timeAgo_justNow");
  if (sec < 3600) return t("timeAgo_minutes", [String(Math.floor(sec / 60))]);
  if (sec < 86400) return t("timeAgo_hours", [String(Math.floor(sec / 3600))]);
  if (sec < 30 * 86400)
    return t("timeAgo_days", [String(Math.floor(sec / 86400))]);
  return new Date(ts).toLocaleDateString();
}

/**
 * Podgląd treści dla kosza. Korzysta ze wspólnego htmlToPreviewText —
 * wcześniej była tu druga implementacja wycinająca tagi regexem, przez
 * co encje HTML (&amp;, &lt;) zostawały nierozwinięte w podglądzie.
 * @param {string} html
 */
function _contentPreview(html) {
  const text = htmlToPreviewText(html).replace(/\n/g, " ");
  return text.length > 120 ? text.slice(0, 120) + "…" : text;
}
