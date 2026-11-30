/** Pure helpers for the public contribution workflow. No credentials or execution. */
export const COMMUNITY_FIELDS = [
  ['statement','自然语言命题'], ['objects','经济对象与量词'], ['assumptions','明确假设'],
  ['conclusion','待证明结论'], ['sources','来源与关联条目'], ['proofPlan','证明路线'],
  ['acceptance','验收条件'], ['disclosure','贡献与 AI 披露']
];

export function parseRepositoryURL(value) {
  let url;
  try { url = new URL(String(value).trim()); } catch { throw new Error('请填写完整的 https://github.com/owner/repository 地址。'); }
  if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.port || url.username || url.password || url.search || url.hash) {
    throw new Error('只接受无凭据、无参数的 HTTPS GitHub 仓库主页。');
  }
  const parts = url.pathname.replace(/\/$/,'').split('/').filter(Boolean);
  if (parts.length !== 2 || !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(parts[0]) || !/^[A-Za-z0-9_.-]+$/.test(parts[1])) {
    throw new Error('请使用仓库主页地址，不是文件、议题或分支地址。');
  }
  const repo = parts[1].replace(/\.git$/,'');
  if (!repo || ['.','..'].includes(repo)) throw new Error('仓库名称无效。');
  return {owner:parts[0],name:repo,fullName:`${parts[0]}/${repo}`,url:`https://github.com/${parts[0]}/${repo}`,apiURL:`https://api.github.com/repos/${parts[0]}/${repo}`};
}

export function evidenceCompleteness(record={}) {
  const checks = COMMUNITY_FIELDS.map(([key,label]) => ({key,label,complete:typeof record[key]==='string' && record[key].trim().length>=8}));
  const completed = checks.filter(x=>x.complete).length;
  return {completed,total:checks.length,percent:Math.round(100*completed/checks.length),checks,meaning:'仅衡量字段是否填写；不验证内容、经济意义、原创性或证明真伪。'};
}

function comment(text) { return String(text||'待填写').replace(/\r/g,'').split('\n').map(line=>`-- ${line}`).join('\n'); }

export function createLeanScaffold(record={}) {
  const slug = String(record.identifier||'community_claim').replace(/[^A-Za-z0-9_]/g,'_').replace(/^[^A-Za-z_]+/,'');
  const name = slug && !['theorem','axiom','def','import','namespace','end','by','sorry'].includes(slug) ? slug : 'community_claim';
  return `-- INCOMPLETE INTERFACE DRAFT — contains sorry; this is not a proof.\n-- This file must not be placed in the verified library until completed.\n-- Natural-language text below is preserved as comments, not translated by a model.\n${comment(record.statement)}\n\nnamespace EconomicsCommunityDraft\n\n-- TODO: replace these abstract predicates with reviewed economic definitions.\nvariable (EconomicModel : Type)\nvariable (Assumptions Conclusion : EconomicModel → Prop)\n\n-- Objects and quantifiers:\n${comment(record.objects)}\n-- Assumptions:\n${comment(record.assumptions)}\n-- Conclusion:\n${comment(record.conclusion)}\n-- Proof plan:\n${comment(record.proofPlan)}\n\n-- This schema is not established for arbitrary predicates.\n-- Formal contributors must instantiate it before attempting a proof.\ntheorem ${name} (model : EconomicModel)\n    (h : Assumptions model) : Conclusion model := by\n  sorry\n\n#print axioms ${name}\n\nend EconomicsCommunityDraft\n`;
}

export function proposalMarkdown(record={}) {
  return `# ${String(record.title||'经济学命题提案').trim()}\n\n状态：自然语言提案 / Lean 接口草稿，尚未核验。\n\n${COMMUNITY_FIELDS.map(([key,label])=>`## ${label}\n\n${String(record[key]||'待填写').trim()}`).join('\n\n')}\n\n## 社区任务\n\n- [ ] 审核经济对象与全部量词\n- [ ] 核对原文和假设范围\n- [ ] 给出完整数学论证或反例\n- [ ] 完成 Lean 定义与证明，移除所有占位\n- [ ] 提交固定版本、命令、编译日志和 axioms 审计\n- [ ] 独立核对形式命题是否表达原经济洞见\n\n兴趣票用于排定优先级；字段完整度和机器核验是两个不同维度。\n`;
}

