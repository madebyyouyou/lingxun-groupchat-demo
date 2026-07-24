import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

async function startMockServer() {
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: root,
    env: { ...process.env, PORT: '0', XZ_MODE: 'mock' },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  let output = '';
  const origin = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      child.kill();
      reject(new Error(`server startup timed out\n${output}`));
    }, 5000);
    child.once('error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.stdout.on('data', (chunk) => {
      output += chunk;
      const match = output.match(/http:\/\/localhost:(\d+)/);
      if (match && match[1] !== '0') {
        clearTimeout(timeout);
        resolve(`http://127.0.0.1:${match[1]}`);
      }
    });
    child.stderr.on('data', (chunk) => { output += chunk; });
  });
  return { child, origin };
}

async function stopServer(child) {
  const exited = once(child, 'exit');
  child.kill();
  await exited;
}

test('health and runtime config identify the local backend', async () => {
  const { child, origin } = await startMockServer();
  try {
    const health = await fetch(`${origin}/healthz`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { ok: true, mode: 'mock' });
    const runtime = await fetch(`${origin}/src/runtime-config.mjs`);
    assert.equal(runtime.status, 200);
    assert.match(await runtime.text(), /mode:\s*'backend'/);
  } finally {
    await stopServer(child);
  }
});

test('default mock endpoint returns display text without credentials', async () => {
  const { child, origin } = await startMockServer();
  try {
    const response = await fetch(`${origin}/v1/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: 'sonnet',
        max_tokens: 256,
        messages: [{ role: 'user', content: '测试公开本地 mock' }],
      }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(typeof body.content[0].text, 'string');
    assert.ok(body.content[0].text.trim().length > 0);
  } finally {
    await stopServer(child);
  }
});

test('Claude adapter deletes inherited credential variables before spawn', async () => {
  const source = await readFile(path.join(root, 'server.mjs'), 'utf8');
  for (const name of [
    'ANTHROPIC_BASE_URL',
    'ANTHROPIC_API_KEY',
    'ANTHROPIC_AUTH_TOKEN',
    'ANTHROPIC_MODEL',
    'CLAUDE_CODE_OAUTH_TOKEN',
  ]) {
    assert.match(source, new RegExp(`['"]${name}['"]`));
  }
  assert.match(source, /delete env\[k\]/);
});
