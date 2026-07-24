import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('static runtime is showcase mode', async () => {
  const { default: runtime } = await import('../src/runtime-config.mjs');
  assert.deepEqual(runtime, { mode: 'showcase' });
  assert.ok(Object.isFrozen(runtime));
});

test('showcase data is fixed display data, not a reply engine', async () => {
  const module = await import('../src/showcase-data.mjs');
  const data = module.default;
  assert.deepEqual(Object.keys(module), ['default']);
  assert.match(data.disclosure, /占位对话/);
  assert.match(data.disclosure, /prompts\.public\.mjs/);
  assert.ok(data.messages.length >= 6);
  assert.ok(data.messages.some((message) => message.who === 'player'));
  assert.ok(data.messages.every((message) =>
    typeof message.id === 'string' &&
    typeof message.who === 'string' &&
    typeof message.text === 'string' &&
    typeof message.time === 'string'
  ));
  assert.ok(data.events.length >= 3);
  assert.equal('reply' in data, false);
  assert.equal('generate' in data, false);
  assert.ok(Object.isFrozen(data));
});

test('index switches behavior explicitly and preserves template replacement', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /import RUNTIME from '\.\/src\/runtime-config\.mjs'/);
  assert.match(html, /import SHOWCASE from '\.\/src\/showcase-data\.mjs'/);
  assert.match(html, /const IS_SHOWCASE = RUNTIME\.mode === 'showcase'/);
  assert.match(html, /replace\(\/\{\{\(\\w\+\)\}\}\/g/);
  // restore() 之后先归一化设置字段，再显式切到 showcase 分支——中间那几行是字段规范化，不是行为分支
  assert.match(html, /await restore\(\);[\s\S]{0,500}?if\s*\(IS_SHOWCASE\)\s*\{\s*applyShowcaseMode\(\)/);
  assert.match(html, /if\s*\(!IS_SHOWCASE && d\.messages\)/);
});

test('showcase branch disables every conversation entry point', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /inputEl\.disabled = true/);
  assert.match(html, /if\s*\(!IS_SHOWCASE\)\s*\{[\s\S]*sendBtn[\s\S]*handleSend/);
  assert.match(html, /if\s*\(!IS_SHOWCASE\)\s*addRetryBtn/);
  assert.doesNotMatch(html, /稍后做|稍后实现/);
  assert.match(html, /function openSearch\(/);
  assert.match(html, /function renderMemberDirectory\(/);
  assert.match(html, /function renderEvents\(/);
});
