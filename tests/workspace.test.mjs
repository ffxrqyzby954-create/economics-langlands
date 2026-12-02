import test from 'node:test';
import assert from 'node:assert/strict';
import { publicRecord, extractPaperText } from '../src/workspace-store.mjs';
import { buildContributionIssueURL, canShareAttachment } from '../src/explorer-core.mjs';

const bibliography = {
  id: 'LOCAL-PAPER-example',
  title: '一个可复用命题的原创概括',
  paperTitle: 'Original Paper Title',
  authors: 'A. Author and B. Author',
  year: 2001,
  venue: 'Econometrica',
  sourceUrl: 'https://doi.org/10.0000/example',
  openUrl: 'https://example.edu/paper',
  summary: 'This original summary identifies the result and its assumptions.',
  assumptions: ['Finite action set', 'Common prior'],
  tools: ['bayes-plausibility'],
  domains: ['Information economics'],
  attribution: 'The submitting contributor',
  aiDisclosure: 'AI helped arrange this original summary; reviewed by the contributor.',
};

test('public records retain original paper bibliography as well as the summarized theorem title', () => {
  const output = publicRecord(bibliography);
  for (const key of Object.keys(bibliography)) assert.deepEqual(output[key], bibliography[key], `missing bibliography or contribution field: ${key}`);
});

test('public records exclude local files, extracted text, raw tables and nested evidence', () => {
  const privateRecord = {
    ...bibliography,
    rawText: 'PRIVATE_RAW_TEXT',
    extractedText: 'PRIVATE_EXTRACTED_TEXT',
    fileName: 'PRIVATE_FILENAME.csv',
    file: { text: 'PRIVATE_FILE_CONTENTS' },
    rows: [['PRIVATE_TABLE_ROWS']],
    data: { observations: 'PRIVATE_OBSERVATIONS' },
    analysis: [{ evidence: ['PRIVATE_PDF_QUOTATION'] }],
    evidence: [{ summary: 'PRIVATE_EVIDENCE_SUMMARY', nested: { rawData: 'PRIVATE_NESTED_DATA' } }],
    extraction: { text: 'PRIVATE_TEXT', truncated: false },
  };
  const output = publicRecord(privateRecord);
  assert.doesNotMatch(JSON.stringify(output), /PRIVATE_/);
  for (const key of ['rawText', 'extractedText', 'fileName', 'file', 'rows', 'data', 'analysis', 'evidence', 'extraction']) assert.equal(key in output, false, key);
  assert.equal(output.paperTitle, bibliography.paperTitle);
});

test('private payloads cannot be hidden inside a public scalar or a tag-array object', () => {
  const output = publicRecord({
    ...bibliography,
    summary: { rawData: 'PRIVATE_INSIDE_SUMMARY' },
    sourceUrl: { link: 'https://example.org/', token: 'PRIVATE_URL_OBJECT' },
    assumptions: ['Finite set', { text: 'PRIVATE_ASSUMPTION_OBJECT' }],
    tools: ['fixed-point', { rawData: 'PRIVATE_TOOL_OBJECT' }],
  });
  assert.doesNotMatch(JSON.stringify(output), /PRIVATE_/);
  assert.deepEqual(output.assumptions, ['Finite set']);
  assert.deepEqual(output.tools, ['fixed-point']);
});

test('an empty or absent draft does not crash the public export boundary', () => {
  assert.deepEqual(publicRecord(), {});
  assert.deepEqual(publicRecord(null), {});
});

test('metadata-only bibliographic contributions remain shareable while their attachments do not', () => {
  const privateRecord = { ...bibliography, rights: 'metadata-only', license: 'All rights reserved', evidence: { rawData: 'PRIVATE_ROWS' } };
  assert.equal(canShareAttachment(privateRecord), false);
  const prepared = buildContributionIssueURL('ffxrqyzby954-create/economics-langlands', {
    kind: 'paper', title: privateRecord.title, record: publicRecord(privateRecord),
    body: 'Original bibliography and summary only. No full paper or local dataset is attached.',
  });
  assert.match(prepared.fullBody, /Original Paper Title/);
  assert.match(prepared.fullBody, /The submitting contributor/);
  assert.doesNotMatch(prepared.fullBody, /PRIVATE_ROWS/);
  const url = new URL(prepared.url);
  assert.equal(url.hostname, 'github.com');
  assert.ok(url.searchParams.get('title').startsWith('[EL:paper]'));
});

test('oversized papers are rejected before any file bytes are read', async () => {
  let bytesRead = false;
  const file = { name: 'huge.pdf', type: 'application/pdf', size: 26 * 1024 * 1024, arrayBuffer() { bytesRead = true; throw new Error('must not read'); } };
  await assert.rejects(() => extractPaperText(file), /25 MB/);
  assert.equal(bytesRead, false);
});

test('bounded text extraction discloses truncation and unsupported formats are not interpreted', async () => {
  const result = await extractPaperText({ name: 'notes.txt', size: 400000, text: async () => 'x'.repeat(400000) });
  assert.equal(result.truncated, true);
  assert.equal(result.text.length, 350000);
  await assert.rejects(() => extractPaperText({ name: 'unknown.exe', size: 12, text: async () => 'anything' }), /Supported formats/);
});
