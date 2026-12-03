import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { viteGames } from './game-builds.mjs';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
execFileSync(npm, ['ci', '--no-audit'], {
  cwd: fileURLToPath(new URL('../', import.meta.url)),
  stdio: 'inherit',
});
for (const id of Object.keys(viteGames)) {
  execFileSync(npm, ['ci', '--no-audit'], {
    cwd: fileURLToPath(new URL('../games/' + id + '/', import.meta.url)),
    stdio: 'inherit',
    env: { ...process.env, PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: '1' },
  });
}
