import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { compile } from 'sass';

const configs = {
  'stolen-sword': { entry: 'src/index.js' },
  dante: {
    entry: 'app/index.ts',
    define: { DEBUG: 'false', DEBUG_CAMERA: 'false', DEBUG_FLAG0: 'false' },
    shaderSources: true,
    banner: { js: 'const NO_INLINE = fn => fn;' },
    notices: ['LICENSE-SoundBox.txt'],
  },
  phantomicus: { entry: 'src/main.ts', notices: ['LICENSE-glMatrix.txt'] },
  'lost-robot': { entry: 'web/src/app.js', web: 'web' },
};

const danteShaders = {
  name: 'dante-shaders',
  setup(builder) {
    builder.onLoad({ filter: /\.(vert|frag)$/ }, ({ path: shaderPath }) => {
      const shader = readFileSync(shaderPath, 'utf8');
      const uniforms = [...shader.matchAll(/^uniform\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+(\w+)/gm)]
        .map(([, name]) => `export const uniformName_${name} = ${JSON.stringify(name)};`);
      const constants = [...shader.matchAll(/^#define[ \t]+(\w+)[ \t]+(\d+\.?\d*)[ \t]*$/gm)]
        .map(([, name, value]) => `export const constDef_${name} = ${Number(value)};`);
      return { contents: [`export default ${JSON.stringify(shader)};`, ...uniforms, ...constants].join('\n') };
    });
  },
};

export async function buildCompactGame(id, source, target) {
  const config = configs[id];
  if (!config) return false;

  const web = path.join(source, config.web ?? '');
  mkdirSync(target, { recursive: true });
  cpSync(path.join(web, 'index.html'), path.join(target, 'index.html'));
  cpSync(path.join(source, 'LICENSE'), path.join(target, 'LICENSE'));
  for (const notice of config.notices ?? []) {
    cpSync(path.join(source, notice), path.join(target, notice));
  }

  if (id === 'lost-robot') {
    const assets = path.join(web, 'assets');
    cpSync(assets, path.join(target, 'assets'), {
      recursive: true,
      filter: asset => asset !== path.join(assets, 'sass'),
    });
    cpSync(path.join(web, 'vendor'), path.join(target, 'vendor'), { recursive: true });
    cpSync(path.join(source, 'docs', 'LICENSES.md'), path.join(target, 'THIRD-PARTY.md'));
    for (const [pkg, filename, outputName] of [
      ['kontra', 'LICENSE', 'LICENSE-kontra.txt'],
      ['sat', 'SAT.min.js', 'SAT.js'],
      ['sat', 'LICENSE', 'LICENSE-SAT.txt'],
    ]) {
      cpSync(new URL(`../node_modules/${pkg}/${filename}`, import.meta.url), path.join(target, 'vendor', outputName));
    }
    const { css } = compile(path.join(assets, 'sass', 'main.sass'), {
      style: 'compressed',
      silenceDeprecations: ['import'],
    });
    writeFileSync(path.join(target, 'assets', 'main.css'), css);
  }

  await build({
    absWorkingDir: source,
    entryPoints: { game: config.entry },
    outdir: target,
    bundle: true,
    minify: true,
    format: 'esm',
    target: 'es2020',
    define: config.define,
    banner: config.banner,
    loader: { '.svg': 'dataurl' },
    plugins: config.shaderSources ? [danteShaders] : [],
    legalComments: 'eof',
  });
  return true;
}
