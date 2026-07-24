import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { access, readFile, stat } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tenMiB = 10 * 1024 * 1024;
const textExtensions = new Set([
  ".html",
  ".json",
  ".md",
  ".mjs",
  ".ps1",
  ".sh",
  ".yaml",
  ".yml",
]);
const allowedPngs = [
  "assets/AppIcon-180.png",
  "assets/AppIcon-192.png",
  "assets/AppIcon-512.png",
  "assets/avatars/group-avatar-1.png",
  "assets/bg/landscape-1.png",
  "assets/bg/landscape-2.png",
  "assets/bg/newBG1.png",
  "assets/bg/newBG2.png",
  "assets/bg/newBG3.png",
  "assets/brush/enso-clean.png",
  "assets/brush/enso-red.png",
  "assets/brush/underline-ink.png",
  "assets/ui/pendant-toolbar-trim.png",
  "docs/demo-cover.png",
];
const forbiddenBasenames = new Set([
  "BACKEND.md",
  "CLAUDE.md",
  "prompts.mjs",
  "待办清单.md",
  "面试拆包.md",
]);
const forbiddenDirectories = new Set([".claude"]);
const forbiddenContent = [
  {
    label: "private Windows path",
    pattern:
      /[A-Za-z]:\\(?:Users\\|[^\r\n]*\\(?:Documents|lingxunqun|xiuzhen-fake-medicine)\\)/i,
  },
  {
    label: "private network address",
    pattern:
      /\b(?:10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])(?:\.\d{1,3}){2})\b/,
  },
  { label: "Tailscale reference", pattern: /\btailscale\b/i },
  {
    label: "embedded credential assignment",
    pattern:
      /\b(?:ANTHROPIC_API_KEY|ANTHROPIC_AUTH_TOKEN|CLAUDE_CODE_OAUTH_TOKEN|API_KEY|ACCESS_TOKEN|SECRET)\b\s*[:=]\s*["'][^"'{}\s]{8,}["']/i,
  },
  { label: "Anthropic token", pattern: /\bsk-ant-[A-Za-z0-9_-]{12,}\b/ },
  { label: "GitHub token", pattern: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/ },
];
const excludedTrackedPrefixes = [
  "node_modules/",
  "dist/",
  "coverage/",
  ".cache/",
  ".idea/",
  ".vscode/",
];
const allowedUrlHosts = new Set([
  "127.0.0.1",
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "github.com",
  "localhost",
  "madebyyouyou.github.io",
  "www.w3.org",
]);

function gitFiles(...args) {
  return execFileSync("git", ["-c", `safe.directory=${root}`, ...args], {
    cwd: root,
    encoding: "utf8",
  })
    .split("\0")
    .filter(Boolean)
    .map((file) => file.replaceAll("\\", "/"));
}

function isTextFile(file) {
  return file === ".gitignore" || textExtensions.has(path.extname(file).toLowerCase());
}

async function pathExists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

function stripLinkSuffix(link) {
  return decodeURIComponent(link.split("#", 1)[0].split("?", 1)[0]);
}

function isExternalOrFragment(link) {
  return (
    !link ||
    link.startsWith("#") ||
    link.startsWith("data:") ||
    link.startsWith("mailto:") ||
    link.startsWith("tel:") ||
    /^[a-z][a-z\d+.-]*:/i.test(link) ||
    link.startsWith("//")
  );
}

test("tracked and pending release files contain no private or excluded material", async () => {
  const files = [
    ...new Set([
      ...gitFiles("ls-files", "-z"),
      ...gitFiles("ls-files", "-z", "--others", "--exclude-standard"),
    ]),
  ].sort();

  assert.ok(files.length > 0, "release candidate unexpectedly has no files");
  assert.equal(
    files.some((file) =>
      excludedTrackedPrefixes.some((prefix) => file.startsWith(prefix)),
    ),
    false,
    "generated/editor directories must not be tracked",
  );
  assert.equal(
    files.some((file) =>
      [".env", ".env.local", ".env.production"].includes(file.toLowerCase()),
    ),
    false,
    "environment files must not be tracked",
  );
  assert.equal(
    files.some((file) => /\.(?:log|tmp|cache)$/i.test(file)),
    false,
    "logs, caches, and temporary files must not be tracked",
  );

  for (const file of files) {
    const segments = file.split("/");
    assert.equal(
      segments.some((segment) => forbiddenDirectories.has(segment)),
      false,
      `private directory leaked into release: ${file}`,
    );
    assert.equal(
      forbiddenBasenames.has(path.posix.basename(file)),
      false,
      `private document leaked into release: ${file}`,
    );

    const fileStat = await stat(path.join(root, file));
    if (fileStat.size > tenMiB) {
      assert.equal(
        file,
        "docs/demo.mp4",
        `only the approved original demo video may exceed 10 MiB: ${file}`,
      );
    }
    if (path.extname(file).toLowerCase() === ".mp4") {
      assert.equal(file, "docs/demo.mp4", `unexpected video file: ${file}`);
    }

    if (!isTextFile(file) || file === "tests/release-audit.test.mjs") continue;
    const body = await readFile(path.join(root, file), "utf8");
    for (const { label, pattern } of forbiddenContent) {
      assert.equal(pattern.test(body), false, `${label} found in ${file}`);
    }
  }
});

