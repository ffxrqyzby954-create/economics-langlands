const book = document.querySelector('.book');
const title = document.getElementById('title');
const heading = title.querySelector('h1');
const pages = [...book.querySelectorAll('figure')];
const counter = book.querySelector('.counter');
const nav = book.querySelector('nav');
const previous = nav.querySelector('.previous');
const next = nav.querySelector('.next');
let current;

function showPage() {
  const hash = location.hash.slice(1);
  const end = hash === title.id;
  current = end ? pages.length : Math.max(0, pages.findIndex(page => page.id === hash));
  const focus = document.activeElement;
  const reading = title.contains(focus) || focus?.classList.contains('art');
  book.hidden = end;
  title.hidden = !end;
  pages.forEach((page, index) => { page.hidden = index !== current; });
  document.title = (end ? heading.textContent : 'After the Answers') + ' · Economics Langlands';
  if (end) {
    heading.focus({preventScroll: true});
    return;
  }
  const page = pages[current];
  const art = page.querySelector('.art');
  const number = current + 1;
  counter.querySelector('.current').textContent = String(number).padStart(2, '0');
  counter.style.setProperty('--read', number / pages.length);
  previous.hidden = current === 0;
  if (current) previous.hash = pages[current - 1].id;
  next.hash = art.hash;
  next.querySelector('span').textContent = number === pages.length ? 'Enter' : 'Next';
  page.setAttribute('aria-label', `Scene ${number} of ${pages.length}`);
  if (reading || (previous.hidden && focus === previous)) art.focus({preventScroll: true});
  // Fetch one page ahead while the reader lingers. No timer turns the page.
  page.querySelector('img').loading = 'eager';
  if (pages[number]) pages[number].querySelector('img').loading = 'eager';
}

function turnTo(hash) {
  history.pushState(null, '', hash);
  showPage();
  window.scrollTo(0, 0);
}

document.querySelector('main').addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  turnTo(link.hash);
});
window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat) return;
  if (event.key === 'ArrowLeft' && current > 0) turnTo('#' + pages[current - 1].id);
  else if (event.key === 'ArrowRight' && current < pages.length) turnTo(next.hash);
  else return;
  event.preventDefault();
});
window.addEventListener('hashchange', showPage);
nav.hidden = counter.hidden = false;
showPage();
