import manifest from './texture-manifest.json';

const base = import.meta.env.BASE_URL;

async function loadImage(file) {
  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
    image.src = `${base}textures/${file}`;
  });
  // Some WebKit builds reject decode() for an image they can still draw.
  await image.decode?.().catch(() => {});
  return image;
}

function smallerCopy(id, image) {
  const limit = id === 'ground' || id === 'sky' ? 1024 : 512;
  const scale = Math.min(1, limit / Math.max(image.naturalWidth, image.naturalHeight));
  if (scale === 1) return image;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function decodedSource(source, lite) {
  if (!lite || typeof createImageBitmap !== 'function') return source;
  // Prepare the orientation and transparency before the texture reaches WebGL.
  return createImageBitmap(source, {
    imageOrientation: 'flipY',
    premultiplyAlpha: 'premultiply',
    colorSpaceConversion: 'none',
  }).catch(() => source);
}

export function createTextureSource(compact, lite = false) {
  const entries = Object.entries(manifest[compact ? 'compact' : 'full'] ?? {})
    .filter(([id]) => !lite || (id !== 'grain' && id !== 'ground-detail'));
  const lanes = Array.from({ length: compact ? 6 : 12 }, () => Promise.resolve());
  const requests = new Map(entries.map(([id, entry], index) => {
    const lane = index % lanes.length;
    const request = lanes[lane].then(async () => {
      try {
        const canvas = await decodedSource(await loadImage(entry.file), lite);
        return { canvas, w: canvas.width, h: canvas.height, ...entry.geometry };
      } catch {
        // A missing mobile file can use the other pack without redrawing the world on the CPU.
        const backup = lite && manifest.full?.[id];
        if (!backup) return null;
        const image = await loadImage(backup.file).catch(() => null);
        if (!image) return null;
        const canvas = await decodedSource(smallerCopy(id, image), lite);
        return { canvas, w: canvas.width, h: canvas.height, ...entry.geometry };
      }
    });
    lanes[lane] = request.catch(() => null);
    return [id, lanes[lane]];
  }));
  return async (id, draw) => (await requests.get(id)) ?? draw();
}
