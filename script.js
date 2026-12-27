const KEY = 'taskPlanner.tasks';
const CATS = ['Work', 'Personal', 'Study'];
const $ = s => document.querySelector(s);
let tasks = [], status = 'All', editing = null, removed = [], canSave = true;

function warn(msg) { $('#warn').textContent = msg; $('#warn').hidden = false; }

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(data)) throw new Error('bad data');
    tasks = data.filter(t => t && typeof t.title === 'string' && CATS.includes(t.category));
  } catch (e) {
    canSave = false;
    warn('Saved tasks could not be read, so changes won’t be saved. Your stored data is left untouched.');
  }
}

function save() {
  if (!canSave) return;
  try { localStorage.setItem(KEY, JSON.stringify(tasks)); }
  catch (e) { warn('This browser blocked saving. Changes will be lost on reload.'); }
}

// Builds an element; text is set safely, never parsed as HTML.
function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

const today = () => {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

function editForm(task) {
  const d = editing;
  const title = el('input', { className: 'title', value: d.title, required: true, maxLength: 200, ariaLabel: 'Task title' });
  const cat = el('select', { ariaLabel: 'Category' }, ...CATS.map(c => el('option', { textContent: c })));
  cat.value = d.category;
  const due = el('input', { type: 'date', value: d.due, ariaLabel: 'Due date' });
  const form = el('form', { className: 'fields' }, title, cat, due,
    el('button', { className: 'primary', textContent: 'Save' }),
    el('button', { type: 'button', textContent: 'Cancel', onclick: () => { editing = null; render(); } }));
  form.oninput = () => Object.assign(d, { title: title.value, category: cat.value, due: due.value });
  form.onsubmit = e => {
    e.preventDefault();
    if (!title.value.trim()) return title.focus();
    Object.assign(task, { title: title.value.trim(), category: cat.value, due: due.value });
    editing = null; save(); render();
  };
  return form;
}

function row(t) {
  const li = el('li', { className: t.done ? 'done' : '' });
  li.style.setProperty('--c', `var(--${t.category.toLowerCase()})`);
  if (editing && editing.id === t.id) { li.append(editForm(t)); return li; }

  const check = el('input', { type: 'checkbox', checked: t.done, ariaLabel: 'Complete: ' + t.title });
  check.onchange = () => { t.done = check.checked; save(); render(); };

  const meta = el('div', { className: 'meta' }, el('span', { className: 'cat', textContent: t.category }));
  if (t.due) {
    const late = !t.done && t.due < today();
    const date = new Date(t.due + 'T00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    meta.append(el('span', { className: late ? 'late' : '', textContent:
      late ? `Overdue, ${date}` : t.due === today() ? 'Due today' : `Due ${date}` }));
  }

  li.append(check,
    el('div', { className: 'body' }, el('div', { className: 'name', textContent: t.title }), meta),
    el('button', { textContent: 'Edit', onclick: () => { editing = { ...t }; render(); } }),
    el('button', { textContent: 'Delete', onclick: () => remove(x => x.id === t.id) }));
  return li;
}

function remove(match) {
  const gone = tasks.filter(match);
  if (!gone.length) return;
  removed = gone;
  tasks = tasks.filter(t => !match(t));
  $('#undoBar span').textContent = gone.length === 1 ? 'Task deleted.' : `${gone.length} tasks deleted.`;
  $('#undoBar').hidden = false;
  save(); render();
}

function render() {
  const cat = $('#catFilter').value;
  const shown = tasks
    .filter(t => status === 'All' || (status === 'Completed') === t.done)
    .filter(t => !cat || t.category === cat)
    .sort((a, b) => a.done - b.done || (a.due || '9999').localeCompare(b.due || '9999'));

  $('#list').replaceChildren(...(shown.length ? shown.map(row)
    : [el('li', { className: 'empty', textContent: tasks.length ? 'No tasks match these filters.' : 'No tasks yet. Add your first one above.' })]));

  const active = tasks.filter(t => !t.done).length;
  $('#summary').textContent = `${active} active, ${tasks.length - active} completed`;
  $('#clear').hidden = active === tasks.length;
  document.querySelectorAll('[data-status]').forEach(b => b.ariaPressed = String(b.dataset.status === status));
}

$('#add').onsubmit = e => {
  e.preventDefault();
  const f = e.target.elements, title = f.namedItem('title').value.trim();
  if (!title) return;
  tasks.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2),
    title, category: f.category.value, due: f.due.value, done: false });
  f.namedItem('title').value = ''; f.due.value = '';
  // Show the new task even if a filter would hide it.
  status = 'All'; $('#catFilter').value = '';
  save(); render();
};
document.querySelectorAll('[data-status]').forEach(b => b.onclick = () => { status = b.dataset.status; render(); });
$('#catFilter').onchange = render;
$('#clear').onclick = () => remove(t => t.done);
$('#undo').onclick = () => { tasks.push(...removed); removed = []; $('#undoBar').hidden = true; save(); render(); };

// Keep multiple open tabs in step.
addEventListener('storage', e => { if (e.key === KEY) { load(); render(); } });

load();
render();

// Theme: saved choice first, otherwise follow the device setting.
const THEME_KEY = 'taskPlanner.theme';
const root = document.documentElement;
let theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
try {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === 'light' || stored === 'dark') theme = stored;
} catch (e) { /* storage blocked: use the device setting */ }

function applyTheme() {
  root.dataset.theme = theme;
  $('#theme').textContent = theme === 'dark' ? 'Light theme' : 'Dark theme';
}

$('#theme').onclick = () => {
  theme = theme === 'dark' ? 'light' : 'dark';
  applyTheme();
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* not remembered */ }
};
applyTheme();
