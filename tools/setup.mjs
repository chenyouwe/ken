import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
execFileSync(npm, ['ci', '--no-audit'], {
  cwd: fileURLToPath(new URL('../games/brushwild/', import.meta.url)),
  stdio: 'inherit',
});
