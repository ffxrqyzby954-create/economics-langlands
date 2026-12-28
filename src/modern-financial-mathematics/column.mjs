import {issues} from './community.mjs';
import {renderPost} from './feed.mjs';
import {collection, columnDraft, creditFrom, editorialIssue, questionId, roles} from './column-core.mjs';

const problems = [...document.querySelectorAll('details.problem')];
const dialog = document.querySelector('dialog');
const form = document.getElementById('proposal');
const review = document.getElementById('review');
const message = dialog.querySelector('.copy-status');
const markdown = document.getElementById('markdown');
const share = review.querySelector('a.primary');
const roleControl = form.elements.namedItem('role');
const submission = form.elements.namedItem('submission');
const find = id => problems.find(p => p.id === id);
let current, lastRead = 0, loading = false, pending = false;
let posts = [], credits = [], postError = false, creditError = false;
const rememberVisit = () => { pending = true; };

function renderProblem(problem, force = false) {
  const thread = problem.querySelector('.thread');
  thread.hidden = false;
  thread.querySelector('.refresh').disabled = loading;
  const status = thread.querySelector('.feed-info');
  problem.classList.toggle('checking', loading && !lastRead);
  if (loading) {
    status.textContent = 'Checking GitHub for submissions and reviewed credits…';
    return;
  }
  problem.classList.toggle('unavailable', creditError);
  for (const slot of problem.querySelectorAll('[data-credit]')) {
    const matches = credits.filter(c => c.question === problem.id && c.key === slot.dataset.credit);
    slot.replaceChildren(...matches.map(c => {
      const link = document.createElement('a');
      link.textContent = c.name + ' ↗';
      link.href = issues + '/' + editorialIssue + '#issuecomment-' + c.comment;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      return link;
    }));
  }
  const list = thread.querySelector('.posts');
  const matching = posts.filter(p => questionId(p) === problem.id);
  const prior = new Map([...list.children].map(card => [card.record.number,card]));
  const cards = matching.map(post => {
    const old = prior.get(post.number);
    if (old && !force && JSON.stringify(old.record) === JSON.stringify(post)) return old;
    const card = renderPost(post,rememberVisit);
    card.record = post;
    if (old?.querySelector('details').open) card.querySelector('details').open = true;
    return card;
  });
  if (!postError) list.replaceChildren(...cards);
  const messages = [];
  if (postError) messages.push('Could not refresh submissions. Use GitHub threads for the current discussion.');
  else messages.push(matching.length ? 'Latest activity first · Public contributions awaiting or under review' :
    'No public submissions for this question yet.');
  if (creditError) messages.push('Could not refresh credits. See the editorial record for decisions.');
  status.textContent = messages.join(' ');
}

// One shared read for all 25 questions, with separate failure states for each source.
// Public API limits must never turn a failed request into a claim of no submissions.
async function refresh(force = false) {
  if (loading) return;
  if (!force && lastRead && Date.now() - lastRead < 90000) {
    problems.filter(p => p.open).forEach(p => renderProblem(p));
    return;
  }
  loading = true;
  problems.filter(p => p.open).forEach(p => renderProblem(p));
  const [records,decisions] = await Promise.allSettled([collection(),collection(editorialIssue)]);
  postError = records.status === 'rejected';
  creditError = decisions.status === 'rejected';
  if (!postError) posts = records.value;
  if (!creditError) credits = decisions.value.map(creditFrom).filter(Boolean);
  loading = false;
  lastRead = Date.now();
  problems.filter(p => p.open).forEach(p => renderProblem(p, force));
}

function onReturn() {
  if (document.hidden || !problems.some(p => p.open)) return;
  if (loading) {
    if (pending) setTimeout(onReturn, 1000);
    return;
  }
  const force = pending;
  pending = false;
  if (force || Date.now() - lastRead >= 120000) refresh(force);
}
window.addEventListener('focus',onReturn);
window.addEventListener('pageshow',onReturn);
document.addEventListener('visibilitychange',onReturn);
window.setInterval(onReturn, 30000);

