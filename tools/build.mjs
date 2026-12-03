import { execFileSync } from 'node:child_process';
import { cpSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { gamePath, games } from '../catalog.js';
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

const escape = (value) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

rmSync(output, { recursive: true, force: true });
mkdirSync(gameOutput, { recursive: true });
for (const file of ['joystick.js', 'joystick.css']) {
  copyFileSync(path.join(gameRoot, file), path.join(gameOutput, file));
}
for (const { id } of games) {
  if (Object.hasOwn(viteGames, id)) buildViteGame(id, viteGames[id]);
  else if (!(await buildCompactGame(id, path.join(gameRoot, id), path.join(gameOutput, id)))) {
    cpSync(path.join(gameRoot, id), path.join(gameOutput, id), { recursive: true });
  }
  if (!existsSync(path.join(gameOutput, id, 'index.html'))) throw new Error('Missing game entry: ' + id);
  if (!existsSync(path.join(root, 'covers', id + '.webp'))) throw new Error('Missing game cover: ' + id);
}
const cards = games.map((game, index) => `<li class="game">
        <a href="${escape(gamePath(game))}" class="game-content">
          <img class="cover" style="--cover:${game.color}" src="./covers/${game.id}.webp" alt="" width="480" height="240"${index >= 6 ? ' loading="lazy"' : ''}>
          <div class="info"><h2>${escape(game.name)}</h2><small>${escape(game.genre)}</small><span class="arrow" aria-hidden="true">›</span></div>
        </a>
      </li>`).join('\n      ');
writeFileSync(path.join(output, 'index.html'), readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace('<!-- game-count -->', String(games.length)).replace('<!-- game-cards -->', cards));
cpSync(path.join(root, 'covers'), path.join(output, 'covers'), { recursive: true });
for (const file of ['style.css', 'favicon.png', 'play.html', 'play.js', 'lobby.js', 'catalog.js']) {
  copyFileSync(path.join(root, file), path.join(output, file));
}
