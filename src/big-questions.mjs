import {escapeHTML as e} from './core.mjs';
import {workspaceHref} from './route-core.mjs';
import {conjectureNavigation} from './workspace-navigation.mjs';
import {maps, allWorks} from './question-maps.mjs';
import {openNotebook, hasNote} from './question-notes.mjs';

const page = 'big-questions';
const indexOf = map => String(maps.indexOf(map) + 1).padStart(2, '0');
const link = (params, label, cls = '') =>
  `<a class="${cls}" data-route="${page}" href="${e(workspaceHref(page, params))}">${label}</a>`;

function icon(name) {
  const paths = {
    forward: 'M4 12h16m-7-7 7 7-7 7', back: 'M20 12H4m7-7-7 7 7 7',
    outside: 'M6 18 18 6H7m11 0v11',
    map: 'M4 7a2 2 0 1 0 0-.01M20 7a2 2 0 1 0 0-.01M12 18a2 2 0 1 0 0-.01M5 9l6 7m2 0 5-7',
    time: 'M4 3v18m5-16h11M9 12h8M9 19h11'
  };
  return `<svg viewBox="0 0 24 24" class="bq-icon" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}

// Small line emblems distinguish the five subjects. They do not encode data.
function emblem(id) {
  const shapes = {
    risk: i => `M5 51C45 ${55-i*2.6} 55 ${50+i*1.7} 101 ${5+i*3.5}`,
    development: i => `M${5+i*2} ${45+i*.9} Q${50-i*1.3} ${9+i*1.6} ${69+i*2.1} ${5+i*1.7}`,
    cycles: i => `M4 ${30+i}C30 ${i*-2-12} 66 ${88-i*1.2} 102 ${23-i*.75}`,
    wages: i => `M4 49Q${27+i*2} ${-27+i*4.4} 102 49`,
    coordination: i => `M6 ${5+i*3.5}C51 5 55 55 100 ${54-i*3.5}`
  };
  const marks = {risk:[101,5], development:[69,5], cycles:[53,30], wages:[4,49], coordination:[53,30]};
  const [x,y] = marks[id];
  return `<svg class="bq-emblem" viewBox="0 0 106 60" aria-hidden="true" fill="none">
    ${Array.from({length:15}, (_,i) => `<path d="${shapes[id](i)}" stroke="currentColor" stroke-width=".95"/>`).join('')}
    <circle cx="${x}" cy="${y}" r="3.7" fill="var(--bq-accent)"/></svg>`;
}

function directory() {
  return `<header class="bq-heading">
      <h1>Big Questions in Economics</h1>
      <p>Five questions with competing explanations. Follow the papers behind each debate and add your own observations at any point.</p>
    </header>
    <ol class="bq-index">${maps.map(m => `<li>${link({map:m.id}, `
      ${emblem(m.id)}
      <span class="bq-index-title"><span class="bq-kicker">${indexOf(m)} &nbsp; / &nbsp; ${e(m.field)}</span>
        <strong>${e(m.question)}</strong></span>
      <span class="bq-years">${m.root.year}–${Math.max(...allWorks(m).map(w => w.year))}</span>
      ${icon('forward')}`, 'bq-row')}</li>`).join('')}</ol>
    <p class="bq-caption">The maps trace selected contributions. Each question remains open in the scope described, even where particular models give precise answers.</p>`;
}

function node(map, w, timeline = false) {
  const center = w === map.root;
  const cls = center && !timeline ? ' bq-root' : '';
  const authors = `<a href="${e(w.url)}" class="bq-authors" aria-label="Read ${e(w.title)} by ${e(w.authors)}" title="${e(w.title)}" target="_blank" rel="noopener noreferrer">${e(w.authors)} ${icon('outside')}</a>`;
  return `<div class="bq-node${cls}">
    ${center && !timeline ? emblem(map.id) : ''}
    <button type="button" class="bq-open" data-node="${w.id}" aria-haspopup="dialog" aria-label="${e(w.label)}, ${w.year}. Search Left to Solve or contribute">
      <span class="bq-date">${w.year}${center?' · Starting point':''}</span>
      <strong>${e(w.label)}</strong>
      <span class="bq-plus" aria-hidden="true">+</span>
    </button>
    ${authors}
    ${timeline ? `<p>${e(w.finding)}</p><span class="bq-ref">${e(w.title)} · ${e(w.venue)}</span>
      ${w.companion ? `<a class="bq-reply" href="${e(w.companion.url)}" target="_blank" rel="noopener noreferrer">${e(w.companion.title)} ↗</a>` : ''}` : ''}
  </div>`;
}

// The three equal grid rows keep the branch endpoints aligned with the node centers.
function wires(side) {
  return `<svg class="bq-wires bq-${side}" viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 50 C60 50 38 150 100 150 M0 150H100 M0 250 C60 250 38 150 100 150" vector-effect="non-scaling-stroke"/>
  </svg>`;
}

function diagram(m) {
  return `<div class="bq-tree" aria-label="Literature map" role="group">
    ${node(m,m.root)}
    ${m.branches.map((branch,i) => `<section class="bq-branch bq-${i ? 'right' : 'left'}">
        <h2>${e(branch.name)}</h2>
        ${branch.works.map(w => node(m,w)).join('')}
      </section>${wires(i ? 'right' : 'left')}`).join('')}
  </div>`;
}

function mapPage(m, timeline) {
  const i = maps.indexOf(m);
  const prev = maps[(i + maps.length - 1) % maps.length], next = maps[(i + 1) % maps.length];
  return `<div class="bq-stepper">
      ${link({},icon('back')+'All questions')}
      <div>${link({map:prev.id},icon('back')+'<span>Previous question</span>','bq-step')}
        <span>${indexOf(m)} / 05</span>${link({map:next.id},icon('forward')+'<span>Next question</span>','bq-step')}</div>
    </div>
    <header class="bq-heading bq-map-heading">
      <h1>${e(m.question)}</h1><p>${e(m.scope)}</p>
    </header>
    <div class="bq-tools">
      <span>Select a node to search <b>Left to Solve</b> or add a note. Authors link to papers.</span>
      <nav aria-label="Literature view">
        ${link({map:m.id},icon('map')+'Map',timeline?'':'bq-current')}
        ${link({map:m.id,view:'timeline'},icon('time')+'Timeline',timeline?'bq-current':'')}
      </nav>
    </div>
    ${timeline ? `<div class="bq-timeline">${allWorks(m).sort((a,b)=>a.year-b.year).map(w=>node(m,w,true)).join('')}</div>` : diagram(m)}
    <section class="bq-limits">
      <div><h2>What theory leaves open</h2><p>${e(m.theory)}</p></div>
      <div><h2>What the data leave open</h2><p>${e(m.evidence)}</p></div>
    </section>
    <p class="bq-caption">Lines group related papers. Dates refer to the editions shown. ${link({map:next.id},'Next question · '+e(next.name)+' →')}</p>`;
}

export function renderBigQuestions(main, ctx) {
  const params = ctx.params || {};
  const m = maps.find(map => map.id === params.map);
  const timeline = params.view === 'timeline';
  main.innerHTML = `<article class="bq">${conjectureNavigation(page)}
    ${m ? mapPage(m,timeline) : directory()}</article>`;
  if (!m) return;
  document.title = m.name + ' · Big Questions · Economics Langlands';
  main.querySelector('.bq-current').setAttribute('aria-current','page');
  const works = allWorks(m);
  const buttons = [...main.querySelectorAll('[data-node]')];
  for (const button of buttons) {
    const w = works.find(item => item.id === button.dataset.node);
    const mark = () => {
      const saved = hasNote(m,w);
      button.classList.toggle('bq-noted',saved);
      button.querySelector('.bq-plus').textContent = saved ? '✎' : '+';
      button.title = saved ? 'Edit your local note' : 'Search Left to Solve or add a note';
    };
    mark();
    button.onclick = () => openNotebook(main,ctx,m,w,mark);
    if (params.node === w.id) requestAnimationFrame(() => {
      if (main.isConnected) {
        button.focus({preventScroll:true});
        button.click();
      }
    });
  }
}
