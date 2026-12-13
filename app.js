/* Gear tracker UI: sorting, collapsible groups, per-group progress. */
(() => {
  const { classes, slots } = window.GEAR_DATA;
  (window.GEAR_IMPORTS || []).forEach(g => {
    const c = classes.find(x => x.id === g.classId);
    if (c) c.items = g.items;
  });

  const $ = s => document.querySelector(s);
  const picker = $("#classPicker");
  const tracker = $("#tracker");
  const content = $("#content");
  const search = $("#search");
  const dungeonFilter = $("#dungeonFilter");
  const sortBy = $("#sortBy");
  const hideDoneBtn = $("#hideDone");
  const onlyBisBtn = $("#onlyBis");
  const collapseAllBtn = $("#collapseAll");
  const expandAllBtn = $("#expandAll");
  const resetBtn = $("#resetProgress");
  const progressCount = $("#progressCount");
  const progressPercent = $("#progressPercent");
  const progressBar = $("#progressBar");

  const LS = {
    item: (cls, id) => `forever-gear:${cls}:${id}`,
    lastClass: "forever-last-class",
    view: "forever-view",
    sort: "forever-sort",
    hideDone: "forever-hide-done",
    onlyBis: "forever-only-bis",
    collapsed: cls => `forever-collapsed:${cls}`,
  };

  let selected = null;
  let view = localStorage.getItem(LS.view) === "dungeons" ? "dungeons" : "slots";
  let hideDone = localStorage.getItem(LS.hideDone) === "1";
  let onlyBis = localStorage.getItem(LS.onlyBis) === "1";
  let collapsed = {};
  const groupItems = new Map();

  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sourceOf = item => item.dungeon || item.source || "";
  const baseSlot = slot => slot.replace(/\s*[12]$/, "");

  // Источники из импорта содержат мусорные префиксы вида "1 " / "2x " — чистим их.
  const SOURCE_TYPES = [
    [/quest/i, "Квест"],
    [/reputation/i, "Репутация"],
    [/crafted/i, "Крафт"],
    [/pvp/i, "PvP"],
    [/rare spawn/i, "Редкий моб"],
    [/vendor|pix xizzix|sack of spoils/i, "Вендор"],
  ];
  const cleanSource = raw => raw.replace(/^\d+x?\s+/i, "").replace(/\s+/g, " ").trim();
  const sourceType = raw => (SOURCE_TYPES.find(([re]) => re.test(raw)) || [null, "Подземелье"])[1];
  const sourceKey = item => cleanSource(sourceOf(item));

  const isDone = item => localStorage.getItem(LS.item(selected.id, item.id)) === "1";
  const setDone = (item, value) => localStorage.setItem(LS.item(selected.id, item.id), value ? "1" : "0");
  const countDone = (items, cls = selected) => items.reduce((n, i) => n + (localStorage.getItem(LS.item(cls.id, i.id)) === "1" ? 1 : 0), 0);

  const sorters = {
    default: () => 0,
    bis: (a, b) => (b.primary ? 1 : 0) - (a.primary ? 1 : 0),
    missing: (a, b) => (isDone(a) ? 1 : 0) - (isDone(b) ? 1 : 0),
    name: (a, b) => a.name.localeCompare(b.name),
    source: (a, b) => sourceKey(a).localeCompare(sourceKey(b)) || a.name.localeCompare(b.name),
  };
  const sortItems = items => [...items].sort(sorters[sortBy.value] || sorters.default);

  function loadCollapsed() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LS.collapsed(selected.id)) || "{}");
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }
  const saveCollapsed = () => localStorage.setItem(LS.collapsed(selected.id), JSON.stringify(collapsed));
  const setChip = (btn, on) => {
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", String(on));
  };

  function renderPicker() {
    picker.innerHTML = classes.map((c, i) => {
      const total = c.items.length;
      const got = total ? countDone(c.items, c) : 0;
      const pct = total ? Math.round((got / total) * 100) : 0;
      return `<button class="class-card ${c.className}" data-class="${c.id}">
        <span class="class-index">0${i + 1}</span>
        <span class="class-short">${esc(c.short)}</span>
        <span class="class-name">${esc(c.name)}</span>
        <span class="class-progress"><span class="class-progress-bar"><i style="width:${pct}%"></i></span><em>${total ? `${got} / ${total}` : "нет данных"}</em></span>
        <span class="class-arrow">↗</span>
      </button>`;
    }).join("");
    picker.querySelectorAll("[data-class]").forEach(b => (b.onclick = () => select(b.dataset.class)));
  }

  function updatePickerProgress() {
    classes.forEach(c => {
      const card = picker.querySelector(`[data-class="${c.id}"]`);
      if (!card) return;
      const total = c.items.length;
      const got = total ? countDone(c.items, c) : 0;
      const pct = total ? Math.round((got / total) * 100) : 0;
      card.querySelector(".class-progress-bar i").style.width = pct + "%";
      card.querySelector(".class-progress em").textContent = total ? `${got} / ${total}` : "нет данных";
    });
  }

  function select(id, scroll = true) {
    selected = classes.find(c => c.id === id);
    if (!selected) return;
    localStorage.setItem(LS.lastClass, id);
    collapsed = loadCollapsed();
    tracker.hidden = false;
    $("#classEyebrow").textContent = `${selected.short} · PRE-RAID`;
    $("#classTitle").textContent = selected.name;
    search.value = "";
    dungeonFilter.value = "";
    updateFilter();
    updatePickerProgress();
    render();
    if (scroll) tracker.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function updateFilter() {
    const prev = dungeonFilter.value;
    const sources = [...new Set(selected.items.map(sourceKey).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    dungeonFilter.innerHTML = `<option value="">Все источники</option>${sources.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join("")}`;
    if (sources.includes(prev)) dungeonFilter.value = prev;
  }

  function filtered() {
    const q = search.value.trim().toLocaleLowerCase();
    const source = dungeonFilter.value;
    return selected.items.filter(x => {
      if (source && sourceKey(x) !== source) return false;
      if (onlyBis && !x.primary) return false;
      if (!q) return true;
      return [x.name, x.slot, x.boss, x.source, x.dungeon, x.rating].join(" ").toLocaleLowerCase().includes(q);
    });
  }

  function card(x) {
    const src = [x.boss, cleanSource(x.dungeon), cleanSource(x.source)].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(" · ");
    const checked = isDone(x);
    return `<label class="item-card ${checked ? "done" : ""}">
      <span class="check"><input type="checkbox" data-item="${esc(x.id)}" ${checked ? "checked" : ""}><span class="checkmark"></span></span>
      <span class="item-main"><span class="item-name">${esc(x.name)}</span><span class="item-meta">${esc(x.slot)}${src ? ` <span>·</span> ${esc(src)}` : ""}</span></span>
      ${x.primary ? '<span class="rating primary-rating">BiS</span>' : x.rating ? `<span class="rating">${esc(x.rating)}</span>` : ""}
    </label>`;
  }

  function group(key, title, all, visible, countLabel, type) {
    groupItems.set(key, all);
    const got = countDone(all);
    const total = all.length;
    const isCollapsed = !!collapsed[key];
    return `<section class="group${isCollapsed ? " collapsed" : ""}" data-group="${esc(key)}">
      <button class="group-head" type="button" aria-expanded="${!isCollapsed}">
        <span class="group-caret" aria-hidden="true"></span>
        <span class="group-title">${esc(title)}</span>
        ${type ? `<span class="group-type">${esc(type)}</span>` : ""}
        <span class="group-stats"><span class="group-progress${got === total ? " complete" : ""}">${got}/${total}</span><span class="group-count">${esc(countLabel)}</span></span>
      </button>
      <div class="group-body">${visible.map(card).join("")}</div>
    </section>`;
  }

  function updateHeader() {
    const total = selected.items.length;
    const got = countDone(selected.items);
    progressCount.textContent = `${got} / ${total}`;
    progressPercent.textContent = total ? `${Math.round((got / total) * 100)}%` : "0%";
    progressBar.style.width = (total ? (got / total) * 100 : 0) + "%";
  }

  function updateGroupStats(section) {
    if (!section) return;
    const all = groupItems.get(section.dataset.group) || [];
    const got = countDone(all);
    const badge = section.querySelector(".group-progress");
    badge.textContent = `${got}/${all.length}`;
    badge.classList.toggle("complete", got === all.length);
  }

  function render() {
    groupItems.clear();
    updateHeader();
    const items = filtered();

    if (!selected.items.length) {
      content.innerHTML = '<div class="empty"><span class="empty-icon">＋</span><h3>Список пока пуст</h3><p>Данные для этой специализации ещё не добавлены.</p></div>';
      return;
    }
    if (!items.length) {
      const hint = hideDone ? "Возможно, всё уже получено — снимите фильтр «Скрыть полученные»." : onlyBis ? "Снимите фильтр «Только BiS»." : "Измените поиск или фильтр источника.";
      content.innerHTML = `<div class="empty compact">Ничего не найдено.<br>${hint}</div>`;
      return;
    }

    if (view === "dungeons") {
      const groups = new Map();
      items.forEach(x => {
        const key = sourceKey(x) || "Прочие источники";
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(x);
      });
      content.innerHTML = [...groups]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([name, xs]) => {
          const visible = hideDone ? xs.filter(x => !isDone(x)) : xs;
          return visible.length ? group(name, name, xs, sortItems(visible), `${xs.length} предметов`, sourceType(name)) : "";
        })
        .join("");
    } else {
      const order = [...new Set(slots.map(baseSlot))];
      content.innerHTML = order
        .map(slot => {
          const xs = items.filter(x => baseSlot(x.slot).toLowerCase() === slot.toLowerCase());
          if (!xs.length) return "";
          const visible = hideDone ? xs.filter(x => !isDone(x)) : xs;
          return visible.length ? group(slot, slot, xs, sortItems(visible), `${xs.length} вариантов`) : "";
        })
        .join("");
    }
    if (!content.querySelector(".group")) {
      const hint = hideDone
        ? "Все предметы по текущему фильтру уже отмечены. Снимите фильтр «Скрыть полученные», чтобы увидеть список."
        : "Все предметы по текущему фильтру уже отмечены. Снимите фильтр «Только BiS», чтобы увидеть остальное.";
      content.innerHTML = `<div class="empty compact">${hint}</div>`;
      return;
    }
    content.querySelectorAll(".group").forEach(updateGroupStats);
  }

  function afterToggle(input) {
    const item = selected.items.find(x => x.id === input.dataset.item);
    if (!item) return;
    setDone(item, input.checked);
    const cardEl = input.closest(".item-card");
    cardEl.classList.toggle("done", input.checked);
    const section = cardEl.closest(".group");
    updateGroupStats(section);
    updateHeader();
    updatePickerProgress();
    if (hideDone && input.checked) {
      cardEl.remove();
      if (section && !section.querySelector(".item-card")) section.remove();
      if (!content.querySelector(".item-card")) render();
    }
  }

  content.addEventListener("change", e => {
    const input = e.target.closest("[data-item]");
    if (input && selected) afterToggle(input);
  });

  content.addEventListener("click", e => {
    const head = e.target.closest(".group-head");
    if (!head || !selected) return;
    const section = head.closest(".group");
    const key = section.dataset.group;
    collapsed[key] = !collapsed[key];
    section.classList.toggle("collapsed", !!collapsed[key]);
    head.setAttribute("aria-expanded", String(!collapsed[key]));
    saveCollapsed();
  });

  document.querySelectorAll(".tab").forEach(b => {
    b.classList.toggle("active", b.dataset.view === view);
    b.onclick = () => {
      view = b.dataset.view;
      localStorage.setItem(LS.view, view);
      document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t === b));
      if (selected) render();
    };
  });

  search.oninput = () => selected && render();
  dungeonFilter.onchange = () => selected && render();
  sortBy.onchange = () => {
    localStorage.setItem(LS.sort, sortBy.value);
    if (selected) render();
  };

  hideDoneBtn.onclick = () => {
    hideDone = !hideDone;
    localStorage.setItem(LS.hideDone, hideDone ? "1" : "0");
    setChip(hideDoneBtn, hideDone);
    if (selected) render();
  };
  onlyBisBtn.onclick = () => {
    onlyBis = !onlyBis;
    localStorage.setItem(LS.onlyBis, onlyBis ? "1" : "0");
    setChip(onlyBisBtn, onlyBis);
    if (selected) render();
  };

  function setAllCollapsed(state) {
    if (!selected) return;
    content.querySelectorAll(".group").forEach(section => {
      const key = section.dataset.group;
      if (state) collapsed[key] = true;
      else delete collapsed[key];
      section.classList.toggle("collapsed", state);
      section.querySelector(".group-head").setAttribute("aria-expanded", String(!state));
    });
    saveCollapsed();
  }
  collapseAllBtn.onclick = () => setAllCollapsed(true);
  expandAllBtn.onclick = () => setAllCollapsed(false);

  resetBtn.onclick = () => {
    if (!selected || !selected.items.length) return;
    if (!confirm(`Сбросить прогресс для «${selected.name}»?`)) return;
    selected.items.forEach(i => localStorage.removeItem(LS.item(selected.id, i.id)));
    updatePickerProgress();
    render();
  };

  const savedSort = localStorage.getItem(LS.sort);
  if (savedSort && sorters[savedSort]) sortBy.value = savedSort;
  setChip(hideDoneBtn, hideDone);
  setChip(onlyBisBtn, onlyBis);
  renderPicker();

  const lastClass = localStorage.getItem(LS.lastClass);
  if (lastClass && classes.some(c => c.id === lastClass)) select(lastClass, false);
})();
