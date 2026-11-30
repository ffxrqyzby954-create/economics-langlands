import { createHash, randomUUID } from 'node:crypto';
import { existsSync, linkSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';

export const MAX_RADAR_BYTES = 30 * 1024 * 1024;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Restore the exact reviewed bootstrap only when no canonical snapshot exists. */
export function prepareRadar({ dataDirectory = join(ROOT, 'data') } = {}) {
  const target = join(dataDirectory, 'problem-radar.json');
  if (existsSync(target)) return { restored: false, path: target, reason: 'existing' };

  const bootstrap = join(dataDirectory, 'bootstrap');
  const manifestPath = join(bootstrap, 'manifest.json');
  if (statSync(manifestPath).size > 64 * 1024) throw new Error('Radar bootstrap manifest exceeds 64 KB.');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (manifest.schemaVersion !== '1.0.0' || manifest.encoding !== 'gzip'
      || !/^[a-f0-9]{64}$/.test(manifest.sha256)
      || !Number.isSafeInteger(manifest.uncompressedBytes)
      || manifest.uncompressedBytes < 1 || manifest.uncompressedBytes > MAX_RADAR_BYTES) {
    throw new Error('Invalid radar bootstrap manifest or snapshot exceeds the 30 MB limit.');
  }

  const archivePath = join(bootstrap, 'problem-radar.json.gz');
  const compressedBytes = statSync(archivePath).size;
  if (compressedBytes < 1 || compressedBytes > MAX_RADAR_BYTES || compressedBytes !== manifest.compressedBytes) {
    throw new Error('Radar bootstrap archive size does not match its manifest or exceeds 30 MB.');
  }
  const contents = gunzipSync(readFileSync(archivePath), { maxOutputLength: MAX_RADAR_BYTES });
  if (contents.length !== manifest.uncompressedBytes
      || createHash('sha256').update(contents).digest('hex') !== manifest.sha256) {
    throw new Error('Radar bootstrap checksum or uncompressed size verification failed.');
  }
  const parsed = JSON.parse(contents.toString('utf8'));
  if (!Array.isArray(parsed.papers) || !Array.isArray(parsed.questions) || !Array.isArray(parsed.sourceStatuses)) {
    throw new Error('Radar bootstrap does not contain a valid radar snapshot.');
  }

  // A same-directory hard link publishes the verified bytes atomically and
  // refuses to replace a snapshot another process created in the meantime.
  const temporary = join(dataDirectory, `.problem-radar-${process.pid}-${randomUUID()}.tmp`);
  try {
    writeFileSync(temporary, contents, { flag: 'wx', mode: 0o644 });
    try {
      linkSync(temporary, target);
    } catch (error) {
      if (error.code === 'EEXIST') return { restored: false, path: target, reason: 'existing' };
      throw error;
    }
  } finally {
    if (existsSync(temporary)) unlinkSync(temporary);
  }
  return { restored: true, path: target, bytes: contents.length, sha256: manifest.sha256 };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const result = prepareRadar();
    console.log(result.restored
      ? `Restored verified radar bootstrap (${result.bytes} bytes; SHA-256 ${result.sha256}).`
      : 'Existing radar snapshot retained unchanged.');
  } catch (error) {
    console.error(`Unable to prepare radar snapshot: ${error.message}`);
    process.exitCode = 1;
  }
}
