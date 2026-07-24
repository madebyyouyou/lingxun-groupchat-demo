import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const defaultRoot = path.dirname(scriptDir);

const files = [
  'index.html',
  'prompts/prompts.public.mjs',
  'src/runtime-config.mjs',
  'src/showcase-data.mjs',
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
];

const videoFiles = ['docs/index.html', 'docs/demo-cover.png', 'docs/demo.mp4'];

export async function preparePages({
  root = defaultRoot,
  outDir = path.join(root, 'dist'),
} = {}) {
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  for (const relative of files) {
    const destination = path.join(outDir, relative);
    await mkdir(path.dirname(destination), { recursive: true });
    await cp(path.join(root, relative), destination);
  }

  const docs = await readdir(path.join(root, 'docs')).catch(() => []);
  const present = videoFiles.filter((relative) =>
    docs.includes(path.basename(relative)),
  );
  if (present.length !== 0 && present.length !== videoFiles.length) {
    throw new Error(
      'Video bundle must contain index.html, demo-cover.png, and demo.mp4',
    );
  }
  if (present.length === videoFiles.length) {
    for (const relative of videoFiles) {
      const destination = path.join(outDir, 'video', path.basename(relative));
      await mkdir(path.dirname(destination), { recursive: true });
      await cp(path.join(root, relative), destination);
    }
  }

  await writeFile(path.join(outDir, '.nojekyll'), '');
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await preparePages();
}
