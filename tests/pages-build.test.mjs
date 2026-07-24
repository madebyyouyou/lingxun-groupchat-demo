import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { access, readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist = path.join(root, 'dist');

async function walk(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true });
  const result = [];
  for (const entry of entries) {
    const relative = path.posix.join(prefix, entry.name);
    if (entry.isDirectory()) {
      result.push(...await walk(path.join(directory, entry.name), relative));
    } else {
      result.push(relative);
    }
  }
  return result;
}

async function sha256(file) {
  return createHash('sha256').update(await readFile(file)).digest('hex');
}

test('Pages build contains only browser-safe files', async () => {
  await rm(dist, { recursive: true, force: true });
  const { preparePages } = await import('../scripts/prepare-pages.mjs');
  await preparePages({ root, outDir: dist });
  const files = await walk(dist);
  for (const required of [
    '.nojekyll',
    'index.html',
    'prompts/prompts.public.mjs',
    'src/runtime-config.mjs',
    'src/showcase-data.mjs',
    'video/demo-cover.png',
    'video/demo.mp4',
    'video/index.html',
  ]) {
    assert.ok(files.includes(required), required);
  }
  assert.equal(
    files.some((file) => /server\.mjs|start\.ps1|start\.sh|tests\//.test(file)),
    false,
  );
  assert.equal(
    files.some((file) => /CLAUDE|BACKEND|待办清单|面试拆包|\.claude/i.test(file)),
    false,
  );
  await access(path.join(dist, 'assets/manifest.json'));
  const html = await readFile(path.join(dist, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /(?:src|href)=["']\//);
  const videoHtml = await readFile(path.join(dist, 'video/index.html'), 'utf8');
  assert.doesNotMatch(videoHtml, /(?:src|href)=["']\//);
  assert.equal(
    await sha256(path.join(dist, 'video/demo.mp4')),
    await sha256(path.join(root, 'docs/demo.mp4')),
  );
  assert.equal(
    await sha256(path.join(dist, 'video/demo-cover.png')),
    await sha256(path.join(root, 'docs/demo-cover.png')),
  );
});
