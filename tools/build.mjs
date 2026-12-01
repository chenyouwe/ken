import { execFileSync } from 'node:child_process';
import { cpSync, copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = path.join(root, 'dist', 'arcade');
const gameRoot = path.join(root, 'games');
const gameOutput = path.join(output, 'games');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function buildViteGame(id, runtimePackages) {
  const source = path.join(gameRoot, id);
  const target = path.join(gameOutput, id);
  const env = { ...process.env, VITE_POSTHOG_KEY: '', VITE_FORUM_URL: '' };
  execFileSync(npm, ['run', 'build', '--', '--base=./'], { cwd: source, env, stdio: 'inherit' });
  cpSync(path.join(source, 'dist'), target, { recursive: true });
  copyFileSync(path.join(source, 'LICENSE'), path.join(target, 'LICENSE'));
  const notices = path.join(target, 'licenses');
  mkdirSync(notices, { recursive: true });
  for (const runtimePackage of runtimePackages) {
    copyFileSync(
      path.join(source, 'node_modules', runtimePackage, 'LICENSE'),
      path.join(notices, runtimePackage.replace('/', '-').replace(/^@/, '') + '.txt'),
    );
  }
}

rmSync(output, { recursive: true, force: true });
mkdirSync(gameOutput, { recursive: true });
buildViteGame('brushwild', [
  '@fontsource/alegreya', '@fontsource/atkinson-hyperlegible', '@fontsource/patrick-hand',
  'preact', '@preact/signals', '@preact/signals-core',
]);
buildViteGame('little-city', ['three', 'posthog-js']);

for (const id of ['2048', 'hextris', 'emoji-minesweeper']) {
  cpSync(path.join(gameRoot, id), path.join(gameOutput, id), { recursive: true });
}

for (const file of ['index.html', 'style.css', 'play.html', 'play.js', 'lobby.js']) {
  copyFileSync(path.join(root, file), path.join(output, file));
}
