import { execFileSync } from 'node:child_process';
import { cpSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { games } from '../catalog.js';
import { venues } from '../games/brushwild/src/world/venues.js';
import { viteGames } from './game-builds.mjs';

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

const ids = new Set(games.filter(game => game.id !== 'brushwild').map(game => game.id));
if (venues.length !== ids.size || new Set(venues.map(venue => venue.id)).size !== ids.size
  || venues.some(venue => !ids.has(venue.id))) {
  throw new Error('Every side scene must have exactly one location in Brushwild.');
}

rmSync(output, { recursive: true, force: true });
mkdirSync(gameOutput, { recursive: true });
buildViteGame('brushwild', viteGames.brushwild);
const entry = path.join(gameOutput, 'brushwild', 'index.html');
const html = readFileSync(entry, 'utf8');
const homepage = html
  .replace('<html lang="zh-CN">', '<html lang="zh-CN" data-world="brushwild">')
  .replaceAll(/(src|href)="\.\//g, '$1="./games/brushwild/');
if (!homepage.includes('data-world="brushwild"')) throw new Error('Missing Brushwild world marker.');
writeFileSync(path.join(output, 'index.html'), homepage);
const redirect = readFileSync(path.join(root, 'play.html'), 'utf8');
writeFileSync(path.join(output, 'play.html'), redirect);
writeFileSync(entry, redirect.replaceAll('./', '../../'));
const notices = path.join(output, 'licenses');
mkdirSync(notices);
for (const { id } of games) {
  if (id === 'brushwild') continue;
  const license = path.join(gameRoot, id, 'LICENSE');
  if (existsSync(license)) copyFileSync(license, path.join(notices, id + '.txt'));
}
