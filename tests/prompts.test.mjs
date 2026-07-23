import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const promptUrl = new URL('../prompts/prompts.public.mjs', import.meta.url);
const expectedSha256 =
  'cd6828924eaaae50b623c867375dc079b620cb38ab6b3d32125a7a304ce0f3ca';

test('official public prompt file is the user-approved byte sequence', async () => {
  const bytes = await readFile(promptUrl);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expectedSha256);
});

test('official public prompt exports five complete character records', async () => {
  const { default: prompts } = await import(promptUrl.href);
  assert.deepEqual(
    Object.keys(prompts).sort(),
    ['characters', 'members', 'outputRules', 'playerBrief', 'playerUI', 'system', 'tasks'].sort(),
  );
  assert.equal(prompts.characters.length, 5);
  assert.equal(new Set(prompts.characters.map((character) => character.id)).size, 5);
  for (const character of prompts.characters) {
    assert.equal(typeof character.persona, 'string');
    assert.ok(character.persona.trim().length > 0);
    assert.equal(typeof character.note, 'string');
    assert.equal(typeof character.ui, 'object');
    assert.equal(typeof character.meta, 'object');
    assert.equal(character.mockLines.length, 4);
    assert.ok(character.mockLines.every((line) => typeof line === 'string' && line.trim()));
  }
});
