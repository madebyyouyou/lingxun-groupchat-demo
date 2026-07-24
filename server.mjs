// ============================================================
//  宗门灵讯群 · 本机后端  server.mjs
//  作用：① 静态托管 index.html 与 assets/*
//        ② 实现 POST /v1/messages（前端的 AI 入口）
//
//  两种模式（用环境变量 XZ_MODE 切换；默认 mock）：
//    XZ_MODE=mock   —— 不调用任何大模型，后端直接合成「符合人设」的台词。
//                      零依赖、零额度，立刻能玩，用来验证整条 UI / 回合 / PASS 链路。
//    XZ_MODE=claude —— 包装命令行 `claude -p`，复用你的订阅额度（需该终端已登录）。
//
//  零第三方依赖，只用 Node 内置模块。Node ≥ 20。
//  启动：  node server.mjs            （默认 mock 演示）
//          XZ_MODE=claude node server.mjs   （接真 AI；Windows PowerShell 见 start.ps1）
// ============================================================

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join, normalize, extname } from 'node:path';

// 角色与台词数据与前端共用同一份定义，避免两边各维护一套
import PROMPTS from './prompts/prompts.public.mjs';

const ROOT     = dirname(fileURLToPath(import.meta.url));
const PORT     = Number(process.env.PORT || 8787);
const MODE     = (process.argv[2] || process.env.XZ_MODE || 'mock').toLowerCase();  // 命令行参数 > 环境变量 > 默认；'mock' | 'claude'
const HOST     = process.env.HOST || '0.0.0.0';                     // 0.0.0.0 → 同局域网的手机也能连

const MIME = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8',  '.json':'application/json; charset=utf-8',
  '.webmanifest':'application/manifest+json', '.png':'image/png', '.jpg':'image/jpeg',
  '.jpeg':'image/jpeg', '.gif':'image/gif', '.svg':'image/svg+xml', '.ico':'image/x-icon',
  '.webp':'image/webp', '.woff2':'font/woff2', '.woff':'font/woff', '.txt':'text/plain; charset=utf-8',
};

// —— 小工具 —— //
const log = (...a) => console.log(new Date().toTimeString().slice(0,8), ...a);
const readBody = req => new Promise((res, rej) => {
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => res(Buffer.concat(chunks).toString('utf8')));
  req.on('error', rej);
});

// ============================================================
//  静态文件：/ → index.html；其余按相对路径落到项目目录内（含 assets/）
// ============================================================
async function serveStatic(req, res, urlPath) {
  let filePath;
  if (urlPath === '/' || urlPath === '/index.html') {
    filePath = join(ROOT, 'index.html');
  } else {
    filePath = join(ROOT, urlPath);
  }
  // 路径穿越防护：解析后必须仍在项目目录内
  const safe = normalize(filePath);
  if (!safe.startsWith(ROOT)) { res.writeHead(403).end('Forbidden'); return; }

  try {
    const info = await stat(safe);
    if (info.isDirectory()) throw new Error('is dir');
    const buf = await readFile(safe);
    const type = MIME[extname(safe).toLowerCase()] || 'application/octet-stream';
    // index.html 不缓存，方便你改完刷新即见；其余资源给点缓存
    const cache = safe.endsWith('index.html') ? 'no-store' : 'public, max-age=3600';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': cache });
    res.end(buf);
  } catch {
    res.writeHead(404, { 'Content-Type':'text/plain; charset=utf-8' });
    res.end('404 Not Found: ' + urlPath);
  }
}

// ============================================================
//  mock 模式：按人设合成一句台词（含一定概率 [PASS]）
//  —— 通过 prompt 里角色 persona 的【标题】识别是哪位 NPC。
// ============================================================
// 台词与识别标记都从 prompts/prompts.public.mjs 的角色数据派生，这里不再硬编码。
//
// 识别标记取 persona 首行的【方括号标题】：这个格式只在人设段出现，
// 群聊历史里用的是「剑灵：」这种不带括号的显示名，两者永不冲突。
// —— 早期直接用裸字 '剑灵' 匹配，只要聊天历史里出现过这两个字就会误判成
//    「这次问的是剑灵」，是个典型的上下文污染 / 命名空间冲突 bug。
const MOCK = PROMPTS.characters.map(c => ({
  id:     c.id,
  marker: (c.persona.match(/【[^】]+】/) || [])[0] || null,
  lines:  c.mockLines || [],
}));

function detectChar(prompt) {
  return MOCK.find(m => m.marker && prompt.includes(m.marker)) || null;
}

function mockReply(prompt) {
  const hit   = detectChar(prompt);
  const lines = (hit && hit.lines.length) ? hit.lines : ['……（沉默片刻）'];
  // 被点名（prompt 含「不可 [PASS]」）则必开口；否则约 1/3 概率闭麦，
  // 忠实模拟真实模式下的沉默分布与强制开口语义。
  const forced = prompt.includes('不可') && prompt.includes('PASS');
  if (!forced && Math.random() < 0.34) return '[PASS]';
  return lines[Math.floor(Math.random() * lines.length)];
}

