import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const compactOnly = process.argv.includes('--compact');
const output = new URL('../public/textures/', import.meta.url);
const manifestFile = new URL('../src/texture-manifest.json', import.meta.url);
const executablePath = process.env.INK_CHROMIUM
  ?? (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);

await mkdir(output, { recursive: true });
const server = await createServer({
  root,
  server: { host: '127.0.0.1', port: 0 },
  plugins: [{
    name: 'ink-flight-texture-bake',
    configureServer(server) {
      server.middlewares.use('/__bake', (_request, response) => {
        response.setHeader('Content-Type', 'text/html');
        response.end('<!doctype html><meta charset="utf-8"><title>Ink Flight texture bake</title>');
      });
    },
  }],
});
await server.listen();

let browser;
try {
  browser = await chromium.launch({ executablePath, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const manifest = compactOnly ? JSON.parse(await readFile(manifestFile, 'utf8')) : {};
  if (compactOnly && !Object.keys(manifest.full ?? {}).length) throw new Error('A full texture bake is required first.');
  const written = new Set(Object.values(manifest.full ?? {}).map(entry => entry.file));
  for (const variant of compactOnly ? ['compact'] : ['compact', 'full']) {
    const compact = variant === 'compact';
    const page = await browser.newPage({
      viewport: compact ? { width: 390, height: 844 } : { width: 1280, height: 720 },
      isMobile: compact,
      hasTouch: compact,
    });
    try {
      const entries = {};
      manifest[variant] = entries;
      await page.exposeFunction('saveDrawing', async (id, data, geometry) => {
        const bytes = Buffer.from(data.split(',')[1], 'base64');
        const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
        const file = `${id}-${hash}.webp`;
        if (!written.has(file)) await writeFile(new URL(file, output), bytes);
        written.add(file);
        entries[id] = geometry ? { file, geometry } : { file };
      });
      await page.goto(new URL('__bake', server.resolvedUrls.local[0]).href);
      await page.evaluate(async compact => {
        const { buildWorld } = await import('/src/world.js');
        await buildWorld({ add() {} }, {}, () => {}, {
          compact,
          texture: async (id, draw, keys = []) => {
            const drawing = draw();
            const geometry = Object.fromEntries(['w', 'h', ...keys].filter(key => drawing[key] !== undefined)
              .map(key => [key, ArrayBuffer.isView(drawing[key]) ? Array.from(drawing[key]) : drawing[key]]));
            let source = drawing.canvas;
            if (compact) {
              const limit = id === 'ground' || id === 'sky' ? 1024 : 512;
              const scale = Math.min(1, limit / Math.max(source.width, source.height));
              if (scale < 1) {
                const resized = document.createElement('canvas');
                resized.width = Math.round(source.width * scale);
                resized.height = Math.round(source.height * scale);
                const ctx = resized.getContext('2d');
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(source, 0, 0, resized.width, resized.height);
                source = resized;
              }
            }
            const blob = await new Promise(resolve => source.toBlob(resolve, 'image/webp', compact ? 0.83 : 0.9));
            if (blob?.type !== 'image/webp') throw new Error(`WebP encoding failed for ${id}`);
            const data = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.onerror = () => reject(reader.error);
              reader.readAsDataURL(blob);
            });
            await window.saveDrawing(id, data, Object.keys(geometry).length ? geometry : undefined);
            return drawing;
          },
        });
      }, compact);
      console.log(`${variant}: ${Object.keys(entries).length} drawings`);
    } finally {
      await page.close();
    }
  }
  await writeFile(manifestFile, JSON.stringify(manifest) + '\n');
  // Only discard stale files produced by a previous bake after both variants work.
  for (const file of await readdir(output)) {
    if (/^[\w-]+-[a-f0-9]{12}\.webp$/.test(file) && !written.has(file)) await unlink(new URL(file, output));
  }
  console.log(`${written.size} distinct textures`);
} finally {
  await browser?.close();
  await server.close();
}
