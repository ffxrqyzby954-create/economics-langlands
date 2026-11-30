import test from 'node:test';
import assert from 'node:assert/strict';
import {auditDiscoveryRevisions} from '../scripts/discovery-impact.mjs';

const prior={tasks:[{id:'EL-TASK-001',version:'1.0.0',deliverable:'Original model',history:[{version:'1.0.0',summary:'Initial scope'}]}]};
test('a changed task acceptance scope requires a newer version and retained history',()=>{
  const next=structuredClone(prior);next.tasks[0].deliverable='A stronger theorem';
  assert.equal(auditDiscoveryRevisions(prior,next,'tasks').ok,false);
  next.tasks[0].version='1.1.0';next.tasks[0].history.push({version:'1.1.0',summary:'Require a stronger theorem'});
  assert.equal(auditDiscoveryRevisions(prior,next,'tasks').ok,true);
  next.tasks[0].history.shift();
  assert.equal(auditDiscoveryRevisions(prior,next,'tasks').ok,false);
});
test('discovery audits allow first registration and nonsemantic timestamp updates',()=>{
  assert.equal(auditDiscoveryRevisions(null,prior,'tasks').ok,true);
  const next=structuredClone(prior);next.tasks[0].updatedAt='2026-12-01';
  assert.deepEqual(auditDiscoveryRevisions(prior,next,'tasks').changed,[]);
});
test('history-only deletion and version-only downgrades cannot erase task provenance',()=>{
  const history=structuredClone(prior);history.tasks[0].history=[];
  assert.equal(auditDiscoveryRevisions(prior,history,'tasks').ok,false);
  const downgrade=structuredClone(prior);downgrade.tasks[0].version='0.9.0';
  assert.equal(auditDiscoveryRevisions(prior,downgrade,'tasks').ok,false);
});
