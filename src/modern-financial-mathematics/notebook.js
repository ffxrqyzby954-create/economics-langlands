const form = document.querySelector('form');
const fields = [...form.querySelectorAll('textarea, input')];
const actions = form.querySelector('.draft-actions');
const statusLine = actions.querySelector('[role="status"]');
const key = 'el-notebook-v1:' + form.id;
const empty = 'Your draft stays in this tab. Download a copy to keep it.';
const saved = 'Saved in this tab only. Download a copy to keep it.';
const unavailable = 'Tab storage is unavailable. Download a copy before leaving.';

function showStatus(message) {
  if (statusLine.textContent !== message) statusLine.textContent = message;
}

function restore() {
  try {
    const data = JSON.parse(sessionStorage.getItem(key) || '{}');
    for (const field of fields) {
      field.value = typeof data[field.name] === 'string' ? data[field.name] : '';
    }
    showStatus(fields.some(field => field.value) ? saved : empty);
  } catch {
    showStatus(unavailable);
  }
}

form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('input', () => {
  const filled = fields.some(field => field.value);
  try {
    if (filled) sessionStorage.setItem(key, JSON.stringify(Object.fromEntries(new FormData(form))));
    else sessionStorage.removeItem(key);
    showStatus(filled ? saved : empty);
  } catch {
    showStatus(unavailable);
  }
});

actions.querySelector('button').addEventListener('click', () => {
  const lines = [document.querySelector('h1').textContent];
  for (const field of fields) {
    const label = field.labels[0]?.textContent || field.getAttribute('aria-label');
    lines.push('', label, field.value);
  }
  const url = URL.createObjectURL(new Blob([lines.join('\n') + '\n'], {type: 'text/plain;charset=utf-8'}));
  const link = document.createElement('a');
  link.download = form.id + '.txt';
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

restore();
actions.hidden = false;
window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