test("release has the exact original PNG asset closure and no open-source license", async () => {
  const files = [
    ...new Set([
      ...gitFiles("ls-files", "-z"),
      ...gitFiles("ls-files", "-z", "--others", "--exclude-standard"),
    ]),
  ].sort();
  assert.deepEqual(
    files.filter((file) => file.toLowerCase().endsWith(".png")),
    allowedPngs,
  );
  assert.equal(
    files.some((file) => /^licen[cs]e(?:\.|$)/i.test(path.posix.basename(file))),
    false,
    "this portfolio release intentionally grants no open-source license",
  );
});

test("all local HTML, manifest, and README links resolve", async () => {
  const html = await readFile(path.join(root, "index.html"), "utf8");
  const htmlLinks = [
    ...html.matchAll(/\b(?:href|src)=["']([^"']+)["']/gi),
  ].map((match) => match[1]);

  for (const link of htmlLinks) {
    if (isExternalOrFragment(link)) continue;
    const localPath = path.resolve(root, stripLinkSuffix(link));
    assert.equal(
      await pathExists(localPath),
      true,
      `broken index.html reference: ${link}`,
    );
  }

  const manifestPath = path.join(root, "assets", "manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  for (const icon of manifest.icons ?? []) {
    assert.equal(
      await pathExists(path.resolve(path.dirname(manifestPath), icon.src)),
      true,
      `broken manifest icon reference: ${icon.src}`,
    );
  }

  const readme = await readFile(path.join(root, "README.md"), "utf8");
  const markdownLinks = [
    ...readme.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g),
  ].map((match) => match[1].trim().replace(/^<|>$/g, ""));
  for (const link of markdownLinks) {
    if (isExternalOrFragment(link)) continue;
    assert.equal(
      await pathExists(path.resolve(root, stripLinkSuffix(link))),
      true,
      `broken README link: ${link}`,
    );
  }
});

test("documented external URLs use only approved public origins", async () => {
  for (const file of ["index.html", "README.md", "THIRD_PARTY_NOTICES.md"]) {
    const body = await readFile(path.join(root, file), "utf8");
    const urls = body.match(/https?:\/\/[^\s<>"')`]+/g) ?? [];
    for (const rawUrl of urls) {
      const url = new URL(rawUrl.replace(/[.,;:!?]+$/g, ""));
      assert.equal(
        allowedUrlHosts.has(url.hostname),
        true,
        `unapproved external URL in ${file}: ${url.href}`,
      );
    }
  }
});

test("README states the release boundaries and ownership clearly", async () => {
  const readme = await readFile(path.join(root, "README.md"), "utf8");
  assert.match(readme, /作品集|portfolio/i);
  assert.match(readme, /固定占位|预设回复|showcase/i);
  assert.match(readme, /本地\s*mock|local mock/i);
  assert.match(readme, /XZ_MODE=claude/);
  assert.match(readme, /prompts\/prompts\.public\.mjs/);
  assert.match(readme, /正式公开|发布前|录屏.*隐私/i);
  assert.match(readme, /不授予开源许可|all rights reserved/i);
  assert.match(readme, /https:\/\/madebyyouyou\.github\.io\/lingxun-groupchat-demo\//i);
  assert.match(readme, /https:\/\/madebyyouyou\.github\.io\/lingxun-groupchat-demo\/video\//i);
  assert.match(readme, /https:\/\/github\.com\/madebyyouyou\/fake-pill-shop-demo/i);
});

test("third-party and original-work notices are complete", async () => {
  const notices = await readFile(
    path.join(root, "THIRD_PARTY_NOTICES.md"),
    "utf8",
  );
  assert.match(notices, /Ma Shan Zheng/i);
  assert.match(notices, /Noto Sans SC/i);
  assert.match(notices, /Noto Serif SC/i);
  assert.match(notices, /SIL Open Font License 1\.1/i);
  assert.match(notices, /原创|original/i);
  assert.match(notices, /PNG/i);
});

test("optional recording bundle is absent or complete", async () => {
  const files = [
    ...new Set([
      ...gitFiles("ls-files", "-z"),
      ...gitFiles("ls-files", "-z", "--others", "--exclude-standard"),
    ]),
  ].sort();
  const docs = files.filter((file) => file.startsWith("docs/"));
  if (docs.length !== 0) {
    assert.deepEqual(docs, [
      "docs/demo-cover.png",
      "docs/demo.mp4",
      "docs/index.html",
    ]);
  }
});

test("web-font usage keeps useful offline fallbacks", async () => {
  const html = await readFile(path.join(root, "index.html"), "utf8");
  assert.match(
    html,
    /"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif/,
  );
  assert.match(
    html,
    /'Noto Serif SC','Songti SC','PingFang SC',serif/,
  );
});
