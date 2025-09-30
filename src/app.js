(function () {
  'use strict';

  // Storage keys
  const STORAGE_ITEMS = 'todo.items';
  const STORAGE_FILTER = 'todo.filter';

  // Elements
  const inputEl = document.getElementById('new-task-input');
  const addBtn = document.getElementById('add-task-btn');
  const listEl = document.getElementById('todo-list');
  const countEl = document.getElementById('task-count');
  const filtersEl = document.getElementById('filters');
  const clearBtn = document.getElementById('clear-completed-btn');
  const emptyEl = document.getElementById('empty-state');
  const noMatchEl = document.getElementById('no-match-state');
  const liveRegion = document.getElementById('live-region');
  const themeToggle = document.getElementById('theme-toggle');

  // State
  let items = [];
  let currentFilter = 'all';

  // Utils
  const uid = () => 't' + Math.random().toString(36).slice(2, 9);
  const announce = (msg) => { if (liveRegion) { liveRegion.textContent = msg; } };
  // debounced save
  let saveTimer = null;
  const saveNow = () => {
    try {
      localStorage.setItem(STORAGE_ITEMS, JSON.stringify(items));
      localStorage.setItem(STORAGE_FILTER, currentFilter);
    } catch (_) { /* ignore */ }
  };
  const save = () => {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 150);
  };
  const load = () => {
    try {
      const raw = localStorage.getItem(STORAGE_ITEMS);
      items = Array.isArray(JSON.parse(raw)) ? JSON.parse(raw) : [];
    } catch (_) { items = []; }
    try {
      const f = localStorage.getItem(STORAGE_FILTER);
      currentFilter = (f === 'active' || f === 'completed') ? f : 'all';
    } catch (_) { currentFilter = 'all'; }
  };

  // Rendering
  function render() {
    // filters UI state
    [...filtersEl.querySelectorAll('[data-filter]')].forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.filter === currentFilter));
    });

    // filtered items
    let visible = items;
    if (currentFilter === 'active') visible = items.filter((i) => !i.completed);
    if (currentFilter === 'completed') visible = items.filter((i) => i.completed);

    // list
    listEl.innerHTML = '';
    visible.forEach((item) => listEl.appendChild(renderItem(item)));

    // empty states
    const hasAny = items.length > 0;
    const hasVisible = visible.length > 0;
    emptyEl.hidden = hasAny;
    noMatchEl.hidden = hasVisible || !hasAny ? true : false;
    if (hasAny && !hasVisible) noMatchEl.hidden = false;

    // stats
    const remaining = items.filter((i) => !i.completed).length;
    countEl.textContent = `${remaining} ${remaining === 1 ? 'item' : 'items'} left`;

    // clear completed
    const anyCompleted = items.some((i) => i.completed);
    clearBtn.disabled = !anyCompleted;
  }

  function renderItem(item) {
    const li = document.createElement('li');
    li.className = 'todo-item enter';
    li.dataset.id = item.id;
    li.draggable = true;

    const label = document.createElement('label');
    label.className = 'todo-toggle';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'todo-checkbox';
    checkbox.checked = !!item.completed;

    const span = document.createElement('span');
    span.className = 'todo-text' + (item.completed ? ' completed' : '');
    span.textContent = item.text;

    label.appendChild(checkbox);
    label.appendChild(span);

    const del = document.createElement('button');
    del.className = 'todo-delete';
    del.setAttribute('aria-label', 'Delete task');
    del.textContent = '×';

    li.appendChild(label);
    li.appendChild(del);

    // events per item
    checkbox.addEventListener('change', () => {
      item.completed = checkbox.checked;
      save();
      render();
      announce(checkbox.checked ? 'Task completed' : 'Task marked active');
    });

    del.addEventListener('click', () => {
      // animate out then remove
      li.classList.add('exit');
      setTimeout(() => {
        items = items.filter((t) => t.id !== item.id);
        save();
        render();
        announce('Task deleted');
      }, 180);
    });

    // inline edit
    let editTimeout = null;
    const startEdit = () => {
      const input = document.createElement('input');
      input.className = 'todo-edit';
      input.value = item.text;
      span.replaceWith(input);
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);

      const commit = () => {
        const next = input.value.trim();
        if (next.length === 0) {
          // revert to old text if empty
          input.replaceWith(span);
          announce('Empty text not allowed; changes discarded');
          return;
        }
        item.text = next;
        save();
        render();
        announce('Task updated');
      };

      const cancel = () => {
        input.replaceWith(span);
        announce('Edit cancelled');
      };

      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); commit(); }
        if (e.key === 'Escape') { e.preventDefault(); cancel(); }
      });
      input.addEventListener('blur', commit);
    };

    span.addEventListener('dblclick', startEdit);
    // touch-hold (mobile)
    let touchTimer = null;
    span.addEventListener('touchstart', () => {
      touchTimer = setTimeout(startEdit, 400);
    });
    span.addEventListener('touchend', () => { if (touchTimer) clearTimeout(touchTimer); });

    return li;
  }

  // Actions
  function addTask(text) {
    const t = text.trim();
    if (t.length === 0) return;
    const task = { id: uid(), text: t, completed: false };
    items.push(task);
    save();
    render();
    announce('Task added');
  }

  function setFilter(next) {
    currentFilter = (next === 'active' || next === 'completed') ? next : 'all';
    save();
    render();
  }

  function clearCompleted() {
    const before = items.length;
    items = items.filter((i) => !i.completed);
    save();
    render();
    const removed = before - items.length;
    if (removed > 0) announce(`${removed} completed ${removed === 1 ? 'task' : 'tasks'} cleared`);
  }

  // Wire events
  addBtn.addEventListener('click', () => {
    addTask(inputEl.value);
    inputEl.value = '';
    inputEl.focus();
  });

  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      addTask(inputEl.value);
      inputEl.value = '';
    }
  });

  filtersEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filter]');
    if (!btn) return;
    setFilter(btn.dataset.filter);
  });

  clearBtn.addEventListener('click', clearCompleted);

  // Theme persistence
  (function initTheme(){
    const ls = localStorage.getItem('todo.theme');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const theme = ls || (prefersDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);
  })();

  themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('todo.theme', next); } catch(_) {}
  });

  // Drag & Drop reorder
  let dragId = null;
  listEl.addEventListener('dragstart', (e) => {
    const li = e.target.closest('.todo-item');
    if (!li) return;
    dragId = li.dataset.id;
    li.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
  });
  listEl.addEventListener('dragend', (e) => {
    const li = e.target.closest('.todo-item');
    if (li) li.classList.remove('dragging');
    dragId = null;
  });
  listEl.addEventListener('dragover', (e) => {
    e.preventDefault();
    const afterEl = getDragAfterElement(listEl, e.clientY);
    const dragging = listEl.querySelector('.dragging');
    if (!dragging) return;
    if (afterEl == null) {
      listEl.appendChild(dragging);
    } else {
      listEl.insertBefore(dragging, afterEl);
    }
  });

  function getDragAfterElement(container, y) {
    const els = [...container.querySelectorAll('.todo-item:not(.dragging)')];
    return els.reduce((closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > closest.offset) {
        return { offset, element: child };
      } else {
        return closest;
      }
    }, { offset: Number.NEGATIVE_INFINITY }).element;
  }

  // Keyboard reorder (Alt+ArrowUp/Down)
  listEl.addEventListener('keydown', (e) => {
    if (!(e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown'))) return;
    const li = e.target.closest('.todo-item');
    if (!li) return;
    const id = li.dataset.id;
    const idx = items.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const swapWith = e.key === 'ArrowUp' ? idx - 1 : idx + 1;
    if (swapWith < 0 || swapWith >= items.length) return;
    [items[idx], items[swapWith]] = [items[swapWith], items[idx]];
    save();
    render();
    const newEl = listEl.querySelector(`[data-id="${id}"] .todo-delete`);
    if (newEl) newEl.focus();
  });

  // Init
  load();
  render();
})();
