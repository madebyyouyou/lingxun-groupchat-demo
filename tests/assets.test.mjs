import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const expected = [
  'assets/AppIcon-180.png',
  'assets/AppIcon-192.png',
  'assets/AppIcon-512.png',
  'assets/avatars/group-avatar-1.png',
  'assets/bg/newBG1.png',
  'assets/bg/newBG2.png',
  'assets/bg/newBG3.png',
  'assets/bg/landscape-1.png',
  'assets/bg/landscape-2.png',
  'assets/brush/enso-clean.png',
  'assets/brush/enso-red.png',
  'assets/brush/underline-ink.png',
  'assets/manifest.json',
  'assets/ui/pendant-toolbar-trim.png',
].sort();

async function filesUnder(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relative = path.posix.join(prefix, entry.name);
    if (entry.isDirectory()) {
      files.push(...await filesUnder(path.join(directory, entry.name), relative));
    } else {
      files.push(path.posix.join('assets', relative));
    }
  }
  return files;
}

test('repository contains exactly the referenced asset closure', async () => {
  assert.deepEqual((await filesUnder(path.join(root, 'assets'))).sort(), expected);
  for (const relative of expected.filter((name) => name.endsWith('.png'))) {
    assert.ok((await stat(path.join(root, relative))).size > 0, relative);
  }
});

test('manifest stays inside the GitHub project Pages path', async () => {
  const manifest = JSON.parse(await readFile(path.join(root, 'assets/manifest.json'), 'utf8'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.deepEqual(
    manifest.icons.map((icon) => icon.src).sort(),
    ['AppIcon-192.png', 'AppIcon-512.png'].sort(),
  );
});
