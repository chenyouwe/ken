import { execFileSync } from 'node:child_process';
import { cpSync, copyFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = path.join(root, 'dist', 'arcade');
const gameRoot = path.join(root, 'games');
const gameOutput = path.join(output, 'games');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const python = process.platform === 'win32' ? 'python' : 'python3';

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

mkdirSync(gameOutput, { recursive: true });
buildViteGame('brushwild', [
  '@fontsource/alegreya', '@fontsource/atkinson-hyperlegible', '@fontsource/patrick-hand',
  'preact', '@preact/signals', '@preact/signals-core',
]);
buildViteGame('little-city', ['three', 'posthog-js']);

const cinderSource = path.join(gameRoot, 'cinderwatch');
const cinderOutput = path.join(gameOutput, 'cinderwatch');
mkdirSync(cinderOutput, { recursive: true });
execFileSync(python, [path.join(cinderSource, 'tools/build.py'), path.join(cinderOutput, 'index.html')], { stdio: 'inherit' });
copyFileSync(path.join(cinderSource, 'LICENSE'), path.join(cinderOutput, 'LICENSE'));
copyFileSync(path.join(cinderSource, 'vendor/LICENSE-three.txt'), path.join(cinderOutput, 'LICENSE-three.txt'));

for (const file of ['index.html', 'style.css', 'play.html', 'play.js', 'lobby.js']) {
  copyFileSync(path.join(root, file), path.join(output, file));
}
