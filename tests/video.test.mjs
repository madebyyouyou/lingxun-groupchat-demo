import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const docs = path.join(root, "docs");
const expected = {
  cover:
    "cfb341da0a2996ea90f8a01eccbbb70d7fd97674d65f5adc296f22f29bd087e4",
  video:
    "b47979fe98876584100a2a2bd06607b0c6cf505760dc14a473964f6e23b2c93e",
};

async function sha256(file) {
  return createHash("sha256").update(await readFile(file)).digest("hex");
}

test("recording and cover preserve the user-provided original bytes", async () => {
  const video = path.join(docs, "demo.mp4");
  const cover = path.join(docs, "demo-cover.png");
  assert.equal(await sha256(video), expected.video);
  assert.equal(await sha256(cover), expected.cover);
  assert.equal((await stat(video)).size, 59_497_991);
  assert.equal((await stat(cover)).size, 3_913_432);

  const videoHeader = await readFile(video);
  const coverHeader = await readFile(cover);
  assert.equal(videoHeader.subarray(4, 8).toString("ascii"), "ftyp");
  assert.deepEqual(
    [...coverHeader.subarray(0, 8)],
    [137, 80, 78, 71, 13, 10, 26, 10],
  );
});

test("video page is self-contained, responsive, and keeps a download fallback", async () => {
  const html = await readFile(path.join(docs, "index.html"), "utf8");
  assert.match(html, /<video\b[^>]*\bcontrols\b/i);
  assert.match(html, /\bplaysinline\b/i);
  assert.match(html, /\bpreload=["']metadata["']/i);
  assert.match(html, /\bposter=["']demo-cover\.png["']/i);
  assert.match(html, /<source\b[^>]*\bsrc=["']demo\.mp4["']/i);
  assert.match(html, /<a\b[^>]*\bhref=["']demo\.mp4["'][^>]*\bdownload\b/i);
  assert.match(html, /max-width\s*:\s*100%/i);
  assert.match(html, /max-height\s*:/i);
  assert.match(html, /object-fit\s*:\s*contain/i);
  assert.doesNotMatch(html, /https?:\/\//i);
  assert.doesNotMatch(html, /bilibili|b23\.tv/i);
});
