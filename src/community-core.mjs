/** Pure helpers for the public contribution workflow. No credentials or execution. */
export const COMMUNITY_FIELDS = [
  ['statement','Natural-language statement'], ['objects','Economic objects and quantifiers'], ['assumptions','Explicit assumptions'],
  ['conclusion','Conclusion to prove'], ['sources','Sources and related records'], ['proofPlan','Proof strategy'],
  ['acceptance','Acceptance criteria'], ['disclosure','Credit and AI disclosure']
];

export function parseRepositoryURL(value) {
  let url;
  try { url = new URL(String(value).trim()); } catch { throw new Error('Enter the full https://github.com/owner/repository URL.'); }
  if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.port || url.username || url.password || url.search || url.hash) {
    throw new Error('Enter an HTTPS GitHub repository URL without credentials or query parameters.');
  }
  const parts = url.pathname.replace(/\/$/,'').split('/').filter(Boolean);
  if (parts.length !== 2 || !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(parts[0]) || !/^[A-Za-z0-9_.-]+$/.test(parts[1])) {
    throw new Error('Enter the repository homepage URL.');
  }
  const repo = parts[1].replace(/\.git$/,'');
  if (!repo || ['.','..'].includes(repo)) throw new Error('Invalid repository name.');
  return {owner:parts[0],name:repo,fullName:`${parts[0]}/${repo}`,url:`https://github.com/${parts[0]}/${repo}`,apiURL:`https://api.github.com/repos/${parts[0]}/${repo}`};
}

export function evidenceCompleteness(record={}) {
  const checks = COMMUNITY_FIELDS.map(([key,label]) => ({key,label,complete:typeof record[key]==='string' && record[key].trim().length>=8}));
  const completed = checks.filter(x=>x.complete).length;
  return {completed,total:checks.length,percent:Math.round(100*completed/checks.length),checks,meaning:'This measures how many fields are filled in. Claims, originality, and proofs require review.'};
}

function comment(text) { return String(text||'To be completed').replace(/\r/g,'').split('\n').map(line=>`-- ${line}`).join('\n'); }

export function createLeanScaffold(record={}) {
  const slug = String(record.identifier||'community_claim').replace(/[^A-Za-z0-9_]/g,'_').replace(/^[^A-Za-z_]+/,'');
  const name = slug && !['theorem','axiom','def','import','namespace','end','by','sorry'].includes(slug) ? slug : 'community_claim';
  return `-- INCOMPLETE INTERFACE DRAFT — contains sorry; this is not a proof.\n-- This file must not be placed in the verified library until completed.\n-- Natural-language text below is preserved as comments, not translated by a model.\n${comment(record.statement)}\n\nnamespace EconomicsCommunityDraft\n\n-- TODO: replace these abstract predicates with reviewed economic definitions.\nvariable (EconomicModel : Type)\nvariable (Assumptions Conclusion : EconomicModel → Prop)\n\n-- Objects and quantifiers:\n${comment(record.objects)}\n-- Assumptions:\n${comment(record.assumptions)}\n-- Conclusion:\n${comment(record.conclusion)}\n-- Proof plan:\n${comment(record.proofPlan)}\n\n-- This schema is not established for arbitrary predicates.\n-- Formal contributors must instantiate it before attempting a proof.\ntheorem ${name} (model : EconomicModel)\n    (h : Assumptions model) : Conclusion model := by\n  sorry\n\n#print axioms ${name}\n\nend EconomicsCommunityDraft\n`;
}

export function proposalMarkdown(record={}) {
  return `# ${String(record.title||'Economics theorem proposal').trim()}\n\nStatus: natural-language proposal and Lean scaffold awaiting review.\n\n${COMMUNITY_FIELDS.map(([key,label])=>`## ${label}\n\n${String(record[key]||'To be completed').trim()}`).join('\n\n')}\n\n## Community tasks\n\n- [ ] Review the economic objects and all quantifiers.\n- [ ] Check the source and the scope of its assumptions.\n- [ ] Provide a full mathematical proof or counterexample.\n- [ ] Complete the Lean definitions and proof and remove placeholders.\n- [ ] Provide pinned versions, commands, compilation logs, and an axiom audit.\n- [ ] Independently check that the formal statement reflects the original economic insight.\n\nVotes help prioritize proposals. Field completion and machine verification are separate checks.\n`;
}

export function formalIssueURL(repo,record={}) {
  const fullName = parseRepositoryURL(`https://github.com/${repo}`).fullName;
  const fullBody = proposalMarkdown(record);
  const title = `[EL:formal] ${String(record.title||'Economics theorem proposal').trim().slice(0,160)}`;
  const url = new URL(`https://github.com/${fullName}/issues/new`);
  url.searchParams.set('title',title);
  url.searchParams.set('body',fullBody);
  if (url.href.length<=7500) return {url:url.href,truncated:false,fullBody};
  url.searchParams.set('body','Status: natural-language proposal awaiting review.\n\nAttach the exported formal-proposal.md file or paste its full text here. The draft exceeded the URL length limit.\n\nInclude the source, assumptions, conclusion, credit, disclosure, and acceptance criteria.');
  return {url:url.href,truncated:true,fullBody};
}

export function normalizePublicIssue(issue,repo) {
  if (!issue || issue.pull_request || !/^\[EL:formal\]/i.test(String(issue.title||'')) || !Number.isInteger(issue.number) || issue.number<=0) return null;
  const assignees = Array.isArray(issue.assignees) ? issue.assignees.map(x=>String(x.login||'')).filter(Boolean) : [];
  return {number:issue.number,title:String(issue.title).replace(/^\[EL:formal\]\s*/i,''),url:`https://github.com/${parseRepositoryURL(`https://github.com/${repo}`).fullName}/issues/${issue.number}`,votes:Math.max(0,Number(issue.reactions?.['+1'])||0),comments:Math.max(0,Number(issue.comments)||0),assignees,stage:assignees.length?'Claimed':'Unclaimed',updatedAt:String(issue.updated_at||''),formalStatus:'Unverified from issue data',state:issue.state==='closed'?'closed':'open'};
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
  return {label:hasScopedEvidence?'Scoped compilation evidence':'Compilation and verification pending',hasScopedEvidence,verified:hasScopedEvidence};
}

/** Only allows bounded requests to the public GitHub API. */
export async function publicGitHubJSON(url,{signal}={}) {
  const target = new URL(url);
  if (target.origin!=='https://api.github.com' || !target.pathname.startsWith('/repos/') || target.username || target.password) throw new Error('Only the public GitHub repository API is supported.');
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),12000);
  const abort = ()=>controller.abort();
  signal?.addEventListener('abort',abort,{once:true});
  try {
    const response=await fetch(target.href,{method:'GET',credentials:'omit',headers:{Accept:'application/vnd.github+json'},signal:controller.signal});
    if(!response.ok) {
      if(response.status===403 || response.status===429) throw new Error('GitHub has rate-limited the public API. Try again later or open the repository.');
      if(response.status===404) throw new Error('No publicly readable repository or resource was found.');
      throw new Error(`GitHub request failed (${response.status}).`);
    }
    return await response.json();
  } catch(error) {
    if(error.name==='AbortError') throw new Error('The GitHub request timed out. Try again shortly.');
    throw error;
  } finally {clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
