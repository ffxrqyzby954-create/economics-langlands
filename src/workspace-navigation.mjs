import {escapeHTML as e} from './core.mjs';

export const SPACES = [
  {
    id: 'knowledge', title: '文献与定理迁移', name: '知识空间', icon: 'file',
    description: '从论文出发，建立跨领域的证明义务。',
    introduction: '选择源命题，寻找候选问题，并逐项检查结论所依赖的数学与经济结构。',
    pages: [
      ['literature', '文献与工具比较', '导入论文，比较工具、假设与适用边界。'],
      ['discovery', '定理迁移工作台', '建立对象对应，生成约束保留与结论迁移的证明义务。'],
      ['theorems', '经济学定理库', '检索有来源的命题、数学机制与引用。'],
      ['brainstorm', '机制图谱 · 头脑风暴', '连接论文、工具和问题，整理自己的研究思路。']
    ],
    secondary: [
      ['atlas', '原始研究图谱', '浏览已有研究对象与依赖关系。'],
      ['axioms', '公理与假设', '检查定义、假设及其依赖。'],
      ['transfer', '跨领域对应', '查看具体的转译条件与对应证据。']
    ]
  },
  {
    id: 'questions', title: '问题与证据', name: '问题空间', icon: 'problems',
    description: '整理研究问题，用数据检验想法。',
    introduction: '从自动发现的公开研究问题出发，记录证据并展开自己的研究。',
    pages: [
      ['radar', '开放问题雷达', '自动跟踪 NBER 与 SSRN，查找有原文依据的研究线索。'],
      ['gaps', '问题与实证证据', '整理文献缺口、工具条件、数据和回归结果。'],
      ['economic', '经济模型实验', '调整模型参数，观察决策与约束的变化。'],
      ['empirical', '实证复现', '查看数据、结果和可复现的诊断过程。']
    ],
    secondary: [
      ['feedback', '反馈与修订', '将新证据、问题和修订建议关联到研究对象。']
    ]
  },
  {
    id: 'collaborate', title: '开放科研协作', name: '协作空间', icon: 'community',
    description: '认领研究任务，贡献证明、代码与证据。',
    introduction: '把一个洞见拆成可独立贡献的任务，保留贡献归属、验收标准与版本记录。',
    pages: [
      ['exchange', '科研任务市场', '从建模、证明到数据与制度反馈，找到适合你的贡献。'],
      ['reserve-info', '资本与信息 · 完整案例', '阅读严格证明、复算最优策略，检查替代关系的失效边界。'],
      ['formalize', '社区形式化', '整理自然语言洞见，准备 Lean 提案并参与协作。'],
      ['proof', '证明实验室', '检查证明义务、推导过程与形式化状态。'],
      ['community', '贡献与治理', '了解贡献流程、署名和社区审查规则。']
    ],
    secondary: []
  }
];

export function spaceFor(route) {
  return SPACES.find(space => space.id === route || [...space.pages, ...space.secondary].some(page => page[0] === route));
}

export const ROUTES = [
  ['discover', '首页'],
  ...SPACES.map(space => [space.id, space.name]),
  ...SPACES.flatMap(space => [...space.pages, ...space.secondary].map(([id, title]) => [id, title])),
  ['about', '项目说明']
];

const routeLink = (id, label, className = '') => `<a class="${className}" href="#${id}" data-route="${id}">${e(label)}</a>`;

export function renderDiscover(main, ctx) {
  main.innerHTML = `
    <section class="home-intro" aria-labelledby="home-title">
      <p class="home-eyebrow">开放经济学研究</p>
      <h1 id="home-title">让知识跨越领域，<br><em>让洞见成为证明。</em></h1>
      <p class="home-description">连接论文、待解问题与可独立贡献的研究任务。</p>
    </section>
    <nav class="home-spaces" aria-label="选择研究空间">
      ${SPACES.map(space => `
        <a class="home-space" href="#${space.id}" data-route="${space.id}">
          <span class="home-space-icon">${ctx.icon(space.icon)}</span>
          <h2>${e(space.title)}</h2>
          <p>${e(space.description)}</p>
          <span class="home-space-enter">进入${e(space.name)}</span>
        </a>
      `).join('')}
    </nav>
    <footer class="home-footer"><span>Economics Langlands · 开放研究，共同修订</span><span>v${e(ctx.release)}</span></footer>`;
}

export function renderSpace(main, spaceId, ctx) {
  const space = SPACES.find(item => item.id === spaceId);
  const entry = ([id, title, description]) => `
    <a class="space-entry" href="#${id}" data-route="${id}">
      <span class="space-entry-icon">${ctx.icon(id)}</span>
      <span class="space-entry-copy"><h2>${e(title)}</h2><p>${e(description)}</p></span>
      <span class="space-entry-open">进入</span>
    </a>`;
  main.innerHTML = `
    <section class="space-overview" aria-labelledby="space-title">
      <header class="space-heading"><p class="home-eyebrow">${e(space.name)}</p><h1 id="space-title">${e(space.title)}</h1><p>${e(space.introduction)}</p></header>
      <nav class="space-entries" aria-label="${e(space.name)}中的功能">${space.pages.map(entry).join('')}</nav>
      ${space.secondary.length ? `<details class="space-additional"><summary>${space.id === 'knowledge' ? '基础研究与跨领域对应' : '反馈与修订'}</summary><nav aria-label="${e(space.name)}中的更多功能">${space.secondary.map(entry).join('')}</nav></details>` : ''}
      <div class="space-return">${routeLink('discover', '返回首页', 'text-link')}</div>
    </section>`;
}

export function renderAbout(main, ctx) {
  const c = ctx.catalogue;
  main.innerHTML = `
    <article class="space-overview about-overview">
      <header class="space-heading"><p class="home-eyebrow">Economics Langlands</p><h1>关于这个研究工作台</h1><p>从一篇论文的工具出发，连接尚未解决的问题、可复用的数学机制，以及共同完成的形式化证明。</p></header>
      <section class="about-section"><h2>从你正在思考的地方开始</h2><p>公开浏览 · 本地文件分析 · GitHub 社区协作。每个命题保留来源、假设与边界，每项贡献保留署名。</p><div class="about-inventory"><span><strong>${c.theorems.length}</strong> 条有来源的命题</span><span><strong>${c.tools.length}</strong> 类共享数学工具</span><span><strong>${c.gaps.length}</strong> 个待探索方向</span></div></section>
      <section class="about-section"><h2>一个工具，多条研究路径</h2><p>从单调比较静态，到市场设计：相同的序结构可能出现在不同经济问题中。先看工具与假设，再检查结论究竟能迁移到哪里。</p><p class="muted">工具的相似性提供线索；具体迁移需要证明。</p><div class="about-links">${routeLink('theorems', '查看定理库')}${routeLink('brainstorm', '打开机制图谱')}</div></section>
      <section class="about-section"><h2>来源与协作</h2><div class="about-links"><a href="docs/community-workflow.md">社区协作流程</a><a href="docs/content-policy.md">内容与来源规范</a><a href="docs/licenses.md">许可证</a><a href="https://github.com/${e(ctx.repo)}" target="_blank" rel="noopener noreferrer">GitHub 源码</a></div></section>
      <div class="space-return">${routeLink('discover', '返回首页', 'text-link')}</div>
    </article>`;
}
