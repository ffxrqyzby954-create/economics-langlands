import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {receipt, writeReceipt} from '../scripts/finance-receipts.mjs';
import {makePost, paths, loadPage, threadRecord, repository, versions} from '../src/modern-financial-mathematics/community.mjs';
const when='2026-01-03T04:05:06Z';
const issue={number:37, title:'[EL:finance-theory] Example', user:{id:123,login:'alice'},
  body:'First draft',created_at:when,updated_at:when};
const payload={repository:{full_name:repository},action:'opened',issue,sender:issue.user};
const digest=text=>createHash('sha256').update(text).digest('hex');

test('downloaded records match event fingerprints through the whole publishing and reading path',async()=>{
  for(const [page,{primary}] of Object.entries(paths)) {
    const draft=makePost(page,{[primary]:'新的想法？\n\nA & B. 🐦',credit:'Author and source'});
    const form=new URL(draft.href).searchParams;
    const original={...issue,title:form.get('title'),body:form.get('body').replaceAll('\n','\r\n')+'  \r\n',comments:2};
    const comments=['A proof.\n','数据和反例  '].map((body,i)=>({
      id:101+i, user:{id:4+i,login:'writer-'+i}, body,created_at:when,updated_at:when
    }));
    const read=async url=>Response.json(url.includes('/comments?') ? comments : [original]);
    const {items:[post]}=await loadPage({},read);
    const {items:replies}=await loadPage({number:post.number},read);
    assert.ok(!post.text.includes('<!-- EL:'));
    assert.ok(post.text.includes('新的想法？'));
    const saved=JSON.parse(JSON.stringify(await threadRecord(post,replies.values())));
    const logged=receipt('issues',{...payload,issue:original},'99');
    assert.equal(saved.versionIndex,versions);
    assert.equal(saved.recordFolder,'records/37/');
    assert.equal(saved.post.body,original.body);
    assert.equal(saved.post.title,original.title);
    assert.equal(saved.post.title_sha256,logged.title_sha256);
    assert.equal(saved.post.body_sha256,logged.body_sha256);
    assert.equal(saved.post.created,logged.created_at);
    assert.equal(saved.post.userId,logged.author.id);
    for (const [i,comment] of comments.entries()) {
      const receiptForReply=receipt('issue_comment',{...payload,issue:original,action:'created',comment,sender:comment.user},String(100+i));
      const reply=saved.replies[i];
      assert.equal(reply.login,receiptForReply.author.login);
      assert.equal(reply.url,receiptForReply.source);
      assert.equal(reply.body,comment.body);
      assert.equal(reply.body_sha256,receiptForReply.body_sha256);
    }
  }
});

test('receipts separate authors and editors and retain version hashes without copying untrusted text',()=>{
  const opened=receipt('issues',payload,'57');
  assert.equal(opened.body_sha256,digest(issue.body));
  assert.equal(opened.created_at,when);
  assert.equal(opened.author.id,123);
  assert.ok(!JSON.stringify(opened).includes('First draft'));
  const editor={id:124,login:'bob'};
  const edited=receipt('issues',{...payload,sender:editor,action:'edited',
    issue:{...issue,body:'新的版本',title:'Retitled'},
    changes:{body:{from:issue.body},title:{from:issue.title}}},'58');
  assert.deepEqual(edited.actor,editor);
  assert.deepEqual(edited.author,issue.user);
  assert.equal(edited.previous_body_sha256,opened.body_sha256);
  assert.equal(edited.body_sha256,digest('新的版本'));
  const reply=receipt('issue_comment',{...payload,action:'created',sender:editor,
    comment:{user:editor,id:1,body:'A response',created_at:when,updated_at:when}},'59');
  assert.equal(reply.author.login,'bob');
  assert.equal(reply.title_sha256,null);
  assert.ok(reply.source.endsWith('/issues/37#issuecomment-1'));
  assert.equal(reply.body_sha256,digest('A response'));
});

test('the recorder ignores unrelated issues, forks, bad IDs and PRs',()=>{
  for(const patch of [{title:'Hello'},{pull_request:{}},{number:'../README.md'}]){
    assert.equal(receipt('issues',{...payload,issue:{...issue,...patch}},'123'),undefined);
  }
  assert.equal(receipt('issues',{...payload,repository:{full_name:'other/repo'}},'123'),undefined);
  assert.equal(receipt('issues',payload,'../12'),undefined);
});

test('only the dedicated branch receives new files and reruns cannot replace earlier copies',async()=>{
  const item=receipt('issues',payload,'57');
  const calls=[];
  const stub=async (path,data,method)=>{
    calls.push([path,data,method]);
    if(path==='git/ref/heads/finance-receipts')return {status:404};
    if(path==='git/trees')return {sha:'tree'};
    if(path==='git/commits')return {sha:'root'};
    if(path==='git/refs')return {object:{}};
    if(path==='contents/records/37/57.json')return {commit:{}};
    assert.fail(path);
  };
  await writeReceipt(item,stub);
  assert.equal(calls[3][1].ref,'refs/heads/finance-receipts');
  const [path,data,method]=calls.at(-1);
  assert.equal(method,'PUT');
  assert.equal(data.branch,'finance-receipts');
  assert.ok(!Object.hasOwn(data,'sha'));
  assert.deepEqual(JSON.parse(Buffer.from(data.content,'base64')),item);
  const again = content => async p => {
    if(p.startsWith('git/'))return {object:{}};
    if(path===p)return {status:422};
    return {content};
  };
  await writeReceipt(item,again(data.content));
  await assert.rejects(writeReceipt(item,again('different')),/different receipt/);
});