const hints = {
  first: 'State the mathematical question and cite the earliest dated version you can document.',
  elegance: 'Give the formulation and compare its assumptions, clarity and scope with a specific alternative.',
  realism: 'Explain which real constraints your formulation preserves and where alternatives fail.',
  proof: 'Identify the exact version and hypotheses. Give your argument, counterexample or link, and its scope.',
  test: 'Describe your data, dates, comparison, uncertainty and findings. Include negative results and replication details.',
  precedent: 'Identify the missing work or credit, its date and what it established.',
  discussion: 'Explain the issue, point to the earlier version and describe the proposed change.'
};
const savedDrafts = new Map();
const key = () => 'el-column-v1:' + current.id;
const values = () => Object.fromEntries(new FormData(form));
const draft = () => columnDraft(current.id,current.querySelector('.prompt').textContent,values());
function edit() {
  form.hidden = false;
  review.hidden = true;
  message.textContent = '';
  submission.placeholder = hints[roleControl.value];
  dialog.scrollTop = 0;
}
function compose(problem) {
  current = problem;
  form.reset();
  let fields = savedDrafts.get(key());
  try { fields ??= JSON.parse(sessionStorage.getItem(key()) || '{}'); } catch {}
  for (const field of form.elements) {
    if (!field.name) continue;
    field.setCustomValidity('');
    if (typeof fields?.[field.name] === 'string') field.value = fields[field.name];
  }
  if (!roles.has(roleControl.value)) roleControl.value = 'first';
  form.querySelector('h2 em').textContent = current.id;
  form.querySelector('.draft-question').textContent = current.querySelector('.prompt').textContent;
  edit();
  dialog.showModal();
  roleControl.focus();
}
form.addEventListener('input', event => {
  event.target.setCustomValidity('');
  const fields = values();
  savedDrafts.set(key(),fields);
  submission.placeholder = hints[fields.role];
  try {sessionStorage.setItem(key(),JSON.stringify(fields));}
  catch {message.textContent = 'Tab storage unavailable. Copy your draft before reloading.';}
});
form.addEventListener('submit',event => {
  event.preventDefault();
  for (const input of form.querySelectorAll('[required]')) {
    input.setCustomValidity(input.value.trim() ? '' : 'Please fill in this field.');
  }
  if (!form.reportValidity()) return;
  const post = draft();
  form.hidden = true;
  review.hidden = false;
  message.textContent = '';
  document.getElementById('subject').textContent = post.title;
  markdown.value = post.markdown;
  review.querySelector('.paste-help').hidden = !post.paste;
  share.href = post.href;
  dialog.scrollTop = 0;
  markdown.focus({preventScroll:true});
});
for (const control of dialog.querySelectorAll('.close')) control.addEventListener('click',()=>dialog.close());
review.querySelector('.edit').addEventListener('click',()=>{edit();submission.focus();});
for (const control of dialog.querySelectorAll('.copy')) control.addEventListener('click',async()=>{
  const text = draft().markdown;
  try {
    await navigator.clipboard.writeText(text);
    message.textContent = 'Copied the full text.';
  } catch {
    if (!review.hidden) {markdown.focus();markdown.select();message.textContent = 'Full text selected. Use Copy on your device.';}
    else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
      a.download = 'EL25-' + current.id + '.md';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1000);
      message.textContent = 'Clipboard unavailable. A Markdown copy has been prepared for download.';
    }
  }
});
share.addEventListener('click',()=>{
  rememberVisit();
  // Keep the preview available in case a long post must be pasted on GitHub.
  message.textContent = 'Finish on GitHub. Copy this text if the description is empty, then select Create.';
});

let printing = false;
for (const problem of problems) {
  problem.addEventListener('toggle',()=>{
    if (printing) return;
    if (problem.open) {
      if (loading) renderProblem(problem);
      else refresh();
    }
  });
  problem.querySelector('summary').addEventListener('click',()=>{
    if (!problem.open) history.replaceState(null,'','#'+problem.id);
    else if (location.hash === '#'+problem.id) history.replaceState(null,'',location.pathname + location.search);
  });
  problem.querySelector('.refresh').addEventListener('click',()=>refresh(true));
  problem.querySelector('.contribute').addEventListener('click',event=>{
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !dialog.showModal) return;
    event.preventDefault();
    compose(problem);
  });
  const permalink = problem.querySelector('.permalink');
  permalink.addEventListener('click',async event=>{
    if (!navigator.clipboard || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.replaceState(null,'',permalink.hash);
    try {
      await navigator.clipboard.writeText(permalink.href);
      permalink.textContent = 'Link copied';
    } catch {permalink.textContent = 'Link in address bar';}
    setTimeout(()=>permalink.textContent='Link to question',2200);
  });
}
function jump() {
  const problem = find(location.hash.slice(1));
  if (!problem) return;
  problem.open = true;
  requestAnimationFrame(()=>problem.scrollIntoView({block:'start'}));
}
window.addEventListener('hashchange',jump);
jump();

let initial = [];
window.addEventListener('beforeprint',()=>{
  printing = true;
  initial = problems.filter(p=>p.open);
  for (const p of problems) p.open = true;
});
window.addEventListener('afterprint',()=>{
  for (const p of problems) p.open = initial.includes(p);
  printing = false;
});