// ============================================================
//  claude 模式：包装 `claude -p`，把回复整成 Anthropic 风格 JSON
// ============================================================
function callClaudeCLI({ model, system, prompt }) {
  return new Promise(resolve => {
    const args = ['-p', '--model', model || 'sonnet', '--output-format', 'text', '--strict-mcp-config'];
    if (system) args.push('--system-prompt', system);

    // 清掉「宿主注入」的代理/鉴权变量，让子进程用本终端的订阅登录（普通终端里本就没有这些，等于无副作用）
    const env = { ...process.env };
    for (const k of [
      'ANTHROPIC_BASE_URL',
      'ANTHROPIC_API_KEY',
      'ANTHROPIC_AUTH_TOKEN',
      'ANTHROPIC_MODEL',
      'CLAUDE_CODE_OAUTH_TOKEN',
    ]) delete env[k];

    const child = spawn('claude', args, { env, stdio:['pipe','pipe','pipe'], shell: process.platform === 'win32' });
    let out = '', err = '';
    child.stdout.on('data', d => out += d);
    child.stderr.on('data', d => err += d);
    child.on('error', e => resolve({ ok:false, msg:'无法启动 claude 进程：' + e.message }));
    child.on('close', code => {
      const blob = (out + '\n' + err);
      if (/not logged in|please run \/login|401|invalid authentication/i.test(blob))
        resolve({ ok:false, msg:'后端的 claude 未登录。请在这台机器的普通终端运行 `claude` 然后 /login，再启动后端。' });
      else if (code !== 0 && !out.trim())
        resolve({ ok:false, msg:`claude 退出码 ${code}：` + (err.trim() || '(无输出)') });
      else
        resolve({ ok:true, text: out.trim() });
    });
    child.stdin.write(prompt);
    child.stdin.end();
  });
}

// ============================================================
//  POST /v1/messages
// ============================================================
async function handleMessages(req, res) {
  const t0 = Date.now();
  let body;
  try { body = JSON.parse(await readBody(req) || '{}'); }
  catch { res.writeHead(400, {'Content-Type':'application/json'}).end(JSON.stringify({ error:'bad json' })); return; }

  const model = body.model || 'sonnet';
  const system = body.system || '';
  const last = (body.messages || []).slice(-1)[0];
  const prompt = !last ? '' : (typeof last.content === 'string'
    ? last.content
    : (last.content || []).filter(b => b && b.type === 'text').map(b => b.text).join('\n'));

  let result;
  if (MODE === 'mock') result = { ok:true, text: mockReply(prompt) };
  else                 result = await callClaudeCLI({ model, system, prompt });

  const ms = Date.now() - t0;
  if (result.ok) {
    log(`POST /v1/messages  [${MODE}/${model}]  ${ms}ms  → ${JSON.stringify(result.text).slice(0,40)}`);
    res.writeHead(200, { 'Content-Type':'application/json; charset=utf-8' });
    res.end(JSON.stringify({ content: [{ type:'text', text: result.text }] }));
  } else {
    log(`POST /v1/messages  [${MODE}/${model}]  ${ms}ms  ✗ ${result.msg}`);
    res.writeHead(503, { 'Content-Type':'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: result.msg }));
  }
}

// ============================================================
//  路由
// ============================================================
const server = createServer(async (req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  try {
    if (req.method === 'GET' && urlPath === '/src/runtime-config.mjs') {
      res.writeHead(200, {
        'Content-Type':'text/javascript; charset=utf-8',
        'Cache-Control':'no-store',
      });
      res.end("export default Object.freeze({ mode: 'backend' });\n");
    } else if (req.method === 'GET' && urlPath === '/healthz') {
      res.writeHead(200, {'Content-Type':'application/json'}).end(JSON.stringify({ ok:true, mode:MODE }));
    } else if (req.method === 'POST' && urlPath === '/v1/messages') {
      await handleMessages(req, res);
    } else if (req.method === 'GET') {
      await serveStatic(req, res, urlPath);
    } else {
      res.writeHead(405, {'Content-Type':'text/plain'}).end('Method Not Allowed');
    }
  } catch (e) {
    log('未捕获错误', e);
    if (!res.headersSent) res.writeHead(500, {'Content-Type':'text/plain'}).end('500');
  }
});

server.listen(PORT, HOST, () => {
  const boundPort = server.address().port;
  console.log('');
  console.log('  ┌─────────────────────────────────────────────┐');
  console.log('  │   青云宗 · 同门灵讯群  后端已启动            │');
  console.log('  └─────────────────────────────────────────────┘');
  console.log(`   模式 MODE = ${MODE.toUpperCase()}` + (MODE==='mock' ? '（演示·不调用大模型）' : '（接 claude -p 真 AI）'));
  console.log(`   本机访问 : http://localhost:${boundPort}`);
  console.log(`   手机访问 : http://<本机局域网IP>:${boundPort}`);
  console.log(`   健康检查 : http://localhost:${boundPort}/healthz`);
  if (MODE !== 'mock') console.log('   提示：claude 模式需本终端已登录（claude → /login）。未登录时前端会提示。');
  console.log('   按 Ctrl+C 停止。\n');
});
