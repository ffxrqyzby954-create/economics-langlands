import {paths, makePost} from "./community.mjs?v=3";
import {startFeed} from "./feed.mjs?v=3";

const form = document.querySelector('form');
const fields = [...form.querySelectorAll('textarea, input')];
const actions = form.querySelector('.draft-actions');
const statusLine = actions.querySelector('[role="status"]');
const key = 'el-notebook-v1:' + form.id;
const empty = 'Your draft is private to this tab until you share it.';
const saved = 'Saved in this tab. Download a copy to keep it.';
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

const dialog = document.querySelector('dialog');
const headline = dialog.querySelector('#headline');
const post = dialog.querySelector('#markdown');
const share = dialog.querySelector('a.primary');
const primary = form.elements.namedItem(paths[form.id].primary);
const copyStatus = dialog.querySelector('.copy-status');
const feed = startFeed(form.id);

function prepareLink() {
  const draft = makePost(form.id, Object.fromEntries(new FormData(form)), headline.value);
  dialog.querySelector('.paste-help').hidden = !draft.paste;
  share.href = draft.href;
  return draft;
}

primary.addEventListener('input', () => primary.setCustomValidity(''));
actions.querySelector('.primary').addEventListener('click', () => {
  primary.setCustomValidity(primary.value.trim() ? '' :
    'Write your ' + paths[form.id].primary + ' before sharing.');
  if (!form.reportValidity()) return;
  headline.value = '';
  const draft = prepareLink();
  headline.value = draft.subject;
  post.value = draft.markdown;
  copyStatus.textContent = '';
  dialog.showModal();
  headline.focus();
});
headline.addEventListener('input', prepareLink);
dialog.querySelector('.close').addEventListener('click', () => dialog.close());
dialog.querySelector('.copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(post.value);
    copyStatus.textContent = 'Copied. Paste the full post into the GitHub description.';
  } catch {
    post.focus();
    post.select();
    copyStatus.textContent = 'Full post selected. Use your device’s Copy command.';
  }
});
share.addEventListener('click', () => {
  dialog.close();
  showStatus('Finish on GitHub. Your draft stays here if you return.');
  feed.returningFromGitHub();
});