export function formalIssueURL(repo,record={}) {
  const fullName = parseRepositoryURL(`https://github.com/${repo}`).fullName;
  const fullBody = proposalMarkdown(record);
  const title = `[EL:formal] ${String(record.title||'经济学命题提案').trim().slice(0,160)}`;
  const url = new URL(`https://github.com/${fullName}/issues/new`);
  url.searchParams.set('title',title);
  url.searchParams.set('body',fullBody);
  if (url.href.length<=7500) return {url:url.href,truncated:false,fullBody};
  url.searchParams.set('body','状态：自然语言提案，尚未核验。\n\n请将网站导出的 formal-proposal.md 拖入此议题，或粘贴它的全文。草稿较长，因此没有通过地址栏传递正文。\n\n请保留来源、假设、结论、贡献披露和验收条件。');
  return {url:url.href,truncated:true,fullBody};
}

export function normalizePublicIssue(issue,repo) {
  if (!issue || issue.pull_request || !/^\[EL:formal\]/i.test(String(issue.title||'')) || !Number.isInteger(issue.number) || issue.number<=0) return null;
  const assignees = Array.isArray(issue.assignees) ? issue.assignees.map(x=>String(x.login||'')).filter(Boolean) : [];
  return {number:issue.number,title:String(issue.title).replace(/^\[EL:formal\]\s*/i,''),url:`https://github.com/${parseRepositoryURL(`https://github.com/${repo}`).fullName}/issues/${issue.number}`,votes:Math.max(0,Number(issue.reactions?.['+1'])||0),comments:Math.max(0,Number(issue.comments)||0),assignees,stage:assignees.length?'有人认领':'待认领',updatedAt:String(issue.updated_at||''),formalStatus:'未由议题信息核验',state:issue.state==='closed'?'closed':'open'};
}

export function formalEvidenceLabel(formal={}) {
  // This describes the evidence envelope for listed declarations, never the
  // truth of an arbitrary economic proposition or its natural-language meaning.
  let runURLValid=false;
  try {
    const url=new URL(String(formal.ci_run_url||''));
    runURLValid=url.origin==='https://github.com' && !url.username && !url.password && !url.search && !url.hash
      && /^\/[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9_.-]+\/actions\/runs\/[1-9][0-9]*(?:\/attempts\/[1-9][0-9]*)?\/?$/.test(url.pathname);
  } catch { /* Missing or malformed provenance stays pending. */ }
  const sourceCommit=formal.source_commit ?? formal.commit_sha;
  const commitValid=typeof sourceCommit==='string' && /^[a-fA-F0-9]{40}$/.test(sourceCommit)
    && !(formal.source_commit && formal.commit_sha && formal.source_commit!==formal.commit_sha);
  const scopeValid=Array.isArray(formal.scope) && formal.scope.length>0
    && formal.scope.every(item=>typeof item==='string' && item.trim().length>0);
  const auditValid=formal.axioms_status==='passed'
    && Array.isArray(formal.axioms_observed) && Array.isArray(formal.axioms_allowed)
    && formal.axioms_observed.every(name=>typeof name==='string' && name!=='sorryAx' && formal.axioms_allowed.includes(name))
    && Number.isInteger(formal.audited_theorem_count) && formal.audited_theorem_count>0;
  const hasScopedEvidence=runURLValid && commitValid && scopeValid && auditValid
    && formal.compiled===true && formal.compile_status==='passed'
    && ['verified','scoped_verified','scoped_evidence'].includes(formal.status);
  // `verified` is retained as a compatibility alias for this evidence envelope.
  return {label:hasScopedEvidence?'有范围编译证据':'编译与核验待完成',hasScopedEvidence,verified:hasScopedEvidence};
}

/** Only allows bounded requests to the public GitHub API. */
export async function publicGitHubJSON(url,{signal}={}) {
  const target = new URL(url);
  if (target.origin!=='https://api.github.com' || !target.pathname.startsWith('/repos/') || target.username || target.password) throw new Error('只允许 GitHub 公开仓库 API。');
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),12000);
  const abort = ()=>controller.abort();
  signal?.addEventListener('abort',abort,{once:true});
  try {
    const response=await fetch(target.href,{method:'GET',credentials:'omit',headers:{Accept:'application/vnd.github+json'},signal:controller.signal});
    if(!response.ok) {
      if(response.status===403 || response.status===429) throw new Error('GitHub 公开 API 暂时限流。请稍后重试，或直接打开仓库。');
      if(response.status===404) throw new Error('没有找到可公开读取的仓库或资源。');
      throw new Error(`GitHub 请求失败（${response.status}）。`);
    }
    return await response.json();
  } catch(error) {
    if(error.name==='AbortError') throw new Error('GitHub 请求超时，请稍后重试。');
    throw error;
  } finally {clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
