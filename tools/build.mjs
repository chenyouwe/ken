import { execFileSync } from 'node:child_process';
import { cpSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { games } from '../catalog.js';
import { locations } from '../town-data.js';
import { viteGames } from './game-builds.mjs';
import { buildCompactGame } from './compact-games.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = path.join(root, 'dist', 'arcade');
const gameRoot = path.join(root, 'games');
const gameOutput = path.join(output, 'games');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function buildViteGame(id, { licenses = [] }) {
  const source = path.join(gameRoot, id);
  const target = path.join(gameOutput, id);
  const env = { ...process.env, VITE_POSTHOG_KEY: '', VITE_FORUM_URL: '' };
  execFileSync(npm, ['run', 'build', '--', '--base=./'], { cwd: source, env, stdio: 'inherit' });
  cpSync(path.join(source, 'dist'), target, { recursive: true });
  const license = path.join(source, 'LICENSE');
  if (existsSync(license)) copyFileSync(license, path.join(target, 'LICENSE'));
  if (licenses.length) mkdirSync(path.join(target, 'licenses'));
  for (const runtimePackage of licenses) {
    copyFileSync(
      path.join(source, 'node_modules', runtimePackage, 'LICENSE'),
      path.join(target, 'licenses', runtimePackage.replace('/', '-').replace(/^@/, '') + '.txt'),
    );
  }
}

const ids = new Set(games.map(game => game.id));
if (locations.length !== ids.size || new Set(locations.map(location => location.id)).size !== ids.size
  || locations.some(location => !ids.has(location.id))) {
  throw new Error('Every game must have exactly one map location.');
}

rmSync(output, { recursive: true, force: true });
mkdirSync(gameOutput, { recursive: true });
for (const file of ['joystick.js', 'joystick.css', 'town-exit.js']) {
  copyFileSync(path.join(gameRoot, file), path.join(gameOutput, file));
}
for (const { id } of games) {
  if (Object.hasOwn(viteGames, id)) buildViteGame(id, viteGames[id]);
  else if (!(await buildCompactGame(id, path.join(gameRoot, id), path.join(gameOutput, id)))) {
    cpSync(path.join(gameRoot, id), path.join(gameOutput, id), { recursive: true });
  }
  const entry = path.join(gameOutput, id, 'index.html');
  if (!existsSync(entry)) throw new Error('Missing game entry: ' + id);
  const html = readFileSync(entry, 'utf8');
  const withExit = html.replace(/<\/head>/i, '<script type="module" src="../town-exit.js"></script>\n</head>');
  if (withExit === html) throw new Error('Could not add map exit: ' + id);
  writeFileSync(entry, withExit);
}
for (const file of [
  'index.html', 'style.css', 'favicon.png', 'play.html', 'play.js', 'catalog.js',
  'town.js', 'town-data.js', 'town-save.js', 'town-art.js', 'town-quest.js',
]) {
  copyFileSync(path.join(root, file), path.join(output, file));
}
